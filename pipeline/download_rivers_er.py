"""
Scarica da OpenStreetMap (Overpass API) i corsi d'acqua principali dell'Emilia-Romagna
con i relativi nomi canonici e rango idrografico:
  - Rango 1: Po
  - Rango 2: Reno, Secchia, Panaro, Taro, Trebbia, Enza, Parma, Santerno, Lamone, Savio, Marecchia
  - Rango 3: Nure, Arda, Stirone, Crostolo, Samoggia, Savena, Idice, Sillaro, Senio,
             Montone, Ronco, Rubicone, Conca, Po di Goro, Po di Volano

Normalizza i prefissi OSM ("Fiume ", "Torrente "), riproietta in EPSG:32632 per fondere
e semplificare (260 m) i tronconi dello stesso fiume, e salva in WGS84:
  pipeline/data_raw/civ/er_rivers.geojson
"""

from __future__ import annotations

import argparse
import json
import math
import re
from pathlib import Path

import geopandas as gpd
import pyogrio
import requests
import shapely
from pyproj import Transformer
from shapely.geometry import LineString
from shapely.ops import linemerge

BASE_DIR = Path(__file__).resolve().parent
OUT_PATH = BASE_DIR / "data_raw" / "civ" / "er_rivers.geojson"
BASINS_PATH = BASE_DIR / "data_raw" / "civ" / "er_river_basins.geojson"
MASE_ASTE_WFS = "http://wms.pcn.minambiente.it/ogc?map=/ms_ogc/wfs/Aste_fluviali.map"

OVERPASS_MIRRORS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]

# Catalogo idrografico curato: (Nome canonico, Rango 1|2|3)
RIVER_CATALOG: list[tuple[str, int]] = [
    ("Po", 1),
    ("Reno", 2),
    ("Secchia", 2),
    ("Panaro", 2),
    ("Taro", 2),
    ("Trebbia", 2),
    ("Enza", 2),
    ("Parma", 2),
    ("Santerno", 2),
    ("Lamone", 2),
    ("Savio", 2),
    ("Marecchia", 2),
    ("Nure", 3),
    ("Arda", 3),
    ("Stirone", 3),
    ("Crostolo", 3),
    ("Samoggia", 3),
    ("Savena", 3),
    ("Idice", 3),
    ("Sillaro", 3),
    ("Senio", 3),
    ("Montone", 3),
    ("Ronco", 3),
    ("Rubicone", 3),
    ("Conca", 3),
    ("Po di Goro", 3),
    ("Po di Volano", 3),
]

CANONICAL_BY_LOW = {name.lower(): (name, rank) for name, rank in RIVER_CATALOG}
PREFIX_RE = re.compile(r"^(?:Fiume|Torrente|Canale)\s+", re.IGNORECASE)

NAMES_REGEX = "|".join(re.escape(name) for name, _ in RIVER_CATALOG)
STREAM_NAMES_REGEX = "|".join(
    re.escape(n)
    for n in ["Arda", "Stirone", "Samoggia", "Savena", "Rubicone", "Conca", "Sillaro", "Senio", "Crostolo"]
)

OVERPASS_QUERY = f"""[out:json][timeout:90][bbox:43.68,9.12,45.22,12.82];
(
  way["waterway"="river"]["name"~"^(Fiume |Torrente )?({NAMES_REGEX})$",i];
  way["waterway"="stream"]["name"~"^(Fiume |Torrente )?({STREAM_NAMES_REGEX})$",i];
);
out geom;
"""


def normalize_river_name(raw_name: str) -> tuple[str, int] | None:
    cleaned = PREFIX_RE.sub("", raw_name.strip()).strip()
    return CANONICAL_BY_LOW.get(cleaned.lower())


def snap_nearby_endpoints(lines: list[LineString], max_gap_m: float = 480.0) -> list[LineString]:
    """Unisce brevi discontinuità tra segmenti dello stesso fiume (es. ponti/tombamenti OSM)."""
    coords_list = [list(ls.coords) for ls in lines if len(ls.coords) >= 2]
    n = len(coords_list)
    for i in range(n):
        for end_i in (0, -1):
            px, py = coords_list[i][end_i]
            best = None
            best_d = max_gap_m
            for j in range(i + 1, n):
                for end_j in (0, -1):
                    qx, qy = coords_list[j][end_j]
                    d = math.hypot(px - qx, py - qy)
                    if 0.5 < d < best_d:
                        best_d = d
                        best = (j, end_j, qx, qy)
            if best is not None:
                j, end_j, qx, qy = best
                mx, my = (px + qx) * 0.5, (py + qy) * 0.5
                coords_list[i][end_i] = (mx, my)
                coords_list[j][end_j] = (mx, my)
    return [LineString(cs) for cs in coords_list]


