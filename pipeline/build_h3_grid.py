"""
Genera le griglie esagonali Uber H3 (risoluzione 7 e 8) e i layer amministrativi
per l'Emilia-Romagna a partire dalle 60.171 sezioni di censimento ISTAT 2021
e dalle 130 variabili censuarie ufficiali (popolazione, fasce d'età, istruzione,
occupazione, cittadinanza, famiglie, abitazioni ed edifici).

Approccio metodologico:
1. Unisce poligoni censuari (R08_21_WGS84.shp, EPSG:32632) e indicatori ISTAT su SEZ21_ID.
2. Genera tutti gli esagoni H3 che intersecano il territorio regionale (con buffer di
   sicurezza sui margini prima della tassellazione per non perdere celle costiere o di confine).
3. Esegue interpolazione areale rigorosa nel sistema metrico EPSG:32632 (UTM 32N)
   sulle variabili estensive (conteggi), preservando il 100% dei totali regionali.
4. Calcola gli indicatori intensivi (età media, indice di vecchiaia, % laureati,
   % occupati, % stranieri, % case non occupate, % famiglie unipersonali) sui conteggi
   aggregati di ciascun esagono.
5. Esporta file JSON colonnari ultra-compatti in web/public/data/ per il rendering WebGL
   a 60 fps con Deck.gl (H3HexagonLayer) + MapLibre GL.
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import geopandas as gpd
import h3
import numpy as np
import pandas as pd
import pyogrio
import shapely
from shapely.geometry import Polygon

BASE_DIR = Path(__file__).resolve().parent
RAW_DIR = BASE_DIR / "data_raw"
OUT_WEB_DATA = BASE_DIR.parent / "web" / "public" / "data"

CRS_GEO = "EPSG:4326"
CRS_METRIC = "EPSG:32632"  # WGS84 / UTM zone 32N (nativo ISTAT)

# Punti centrali delle 16 classi quinquennali di età ISTAT (P14..P29)
AGE_COLS = [f"P{i}" for i in range(14, 30)]
AGE_MIDPOINTS = np.array(
    [2.5, 7.5, 12.5, 17.5, 22.5, 27.5, 32.5, 37.5, 42.5, 47.5, 52.5, 57.5, 62.5, 67.5, 72.5, 81.5],
    dtype=np.float64,
)

PROVINCE_NAMES_BY_UTS = {
    33: ("Piacenza", "PC"),
    34: ("Parma", "PR"),
    35: ("Reggio nell'Emilia", "RE"),
    36: ("Modena", "MO"),
    37: ("Bologna", "BO"),
    237: ("Bologna", "BO"),  # Città Metropolitana di Bologna in codifica ISTAT UTS
    38: ("Ferrara", "FE"),
    39: ("Ravenna", "RA"),
    40: ("Forlì-Cesena", "FC"),
    99: ("Rimini", "RN"),
}


def polygon_to_h3_candidates(geom_wgs84, res: int) -> list[str]:
    """Tassella un poligono/multipoligono WGS84 in indici H3 v4."""
    polys = list(geom_wgs84.geoms) if geom_wgs84.geom_type == "MultiPolygon" else [geom_wgs84]
    cells: set[str] = set()
    for poly in polys:
        if poly.is_empty:
            continue
        outer = [(lat, lon) for lon, lat in poly.exterior.coords]
        holes = [[(lat, lon) for lon, lat in ring.coords] for ring in poly.interiors]
        h3_poly = h3.LatLngPoly(outer, *holes)
        cells.update(h3.polygon_to_cells(h3_poly, res=res))
    return sorted(cells)


def build_h3_geodataframe(cells: list[str]) -> gpd.GeoDataFrame:
    """Costruisce rapidamente un GeoDataFrame di esagoni Shapely in EPSG:4326 -> EPSG:32632."""
    geoms = [
        Polygon([(lon, lat) for lat, lon in h3.cell_to_boundary(c)])
        for c in cells
    ]
    return gpd.GeoDataFrame({"h3": cells}, geometry=geoms, crs=CRS_GEO).to_crs(CRS_METRIC)


def load_enriched_sections() -> tuple[gpd.GeoDataFrame, gpd.GeoDataFrame, gpd.GeoDataFrame]:
    """Carica sezioni ISTAT, indicatori censuari, comuni e province dell'Emilia-Romagna."""
    shp_uri = f"zip://{(RAW_DIR / 'R08_21.zip').as_posix()}!SHP/R08_21_WGS84.shp"
    print("1. Lettura 60.171 sezioni di censimento ISTAT (R08_21_WGS84.shp)...")
    sez_gdf = pyogrio.read_dataframe(
        shp_uri,
        columns=["COD_UTS", "PRO_COM", "SEZ21_ID", "TIPO_LOC", "POP21", "FAM21", "ABI21", "EDI21"],
    )
    sez_gdf = sez_gdf[sez_gdf.geometry.notnull() & ~sez_gdf.geometry.is_empty].copy()
    sez_gdf["geometry"] = sez_gdf.geometry.make_valid()
    sez_gdf = sez_gdf.to_crs(CRS_METRIC)

    print("2. Lettura variabili censuarie ISTAT 2021 (R08_indicatori_2021_sezioni.xlsx)...")
    need_cols = (
        ["SEZ21_ID", "P1", "P83", "P89", "P90", "P101", "ST1", "PF1", "PF3", "A2", "A3", "A8", "E3"]
        + AGE_COLS
    )
    ind_df = pd.read_excel(
        RAW_DIR / "R08_indicatori_2021_sezioni.xlsx",
        engine="calamine",
    )[need_cols]

    for c in need_cols:
        if c != "SEZ21_ID":
            ind_df[c] = pd.to_numeric(ind_df[c], errors="coerce").fillna(0.0)

    # Calcoli per sezione prima dell'interpolazione areale (solo variabili estensive!)
    age_matrix = ind_df[AGE_COLS].to_numpy(dtype=np.float64)
    ind_df["age_sum"] = age_matrix @ AGE_MIDPOINTS
    ind_df["pop_0_14"] = ind_df["P14"] + ind_df["P15"] + ind_df["P16"]
    ind_df["pop_15_64"] = ind_df[[f"P{i}" for i in range(17, 27)]].sum(axis=1)
    ind_df["pop_65_plus"] = ind_df["P27"] + ind_df["P28"] + ind_df["P29"]
    ind_df["pop_75_plus"] = ind_df["P29"]

    keep_ind = [
        "SEZ21_ID",
        "P1",
        "age_sum",
        "pop_0_14",
        "pop_15_64",
        "pop_65_plus",
        "pop_75_plus",
        "P83",
        "P90",
        "P101",
        "ST1",
        "PF1",
        "PF3",
        "A2",
        "A3",
        "A8",
        "E3",
    ]
    merged = sez_gdf.merge(ind_df[keep_ind], on="SEZ21_ID", how="left")

    # Fallback coerente con i campi base dello shapefile per le sezioni disabitate o parziali
    merged["pop"] = merged["P1"].fillna(merged["POP21"]).fillna(0.0)
    merged["fam"] = merged["PF1"].fillna(merged["FAM21"]).fillna(0.0)
    merged["abi"] = merged["A8"].fillna(merged["ABI21"]).fillna(0.0)
    merged["edi"] = merged["E3"].fillna(merged["EDI21"]).fillna(0.0)

    ext_zero_cols = [
        "age_sum",
        "pop_0_14",
        "pop_15_64",
        "pop_65_plus",
        "pop_75_plus",
        "P83",
        "P90",
        "P101",
        "ST1",
        "PF3",
        "A2",
        "A3",
    ]
    for c in ext_zero_cols:
        merged[c] = merged[c].fillna(0.0)

    # Carica confini comunali e provinciali ISTAT
    com_uri = f"zip://{(RAW_DIR / 'Limiti2021_g.zip').as_posix()}!Limiti2021_g/Com2021_g/Com2021_g.shp"
    prov_uri = f"zip://{(RAW_DIR / 'Limiti2021_g.zip').as_posix()}!Limiti2021_g/ProvCM2021_g/ProvCM2021_g.shp"
    com_gdf = pyogrio.read_dataframe(com_uri)
    com_gdf = com_gdf[com_gdf["COD_REG"] == 8].to_crs(CRS_METRIC).copy()
    prov_gdf = pyogrio.read_dataframe(prov_uri)
    prov_gdf = prov_gdf[prov_gdf["COD_REG"] == 8].to_crs(CRS_METRIC).copy()

    return merged, com_gdf, prov_gdf


