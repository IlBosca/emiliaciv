"""Scarica e normalizza i confini poligonali ufficiali dei 17 Parchi Naturali dell'Emilia-Romagna:
- 2 Parchi Nazionali (Appennino Tosco-Emiliano, Foreste Casentinesi)
- 1 Parco Interregionale (Sasso Simone e Simoncello)
- 14 Parchi Naturali Regionali

Fonti:
1. Portale Ambiente / Geoportale Regione Emilia-Romagna (Shapefile CC-BY 4.0)
2. Fallback WFS EUAP MASE (Geoportale Nazionale)
3. Fallback Overpass API (OpenStreetMap protected_area) per eventuali parchi mancanti
"""

from __future__ import annotations

import json
import re
import unicodedata
import urllib.parse
import zipfile
from pathlib import Path

import geopandas as gpd
import pyogrio
import requests
from shapely.geometry import MultiPolygon, Polygon
from shapely.ops import polygonize, unary_union
from shapely.validation import make_valid

ROOT = Path(__file__).resolve().parent
CIV_DIR = ROOT / "data_raw" / "civ"
CIV_DIR.mkdir(parents=True, exist_ok=True)
OUT_GEOJSON = CIV_DIR / "er_17_parchi.geojson"

PARKS_META = [
    {
        "id": "pn_appennino",
        "name": "Parco Nazionale dell'Appennino Tosco-Emiliano",
        "shortName": "Appennino Tosco-Emiliano",
        "kind": "nazionale",
        "year": 2001,
        "ente": "Ente Parco Nazionale Appennino Tosco-Emiliano",
        "desc": "Dal Passo della Cisa alle foreste del Ventasso e al Monte Cusna, include la Pietra di Bismantova e le praterie d'alta quota tra Emilia e Toscana.",
        "patterns": ["appennino tosco", "tosco emiliano", "tosco-emiliano"],
    },
    {
        "id": "pn_casentinesi",
        "name": "Parco Nazionale delle Foreste Casentinesi, Monte Falterona e Campigna",
        "shortName": "Foreste Casentinesi",
        "kind": "nazionale",
        "year": 1993,
        "ente": "Ente Parco Nazionale Foreste Casentinesi",
        "desc": "Tra le foreste vetuste più integre d'Europa, custodisce la Riserva Integrale di Sasso Fratino (UNESCO) e i crinali romagnoli di Campigna e Ridracoli.",
        "patterns": ["casentinesi", "falterona", "campigna"],
    },
    {
        "id": "pi_sasso_simone",
        "name": "Parco Interregionale del Sasso Simone e Simoncello",
        "shortName": "Sasso Simone e Simoncello",
        "kind": "interregionale",
        "year": 1994,
        "ente": "Ente Parco Interregionale Sasso Simone e Simoncello",
        "desc": "Altopiani calcarei e cerrete nel Montefeltro tra Valmarecchia (RN) e Marche, dominati dalle spettacolari rupi tabulari del Sasso Simone.",
        "patterns": ["sasso simone", "simoncello"],
    },
    {
        "id": "pr_delta_po",
        "name": "Parco regionale del Delta del Po",
        "shortName": "Delta del Po",
        "kind": "regionale",
        "year": 1988,
        "ente": "Ente di Gestione per i Parchi e la Biodiversità — Delta del Po",
        "desc": "Il più grande parco regionale dell'Emilia-Romagna: valli salmastre di Comacchio, Bosco della Mesola, pinete costiere ravennati e saline di Cervia.",
        "patterns": ["delta del po"],
    },
    {
        "id": "pr_frignano",
        "name": "Parco regionale dell'Alto Appennino Modenese",
        "shortName": "Alto Appennino Modenese (Frignano)",
        "kind": "regionale",
        "year": 1988,
        "ente": "Ente di Gestione per i Parchi e la Biodiversità — Emilia Centrale",
        "desc": "Comprensorio del Monte Cimone e del Frignano: circhi glaciali, laghi appenninici (Santo, Baccio, Turchino) e faggete d'alta quota.",
        "patterns": ["alto appennino modenese", "frignano"],
    },
    {
        "id": "pr_cento_laghi",
        "name": "Parco regionale delle Valli del Cedra e del Parma",
        "shortName": "Cento Laghi (Valli Cedra e Parma)",
        "kind": "regionale",
        "year": 1995,
        "ente": "Ente di Gestione per i Parchi e la Biodiversità — Emilia Occidentale",
        "desc": "Noto come Parco dei Cento Laghi: laghi glaciali d'alta quota (Lago Santo Parmense, Lagdei), torbiere e crinale arenaceo nell'alta Val Parma e Val Cedra.",
        "patterns": ["cedra", "cento laghi", "valli del cedra"],
    },
    {
        "id": "pr_corno_scale",
        "name": "Parco regionale del Corno alle Scale",
        "shortName": "Corno alle Scale",
        "kind": "regionale",
        "year": 1988,
        "ente": "Ente di Gestione per i Parchi e la Biodiversità — Emilia Orientale",
        "desc": "Crinale bolognese fino a 1.945 m tra Dardagna e Lizzano in Belvedere: cascate, brughiere a mirtillo e spettacolari stratificazioni di arenaria.",
        "patterns": ["corno alle scale"],
    },
    {
        "id": "pr_vena_gesso",
        "name": "Parco regionale della Vena del Gesso Romagnola",
        "shortName": "Vena del Gesso Romagnola",
        "kind": "regionale",
        "year": 2005,
        "ente": "Ente di Gestione per i Parchi e la Biodiversità — Romagna",
        "desc": "Imponente dorsale gessosa lunga 25 km tra Imola e Brisighella: grotte carsiche, doline e falesie argentee, patrimonio naturale UNESCO.",
        "patterns": ["vena del gesso"],
    },
    {
        "id": "pr_gessi_bo",
        "name": "Parco regionale dei Gessi Bolognesi e Calanchi dell'Abbadessa",
        "shortName": "Gessi Bolognesi e Calanchi",
        "kind": "regionale",
        "year": 1988,
        "ente": "Ente di Gestione per i Parchi e la Biodiversità — Emilia Orientale",
        "desc": "Alle porte sud-est di Bologna tra San Lazzaro, Pianoro e Ozzano: doline, inghiottitoi, grotte (Spipola) e calanchi argillosi.",
        "patterns": ["gessi bolognesi", "abbadessa"],
    },
    {
        "id": "pr_suviana",
        "name": "Parco regionale dei Laghi di Suviana e Brasimone",
        "shortName": "Laghi di Suviana e Brasimone",
        "kind": "regionale",
        "year": 1995,
        "ente": "Ente di Gestione per i Parchi e la Biodiversità — Emilia Orientale",
        "desc": "Due grandi invasi idroelettrici degli anni '20-'30 incastonati tra faggete e castagneti dell'Appennino bolognese meridionale.",
        "patterns": ["suviana", "brasimone"],
    },
    {
        "id": "pr_monte_sole",
        "name": "Parco regionale storico di Monte Sole",
        "shortName": "Monte Sole",
        "kind": "regionale",
        "year": 1989,
        "ente": "Ente di Gestione per i Parchi e la Biodiversità — Emilia Orientale",
        "desc": "Tra i fiumi Reno e Setta (Marzabotto, Monzuno, Grizzana Morandi): tutela paesaggi collinari e i luoghi della memoria storica del 1944.",
        "patterns": ["monte sole"],
    },
    {
        "id": "pr_monteveglio",
        "name": "Parco regionale dell'Abbazia di Monteveglio",
        "shortName": "Abbazia di Monteveglio",
        "kind": "regionale",
        "year": 1995,
        "ente": "Ente di Gestione per i Parchi e la Biodiversità — Emilia Orientale",
        "desc": "Colline di Valsamoggia attorno all'antico borgo e all'abbazia millenaria, tra vigneti, boschetti di roverella e calanchi pliocenici.",
        "patterns": ["monteveglio"],
    },
    {
        "id": "pr_roccamalatina",
        "name": "Parco regionale dei Sassi di Roccamalatina",
        "shortName": "Sassi di Roccamalatina",
        "kind": "regionale",
        "year": 1988,
        "ente": "Ente di Gestione per i Parchi e la Biodiversità — Emilia Centrale",
        "desc": "Nella media valle del Panaro (Guiglia, Marano, Zocca): celebri guglie arenacee alte oltre 70 metri, castagneti secolari e borghi storici.",
        "patterns": ["roccamalatina"],
    },
    {
        "id": "pr_carrega",
        "name": "Parco naturale regionale dei Boschi di Carrega",
        "shortName": "Boschi di Carrega",
        "kind": "regionale",
        "year": 1982,
        "ente": "Ente di Gestione per i Parchi e la Biodiversità — Emilia Occidentale",
        "desc": "Istituito nel 1982, è il primo parco regionale dell'Emilia-Romagna: antiche foreste planiziali e tenuta ducale tra Sala Baganza e Collecchio.",
        "patterns": ["carrega"],
    },
    {
        "id": "pr_taro",
        "name": "Parco fluviale regionale del Taro",
        "shortName": "Parco fluviale del Taro",
        "kind": "regionale",
        "year": 1988,
        "ente": "Ente di Gestione per i Parchi e la Biodiversità — Emilia Occidentale",
        "desc": "Corridoio fluviale a canali intrecciati lungo il greto ciottoloso del fiume Taro tra Fornovo, Collecchio e Parma.",
        "patterns": ["parco.*taro", "fluviale del taro", "fiume taro"],
    },
    {
        "id": "pr_stirone",
        "name": "Parco fluviale regionale dello Stirone e del Piacenziano",
        "shortName": "Stirone e Piacenziano",
        "kind": "regionale",
        "year": 1988,
        "ente": "Ente di Gestione per i Parchi e la Biodiversità — Emilia Occidentale",
        "desc": "Lungo il torrente Stirone e i calanchi del Piacenziano tra PR e PC: celebri affioramenti fossiliferi marini di epoca pliocenica.",
        "patterns": ["stirone", "piacenziano"],
    },
    {
        "id": "pr_trebbia",
        "name": "Parco fluviale regionale del Trebbia",
        "shortName": "Parco fluviale del Trebbia",
        "kind": "regionale",
        "year": 2009,
        "ente": "Ente di Gestione per i Parchi e la Biodiversità — Emilia Occidentale",
        "desc": "Ampio corridoio fluviale di pianura del fiume Trebbia fino alla confluenza nel Po, tra Rivergaro, Gossolengo e Piacenza.",
        "patterns": ["trebbia"],
    },
]


