"""
Scarica dal WFS ufficiale del Geoportale Nazionale (MASE) i bacini idrografici
principali e secondari dell'Emilia-Romagna e li normalizza sui nomi canonici
del catalogo EmiliaCiv:
  pipeline/data_raw/civ/er_river_basins.geojson

Per i pochissimi sottobacini minori non separati nel WFS MASE (es. Montone,
Savena, Stirone, Rubicone) deriva un poligono pulito dal bacino contenitore /
corridoio idrografico locale di er_rivers.geojson marcando derived=True.
I rami deltizi (Po di Goro, Po di Volano) non hanno un bacino montano separato.
"""

from __future__ import annotations

import json
from pathlib import Path

import geopandas as gpd
import pyogrio
import requests
from shapely.geometry import Polygon, MultiPolygon, GeometryCollection
from shapely.ops import unary_union, voronoi_diagram
from shapely.validation import make_valid

BASE_DIR = Path(__file__).resolve().parent
CIV_DIR = BASE_DIR / "data_raw" / "civ"
CIV_DIR.mkdir(parents=True, exist_ok=True)
OUT_PATH = CIV_DIR / "er_river_basins.geojson"
RIVERS_PATH = CIV_DIR / "er_rivers.geojson"

WFS_BASE = "http://wms.pcn.minambiente.it/ogc?map=/ms_ogc/wfs/Bacini_idrografici.map"
BBOX_PARAM = "9.1,43.7,12.85,45.2"

PRINCIPALI_MAP: dict[str, str] = {
    "PO": "Po",
    "RENO": "Reno",
    "LAMONE": "Lamone",
    "SAVIO": "Savio",
    "MARECCHIA": "Marecchia",
    "CONCA": "Conca",
    "TEVERE": "Tevere",
    "ADIGE": "Adige",
    "MINCIO": "Mincio",
    "TICINO": "Ticino",
}

SECONDARI_MAP: dict[str, str] = {
    "TREBBIA": "Trebbia",
    "NURE": "Nure",
    "ARDA": "Arda",
    "TARO": "Taro",
    "PARMA": "Parma",
    "ENZA": "Enza",
    "CROSTOLO": "Crostolo",
    "SECCHIA": "Secchia",
    "PANARO": "Panaro",
    "SAMOGGIA": "Samoggia",
    "IDICE": "Idice",
    "SILLARO": "Sillaro",
    "SANTERNO": "Santerno",
    "SENIO": "Senio",
    "RONCO": "Ronco",
    "MONTONE": "Montone",
    "RUBICONE": "Rubicone",
    "SAVENA": "Savena",
    "STIRONE": "Stirone",
}

RENO_SUB_NAMES = ["Samoggia", "Savena", "Idice", "Sillaro", "Santerno", "Senio"]


def to_polygonal(geom):
    if geom is None or geom.is_empty:
        return None
    g = make_valid(geom)
    if isinstance(g, (Polygon, MultiPolygon)):
        return g
    if isinstance(g, GeometryCollection):
        polys = [p for p in g.geoms if isinstance(p, (Polygon, MultiPolygon)) and not p.is_empty]
        if polys:
            return unary_union(polys)
    return None


def fetch_wfs_layer(layer_name: str, tmp_name: str) -> gpd.GeoDataFrame:
    params = {
        "service": "WFS",
        "version": "1.1.0",
        "request": "GetFeature",
        "typeName": layer_name,
        "BBOX": BBOX_PARAM,
    }
    headers = {"User-Agent": "Mozilla/5.0 EmiliaCiv/2.1 (Educational Cartography)"}
    print(f"Scaricamento {layer_name} da MASE WFS...")
    resp = requests.get(WFS_BASE, params=params, headers=headers, timeout=60)
    resp.raise_for_status()
    tmp_path = CIV_DIR / tmp_name
    tmp_path.write_bytes(resp.content)

    gdf = pyogrio.read_dataframe(tmp_path)
    if gdf.empty:
        return gdf
    # Fix eventuali assi invertiti lat/lon
    minx, miny, maxx, maxy = gdf.total_bounds
    if minx > 30 and maxy < 20:
        from shapely.ops import transform
        gdf["geometry"] = gdf.geometry.apply(lambda geom: transform(lambda x, y, z=None: (y, x), geom))
    if gdf.crs is None:
        gdf = gdf.set_crs("EPSG:4326")
    elif str(gdf.crs) != "EPSG:4326":
        gdf = gdf.to_crs("EPSG:4326")
    gdf["geometry"] = gdf.geometry.apply(to_polygonal)
    gdf = gdf[gdf.geometry.notna()].copy()
    print(f"  -> {len(gdf)} poligoni validi")
    return gdf


