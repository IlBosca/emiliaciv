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

import json
import math
import re
from pathlib import Path

import geopandas as gpd
import requests
from pyproj import Transformer
from shapely.geometry import LineString
from shapely.ops import linemerge

BASE_DIR = Path(__file__).resolve().parent
OUT_PATH = BASE_DIR / "data_raw" / "civ" / "er_rivers.geojson"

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


def main() -> None:
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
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
        snapped = snap_nearby_endpoints(segs, max_gap_m=520.0)
        merged = linemerge(snapped)
        parts = list(merged.geoms) if hasattr(merged, "geoms") else [merged]
        min_len = 1500.0 if rank == 3 else 2500.0
        kept = 0
        for p in parts:
            if p.geom_type != "LineString" or p.length < min_len:
                continue
            sp = p.simplify(260.0, preserve_topology=True)
            if sp.geom_type == "LineString" and len(sp.coords) >= 2:
                rows.append({"name": name, "rank": rank, "geometry": sp})
                kept += 1
        print(f"  [R{rank}] {name:14s}: {len(segs):3d} way -> {kept} tracciat{'o' if kept == 1 else 'i'}")

    gdf = gpd.GeoDataFrame(rows, geometry="geometry", crs="EPSG:32632").to_crs("EPSG:4326")
    OUT_PATH.write_text(gdf.to_json(), encoding="utf-8")
    kb = OUT_PATH.stat().st_size / 1024
    distinct_rivers = gdf["name"].nunique()
    print(f"\nSalvato {OUT_PATH.name} ({kb:.1f} KB): {distinct_rivers} fiumi distinti, {len(gdf)} geometrie.")


if __name__ == "__main__":
    main()