def norm_txt(s: str) -> str:
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode("ascii")
    s = re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()
    return s


def match_park_id(raw_name: str, extra_kind: str = "") -> str | None:
    n = norm_txt(raw_name)
    ek = norm_txt(extra_kind)
    if not n:
        return None
    # Escludi esplicitamente riserve, paesaggi protetti e aree di riequilibrio non coincidenti
    if any(bad in n or bad in ek for bad in ["riserva", "paesaggio protetto", "riequilibrio", "sic ", "zsc ", "zps "]):
        # Eccezione solo se è esplicitamente il nome di uno dei 17 parchi
        if "parco" not in n:
            return None

    for meta in PARKS_META:
        for pat in meta["patterns"]:
            if re.search(pat, n):
                # Evita falsi positivi tra "Taro" e "Borgo Val di Taro" ecc.
                if meta["id"] == "pr_taro" and ("parco" not in n and "taro" != n):
                    continue
                if meta["id"] == "pr_trebbia" and "parco" not in n:
                    continue
                return meta["id"]
    return None


def to_polygonal(geom):
    if geom is None or geom.is_empty:
        return None
    g = make_valid(geom)
    if g.geom_type in ("Polygon", "MultiPolygon"):
        return g
    if g.geom_type == "GeometryCollection":
        polys = [p for p in g.geoms if p.geom_type in ("Polygon", "MultiPolygon") and not p.is_empty]
        if polys:
            return unary_union(polys)
    return None