def partition_parent_by_rivers(parent_geom, child_names: list[str], rivers_metric: gpd.GeoDataFrame) -> dict[str, object]:
    """Divide un bacino contenitore usando il corso d'acqua piu' vicino (Voronoi semplificato su campionamento)."""
    sub = rivers_metric[rivers_metric["name"].isin(child_names)]
    if sub.empty or parent_geom is None or parent_geom.is_empty:
        return {}
    # Crea zone per prossimita' campionando punti lungo le aste
    from shapely.geometry import Point, MultiPoint
    sample_pts = []
    pt_labels = []
    for _, row in sub.iterrows():
        line = row.geometry
        length = line.length
        steps = max(6, int(length / 2500))
        for i in range(steps + 1):
            p = line.interpolate(i / steps, normalized=True)
            sample_pts.append(p)
            pt_labels.append(str(row["name"]))
    if len(set(pt_labels)) < 2:
        return {}

    mp = MultiPoint(sample_pts)
    regions = voronoi_diagram(mp, envelope=parent_geom.buffer(5000.0))
    grouped: dict[str, list] = {n: [] for n in child_names}
    for cell in regions.geoms:
        clipped = cell.intersection(parent_geom)
        if clipped.is_empty:
            continue
        # Trova il punto campione dentro questa cella
        c_rep = clipped.representative_point()
        best_lbl = min(range(len(sample_pts)), key=lambda i: sample_pts[i].distance(c_rep))
        lbl = pt_labels[best_lbl]
        pg = to_polygonal(clipped)
        if pg is not None:
            grouped[lbl].append(pg)

    return {lbl: unary_union(gs) for lbl, gs in grouped.items() if gs}