def fetch_overpass() -> dict:
    last_err: Exception | None = None
    for url in OVERPASS_MIRRORS:
        print(f"Interrogazione Overpass: {url} ...")
        try:
            resp = requests.post(
                url,
                data={"data": OVERPASS_QUERY},
                headers={"User-Agent": "EmiliaCiv/2.0 (Hydrography; Educational Atlas)"},
                timeout=100,
            )
            resp.raise_for_status()
            payload = resp.json()
            if "elements" in payload and len(payload["elements"]) > 0:
                return payload
        except Exception as exc:
            print(f"  Mirror fallito ({exc}), provo successivo...")
            last_err = exc
    raise RuntimeError(f"Tutti i mirror Overpass sono falliti: {last_err}")


def _max_inter_segment_gap_m(segs: list[LineString]) -> float:
    if len(segs) <= 1:
        return 0.0
    return max(
        min(segs[i].distance(segs[j]) for j in range(len(segs)) if j != i)
        for i in range(len(segs))
    )


def _merge_and_simplify(segs: list[LineString], rank: int, snap_gap_m: float = 600.0) -> list[LineString]:
    snapped = snap_nearby_endpoints(segs, max_gap_m=snap_gap_m)
    merged = linemerge(snapped)
    parts = list(merged.geoms) if hasattr(merged, "geoms") else [merged]
    min_len = 1500.0 if rank == 3 else 2500.0
    out: list[LineString] = []
    for p in parts:
        if p.geom_type != "LineString" or p.length < min_len:
            continue
        sp = p.simplify(260.0, preserve_topology=True)
        if sp.geom_type == "LineString" and len(sp.coords) >= 2:
            out.append(sp)
    return out


def _fetch_mase_torrenti() -> gpd.GeoDataFrame:
    tmp_gml = BASE_DIR / "data_raw" / "civ" / "mase_aste_torrenti_tmp.gml"
    params = {
        "service": "WFS",
        "version": "1.1.0",
        "request": "GetFeature",
        "typeName": "ID.RETICOLO.FIUMI_TORRENTI",
        "BBOX": "9.1,43.7,12.85,45.2",
    }
    headers = {"User-Agent": "EmiliaCiv/2.1 (Hydrography; Educational Atlas)"}
    print("Scaricamento aste ufficiali MASE (ID.RETICOLO.FIUMI_TORRENTI)...")
    resp = requests.get(MASE_ASTE_WFS, params=params, headers=headers, timeout=60)
    resp.raise_for_status()
    tmp_gml.write_bytes(resp.content)
    try:
        gdf = pyogrio.read_dataframe(tmp_gml)
        if gdf.empty:
            return gdf
        minx, miny, maxx, maxy = gdf.total_bounds
        if minx > 30 and maxy < 20:
            gdf["geometry"] = gdf.geometry.apply(
                lambda geom: shapely.transform(geom, lambda c: c[:, [1, 0]])
            )
        if gdf.crs is None:
            gdf = gdf.set_crs("EPSG:4326")
        elif str(gdf.crs) != "EPSG:4326":
            gdf = gdf.to_crs("EPSG:4326")
        return gdf.to_crs("EPSG:32632")
    finally:
        if tmp_gml.exists():
            tmp_gml.unlink()