def try_regione_er_shapefile() -> dict[str, object]:
    """Legge o scarica lo shapefile ufficiale Parchi e Riserve della Regione Emilia-Romagna."""
    print("1. Lettura shapefile ufficiale Regione Emilia-Romagna...")
    headers = {"User-Agent": "Mozilla/5.0 EmiliaCiv/2.0 (Educational Cartography)"}
    local_zip = CIV_DIR / "rer_parchi_riserve.zip"
    legacy_file = CIV_DIR / "rer_file"
    if legacy_file.exists() and not local_zip.exists():
        legacy_file.rename(local_zip)

    if not local_zip.exists() or local_zip.stat().st_size < 10_000:
        zurl = "https://ambiente.regione.emilia-romagna.it/it/parchi-natura2000/consultazione/dati/download/shape_parchi_riserve.zip/@@download/file"
        print(f"   Scaricamento {zurl}...")
        resp = requests.get(zurl, headers=headers, timeout=60)
        resp.raise_for_status()
        local_zip.write_bytes(resp.content)

    extract_dir = CIV_DIR / "rer_parchi_extracted"
    extract_dir.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(local_zip) as z:
        z.extractall(extract_dir)
        all_shps = [extract_dir / n for n in z.namelist() if n.lower().endswith(".shp")]
        limiti_shps = [p for p in all_shps if "limiti" in p.name.lower()]
        shp_files = limiti_shps if limiti_shps else all_shps

    matched_geoms: dict[str, list] = {}
    for shp_path in shp_files:
        gdf = pyogrio.read_dataframe(shp_path)
        if gdf.empty:
            continue
        if gdf.crs is not None:
            gdf = gdf.to_crs("EPSG:4326")
        cols_str = [c for c in gdf.columns if c != "geometry"]
        print(f"   Shapefile {shp_path.name}: {len(gdf)} record, colonne={cols_str}")
        name_cols = [c for c in cols_str if any(k in c.lower() for k in ["nome", "denom", "name", "parco", "area", "ap_nome", "etic"])]
        tipo_cols = [c for c in cols_str if any(k in c.lower() for k in ["tipo", "cat", "class", "ente", "zona"])]
        if not name_cols:
            name_cols = cols_str
        for _, row in gdf.iterrows():
            raw_n = " ".join(str(row[c]) for c in name_cols if row.get(c) is not None)
            raw_t = " ".join(str(row[c]) for c in tipo_cols if row.get(c) is not None)
            nt_t = norm_txt(raw_t)
            nt_n = norm_txt(raw_n)
            # Esclude le aree contigue / fasce di pre-parco esterne se presenti
            if "contigua" in nt_n or "contigua" in nt_t:
                continue
            pid = match_park_id(raw_n, raw_t)
            if pid:
                pg = to_polygonal(row.geometry)
                if pg is not None:
                    matched_geoms.setdefault(pid, []).append(pg)

    return {pid: unary_union(gs) for pid, gs in matched_geoms.items() if gs}