def interpolate_to_h3(
    sez_gdf: gpd.GeoDataFrame,
    reg_buffered_wgs84,
    com_lookup: list[dict],
    procom_to_idx: dict[int, int],
    res: int,
) -> dict:
    """Esegue interpolazione areale da sezioni ISTAT a griglia H3 alla risoluzione specificata."""
    t0 = time.perf_counter()
    print(f"\n--- Generazione griglia H3 risoluzione {res} ---")
    cand_cells = polygon_to_h3_candidates(reg_buffered_wgs84, res=res)
    print(f"   Celle H3 candidate (con buffer costiero/confine): {len(cand_cells):,}")

    hex_gdf = build_h3_geodataframe(cand_cells)
    hex_gdf["hex_area_m2"] = hex_gdf.geometry.area

    ext_cols = [
        "pop",
        "age_sum",
        "pop_0_14",
        "pop_15_64",
        "pop_65_plus",
        "pop_75_plus",
        "P83",
        "P90",
        "P101",
        "ST1",
        "fam",
        "PF3",
        "abi",
        "A3",
        "edi",
    ]

    src = sez_gdf[["PRO_COM", "COD_UTS", "geometry"] + ext_cols].copy()
    src["src_area_m2"] = src.geometry.area
    src = src[src["src_area_m2"] > 0].copy()

    print(f"   Calcolo intersezione geometrica esatta (overlay) su {len(src):,} sezioni...")
    inter = gpd.overlay(
        hex_gdf[["h3", "hex_area_m2", "geometry"]],
        src,
        how="intersection",
        keep_geom_type=False,
    )
    inter["inter_area_m2"] = inter.geometry.area
    inter = inter[inter["inter_area_m2"] > 1.0].copy()

    # Peso areale sul poligono sorgente: preserva il 100% dei conteggi regionali
    w = np.clip(inter["inter_area_m2"].to_numpy() / inter["src_area_m2"].to_numpy(), 0.0, 1.0)
    for c in ext_cols:
        inter[c] = inter[c].to_numpy() * w

    # Comune prevalente per superficie intersecata dentro ciascun esagono
    dom_com = (
        inter.groupby(["h3", "PRO_COM"], as_index=False)["inter_area_m2"]
        .sum()
        .sort_values("inter_area_m2", ascending=False)
        .drop_duplicates("h3")
        .set_index("h3")["PRO_COM"]
    )

    agg = inter.groupby("h3", as_index=False).agg(
        hex_area_m2=("hex_area_m2", "first"),
        land_area_m2=("inter_area_m2", "sum"),
        **{c: (c, "sum") for c in ext_cols},
    )

    # Scarta esagoni di mare aperto con meno del 3% di copertura terrestre e zero residenti
    agg["coverage"] = agg["land_area_m2"] / agg["hex_area_m2"]
    agg = agg[(agg["coverage"] >= 0.03) | (agg["pop"] >= 1.0)].copy()
    agg["pro_com"] = agg["h3"].map(dom_com).fillna(0).astype(int)
    agg["com_idx"] = agg["pro_com"].map(procom_to_idx).fillna(0).astype(int)

    # Calcolo indicatori intensivi (con soglia minima per evitare rumore statistico sui bordi)
    area_km2 = agg["land_area_m2"].clip(lower=agg["hex_area_m2"] * 0.15) / 1_000_000.0
    pop = agg["pop"].to_numpy()

    def safe_ratio(num: np.ndarray, den: np.ndarray, scale: float, min_den: float) -> list[float | None]:
        out: list[float | None] = []
        for n, d in zip(num, den):
            if d >= min_den and n >= 0:
                val = float(round((n / d) * scale, 1))
                out.append(val)
            else:
                out.append(None)
        return out

    dens_list = [round(float(p / a), 1) if p >= 0.5 else 0.0 for p, a in zip(pop, area_km2)]
    age_mean_list = safe_ratio(agg["age_sum"].to_numpy(), pop, 1.0, min_den=5.0)
    old_pct_list = safe_ratio(agg["pop_65_plus"].to_numpy(), pop, 100.0, min_den=5.0)
    young_pct_list = safe_ratio(agg["pop_0_14"].to_numpy(), pop, 100.0, min_den=5.0)
    aging_idx_list = safe_ratio(agg["pop_65_plus"].to_numpy(), agg["pop_0_14"].to_numpy(), 100.0, min_den=3.0)
    edu_pct_list = safe_ratio(agg["P90"].to_numpy(), agg["P83"].to_numpy(), 100.0, min_den=5.0)
    emp_pct_list = safe_ratio(agg["P101"].to_numpy(), agg["pop_15_64"].to_numpy(), 100.0, min_den=5.0)
    for_pct_list = safe_ratio(agg["ST1"].to_numpy(), pop, 100.0, min_den=5.0)
    vac_pct_list = safe_ratio(agg["A3"].to_numpy(), agg["abi"].to_numpy(), 100.0, min_den=3.0)
    sgl_pct_list = safe_ratio(agg["PF3"].to_numpy(), agg["fam"].to_numpy(), 100.0, min_den=3.0)

    # Schema colonnare/compatto per trasferimento rapido sul web
    fields = [
        "h",          # 0: H3 index string
        "c",          # 1: Indice comune in com_lookup
        "pop",        # 2: Popolazione residente
        "dens",       # 3: Densità ab/km²
        "age",        # 4: Età media (anni)
        "old",        # 5: % Anziani 65+
        "yng",        # 6: % Giovani 0-14
        "aging",      # 7: Indice di vecchiaia (65+ ogni 100 under-15)
        "edu",        # 8: % Laureati (titoli terziari su pop 9+)
        "emp",        # 9: Tasso occupazione 15-64 (%)
        "frn",        # 10: % Residenti stranieri
        "vac",        # 11: % Abitazioni non occupate / seconde case
        "sgl",        # 12: % Famiglie unipersonali
        "abi",        # 13: Abitazioni totali
        "edi",        # 14: Edifici residenziali
    ]

    rows = []
    for i, row in enumerate(agg.itertuples(index=False)):
        rows.append([
            row.h3,
            int(row.com_idx),
            round(float(row.pop), 1),
            dens_list[i],
            age_mean_list[i],
            old_pct_list[i],
            young_pct_list[i],
            aging_idx_list[i],
            edu_pct_list[i],
            emp_pct_list[i],
            for_pct_list[i],
            vac_pct_list[i],
            sgl_pct_list[i],
            int(round(row.abi)),
            int(round(row.edi)),
        ])

    elapsed = time.perf_counter() - t0
    print(
        f"   Completata res {res} in {elapsed:.1f}s -> {len(rows):,} esagoni | "
        f"Popolazione totale interpolata: {agg['pop'].sum():,.0f}"
    )

    return {
        "resolution": res,
        "count": len(rows),
        "totalPop": int(round(agg["pop"].sum())),
        "fields": fields,
        "comuni": com_lookup,
        "rows": rows,
    }