def repair_and_validate_with_mase(gdf_wgs: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    """Rimuove omonimi fuori bacino (es. Samoggia in Romagna) e ripara discontinuità con MASE WFS."""
    gdf = gdf_wgs.to_crs("EPSG:32632").copy()

    # 1. Filtro anti-omonimia geometrico contro i bacini ufficiali
    if BASINS_PATH.exists():
        basins_gdf = gpd.read_file(BASINS_PATH).to_crs("EPSG:32632")
        basin_map = dict(zip(basins_gdf["name"], basins_gdf.geometry))
        keep_mask = []
        dropped = 0
        for row in gdf.itertuples(index=False):
            bg = basin_map.get(row.name)
            if bg is None:
                keep_mask.append(True)
                continue
            dist_m = float(row.geometry.distance(bg))
            out_ratio = float(row.geometry.difference(bg.buffer(3500.0)).length) / max(float(row.geometry.length), 1.0)
            if dist_m > 3000.0 or out_ratio > 0.35:
                print(f"  [OMONIMO RIMOSSO] {row.name}: dist={dist_m/1000:.1f} km, fuori_bacino={out_ratio:.0%}")
                keep_mask.append(False)
                dropped += 1
            else:
                keep_mask.append(True)
        gdf = gdf[keep_mask].copy()
        if dropped == 0:
            print("  Nessun segmento omonimo fuori bacino rilevato.")

    # 2. Riparazione discontinuità da reticolo ufficiale MASE per corsi con gap > 2.5 km
    mase_lookup = {
        "Parma": ("PARMA", "PO"),
        "Arda": ("ARDA", "PO"),
        "Savena": ("SAVENA", "RENO"),
        "Samoggia": ("SAMOGGIA", "RENO"),
    }
    rank_by_name = {name: rank for name, rank in RIVER_CATALOG}
    need_repair: list[str] = []
    for name, grp in gdf.groupby("name"):
        if name not in mase_lookup:
            continue
        gap = _max_inter_segment_gap_m(list(grp.geometry))
        if gap > 2500.0:
            need_repair.append(name)

    if need_repair:
        mase_gdf = _fetch_mase_torrenti()
        mase_gdf["_nome"] = mase_gdf["nome"].astype(str).str.strip().str.upper()
        mase_gdf["_bac"] = mase_gdf["bacino_pri"].astype(str).str.strip().str.upper()
        basin_map = (
            dict(zip(gpd.read_file(BASINS_PATH).to_crs("EPSG:32632")["name"],
                     gpd.read_file(BASINS_PATH).to_crs("EPSG:32632").geometry))
            if BASINS_PATH.exists() else {}
        )
        for name in need_repair:
            mnome, mbac = mase_lookup[name]
            sub = mase_gdf[(mase_gdf["_nome"] == mnome) & (mase_gdf["_bac"] == mbac)]
            segs: list[LineString] = []
            for geom in sub.geometry:
                if geom is None or geom.is_empty:
                    continue
                if geom.geom_type == "LineString":
                    segs.append(geom)
                elif geom.geom_type == "MultiLineString":
                    segs.extend(list(geom.geoms))
            if not segs:
                continue
            rank = rank_by_name.get(name, 3)
            repaired = _merge_and_simplify(segs, rank=rank, snap_gap_m=750.0)
            if name in basin_map:
                bg = basin_map[name]
                repaired = [
                    p for p in repaired
                    if p.distance(bg) <= 3000.0
                    and (p.difference(bg.buffer(3500.0)).length / max(p.length, 1.0)) <= 0.35
                ]
            if not repaired:
                continue
            old_segs = list(gdf[gdf["name"] == name].geometry)
            old_gap = _max_inter_segment_gap_m(old_segs)
            new_gap = _max_inter_segment_gap_m(repaired)
            old_len = sum(s.length for s in old_segs)
            new_len = sum(s.length for s in repaired)
            if new_gap < old_gap or new_len > old_len * 1.15:
                gdf = gdf[gdf["name"] != name].copy()
                add_gdf = gpd.GeoDataFrame(
                    [{"name": name, "rank": rank, "geometry": p} for p in repaired],
                    geometry="geometry",
                    crs="EPSG:32632",
                )
                gdf = gpd.pd.concat([gdf, add_gdf], ignore_index=True)
                print(
                    f"  [MASE FIX] {name}: gap {old_gap/1000:.1f} -> {new_gap/1000:.1f} km, "
                    f"len {old_len/1000:.1f} -> {new_len/1000:.1f} km ({len(repaired)} tracciati)"
                )

    return gpd.GeoDataFrame(gdf, geometry="geometry", crs="EPSG:32632").to_crs("EPSG:4326")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--repair-only", action="store_true", help="Ripara er_rivers.geojson esistente senza interrogare Overpass.")
    args = parser.parse_args()

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    if args.repair_only and OUT_PATH.exists():
        print(f"Modalità --repair-only su {OUT_PATH.name}...")
        gdf = gpd.read_file(OUT_PATH)
        gdf = repair_and_validate_with_mase(gdf)
        OUT_PATH.write_text(gdf.to_json(), encoding="utf-8")
        print(f"Salvato {OUT_PATH.name}: {gdf['name'].nunique()} fiumi distinti, {len(gdf)} geometrie.")
        return

    payload = fetch_overpass()
    elements = payload.get("elements", [])
    print(f"Ricevuti {len(elements)} segmenti OSM grezzi.")

    to_utm = Transformer.from_crs("EPSG:4326", "EPSG:32632", always_xy=True).transform
    by_river: dict[str, tuple[int, list[LineString]]] = {}

    for el in elements:
        if el.get("type") != "way":
            continue
        raw_name = el.get("tags", {}).get("name", "")
        norm = normalize_river_name(raw_name)
        if not norm:
            continue
        name, rank = norm
        geom_pts = el.get("geometry", [])
        if len(geom_pts) < 2:
            continue
        utm_pts = [to_utm(pt["lon"], pt["lat"]) for pt in geom_pts]
        ls = LineString(utm_pts)
        if ls.length < 10.0:
            continue
        if name not in by_river:
            by_river[name] = (rank, [])
        by_river[name][1].append(ls)

    rows = []
    for name, rank in RIVER_CATALOG:
        if name not in by_river:
            print(f"  [MANCA] {name}")
            continue
        _, segs = by_river[name]
        simplified = _merge_and_simplify(segs, rank=rank, snap_gap_m=520.0)
        for sp in simplified:
            rows.append({"name": name, "rank": rank, "geometry": sp})
        print(f"  [R{rank}] {name:14s}: {len(segs):3d} way -> {len(simplified)} tracciat{'o' if len(simplified) == 1 else 'i'}")

    gdf = gpd.GeoDataFrame(rows, geometry="geometry", crs="EPSG:32632").to_crs("EPSG:4326")
    gdf = repair_and_validate_with_mase(gdf)
    OUT_PATH.write_text(gdf.to_json(), encoding="utf-8")
    kb = OUT_PATH.stat().st_size / 1024
    distinct_rivers = gdf["name"].nunique()
    print(f"\nSalvato {OUT_PATH.name} ({kb:.1f} KB): {distinct_rivers} fiumi distinti, {len(gdf)} geometrie.")


if __name__ == "__main__":
    main()