def try_mase_wfs(missing_ids: set[str]) -> dict[str, object]:
    """Interroga il WFS EUAP del MASE per eventuali parchi mancanti."""
    if not missing_ids:
        return {}
    print(f"2. Fallback WFS EUAP MASE per {len(missing_ids)} parchi mancanti...")
    matched_geoms: dict[str, list] = {}
    base = "http://wms.pcn.minambiente.it/ogc"
    try:
        cap = requests.get(
            base,
            params={"map": "/ms_ogc/wfs/EUAP.map", "service": "WFS", "version": "1.1.0", "request": "GetCapabilities"},
            timeout=25,
        )
        names = re.findall(r"<FeatureType>.*?<Name>([^<]+)</Name>", cap.text, flags=re.S)
        print(f"   WFS Capabilities status={cap.status_code}, layers={names[:5]}")
        for layer in names[:3]:
            gf = requests.get(
                base,
                params={
                    "map": "/ms_ogc/wfs/EUAP.map",
                    "service": "WFS",
                    "version": "1.1.0",
                    "request": "GetFeature",
                    "typeName": layer,
                    "outputFormat": "GML2",
                    "bbox": "9.0,43.7,12.9,45.2",
                },
                timeout=60,
            )
            if gf.status_code == 200 and len(gf.content) > 500:
                tmp_gml = CIV_DIR / "euap_wfs_tmp.gml"
                tmp_gml.write_bytes(gf.content)
                gdf = gpd.read_file(tmp_gml).to_crs("EPSG:4326")
                cols_str = [c for c in gdf.columns if c != "geometry"]
                for _, row in gdf.iterrows():
                    raw_n = " ".join(str(row[c]) for c in cols_str if row.get(c) is not None)
                    pid = match_park_id(raw_n)
                    if pid and pid in missing_ids:
                        pg = to_polygonal(row.geometry)
                        if pg is not None:
                            matched_geoms.setdefault(pid, []).append(pg)
    except Exception as e:
        print(f"   Fallback WFS EUAP non disponibile: {e}")
    return {pid: unary_union(gs) for pid, gs in matched_geoms.items() if gs}