def export_admin_layers(
    sez_gdf: gpd.GeoDataFrame,
    com_gdf: gpd.GeoDataFrame,
    prov_gdf: gpd.GeoDataFrame,
) -> tuple[list[dict], dict[int, int], dict]:
    """Esporta GeoJSON leggeri per Comuni e Province e costruisce la tabella lookup dei 330 Comuni."""
    ext_cols = [
        "pop", "age_sum", "pop_0_14", "pop_15_64", "pop_65_plus",
        "P83", "P90", "P101", "ST1", "fam", "PF3", "abi", "A3", "edi",
    ]
    com_stats = sez_gdf.groupby("PRO_COM", as_index=False)[ext_cols].sum()

    com_merged = com_gdf.merge(com_stats, on="PRO_COM", how="left")
    com_merged["area_km2"] = com_merged.geometry.area / 1_000_000.0
    com_merged = com_merged.sort_values("COMUNE").reset_index(drop=True)

    # Semplificazione leggera per il web (45m) e conversione WGS84
    com_wgs = com_merged.copy()
    com_wgs["geometry"] = com_wgs.geometry.simplify(45.0, preserve_topology=True)
    com_wgs = com_wgs.to_crs(CRS_GEO)

    com_lookup: list[dict] = []
    procom_to_idx: dict[int, int] = {}
    geojson_features = []

    for idx, row in com_wgs.iterrows():
        pro_com = int(row["PRO_COM"])
        uts = int(row["COD_UTS"])
        prov_name, prov_sigla = PROVINCE_NAMES_BY_UTS.get(uts, ("Emilia-Romagna", "ER"))
        pop = float(row["pop"] or 0.0)
        area_km2 = max(float(row["area_km2"]), 0.01)
        cent = row.geometry.representative_point()
        minx, miny, maxx, maxy = row.geometry.bounds

        rec = {
            "id": idx,
            "code": f"{pro_com:06d}",
            "name": str(row["COMUNE"]),
            "prov": prov_name,
            "sigla": prov_sigla,
            "lon": round(float(cent.x), 5),
            "lat": round(float(cent.y), 5),
            "bbox": [round(minx, 4), round(miny, 4), round(maxx, 4), round(maxy, 4)],
            "pop": int(round(pop)),
            "area": round(area_km2, 2),
            "dens": round(pop / area_km2, 1),
            "age": round(float(row["age_sum"]) / pop, 1) if pop > 0 else 0.0,
            "old": round(float(row["pop_65_plus"]) / pop * 100.0, 1) if pop > 0 else 0.0,
            "yng": round(float(row["pop_0_14"]) / pop * 100.0, 1) if pop > 0 else 0.0,
            "edu": round(float(row["P90"]) / float(row["P83"]) * 100.0, 1) if float(row["P83"]) > 0 else 0.0,
            "emp": round(float(row["P101"]) / float(row["pop_15_64"]) * 100.0, 1) if float(row["pop_15_64"]) > 0 else 0.0,
            "frn": round(float(row["ST1"]) / pop * 100.0, 1) if pop > 0 else 0.0,
            "vac": round(float(row["A3"]) / float(row["abi"]) * 100.0, 1) if float(row["abi"]) > 0 else 0.0,
            "sgl": round(float(row["PF3"]) / float(row["fam"]) * 100.0, 1) if float(row["fam"]) > 0 else 0.0,
        }
        com_lookup.append(rec)
        procom_to_idx[pro_com] = idx

        geojson_features.append({
            "type": "Feature",
            "properties": {
                "id": idx,
                "code": rec["code"],
                "name": rec["name"],
                "sigla": rec["sigla"],
            },
            "geometry": json.loads(shapely.to_geojson(shapely.set_precision(row.geometry, 1e-5))),
        })

    (OUT_WEB_DATA / "er_comuni.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": geojson_features}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    prov_wgs = prov_gdf.copy()
    prov_wgs["geometry"] = prov_wgs.geometry.simplify(80.0, preserve_topology=True)
    prov_wgs = prov_wgs.to_crs(CRS_GEO)
    prov_features = []
    for _, row in prov_wgs.iterrows():
        uts = int(row["COD_UTS"])
        prov_name, prov_sigla = PROVINCE_NAMES_BY_UTS.get(uts, ("Emilia-Romagna", "ER"))
        cent = row.geometry.representative_point()
        prov_features.append({
            "type": "Feature",
            "properties": {
                "uts": uts,
                "name": prov_name,
                "sigla": prov_sigla,
                "lon": round(float(cent.x), 4),
                "lat": round(float(cent.y), 4),
            },
            "geometry": json.loads(shapely.to_geojson(shapely.set_precision(row.geometry, 1e-5))),
        })

    (OUT_WEB_DATA / "er_province.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": prov_features}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    # Riepilogo regionale
    tot = com_stats[ext_cols].sum()
    tot_pop = float(tot["pop"])
    tot_area = float(com_merged["area_km2"].sum())
    reg_summary = {
        "region": "Emilia-Romagna",
        "censusYear": 2021,
        "sectionsCount": int(len(sez_gdf)),
        "comuniCount": int(len(com_lookup)),
        "provincesCount": 9,
        "areaKm2": round(tot_area, 1),
        "pop": int(round(tot_pop)),
        "dens": round(tot_pop / tot_area, 1),
        "age": round(float(tot["age_sum"]) / tot_pop, 1),
        "old": round(float(tot["pop_65_plus"]) / tot_pop * 100.0, 1),
        "yng": round(float(tot["pop_0_14"]) / tot_pop * 100.0, 1),
        "aging": round(float(tot["pop_65_plus"]) / float(tot["pop_0_14"]) * 100.0, 1),
        "edu": round(float(tot["P90"]) / float(tot["P83"]) * 100.0, 1),
        "emp": round(float(tot["P101"]) / float(tot["pop_15_64"]) * 100.0, 1),
        "frn": round(float(tot["ST1"]) / tot_pop * 100.0, 1),
        "vac": round(float(tot["A3"]) / float(tot["abi"]) * 100.0, 1),
        "sgl": round(float(tot["PF3"]) / float(tot["fam"]) * 100.0, 1),
        "abi": int(round(tot["abi"])),
        "edi": int(round(tot["edi"])),
    }

    return com_lookup, procom_to_idx, reg_summary