def main() -> None:
    pri_gdf = fetch_wfs_layer("ID.ACQUEFISICHE.BACINIIDROGRAFICI.PRINCIPALI", "mase_bacini_pri_tmp.gml")
    sec_gdf = fetch_wfs_layer("ID.ACQUEFISICHE.BACINIIDROGRAFICI.SECONDARI", "mase_bacini_sec_tmp.gml")

    basins: dict[str, dict] = {}
    fiumi_uniti_geom = None
    rabbi_geom = None

    for _, row in pri_gdf.iterrows():
        nb = str(row.get("nome_bac") or "").strip().upper()
        aut = str(row.get("autorita") or "MASE").strip()
        pg = to_polygonal(row.geometry)
        if pg is None:
            continue
        if nb == "FIUMI UNITI":
            fiumi_uniti_geom = unary_union([fiumi_uniti_geom, pg]) if fiumi_uniti_geom is not None else pg
            continue
        canon = PRINCIPALI_MAP.get(nb)
        if canon:
            prev = basins.get(canon)
            geom = unary_union([prev["geom"], pg]) if prev else pg
            basins[canon] = {
                "name": canon,
                "source": "MASE Geoportale Nazionale",
                "autorita": aut,
                "parent_basin": canon,
                "derived": False,
                "geom": geom,
            }

    for _, row in sec_gdf.iterrows():
        nb = str(row.get("nome_bac") or "").strip().upper()
        aut = str(row.get("autorita") or "MASE").strip()
        pri = str(row.get("bacino_pri") or "").strip().title()
        pg = to_polygonal(row.geometry)
        if pg is None:
            continue
        if nb == "RABBI":
            rabbi_geom = unary_union([rabbi_geom, pg]) if rabbi_geom is not None else pg
            continue
        canon = SECONDARI_MAP.get(nb)
        if canon:
            prev = basins.get(canon)
            geom = unary_union([prev["geom"], pg]) if prev else pg
            basins[canon] = {
                "name": canon,
                "source": "MASE Geoportale Nazionale",
                "autorita": aut,
                "parent_basin": pri or canon,
                "derived": False,
                "geom": geom,
            }

    # Montone: se non presente direttamente nel WFS, deriva da Fiumi Uniti - Ronco (+ Rabbi se fuori)
    if "Montone" not in basins and fiumi_uniti_geom is not None:
        ronco_g = basins.get("Ronco", {}).get("geom")
        m_geom = fiumi_uniti_geom.difference(ronco_g) if ronco_g is not None else fiumi_uniti_geom
        if rabbi_geom is not None:
            m_geom = unary_union([m_geom, rabbi_geom])
        m_poly = to_polygonal(m_geom)
        if m_poly is not None and not m_poly.is_empty:
            basins["Montone"] = {
                "name": "Montone",
                "source": "MASE / derivato da Fiumi Uniti",
                "autorita": "REGIONE EMILIA ROMAGNA",
                "parent_basin": "Fiumi Uniti",
                "derived": True,
                "geom": m_poly,
            }

    # Unisci nel macro-bacino del Reno tutti i suoi sottobacini WFS
    if "Reno" in basins:
        reno_parts = [basins["Reno"]["geom"]]
        for sub_n in RENO_SUB_NAMES:
            if sub_n in basins:
                reno_parts.append(basins[sub_n]["geom"])
        basins["Reno"]["geom"] = to_polygonal(unary_union(reno_parts))

    # Deriva eventuali sottobacini minori non separati nel WFS (Savena, Stirone, Rubicone)
    if RIVERS_PATH.exists():
        riv_gdf = gpd.read_file(RIVERS_PATH).to_crs("EPSG:32632")
        # Savena dentro Idice (+ fascia occidentale Reno se sfiora)
        if "Savena" not in basins and "Idice" in basins:
            idice_m = gpd.GeoSeries([basins["Idice"]["geom"]], crs="EPSG:4326").to_crs("EPSG:32632").iloc[0]
            parts = partition_parent_by_rivers(idice_m, ["Idice", "Savena"], riv_gdf)
            if "Savena" in parts:
                sav_wgs = gpd.GeoSeries([parts["Savena"]], crs="EPSG:32632").to_crs("EPSG:4326").iloc[0]
                basins["Savena"] = {
                    "name": "Savena",
                    "source": "MASE (Idice) / partizione idrografica ER",
                    "autorita": "ADB RENO",
                    "parent_basin": "Reno",
                    "derived": True,
                    "geom": to_polygonal(sav_wgs),
                }
        # Stirone dentro Taro
        if "Stirone" not in basins and "Taro" in basins:
            taro_m = gpd.GeoSeries([basins["Taro"]["geom"]], crs="EPSG:4326").to_crs("EPSG:32632").iloc[0]
            parts = partition_parent_by_rivers(taro_m, ["Taro", "Stirone"], riv_gdf)
            if "Stirone" in parts:
                sti_wgs = gpd.GeoSeries([parts["Stirone"]], crs="EPSG:32632").to_crs("EPSG:4326").iloc[0]
                basins["Stirone"] = {
                    "name": "Stirone",
                    "source": "MASE (Taro) / partizione idrografica ER",
                    "autorita": "ADB PO",
                    "parent_basin": "Taro",
                    "derived": True,
                    "geom": to_polygonal(sti_wgs),
                }
        # Rubicone tra Savio e Marecchia
        if "Rubicone" not in basins:
            rub = riv_gdf[riv_gdf["name"] == "Rubicone"]
            if not rub.empty:
                rub_buf = rub.geometry.union_all().buffer(5200.0)
                for neighbor in ("Savio", "Marecchia"):
                    if neighbor in basins:
                        nb_m = gpd.GeoSeries([basins[neighbor]["geom"]], crs="EPSG:4326").to_crs("EPSG:32632").iloc[0]
                        rub_buf = rub_buf.difference(nb_m)
                rub_poly_m = to_polygonal(rub_buf)
                if rub_poly_m is not None and not rub_poly_m.is_empty:
                    rub_wgs = gpd.GeoSeries([rub_poly_m], crs="EPSG:32632").to_crs("EPSG:4326").iloc[0]
                    basins["Rubicone"] = {
                        "name": "Rubicone",
                        "source": "Derivato su reticolo idrografico ER",
                        "autorita": "REGIONE EMILIA ROMAGNA",
                        "parent_basin": "Rubicone",
                        "derived": True,
                        "geom": to_polygonal(rub_wgs),
                    }

    # Semplifica leggermente in EPSG:32632 (180m) e salva in GeoJSON
    records = []
    for name in sorted(basins.keys()):
        b = basins[name]
        if b["geom"] is None or b["geom"].is_empty:
            continue
        records.append({
            "name": b["name"],
            "source": b["source"],
            "autorita": b["autorita"],
            "parent_basin": b["parent_basin"],
            "derived": bool(b["derived"]),
            "geometry": b["geom"],
        })

    out_gdf = gpd.GeoDataFrame(records, crs="EPSG:4326")
    out_metric = out_gdf.to_crs("EPSG:32632")
    out_metric["geometry"] = out_metric.geometry.simplify(180.0, preserve_topology=True)
    out_gdf = out_metric.to_crs("EPSG:4326")
    out_gdf.to_file(OUT_PATH, driver="GeoJSON")

    # Pulizia file temporanei GML
    for tmp in ("mase_bacini_pri_tmp.gml", "mase_bacini_sec_tmp.gml"):
        tp = CIV_DIR / tmp
        if tp.exists():
            tp.unlink()

    print(f"Salvato {OUT_PATH}: {len(out_gdf)} bacini ({', '.join(out_gdf['name'].tolist())})")


if __name__ == "__main__":
    main()