def polygonize_osm_relation(rel: dict):
    """Ricostruisce Polygon/MultiPolygon dai membri outer/inner di una relazione Overpass out geom."""
    outers = []
    inners = []
    for m in rel.get("members", []):
        if m.get("type") != "way" or not m.get("geometry"):
            continue
        coords = [(pt["lon"], pt["lat"]) for pt in m["geometry"]]
        if len(coords) < 2:
            continue
        role = m.get("role", "outer")
        if role == "inner":
            inners.append(coords)
        else:
            outers.append(coords)

    outer_polys = list(polygonize(outers))
    if not outer_polys:
        return None
    outer_union = unary_union([make_valid(p) for p in outer_polys])
    if inners:
        inner_polys = list(polygonize(inners))
        if inner_polys:
            inner_union = unary_union([make_valid(p) for p in inner_polys])
            outer_union = make_valid(outer_union.difference(inner_union))
    return to_polygonal(outer_union)


def try_overpass(missing_ids: set[str]) -> dict[str, object]:
    """Fallback Overpass OSM per eventuali parchi mancanti dai portali italiani."""
    if not missing_ids:
        return {}
    print(f"3. Fallback Overpass API per {len(missing_ids)} parchi mancanti: {sorted(missing_ids)}")
    q = """
    [out:json][timeout:60];
    (
      relation["boundary"~"protected_area|national_park"]["name"~"Parco",i](43.65,9.15,45.18,12.80);
      way["boundary"~"protected_area|national_park"]["name"~"Parco",i](43.65,9.15,45.18,12.80);
    );
    out geom;
    """
    matched_geoms: dict[str, list] = {}
    try:
        r = requests.post(
            "https://overpass-api.de/api/interpreter",
            data={"data": q},
            headers={"User-Agent": "EmiliaCiv/2.0", "Accept": "application/json"},
            timeout=75,
        )
        r.raise_for_status()
        els = r.json().get("elements", [])
        print(f"   Overpass ha restituito {len(els)} elementi protected_area")
        for el in els:
            tags = el.get("tags", {})
            name = tags.get("name", "")
            pid = match_park_id(name, tags.get("protection_title", ""))
            if not pid or pid not in missing_ids:
                continue
            pg = None
            if el["type"] == "way" and len(el.get("geometry", [])) >= 4:
                coords = [(pt["lon"], pt["lat"]) for pt in el["geometry"]]
                if coords[0] != coords[-1]:
                    coords.append(coords[0])
                pg = to_polygonal(Polygon(coords))
            elif el["type"] == "relation":
                pg = polygonize_osm_relation(el)
            if pg is not None:
                matched_geoms.setdefault(pid, []).append(pg)
    except Exception as e:
        print(f"   Errore Overpass: {e}")

    return {pid: unary_union(gs) for pid, gs in matched_geoms.items() if gs}


def main() -> None:
    geoms_by_id = try_regione_er_shapefile()
    all_ids = {m["id"] for m in PARKS_META}
    missing = all_ids - set(geoms_by_id.keys())

    if missing:
        geoms_by_id.update(try_mase_wfs(missing))
        missing = all_ids - set(geoms_by_id.keys())

    if missing:
        geoms_by_id.update(try_overpass(missing))
        missing = all_ids - set(geoms_by_id.keys())

    print("\n--- Riepilogo copertura 17 Parchi ER ---")
    rows = []
    for meta in PARKS_META:
        pid = meta["id"]
        geom = geoms_by_id.get(pid)
        if geom is None or geom.is_empty:
            print(f"   [MANCANTE] {pid}: {meta['name']}")
            continue
        rows.append({
            "id": pid,
            "name": meta["name"],
            "shortName": meta["shortName"],
            "kind": meta["kind"],
            "year": meta["year"],
            "ente": meta["ente"],
            "desc": meta["desc"],
            "geometry": geom,
        })

    gdf_out = gpd.GeoDataFrame(rows, crs="EPSG:4326")
    # Calcola area in km2 (EPSG:32632) per verifica diagnostica
    areas_km2 = gdf_out.to_crs("EPSG:32632").geometry.area / 1e6
    for idx, row in gdf_out.iterrows():
        print(f"   [OK] {row['id']:16s} | {row['kind']:14s} | {areas_km2.loc[idx]:6.1f} km² | {row['shortName']}")

    gdf_out.to_file(OUT_GEOJSON, driver="GeoJSON")
    print(f"\nSalvato: {OUT_GEOJSON} ({len(gdf_out)}/{len(PARKS_META)} parchi)")
    if len(gdf_out) != len(PARKS_META):
        raise SystemExit(f"ATTENZIONE: trovati {len(gdf_out)} su {len(PARKS_META)} parchi! Mancano: {sorted(missing)}")


if __name__ == "__main__":
    main()