def main() -> None:
    OUT_WEB_DATA.mkdir(parents=True, exist_ok=True)
    sez_gdf, com_gdf, prov_gdf = load_enriched_sections()

    print("3. Esportazione confini comunali (330) e provinciali (9) + statistiche...")
    com_lookup, procom_to_idx, reg_summary = export_admin_layers(sez_gdf, com_gdf, prov_gdf)

    # Poligono regionale con buffer di 2000m per catturare tutte le celle H3 di bordo anche a res 7
    reg_union_metric = prov_gdf.geometry.union_all().buffer(2000.0)
    reg_buffered_wgs84 = gpd.GeoSeries([reg_union_metric], crs=CRS_METRIC).to_crs(CRS_GEO).iloc[0]

    res7 = interpolate_to_h3(sez_gdf, reg_buffered_wgs84, com_lookup, procom_to_idx, res=7)
    res8 = interpolate_to_h3(sez_gdf, reg_buffered_wgs84, com_lookup, procom_to_idx, res=8)

    for res_obj, fname in [(res7, "er_h3_res7.json"), (res8, "er_h3_res8.json")]:
        out_path = OUT_WEB_DATA / fname
        out_path.write_text(
            json.dumps(res_obj, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
        print(f"   Salvato {fname}: {out_path.stat().st_size / (1024 * 1024):.2f} MB")

    reg_summary["res7Count"] = res7["count"]
    reg_summary["res8Count"] = res8["count"]
    (OUT_WEB_DATA / "er_summary.json").write_text(
        json.dumps(reg_summary, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print("\nPipeline completata con successo! Riepilogo regionale:")
    print(json.dumps(reg_summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
