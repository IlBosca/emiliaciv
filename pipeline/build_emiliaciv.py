"""
Pipeline completa EmiliaCiv (scala 10x rispetto a ItaliaCiv: ~2.410 esagoni flat-top in Emilia-Romagna).
Implementa fedelmente tutte le regole metodologiche dell'Almanacco di ItaliaCiv:
- Griglia esagonale regolare flat-top in EPSG:32632 con R = 1897.37 m (diametro ~3,8 km, area 9,353 km² = 1/10 di 93,53 km²).
- Terreno e biomi da Copernicus DEM GLO-90 + ESA WorldCover 2021 v200 + batimetria/coste/laghi Natural Earth.
- Popolazione 2025, età mediana, Over 65, Under 15 e crescita 2022-2025 da ISTAT POSAS (con distribuzione sub-comunale pesata sulle 60.171 sezioni di censimento ISTAT in Emilia-Romagna).
- Stranieri, Laureati e Disoccupazione dal Censimento Permanente ISTAT 2024.
- Reddito medio per contribuente da MEF IRPEF 2023.
- Quote occupati Agricoltura (A), Industria (B-F) e Servizi avanzati (K-N) da Censimento ISTAT.
- Sistemi Locali del Lavoro (SLL 2021) + 17 Specializzazioni ufficiali ISTAT (feb 2026) + PIL Eurostat NUTS3 ripartito per occupati + addetti ASIA 2024 per sezione Ateco + selezione dei 7 Distretti (QL >= 1.25).
- Reti vettoriali (strade, ferrovie, fiumi), Meraviglie UNESCO e Parchi Nazionali, Porti/Aeroporti e Centrali elettriche WRI.
"""

from __future__ import annotations

import json
import math
import time
import urllib.parse
import zipfile
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import pyogrio
import shapely
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import linemerge, nearest_points, substring

BASE_DIR = Path(__file__).resolve().parent
RAW_DIR = BASE_DIR / "data_raw"
CIV_DIR = RAW_DIR / "civ"
OUT_DIR = BASE_DIR.parent / "web" / "public" / "data"

CRS_GEO = "EPSG:4326"
CRS_METRIC = "EPSG:32632"

# Geometria esatta 10x rispetto agli esagoni da 12 km (R=6000m) di ItaliaCiv:
# R = 6000 / sqrt(10) = 1897.3666 m -> Area = (3*sqrt(3)/2)*R^2 = 9.35307 km²
HEX_R = 6000.0 / math.sqrt(10.0)
DX = 1.5 * HEX_R
DY = math.sqrt(3.0) * HEX_R

# Finestra metrica UTM 32N centrata sull'Emilia-Romagna + cornice strategica
E_MIN, E_MAX = 502_000.0, 820_000.0
N_MIN, N_MAX = 4_834_000.0, 5_014_000.0

SPEC_TITLES = {
    "A1": "Città del cibo",
    "A2": "Città della moda",
    "A3": "Città della scarpa",
    "A4": "Città del mobile",
    "A5": "Città degli orafi e degli occhiali",
    "A6": "Città delle macchine",
    "B1": "Città dei motori",
    "B2": "Città dell'acciaio",
    "B3": "Città della ceramica",
    "B4": "Città della chimica",
    "B5": "Città della carta",
    "B6": "Città portuale",
    "C1": "Metropoli dei servizi",
    "C2": "Città dei servizi",
    "C3": "Città di servizi",
    "C4": "Località turistica",
    "D1": "–",
}

UTS_TO_NUTS3 = {
    33: "ITH51",   # Piacenza
    34: "ITH52",   # Parma
    35: "ITH53",   # Reggio nell'Emilia
    36: "ITH54",   # Modena
    37: "ITH55",   # Bologna
    237: "ITH55",  # Città Metropolitana di Bologna
    38: "ITH56",   # Ferrara
    39: "ITH57",   # Ravenna
    40: "ITH58",   # Forlì-Cesena
    99: "ITH59",   # Rimini
}

ATECO_LABELS = {
    "B": "Estrazione di minerali",
    "C": "Attività manifatturiere",
    "D": "Fornitura energia elettrica e gas",
    "E": "Acqua, reti fognarie e rifiuti",
    "F": "Costruzioni",
    "G": "Commercio all'ingrosso e al dettaglio",
    "H": "Trasporto e magazzinaggio",
    "I": "Alloggio e ristorazione",
    "J": "Informazione e comunicazione",
    "K": "Attività finanziarie e assicurative",
    "L": "Attività immobiliari",
    "M": "Attività professionali, scientifiche e tecniche",
    "N": "Noleggio, agenzie di viaggio, servizi alle imprese",
    "P": "Istruzione (privata)",
    "Q": "Sanità e assistenza sociale (privata)",
    "R": "Attività artistiche, sportive e intrattenimento",
    "S": "Altre attività di servizi",
}

DISTRICT_DEFS = [
    {
        "id": "industrial",
        "name": "Zona industriale",
        "color": "#c46a2e",
        "sectors": ["B", "C"],
        "waterReq": False,
        "desc": "Attività manifatturiere ed estrazione di minerali (Ateco B, C)",
    },
    {
        "id": "campus",
        "name": "Campus",
        "color": "#4a7bd0",
        "sectors": ["J", "M"],
        "waterReq": False,
        "desc": "Informazione, software, ricerca e attività professionali/scientifiche (Ateco J, M)",
    },
    {
        "id": "harbor",
        "name": "Porto e logistica",
        "color": "#2f8fb0",
        "sectors": ["H"],
        "waterReq": True,
        "desc": "Trasporto, porti, interporti e logistica (Ateco H)",
    },
    {
        "id": "tourism",
        "name": "Distretto turistico",
        "color": "#d1557a",
        "sectors": ["I"],
        "waterReq": False,
        "desc": "Alloggio e ristorazione: alberghi, stabilimenti, ristoranti (Ateco I)",
    },
    {
        "id": "theater",
        "name": "Piazza dei teatri",
        "color": "#b05bb5",
        "sectors": ["R"],
        "waterReq": False,
        "desc": "Attività artistiche, culturali, sportive e di intrattenimento (Ateco R)",
    },
    {
        "id": "finance",
        "name": "Polo finanziario",
        "color": "#d4a72c",
        "sectors": ["K"],
        "waterReq": False,
        "desc": "Banche, assicurazioni e servizi finanziari (Ateco K)",
    },
    {
        "id": "utility",
        "name": "Acquedotto e centrale",
        "color": "#3aa0a0",
        "sectors": ["D", "E"],
        "waterReq": False,
        "desc": "Energia elettrica, gas, reti idriche e ciclo ambientale (Ateco D, E)",
    },
]

# Siti UNESCO ufficiali dell'Emilia-Romagna (Wikidata P757)
WONDERS_RAW = [
    {"id": "unesco_bo", "kind": "unesco", "name": "I Portici di Bologna", "year": 2021, "lon": 11.3426, "lat": 44.4949, "city": "Bologna"},
    {"id": "unesco_ra", "kind": "unesco", "name": "Monumenti paleocristiani di Ravenna", "year": 1996, "lon": 12.1966, "lat": 44.4204, "city": "Ravenna"},
    {"id": "unesco_mo", "kind": "unesco", "name": "Cattedrale, Torre Civica e Piazza Grande di Modena", "year": 1997, "lon": 10.9254, "lat": 44.6463, "city": "Modena"},
    {"id": "unesco_fe", "kind": "unesco", "name": "Ferrara, città del Rinascimento, e il suo Delta del Po", "year": 1995, "lon": 11.6198, "lat": 44.8381, "city": "Ferrara"},
    {"id": "unesco_gessi", "kind": "unesco", "name": "Carsismo nelle evaporiti e grotte dell'Appennino settentrionale", "year": 2023, "lon": 10.4125, "lat": 44.4214, "city": "Castelnovo ne' Monti / Vena del Gesso"},
]

BIOME_LABELS = {
    0: "Acque interne e valli",
    1: "Bosco e macchia (<500m)",
    2: "Bosco di latifoglie (500–1300m)",
    3: "Bosco di conifere (≥1300m)",
    4: "Arbusteto",
    5: "Prateria e pascoli montani",
    6: "Coltivi e seminativi",
    7: "Zona umida",
    8: "Urbano e costruito",
    9: "Roccia e calanchi",
    10: "Neve e ghiaccio",
}

# Porti (AdSP) e Aeroporti (Assaeroporti) dell'Emilia-Romagna
HUBS_RAW = [
    {"id": "port_ra", "kind": "port", "code": "RAV", "name": "Porto di Ravenna (AdSP Mare Adriatico Centro-Settentrionale)", "metric": "25,5M tonnellate merci", "lon": 12.2810, "lat": 44.4920},
    {"id": "air_blq", "kind": "airport", "code": "BLQ", "name": "Aeroporto Guglielmo Marconi di Bologna", "metric": "10,8M passeggeri/anno (#7 Italia)", "lon": 11.2887, "lat": 44.5354},
    {"id": "air_rmi", "kind": "airport", "code": "RMI", "name": "Aeroporto Federico Fellini di Rimini", "metric": "340K passeggeri/anno", "lon": 12.6117, "lat": 44.0203},
    {"id": "air_pmf", "kind": "airport", "code": "PMF", "name": "Aeroporto Giuseppe Verdi di Parma", "metric": "135K passeggeri/anno", "lon": 10.2964, "lat": 44.8245},
    {"id": "air_frl", "kind": "airport", "code": "FRL", "name": "Aeroporto Luigi Ridolfi di Forlì", "metric": "130K passeggeri/anno", "lon": 12.0697, "lat": 44.1947},
]

# Vette e valichi appenninici iconici dell'Emilia-Romagna per la Lente Orografica
PEAKS_RAW = [
    {"id": "pk_cimone", "name": "Monte Cimone", "kind": "peak", "elevM": 2165, "prov": "MO", "lon": 10.7014, "lat": 44.1939},
    {"id": "pk_cusna", "name": "Monte Cusna", "kind": "peak", "elevM": 2121, "prov": "RE", "lon": 10.3911, "lat": 44.2872},
    {"id": "pk_prado", "name": "Monte Prado", "kind": "peak", "elevM": 2054, "prov": "RE", "lon": 10.4050, "lat": 44.2494},
    {"id": "pk_succiso", "name": "Alpe di Succiso", "kind": "peak", "elevM": 2017, "prov": "RE/MS", "lon": 10.1972, "lat": 44.3311},
    {"id": "pk_corno", "name": "Corno alle Scale", "kind": "peak", "elevM": 1945, "prov": "BO", "lon": 10.8256, "lat": 44.1225},
    {"id": "pk_orsaro", "name": "Monte Orsaro", "kind": "peak", "elevM": 1831, "prov": "PR", "lon": 9.9978, "lat": 44.4167},
    {"id": "pk_maggiorasca", "name": "Monte Maggiorasca", "kind": "peak", "elevM": 1804, "prov": "PR/GE", "lon": 9.4864, "lat": 44.5444},
    {"id": "pk_falterona", "name": "Monte Falterona", "kind": "peak", "elevM": 1654, "prov": "FC/FI", "lon": 11.7072, "lat": 43.8772},
    {"id": "pk_fumaiolo", "name": "Monte Fumaiolo", "kind": "peak", "elevM": 1407, "prov": "FC", "lon": 12.0789, "lat": 43.7867},
    {"id": "pk_bismantova", "name": "Pietra di Bismantova", "kind": "peak", "elevM": 1047, "prov": "RE", "lon": 10.4150, "lat": 44.4186},
    {"id": "ps_abetone", "name": "Passo dell'Abetone", "kind": "pass", "elevM": 1388, "prov": "MO/PT", "lon": 10.6650, "lat": 44.1456},
    {"id": "ps_mandrioli", "name": "Passo dei Mandrioli", "kind": "pass", "elevM": 1173, "prov": "FC/AR", "lon": 11.8694, "lat": 43.8228},
    {"id": "ps_cisa", "name": "Passo della Cisa", "kind": "pass", "elevM": 1041, "prov": "PR/MS", "lon": 9.9278, "lat": 44.4694},
    {"id": "ps_muraglione", "name": "Passo del Muraglione", "kind": "pass", "elevM": 907, "prov": "FC/FI", "lon": 11.6561, "lat": 43.9306},
    {"id": "ps_futa", "name": "Passo della Futa", "kind": "pass", "elevM": 903, "prov": "BO/FI", "lon": 11.2756, "lat": 44.0956},
]


def utm_to_grid(e: float, n: float) -> tuple[float, float]:
    return (e - E_MIN) / HEX_R, (N_MAX - n) / HEX_R


def parse_posas(zip_path: Path) -> pd.DataFrame:
    """Estrae per ogni comune italiano: pop totale, età mediana esatta, <15, <18, 18-34, 35-64, 65+."""
    with zipfile.ZipFile(zip_path) as z:
        csv_name = [n for n in z.namelist() if n.endswith(".csv")][0]
        df = pd.read_csv(
            z.open(csv_name),
            sep=";",
            skiprows=1,
            dtype={"Codice comune": str, "Età": str},
            usecols=["Codice comune", "Età", "Totale"],
        )
    df = df[df["Codice comune"].notna()].copy()
    # Esclude la riga riepilogativa "999" (Totale) se presente
    df = df[~df["Età"].isin(["999", "Totale", "totale"])].copy()
    df["age_num"] = df["Età"].str.replace("100 e oltre", "100", regex=False)
    df["age_num"] = pd.to_numeric(df["age_num"], errors="coerce")
    df = df[df["age_num"].notna()].copy()
    df["age_num"] = df["age_num"].astype(int)
    df["Totale"] = pd.to_numeric(df["Totale"], errors="coerce").fillna(0.0)
    df["pro_com"] = pd.to_numeric(df["Codice comune"], errors="coerce").fillna(0).astype(int)
    df = df[df["pro_com"] > 0]

    piv = df.pivot_table(index="pro_com", columns="age_num", values="Totale", aggfunc="sum", fill_value=0.0)
    ages = np.array(piv.columns, dtype=np.float64)
    mat = piv.to_numpy(dtype=np.float64)
    tot = mat.sum(axis=1)

    # Età mediana interpolata sull'anno singolo
    cum = np.cumsum(mat, axis=1)
    half = tot * 0.5
    med = np.zeros(len(tot), dtype=np.float64)
    for i in range(len(tot)):
        if tot[i] <= 0:
            med[i] = 47.0
            continue
        idx = int(np.searchsorted(cum[i], half[i]))
        idx = min(idx, len(ages) - 1)
        prev_cum = cum[i, idx - 1] if idx > 0 else 0.0
        bin_cnt = mat[i, idx]
        frac = (half[i] - prev_cum) / bin_cnt if bin_cnt > 0 else 0.5
        med[i] = ages[idx] + np.clip(frac, 0.0, 1.0)

    u15 = mat[:, ages < 15].sum(axis=1)
    u18 = mat[:, ages < 18].sum(axis=1)
    a18_34 = mat[:, (ages >= 18) & (ages <= 34)].sum(axis=1)
    a35_64 = mat[:, (ages >= 35) & (ages <= 64)].sum(axis=1)
    o65 = mat[:, ages >= 65].sum(axis=1)

    return pd.DataFrame({
        "PRO_COM": piv.index.to_numpy(),
        "pop": tot,
        "median_age": med,
        "u15": u15,
        "u18": u18,
        "a18_34": a18_34,
        "a35_64": a35_64,
        "o65": o65,
    })


def load_municipal_indicators() -> pd.DataFrame:
    """Unisce POSAS 2025/2022, MEF IRPEF 2023, Occupati settori 2021 e Censimento 2024 su tutti i comuni italiani."""
    print("1. Elaborazione demografia ISTAT POSAS 2025 e 2022...")
    p25 = parse_posas(CIV_DIR / "POSAS_2025_it_Comuni.zip")
    p22 = parse_posas(CIV_DIR / "POSAS_2022_it_Comuni.zip")[["PRO_COM", "pop"]].rename(columns={"pop": "pop22"})
    df = p25.merge(p22, on="PRO_COM", how="left")
    df["growth"] = np.where(df["pop22"] > 0, (df["pop"] / df["pop22"]) - 1.0, 0.0)

    print("2. Elaborazione redditi IRPEF MEF 2023...")
    with zipfile.ZipFile(CIV_DIR / "MEF_IRPEF_2023.zip") as z:
        csv_name = [n for n in z.namelist() if n.lower().endswith(".csv")][0]
        mef = pd.read_csv(z.open(csv_name), sep=";", encoding="latin-1", low_memory=False)
    col_code = [c for c in mef.columns if "codice istat comune" in c.lower()][0]
    col_taxp = [c for c in mef.columns if "numero contribuenti" in c.lower()][0]
    col_inc_amt = [c for c in mef.columns if "reddito complessivo - ammontare" in c.lower()][0]

    def clean_num(s: pd.Series) -> pd.Series:
        return pd.to_numeric(
            s.astype(str).str.replace(".", "", regex=False).str.replace(",", ".", regex=False).str.strip(),
            errors="coerce",
        ).fillna(0.0)

    mef_clean = pd.DataFrame({
        "PRO_COM": pd.to_numeric(mef[col_code], errors="coerce").fillna(0).astype(int),
        "taxpayers": clean_num(mef[col_taxp]),
        "inc_total": clean_num(mef[col_inc_amt]),
    })
    mef_clean = mef_clean[mef_clean["PRO_COM"] > 0].groupby("PRO_COM", as_index=False).sum()
    df = df.merge(mef_clean, on="PRO_COM", how="left")
    df["taxpayers"] = df["taxpayers"].fillna(0.0)
    df["inc_total"] = df["inc_total"].fillna(0.0)
    df["income"] = np.where(df["taxpayers"] > 0, df["inc_total"] / df["taxpayers"], 24000.0)

    print("3. Elaborazione occupati per settore Ateco (Censimento ISTAT)...")
    emp = pd.read_csv(CIV_DIR / "ISTAT_EMPL_COM_2021.csv", dtype={"REF_AREA": str}, low_memory=False)
    emp["PRO_COM"] = pd.to_numeric(emp["REF_AREA"], errors="coerce").fillna(0).astype(int)
    emp = emp[emp["PRO_COM"] > 0]
    epiv = emp.pivot_table(index="PRO_COM", columns="BRANCH_ECON_ACT", values="OBS_VALUE", aggfunc="sum", fill_value=0.0)
    emp_df = pd.DataFrame({
        "PRO_COM": epiv.index.to_numpy(),
        "emp_tot": epiv["0010"].to_numpy() if "0010" in epiv else 0.0,
        "emp_agr": epiv["A"].to_numpy() if "A" in epiv else 0.0,
        "emp_ind": epiv["0011"].to_numpy() if "0011" in epiv else 0.0,
        "emp_trd": epiv["0026"].to_numpy() if "0026" in epiv else 0.0,
        "emp_inf": epiv["0091"].to_numpy() if "0091" in epiv else 0.0,
        "emp_adv": epiv["0092"].to_numpy() if "0092" in epiv else 0.0,
        "emp_pub": epiv["0093"].to_numpy() if "0093" in epiv else 0.0,
    })
    df = df.merge(emp_df, on="PRO_COM", how="left")
    for c in ["emp_tot", "emp_agr", "emp_ind", "emp_trd", "emp_inf", "emp_adv", "emp_pub"]:
        df[c] = df[c].fillna(0.0)

    print("4. Elaborazione disoccupazione, laureati e stranieri (Censimento ISTAT 2024)...")
    un = pd.read_csv(CIV_DIR / "ISTAT_UNEMP_2024.csv", low_memory=False)
    un["PRO_COM"] = pd.to_numeric(un["REF_AREA"], errors="coerce").fillna(0).astype(int)
    upiv = un.pivot_table(index="PRO_COM", columns="CUR_ACT_STAT", values="OBS_VALUE", aggfunc="sum", fill_value=0.0)
    un_df = pd.DataFrame({
        "PRO_COM": upiv.index.to_numpy(),
        "emp24": upiv[1].to_numpy() if 1 in upiv else 0.0,
        "unemp24": upiv[12].to_numpy() if 12 in upiv else 0.0,
        "lf24": upiv[22].to_numpy() if 22 in upiv else 0.0,
    })
    df = df.merge(un_df, on="PRO_COM", how="left")
    for c in ["emp24", "unemp24", "lf24"]:
        df[c] = df[c].fillna(0.0)

    ist = pd.read_csv(CIV_DIR / "ISTAT_ISTR_CIT_2024.csv", low_memory=False)
    ist["PRO_COM"] = pd.to_numeric(ist["REF_AREA"], errors="coerce").fillna(0).astype(int)
    tot_ist = ist[ist["CITIZENSHIP"] == "TOTAL"].pivot_table(
        index="PRO_COM", columns="EDU_ATTAIN", values="OBS_VALUE", aggfunc="sum", fill_value=0.0
    )
    frn_ist = (
        ist[(ist["CITIZENSHIP"] == "FRGAPO") & (ist["EDU_ATTAIN"] == "ALL")]
        .groupby("PRO_COM")["OBS_VALUE"]
        .sum()
    )
    ist_df = pd.DataFrame({
        "PRO_COM": tot_ist.index.to_numpy(),
        "pop9": tot_ist["ALL"].to_numpy() if "ALL" in tot_ist else 0.0,
        "deg_cnt": (tot_ist.get("BL", 0.0) + tot_ist.get("ML_RDD", 0.0)).to_numpy(),
        "dip_cnt": tot_ist.get("USE_IF", 0.0).to_numpy(),
        "med_cnt": tot_ist.get("LSE", 0.0).to_numpy(),
        "low_cnt": (tot_ist.get("PSE", 0.0) + tot_ist.get("NED", 0.0)).to_numpy(),
    })
    ist_df["frn9_cnt"] = ist_df["PRO_COM"].map(frn_ist).fillna(0.0)
    df = df.merge(ist_df, on="PRO_COM", how="left")
    for c in ["pop9", "deg_cnt", "dip_cnt", "med_cnt", "low_cnt", "frn9_cnt"]:
        df[c] = df[c].fillna(0.0)

    df["over65_share"] = np.where(df["pop"] > 0, df["o65"] / df["pop"], 0.24)
    df["under15_share"] = np.where(df["pop"] > 0, df["u15"] / df["pop"], 0.12)
    df["degrees_share"] = np.where(df["pop9"] > 0, df["deg_cnt"] / df["pop9"], 0.15)
    df["foreign_share"] = np.where(df["pop9"] > 0, df["frn9_cnt"] / df["pop9"], 0.10)
    df["unemp_rate"] = np.where(df["lf24"] > 0, df["unemp24"] / df["lf24"], 0.055)
    df["agri_share"] = np.where(df["emp_tot"] > 0, df["emp_agr"] / df["emp_tot"], 0.04)
    df["ind_share"] = np.where(df["emp_tot"] > 0, df["emp_ind"] / df["emp_tot"], 0.28)
    df["adv_share"] = np.where(df["emp_tot"] > 0, df["emp_adv"] / df["emp_tot"], 0.12)

    return df


def load_eurostat_nuts3_gdp() -> dict[str, float]:
    eg = json.loads((CIV_DIR / "EUROSTAT_GDP_NUTS3.json").read_text("utf-8"))
    g_idx = eg["dimension"]["geo"]["category"]["index"]
    t_idx = eg["dimension"]["time"]["category"]["index"]
    n_t = len(t_idx)
    vals = eg["value"]
    out: dict[str, float] = {}
    t23 = t_idx.get("2023")
    t22 = t_idx.get("2022")
    for code, gi in g_idx.items():
        if len(code) == 5 and code.startswith("IT"):
            v = vals.get(str(gi * n_t + t23)) if t23 is not None else None
            if v is None and t22 is not None:
                v = vals.get(str(gi * n_t + t22))
            if v is not None:
                out[code] = float(v)
    return out


def main() -> None:
    t0 = time.perf_counter()
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    mun_df = load_municipal_indicators()

    print("5. Caricamento confini amministrativi 2025 e SLL 2021...")
    lim_zip = f"zip://{(CIV_DIR / 'Limiti01012025_g.zip').as_posix()}"
    com_gdf = pyogrio.read_dataframe(f"{lim_zip}!Com01012025_g/Com01012025_g_WGS84.shp").to_crs(CRS_METRIC)
    prov_gdf = pyogrio.read_dataframe(f"{lim_zip}!ProvCM01012025_g/ProvCM01012025_g_WGS84.shp").to_crs(CRS_METRIC)
    reg_gdf = pyogrio.read_dataframe(f"{lim_zip}!Reg01012025_g/Reg01012025_g_WGS84.shp").to_crs(CRS_METRIC)
    sll_gdf = pyogrio.read_dataframe(f"zip://{(CIV_DIR / 'SLL_2021.zip').as_posix()}!SLL_2021.shp").to_crs(CRS_METRIC)

    # Assegna ogni comune italiano al suo SLL tramite il punto rappresentativo (regola esatta Almanacco!)
    rep_pts = gpd.GeoDataFrame(
        com_gdf[["PRO_COM", "COD_REG", "COD_UTS", "COMUNE"]].copy(),
        geometry=com_gdf.geometry.representative_point(),
        crs=CRS_METRIC,
    )
    sll_join = gpd.sjoin(rep_pts, sll_gdf[["C_SLL_N", "COD_SLL", "SLL_2021", "CREG_SLL", "geometry"]], how="left", predicate="within")
    sll_join = sll_join.drop_duplicates("PRO_COM")

    com_gdf = com_gdf.merge(
        sll_join[["PRO_COM", "C_SLL_N", "COD_SLL", "SLL_2021", "CREG_SLL"]],
        on="PRO_COM",
        how="left",
    )
    com_gdf["area_km2"] = com_gdf.geometry.area / 1_000_000.0
    com_gdf = com_gdf.merge(mun_df, on="PRO_COM", how="left")
    for num_col in mun_df.columns:
        if num_col != "PRO_COM":
            com_gdf[num_col] = com_gdf[num_col].fillna(0.0)

    # Ripartizione PIL provinciale Eurostat NUTS3 sui comuni in proporzione agli occupati residenti
    nuts3_gdp = load_eurostat_nuts3_gdp()
    # Per le province ER usiamo la mappa esatta UTS_TO_NUTS3; per il resto d'Italia stima coerente su reddito/occupati per i ranghi nazionali
    uts_emp = com_gdf.groupby("COD_UTS")["emp_tot"].sum().to_dict()
    gdp_com = []
    for row in com_gdf.itertuples(index=False):
        nuts = UTS_TO_NUTS3.get(int(row.COD_UTS))
        tot_e = uts_emp.get(row.COD_UTS, 0.0)
        if nuts and nuts in nuts3_gdp and tot_e > 0:
            gdp_com.append(nuts3_gdp[nuts] * (row.emp_tot / tot_e))
        else:
            # Stima di raccordo per i comuni extra-ER nei SLL interregionali o per la graduatoria nazionale
            gdp_com.append((row.inc_total / 1_000_000.0) * 1.95 if row.inc_total > 0 else row.pop * 0.034)
    com_gdf["gdp_mln"] = gdp_com

    print("6. Costruzione griglia esagonale flat-top 10x...")
    cols = int(math.floor((E_MAX - E_MIN) / DX)) + 1
    rows = int(math.floor((N_MAX - N_MIN) / DY)) + 1
    print(f"   Dimensioni tavola strategica: {cols} colonne x {rows} righe = {cols * rows:,} celle")

    # Costruzione poligoni e centri esagonali flat-top in EPSG:32632
    angles = [math.radians(60 * k) for k in range(6)]
    cos_a = [math.cos(a) for a in angles]
    sin_a = [math.sin(a) for a in angles]

    hex_records = []
    hex_polys = []
    hex_centers = []
    for r in range(rows):
        for c in range(cols):
            ce = E_MIN + c * DX
            cn = N_MAX - (r * DY + (0.5 * DY if (c % 2 == 1) else 0.0))
            pts = [(ce + HEX_R * cos_a[k], cn + HEX_R * sin_a[k]) for k in range(6)]
            hex_records.append((c, r, ce, cn))
            hex_polys.append(Polygon(pts))
            hex_centers.append(Point(ce, cn))

    hex_gdf = gpd.GeoDataFrame(
        hex_records,
        columns=["col", "row", "ce", "cn"],
        geometry=hex_polys,
        crs=CRS_METRIC,
    )
    hex_gdf["hid"] = np.arange(len(hex_gdf))

    centers_gdf = gpd.GeoDataFrame(
        {"hid": hex_gdf["hid"]},
        geometry=hex_centers,
        crs=CRS_METRIC,
    )

    # Paesi esteri (San Marino!) da Natural Earth
    bbox_metric = box(E_MIN - 5000, N_MIN - 5000, E_MAX + 5000, N_MAX + 5000)
    bbox_wgs = gpd.GeoSeries([bbox_metric], crs=CRS_METRIC).to_crs(CRS_GEO).iloc[0]
    ne_countries = pyogrio.read_dataframe(
        f"zip://{(CIV_DIR / 'ne_10m_countries.zip').as_posix()}",
        bbox=bbox_wgs.bounds,
    ).to_crs(CRS_METRIC)
    smr_gdf = ne_countries[ne_countries["ADM0_A3"] == "SMR"]

    # Join centro esagono -> Comune / Regione
    c_join = gpd.sjoin(
        centers_gdf,
        com_gdf[["PRO_COM", "COMUNE", "COD_REG", "COD_UTS", "C_SLL_N", "geometry"]],
        how="left",
        predicate="within",
    ).drop_duplicates("hid")

    reg_names = reg_gdf.set_index("COD_REG")["DEN_REG"].to_dict()
    c_join["reg_name"] = c_join["COD_REG"].map(reg_names)

    # Verifica San Marino per i centri non italiani
    if not smr_gdf.empty:
        smr_hits = set(
            gpd.sjoin(centers_gdf, smr_gdf[["geometry"]], how="inner", predicate="within")["hid"].tolist()
        )
    else:
        smr_hits = set()

    print("7. Campionamento Copernicus DEM e ESA WorldCover su ciascun esagono...")
    dem_npz = np.load(CIV_DIR / "copernicus_dem_er.npz")
    dem_arr = dem_npz["dem"].astype(np.float32)
    wc_npz = np.load(CIV_DIR / "esa_worldcover_er.npz")
    wc_arr = wc_npz["wc"]
    lon_min, lon_max = float(dem_npz["lon_min"]), float(dem_npz["lon_max"])
    lat_min, lat_max = float(dem_npz["lat_min"]), float(dem_npz["lat_max"])
    ras_h, ras_w = dem_arr.shape

    # Griglia di 25 punti interni per ciascun esagono (in WGS84) per campionare DEM e WorldCover con altissima precisione
    sample_offsets = [(0.0, 0.0)]
    for ring_r, n_pts in [(0.42 * HEX_R, 6), (0.78 * HEX_R, 12)]:
        for k in range(n_pts):
            ang = 2.0 * math.pi * k / n_pts
            sample_offsets.append((ring_r * math.cos(ang), ring_r * math.sin(ang)))
    n_samp = len(sample_offsets)

    ce_arr = hex_gdf["ce"].to_numpy()[:, None] + np.array([o[0] for o in sample_offsets])[None, :]
    cn_arr = hex_gdf["cn"].to_numpy()[:, None] + np.array([o[1] for o in sample_offsets])[None, :]

    from pyproj import Transformer
    tr_to_wgs = Transformer.from_crs(CRS_METRIC, CRS_GEO, always_xy=True)
    samp_lon, samp_lat = tr_to_wgs.transform(ce_arr.ravel(), cn_arr.ravel())
    samp_lon = samp_lon.reshape(len(hex_gdf), n_samp)
    samp_lat = samp_lat.reshape(len(hex_gdf), n_samp)

    rr = np.clip(((lat_max - samp_lat) / (lat_max - lat_min) * ras_h).astype(int), 0, ras_h - 1)
    cc = np.clip(((samp_lon - lon_min) / (lon_max - lon_min) * ras_w).astype(int), 0, ras_w - 1)

    dem_samples = dem_arr[rr, cc]
    wc_samples = wc_arr[rr, cc]

    elev_mean = dem_samples.mean(axis=1)
    elev_std = dem_samples.std(axis=1)
    elev_min = dem_samples.min(axis=1)
    elev_max = dem_samples.max(axis=1)

    # Batimetria Natural Earth (<200m vs >200m)
    bathy_gdf = pyogrio.read_dataframe(
        f"zip://{(CIV_DIR / 'ne_10m_bathymetry_K_200.zip').as_posix()}",
        bbox=bbox_wgs.bounds,
    ).to_crs(CRS_METRIC)
    deep_sea_hids = set(
        gpd.sjoin(centers_gdf, bathy_gdf[["geometry"]], how="inner", predicate="within")["hid"].tolist()
    )

    print("8. Distribuzione popolazione sub-comunale e nomi frazioni/quartieri (60.171 sezioni ISTAT)...")
    sez_uri = f"zip://{(RAW_DIR / 'R08_21.zip').as_posix()}!SHP/R08_21_WGS84.shp"
    sez_gdf = pyogrio.read_dataframe(
        sez_uri,
        columns=["PRO_COM", "TIPO_LOC", "LOC21_ID", "COM_ASC1", "COM_ASC2", "POP21"],
    ).to_crs(CRS_METRIC)
    sez_pts = gpd.GeoDataFrame(
        {
            "PRO_COM": pd.to_numeric(sez_gdf["PRO_COM"], errors="coerce").fillna(0).astype(int),
            "TIPO_LOC": pd.to_numeric(sez_gdf["TIPO_LOC"], errors="coerce").fillna(0).astype(int),
            "LOC21_ID": pd.to_numeric(sez_gdf["LOC21_ID"], errors="coerce").fillna(0).astype(int),
            "COM_ASC1": pd.to_numeric(sez_gdf["COM_ASC1"], errors="coerce").fillna(0).astype(int),
            "COM_ASC2": pd.to_numeric(sez_gdf["COM_ASC2"], errors="coerce").fillna(0).astype(int),
            "POP21": pd.to_numeric(sez_gdf["POP21"], errors="coerce").fillna(0.0),
        },
        geometry=sez_gdf.geometry.representative_point(),
        crs=CRS_METRIC,
    )

    with zipfile.ZipFile(RAW_DIR / "R08_21.zip") as rz:
        loc_df = pd.read_csv(rz.open("TAB/LOC_R08_21.csv"), sep="\t", encoding="utf-16")
        asc1_df = pd.read_csv(rz.open("TAB/ASC1_R08_21.csv"), sep="\t", encoding="utf-16")
        asc2_df = pd.read_csv(rz.open("TAB/ASC2_R08_21.csv"), sep="\t", encoding="utf-16")

    loc_lookup = {
        int(r.LOC21_ID): (int(r.TIPO_LOC), str(r.NOME).strip(), int(r.CENTRO_CL) if pd.notna(r.CENTRO_CL) else 0)
        for r in loc_df.itertuples(index=False)
        if pd.notna(r.LOC21_ID) and pd.notna(r.NOME)
    }
    asc1_lookup = {
        int(r.COM_ASC1): str(r.DEN_ASC1).strip()
        for r in asc1_df.itertuples(index=False)
        if pd.notna(r.COM_ASC1) and pd.notna(r.DEN_ASC1)
    }
    asc2_lookup = {
        int(r.COM_ASC2): str(r.DEN_ASC2).strip()
        for r in asc2_df.itertuples(index=False)
        if pd.notna(r.COM_ASC2) and pd.notna(r.DEN_ASC2)
    }

    er_hids = set(c_join[c_join["COD_REG"] == 8]["hid"].tolist())
    er_hex_gdf = hex_gdf[hex_gdf["hid"].isin(er_hids)][["hid", "geometry"]].copy()
    sez_in_hex = gpd.sjoin(sez_pts, er_hex_gdf, how="inner", predicate="within")
    hex_sez_pop = sez_in_hex.groupby("hid")["POP21"].sum().to_dict()

    # Assicura che ciascuno dei 330 comuni ER abbia almeno 1 esagono
    er_com_gdf = com_gdf[com_gdf["COD_REG"] == 8].copy().sort_values("COMUNE").reset_index(drop=True)
    procom_to_er_idx = {int(r.PRO_COM): idx for idx, r in er_com_gdf.iterrows()}

    # Mappa provincia ER (0..8)
    er_prov_gdf = prov_gdf[prov_gdf["COD_REG"] == 8].copy().sort_values("COD_UTS").reset_index(drop=True)
    uts_to_prov_idx = {int(r.COD_UTS): idx for idx, r in er_prov_gdf.iterrows()}

    # Calcola assegnazione esagoni -> Comune e promuovi i micro-comuni con 0 esagoni
    c_join_dict = c_join.set_index("hid").to_dict(orient="index")
    com_hex_map: dict[int, list[int]] = {}
    for hid in er_hids:
        pc = int(c_join_dict[hid]["PRO_COM"])
        com_hex_map.setdefault(pc, []).append(hid)

    rep_er = gpd.GeoDataFrame(
        {"PRO_COM": er_com_gdf["PRO_COM"]},
        geometry=er_com_gdf.geometry.representative_point(),
        crs=CRS_METRIC,
    )
    rep_er_join = gpd.sjoin(rep_er, er_hex_gdf, how="inner", predicate="within").drop_duplicates("PRO_COM")
    rep_com_hid = dict(zip(rep_er_join["PRO_COM"].astype(int), rep_er_join["hid"].astype(int)))

    promoted_hids: set[int] = set()
    for row in er_com_gdf.itertuples(index=False):
        pc = int(row.PRO_COM)
        if com_hex_map.get(pc):
            continue
        target_hid = rep_com_hid.get(pc)
        if target_hid is None:
            rep_pt = row.geometry.representative_point()
            target_hid = min(
                er_hids,
                key=lambda h: (hex_records[h][2] - rep_pt.x) ** 2 + (hex_records[h][3] - rep_pt.y) ** 2,
            )
        prev_pc = int(c_join_dict[target_hid]["PRO_COM"])
        if target_hid in promoted_hids or len(com_hex_map.get(prev_pc, [])) <= 1:
            # Cerca esagono vicino appartenente a un comune con almeno 2 esagoni
            hc, hr, hx, hy = hex_records[target_hid]
            cands = sorted(
                [h for h in er_hids if h not in promoted_hids and len(com_hex_map.get(int(c_join_dict[h]["PRO_COM"]), [])) >= 2],
                key=lambda h: (hex_records[h][2] - hx) ** 2 + (hex_records[h][3] - hy) ** 2,
            )
            if cands:
                target_hid = cands[0]
                prev_pc = int(c_join_dict[target_hid]["PRO_COM"])
        if target_hid in com_hex_map.get(prev_pc, []):
            com_hex_map[prev_pc].remove(target_hid)
        c_join_dict[target_hid]["PRO_COM"] = pc
        c_join_dict[target_hid]["COMUNE"] = row.COMUNE
        c_join_dict[target_hid]["COD_REG"] = 8
        c_join_dict[target_hid]["COD_UTS"] = int(row.COD_UTS)
        c_join_dict[target_hid]["C_SLL_N"] = row.C_SLL_N
        com_hex_map.setdefault(pc, []).append(target_hid)
        promoted_hids.add(target_hid)

    missing_com = [r.COMUNE for r in er_com_gdf.itertuples(index=False) if not com_hex_map.get(int(r.PRO_COM))]
    print(f"   Comuni ER con almeno 1 esagono: {330 - len(missing_com)}/330 (promossi {len(promoted_hids)} micro-comuni)")

    hex_pop25: dict[int, float] = {hid: 0.0 for hid in er_hids}
    for row in er_com_gdf.itertuples(index=False):
        pc = int(row.PRO_COM)
        p25_val = float(row.pop)
        hlist = com_hex_map.get(pc, [])
        if not hlist:
            continue
        w_sum = sum(hex_sez_pop.get(h, 0.0) for h in hlist)
        if w_sum > 10.0:
            for h in hlist:
                # 92% peso reale sezioni censuarie + 8% base areale uniforme per evitare zeri artificiali su espansioni recenti
                w = 0.92 * (hex_sez_pop.get(h, 0.0) / w_sum) + 0.08 * (1.0 / len(hlist))
                hex_pop25[h] += p25_val * w
        else:
            for h in hlist:
                hex_pop25[h] += p25_val / len(hlist)

    print("9. Elaborazione Sistemi Locali del Lavoro (SLL), ASIA 2024 e 7 Distretti (QL >= 1.25)...")
    spec_df = pd.read_excel(CIV_DIR / "Specializzazione_SLL_2021.xlsx", engine="calamine")
    spec_df["sll_int"] = pd.to_numeric(spec_df["SLL_2021"], errors="coerce").fillna(-1).astype(int)
    spec_map = {
        int(r.sll_int): str(r.Cod_gruppo).strip()
        for r in spec_df.itertuples(index=False)
        if r.sll_int > 0 and pd.notna(r.Cod_gruppo)
    }

    asia_df = pd.read_csv(CIV_DIR / "ISTAT_ASIA_SLL_2024.csv", low_memory=False)
    asia_df["sll_int"] = pd.to_numeric(
        asia_df["REF_AREA"].astype(str).str.replace("SLL_2021_", "", regex=False),
        errors="coerce",
    ).fillna(-1).astype(int)
    asia_sec = asia_df[asia_df["ECON_ACTIVITY_NACE_2007"].isin(list(ATECO_LABELS.keys()))].copy()
    asia_piv = asia_sec.pivot_table(
        index="sll_int", columns="ECON_ACTIVITY_NACE_2007", values="OBS_VALUE", aggfunc="sum", fill_value=0.0
    )
    nat_asia_by_sec = asia_piv.sum(axis=0).to_dict()
    nat_asia_tot = float(sum(nat_asia_by_sec.values()))

    # Aggrega metriche comunali per tutti i 515 SLL italiani (così otteniamo i VERI ranghi nazionali #Pop, #PIL, #PIL/ab, #Crescita!)
    sll_all = com_gdf.groupby("C_SLL_N", as_index=False).agg(
        pop=("pop", "sum"),
        pop22=("pop22", "sum"),
        gdp_mln=("gdp_mln", "sum"),
        area_km2=("area_km2", "sum"),
        taxpayers=("taxpayers", "sum"),
        inc_total=("inc_total", "sum"),
        emp_tot=("emp_tot", "sum"),
        emp_agr=("emp_agr", "sum"),
        emp_ind=("emp_ind", "sum"),
        emp_adv=("emp_adv", "sum"),
        emp24=("emp24", "sum"),
        unemp24=("unemp24", "sum"),
        lf24=("lf24", "sum"),
        pop9=("pop9", "sum"),
        deg_cnt=("deg_cnt", "sum"),
        dip_cnt=("dip_cnt", "sum"),
        med_cnt=("med_cnt", "sum"),
        low_cnt=("low_cnt", "sum"),
        frn9_cnt=("frn9_cnt", "sum"),
        u15=("u15", "sum"),
        u18=("u18", "sum"),
        a18_34=("a18_34", "sum"),
        a35_64=("a35_64", "sum"),
        o65=("o65", "sum"),
    )
    # Età mediana ponderata per SLL
    com_gdf["_age_w"] = com_gdf["median_age"] * com_gdf["pop"]
    sll_age_w = com_gdf.groupby("C_SLL_N")["_age_w"].sum().to_dict()
    sll_all["C_SLL_N"] = sll_all["C_SLL_N"].astype(int)
    sll_all["growth"] = np.where(sll_all["pop22"] > 0, (sll_all["pop"] / sll_all["pop22"]) - 1.0, 0.0)
    sll_all["gdp_cap"] = np.where(sll_all["pop"] > 0, (sll_all["gdp_mln"] * 1e6) / sll_all["pop"], 0.0)

    sll_all["nat_rank_pop"] = sll_all["pop"].rank(ascending=False, method="min").astype(int)
    sll_all["nat_rank_gdp"] = sll_all["gdp_mln"].rank(ascending=False, method="min").astype(int)
    sll_all["nat_rank_gdp_cap"] = sll_all["gdp_cap"].rank(ascending=False, method="min").astype(int)
    sll_all["nat_rank_growth"] = sll_all["growth"].rank(ascending=False, method="min").astype(int)

    # Quali SLL toccano l'Emilia-Romagna? Tutti quelli con almeno 1 comune in COD_REG == 8!
    er_sll_ids = sorted(
        com_gdf[com_gdf["COD_REG"] == 8]["C_SLL_N"].dropna().astype(int).unique().tolist()
    )
    sll_meta_map = sll_gdf.set_index("C_SLL_N").to_dict(orient="index")

    # Fiumi Natural Earth per testare il requisito geografico di "Porto e logistica" e per l'overlay fiumi
    rivers_gdf = pyogrio.read_dataframe(
        f"zip://{(CIV_DIR / 'ne_10m_rivers.zip').as_posix()}",
        bbox=bbox_wgs.bounds,
    ).to_crs(CRS_METRIC)
    river_hids = set(
        gpd.sjoin(hex_gdf[["hid", "geometry"]], rivers_gdf[["geometry"]], how="inner", predicate="intersects")["hid"].tolist()
    )

    # Classificazione preliminare Terra / Acqua / Nebbia + vicini per Costa e Hillshade
    grid_lookup = {(c, r): r * cols + c for r in range(rows) for c in range(cols)}

    def get_neighbors(c: int, r: int) -> list[int]:
        if c % 2 == 0:
            offs = [(+1, -1), (+1, 0), (0, +1), (-1, 0), (-1, -1), (0, -1)]
        else:
            offs = [(+1, 0), (+1, +1), (0, +1), (-1, +1), (-1, 0), (0, -1)]
        out = []
        for dc, dr in offs:
            nid = grid_lookup.get((c + dc, r + dr))
            if nid is not None:
                out.append(nid)
        return out

    is_land = np.zeros(len(hex_gdf), dtype=bool)
    for hid in range(len(hex_gdf)):
        info = c_join_dict.get(hid)
        if (info is not None and pd.notna(info.get("COD_REG"))) or (hid in smr_hits):
            is_land[hid] = True

    # Identifica esagoni d'acqua costieri (accanto a terra o batimetria < 200m)
    hex_kind = np.zeros(len(hex_gdf), dtype=int)  # 0=Mare aperto, 1=Costa, 2=Lago, 3=Nebbia, 4=Emilia-Romagna
    hex_biome = np.zeros(len(hex_gdf), dtype=int)
    hex_relief = np.zeros(len(hex_gdf), dtype=int)
    hex_dom_pct = np.zeros(len(hex_gdf), dtype=int)
    wc_for_share = np.zeros(len(hex_gdf), dtype=np.float32)
    wc_frm_share = np.zeros(len(hex_gdf), dtype=np.float32)
    wc_dev_share = np.zeros(len(hex_gdf), dtype=np.float32)

    for hid in range(len(hex_gdf)):
        c, r, _, _ = hex_records[hid]
        wcs = wc_samples[hid]
        water_frac = float(np.mean(wcs == 80))

        if not is_land[hid]:
            nbs = get_neighbors(c, r)
            adj_land = any(is_land[n] for n in nbs)
            hex_kind[hid] = 1 if (adj_land or (hid not in deep_sea_hids)) else 0
            hex_biome[hid] = 0
            hex_relief[hid] = 0
            elev_mean[hid] = 0.0
            continue

        info = c_join_dict.get(hid)
        in_er = bool(info is not None and info.get("COD_REG") == 8)

        # Se >= 50% dei campioni WorldCover su terra è acqua (es. Valli di Comacchio!) -> Lago/Laguna
        if water_frac >= 0.50:
            hex_kind[hid] = 4 if in_er else 3
            hex_biome[hid] = 0  # Acqua interna / Laguna
            hex_relief[hid] = 0
            hex_dom_pct[hid] = int(round(water_frac * 100))
            continue

        hex_kind[hid] = 4 if in_er else 3

        valid = wcs[(wcs != 0) & (wcs != 80)]
        if len(valid) == 0:
            valid = np.array([40], dtype=np.uint8)
        n_v = float(len(valid))

        s_tree = float(np.sum(valid == 10)) / n_v
        s_shrb = float(np.sum(valid == 20)) / n_v
        s_gras = float(np.sum((valid == 30) | (valid == 100))) / n_v
        s_farm = float(np.sum(valid == 40)) / n_v
        s_buil = float(np.sum(valid == 50)) / n_v
        s_bare = float(np.sum(valid == 60)) / n_v
        s_snow = float(np.sum(valid == 70)) / n_v
        s_wetl = float(np.sum((valid == 90) | (valid == 95))) / n_v

        wc_for_share[hid] = s_tree
        wc_frm_share[hid] = s_farm
        wc_dev_share[hid] = s_buil

        em = float(elev_mean[hid])
        es = float(elev_std[hid])
        ex = float(elev_max[hid])

        if s_buil >= 0.20:
            hex_biome[hid] = 8  # Urbano
            hex_dom_pct[hid] = int(round(s_buil * 100))
        else:
            groups = [
                (s_tree, "tree"),
                (s_shrb, "shrub"),
                (s_gras, "grass"),
                (s_farm, "farm"),
                (s_wetl, "wet"),
                (s_bare, "bare"),
                (s_snow, "snow"),
            ]
            top_share, top_name = max(groups, key=lambda x: x[0])
            hex_dom_pct[hid] = int(round(top_share * 100))
            if top_name == "tree":
                if em >= 1300.0:
                    hex_biome[hid] = 3  # Bosco di conifere
                elif em >= 500.0:
                    hex_biome[hid] = 2  # Bosco di latifoglie
                else:
                    hex_biome[hid] = 1  # Bosco e macchia
            elif top_name == "shrub":
                hex_biome[hid] = 4
            elif top_name == "grass":
                hex_biome[hid] = 5
            elif top_name == "farm":
                hex_biome[hid] = 6
            elif top_name == "wet":
                hex_biome[hid] = 7
            elif top_name == "bare":
                hex_biome[hid] = 9
            else:
                hex_biome[hid] = 10

        # Rilievo calibrato alla scala esagonale 3,8 km (Almanacco adattato 10x)
        if em >= 1700.0 or ex >= 1920.0:
            hex_relief[hid] = 3  # Vette appenniniche (Cimone, Cusna, Succiso, Corno alle Scale)
        elif es >= 120.0 or em >= 850.0:
            hex_relief[hid] = 2  # Montagne
        elif es >= 32.0 or em >= 220.0:
            hex_relief[hid] = 1  # Colline
        else:
            hex_relief[hid] = 0  # Pianura

    # Ombreggiatura direzionale Nord-Ovest (differenza quota NO vs SE)
    hex_shade = np.zeros(len(hex_gdf), dtype=np.float32)
    for hid in range(len(hex_gdf)):
        if hex_kind[hid] < 3:
            continue
        c, r, _, _ = hex_records[hid]
        nw_id = grid_lookup.get((c - 1, r - (1 if c % 2 == 0 else 0)))
        se_id = grid_lookup.get((c + 1, r + (0 if c % 2 == 0 else 1)))
        e_nw = elev_mean[nw_id] if nw_id is not None else elev_mean[hid]
        e_se = elev_mean[se_id] if se_id is not None else elev_mean[hid]
        hex_shade[hid] = float(np.clip((e_se - e_nw) / 260.0, -1.0, 1.0))

    # Costruzione elenco SLL dell'Emilia-Romagna + posizionamento capoluogo e distretti schematici
    sll_id_to_idx: dict[int, int] = {}
    sll_list: list[dict] = []

    # Pre-mappa esagoni per SLL
    sll_hexes_map: dict[int, list[int]] = {}
    for hid in er_hids:
        sll_c = c_join_dict[hid].get("C_SLL_N")
        if pd.notna(sll_c):
            sll_hexes_map.setdefault(int(sll_c), []).append(hid)

    sll_all_indexed = sll_all.set_index("C_SLL_N").to_dict(orient="index")

    # Ordina SLL per popolazione decrescente
    er_sll_ids_sorted = sorted(
        er_sll_ids,
        key=lambda sid: sll_all_indexed.get(sid, {}).get("pop", 0.0),
        reverse=True,
    )

    REG_ABBR = {
        1: "PIE", 2: "VDA", 3: "LOM", 4: "TAA", 5: "VEN", 6: "FVG",
        7: "LIG", 8: "EMR", 9: "TOS", 10: "UMB", 11: "MAR", 12: "LAZ",
    }

    for idx, sid in enumerate(er_sll_ids_sorted):
        sll_id_to_idx[sid] = idx
        meta = sll_meta_map.get(sid, {})
        st = sll_all_indexed.get(sid, {})
        raw_name = str(meta.get("SLL_2021", f"SLL {sid}")).title()
        # Normalizza capitalizzazione italiana (es. Reggio Nell'Emilia -> Reggio nell'Emilia, Borgo Val Di Taro -> Borgo Val di Taro)
        for small in [" Nell'", " D'", " Di ", " Del ", " Della ", " Delle ", " Dei ", " Ne' ", " Sul ", " In "]:
            raw_name = raw_name.replace(small, small.lower())

        sub_coms = com_gdf[com_gdf["C_SLL_N"] == sid]
        regs_touched = sorted(sub_coms["COD_REG"].dropna().astype(int).unique().tolist())
        lead_reg = int(str(meta.get("CREG_SLL", "08")))
        ordered_regs = [lead_reg] + [rg for rg in regs_touched if rg != lead_reg]
        reg_label = "–".join(REG_ABBR.get(rg, str(rg)) for rg in ordered_regs)

        # Trova il comune capoluogo del SLL (per nome corrispondente o popolazione massima in ER)
        er_sub = sub_coms[sub_coms["COD_REG"] == 8]
        target_pool = er_sub if not er_sub.empty else sub_coms
        exact_match = target_pool[target_pool["COMUNE"].str.lower() == raw_name.lower()]
        hq_com = exact_match.iloc[0] if not exact_match.empty else target_pool.sort_values("pop", ascending=False).iloc[0]
        hq_pt = hq_com.geometry.representative_point()

        # Esagono più vicino al punto rappresentativo del comune capoluogo
        s_hids = sll_hexes_map.get(sid, list(er_hids))
        best_hid = min(
            s_hids,
            key=lambda h: (hex_records[h][2] - hq_pt.x) ** 2 + (hex_records[h][3] - hq_pt.y) ** 2,
        )
        hq_col, hq_row, _, _ = hex_records[best_hid]

        # Addetti ASIA 2024 per settore e calcolo esatto dei Distretti (QL >= 1.25)
        sec_row = asia_piv.loc[sid].to_dict() if sid in asia_piv.index else {}
        sll_asia_tot = float(sum(sec_row.values()))
        sectors_out = []
        for scode, slabel in ATECO_LABELS.items():
            jobs = float(sec_row.get(scode, 0.0))
            sh = jobs / sll_asia_tot if sll_asia_tot > 0 else 0.0
            nat_sh = float(nat_asia_by_sec.get(scode, 0.0)) / nat_asia_tot if nat_asia_tot > 0 else 0.0
            lq = (sh / nat_sh) if nat_sh > 0 else 0.0
            sectors_out.append({
                "code": scode,
                "name": slabel,
                "jobs": int(round(jobs)),
                "share": round(sh, 4),
                "lq": round(lq, 2),
            })

        # Verifica vicinanza ad acqua/fiumi per Porto e logistica
        has_water_access = any(
            (hex_biome[h] == 0)
            or (h in river_hids)
            or any(hex_kind[nb] in (0, 1, 2) for nb in get_neighbors(hex_records[h][0], hex_records[h][1]))
            for h in s_hids
        )

        cand_districts = []
        for ddef in DISTRICT_DEFS:
            if ddef["waterReq"] and not has_water_access:
                continue
            d_jobs = sum(float(sec_row.get(sc, 0.0)) for sc in ddef["sectors"])
            d_nat_jobs = sum(float(nat_asia_by_sec.get(sc, 0.0)) for sc in ddef["sectors"])
            d_sh = d_jobs / sll_asia_tot if sll_asia_tot > 0 else 0.0
            d_nat_sh = d_nat_jobs / nat_asia_tot if nat_asia_tot > 0 else 0.0
            d_lq = (d_sh / d_nat_sh) if d_nat_sh > 0 else 0.0
            if d_lq >= 1.25 and (d_jobs >= 1000.0 or d_sh >= 0.01):
                excess = d_jobs - (d_jobs / d_lq)
                cand_districts.append({
                    "id": ddef["id"],
                    "name": ddef["name"],
                    "color": ddef["color"],
                    "desc": ddef["desc"],
                    "jobs": int(round(d_jobs)),
                    "share": round(d_sh, 4),
                    "lq": round(d_lq, 2),
                    "excess": int(round(excess)),
                })
        cand_districts.sort(key=lambda d: d["excess"], reverse=True)
        chosen_districts = cand_districts[:5]

        # Posizionamento schematico dei distretti sugli esagoni del SLL attorno al capoluogo (senza sovrapporsi al centro)
        ring_candidates = [
            h for h in s_hids
            if h != best_hid and 1.2 <= math.hypot(hex_records[h][0] - hq_col, hex_records[h][1] - hq_row) <= 5.5
        ]
        ring_candidates.sort(key=lambda h: math.hypot(hex_records[h][0] - hq_col, hex_records[h][1] - hq_row))
        used_dh: set[int] = set()
        for di, dist_obj in enumerate(chosen_districts):
            picked = None
            for ch in ring_candidates:
                if ch not in used_dh and all(
                    math.hypot(hex_records[ch][0] - hex_records[u][0], hex_records[ch][1] - hex_records[u][1]) >= 1.6
                    for u in used_dh
                ):
                    picked = ch
                    break
            if picked is None and s_hids:
                picked = s_hids[min(di, len(s_hids) - 1)]
            if picked is not None:
                used_dh.add(picked)
                dist_obj["col"] = hex_records[picked][0]
                dist_obj["row"] = hex_records[picked][1]
            else:
                dist_obj["col"] = hq_col
                dist_obj["row"] = hq_row

        pop_v = float(st.get("pop", 1.0))
        pop9_v = max(float(st.get("pop9", 1.0)), 1.0)
        spec_code = spec_map.get(sid, "D1")
        prod_jobs = sum(float(sec_row.get(sc, 0.0)) for sc in ["B", "C", "D", "E", "F"])
        sci_jobs = sum(float(sec_row.get(sc, 0.0)) for sc in ["J", "M"])
        cul_jobs = float(sec_row.get("R", 0.0))

        er_com_ids = [
            procom_to_er_idx[int(pc)]
            for pc in er_sub.sort_values("pop", ascending=False)["PRO_COM"].tolist()
            if int(pc) in procom_to_er_idx
        ]

        sll_list.append({
            "idx": idx,
            "id": sid,
            "code": f"{sid:04d}",
            "name": raw_name,
            "regLabel": reg_label,
            "isERLead": lead_reg == 8,
            "hqCol": int(hq_col),
            "hqRow": int(hq_row),
            "specCode": spec_code,
            "specTitle": SPEC_TITLES.get(spec_code, "–"),
            "hexCount": len(s_hids),
            "areaKm2": round(float(st.get("area_km2", 0.0)), 1),
            "pop": int(round(pop_v)),
            "erPop": int(round(float(er_sub["pop"].sum()))),
            "erComuniCount": int(len(er_sub)),
            "totalComuniCount": int(len(sub_coms)),
            "growth": round(float(st.get("growth", 0.0)), 4),
            "gdpMln": round(float(st.get("gdp_mln", 0.0)), 1),
            "gdpPerCap": int(round(float(st.get("gdp_cap", 0.0)))),
            "income": int(round(float(st.get("inc_total", 0.0)) / max(float(st.get("taxpayers", 1.0)), 1.0))),
            "medianAge": round(float(sll_age_w.get(sid, 47.0 * pop_v)) / max(pop_v, 1.0), 1),
            "degrees": round(float(st.get("deg_cnt", 0.0)) / pop9_v, 4),
            "foreign": round(float(st.get("frn9_cnt", 0.0)) / pop9_v, 4),
            "unemp": round(float(st.get("unemp24", 0.0)) / max(float(st.get("lf24", 1.0)), 1.0), 4),
            "over65": round(float(st.get("o65", 0.0)) / max(pop_v, 1.0), 4),
            "under15": round(float(st.get("u15", 0.0)) / max(pop_v, 1.0), 4),
            "yields": {
                "food": int(round(float(st.get("emp_agr", 0.0)))),
                "prod": int(round(prod_jobs)),
                "gold": round(float(st.get("gdp_mln", 0.0)), 1),
                "sci": int(round(sci_jobs)),
                "cul": int(round(cul_jobs)),
            },
            "ranksNat": {
                "pop": int(st.get("nat_rank_pop", 99)),
                "gdp": int(st.get("nat_rank_gdp", 99)),
                "gdpCap": int(st.get("nat_rank_gdp_cap", 99)),
                "growth": int(st.get("nat_rank_growth", 99)),
            },
            "pictograms": {
                "gen": [
                    round(float(st.get("u18", 0.0)) / max(pop_v, 1.0), 3),
                    round(float(st.get("a18_34", 0.0)) / max(pop_v, 1.0), 3),
                    round(float(st.get("a35_64", 0.0)) / max(pop_v, 1.0), 3),
                    round(float(st.get("o65", 0.0)) / max(pop_v, 1.0), 3),
                ],
                "edu": [
                    round(float(st.get("low_cnt", 0.0)) / pop9_v, 3),
                    round(float(st.get("med_cnt", 0.0)) / pop9_v, 3),
                    round(float(st.get("dip_cnt", 0.0)) / pop9_v, 3),
                    round(float(st.get("deg_cnt", 0.0)) / pop9_v, 3),
                ],
            },
            "asiaTotal": int(round(sll_asia_tot)),
            "sectors": sectors_out,
            "districts": chosen_districts,
            "comuniIds": er_com_ids,
        })

    # Aggiunge ranghi regionali (1..31 solo sui SLL a guida ER) e i 5 SLL ER più simili per popolazione ("Confronta")
    er_lead_slls_rank = [x for x in sll_list if x["isERLead"]]
    sll_reg_pop = {x["idx"]: r for r, x in enumerate(sorted(er_lead_slls_rank, key=lambda s: s["pop"], reverse=True), 1)}
    sll_reg_gdp = {x["idx"]: r for r, x in enumerate(sorted(er_lead_slls_rank, key=lambda s: s["gdpMln"], reverse=True), 1)}
    sll_reg_gcap = {x["idx"]: r for r, x in enumerate(sorted(er_lead_slls_rank, key=lambda s: s["gdpPerCap"], reverse=True), 1)}
    sll_reg_grw = {x["idx"]: r for r, x in enumerate(sorted(er_lead_slls_rank, key=lambda s: s["growth"], reverse=True), 1)}

    for s in sll_list:
        if s["isERLead"]:
            s["ranksReg"] = {
                "pop": sll_reg_pop[s["idx"]],
                "gdp": sll_reg_gdp[s["idx"]],
                "gdpCap": sll_reg_gcap[s["idx"]],
                "growth": sll_reg_grw[s["idx"]],
            }
        else:
            s["ranksReg"] = None
        peers = sorted(
            [o for o in er_lead_slls_rank if o["idx"] != s["idx"]],
            key=lambda o: abs(o["pop"] - s["pop"]),
        )[:5]
        s["peers"] = [p["idx"] for p in peers]

    print("10. Assemblaggio tabella dei 330 Comuni (con pittogrammi, ranghi regionali e araldica) e 9 Province...")
    heraldry_path = CIV_DIR / "er_heraldry.json"
    heraldry_map = json.loads(heraldry_path.read_text("utf-8")) if heraldry_path.exists() else {}

    comuni_out = []
    com_stats_by_pc = er_com_gdf.set_index("PRO_COM").to_dict(orient="index")
    prov_sigla_by_uts = er_prov_gdf.set_index("COD_UTS")["SIGLA"].to_dict()

    for idx, row in er_com_gdf.iterrows():
        pc = int(row["PRO_COM"])
        code_str = f"{pc:06d}"
        rep = row.geometry.representative_point()
        gx, gy = utm_to_grid(rep.x, rep.y)
        sid = int(row["C_SLL_N"]) if pd.notna(row["C_SLL_N"]) else -1
        uts = int(row["COD_UTS"])

        cpop = max(float(row["pop"]), 1.0)
        cpop9 = max(float(row["pop9"]), 1.0)
        cemp = max(float(row["emp_tot"]), 1.0)
        her = heraldry_map.get(code_str, {})
        coat_path = her.get("localCoat")
        if coat_path:
            local_file = OUT_DIR.parent / coat_path.lstrip("./")
            if not local_file.exists():
                coat_path = None
        wiki_title = her.get("wikiTitle")
        wiki_url = (
            f"https://it.wikipedia.org/wiki/{urllib.parse.quote(str(wiki_title).replace(' ', '_'), safe=':/()\'')}"
            if wiki_title
            else None
        )

        comuni_out.append({
            "idx": idx,
            "code": code_str,
            "name": str(row["COMUNE"]),
            "provIdx": uts_to_prov_idx.get(uts, 0),
            "sigla": str(prov_sigla_by_uts.get(uts, "ER")),
            "sllIdx": sll_id_to_idx.get(sid, 0),
            "gx": round(gx, 2),
            "gy": round(gy, 2),
            "areaKm2": round(float(row["area_km2"]), 2),
            "hexCount": len(com_hex_map.get(pc, [])),
            "pop": int(round(float(row["pop"]))),
            "density": round(float(row["pop"]) / max(float(row["area_km2"]), 0.1), 1),
            "age": round(float(row["median_age"]), 1),
            "over65": round(float(row["over65_share"]), 4),
            "under15": round(float(row["under15_share"]), 4),
            "growth": round(float(row["growth"]), 4),
            "foreign": round(float(row["foreign_share"]), 4),
            "income": int(round(float(row["income"]))),
            "degrees": round(float(row["degrees_share"]), 4),
            "agri": round(float(row["agri_share"]), 4),
            "ind": round(float(row["ind_share"]), 4),
            "adv": round(float(row["adv_share"]), 4),
            "unemp": round(float(row["unemp_rate"]), 4),
            "gdpMln": round(float(row["gdp_mln"]), 1),
            "empTot": int(round(float(row["emp_tot"]))),
            "coatUrl": coat_path or her.get("coat"),
            "flagUrl": her.get("flag"),
            "wikiUrl": wiki_url,
            "pictograms": {
                "gen": [
                    round(float(row["u18"]) / cpop, 3),
                    round(float(row["a18_34"]) / cpop, 3),
                    round(float(row["a35_64"]) / cpop, 3),
                    round(float(row["o65"]) / cpop, 3),
                ],
                "edu": [
                    round(float(row["low_cnt"]) / cpop9, 3),
                    round(float(row["med_cnt"]) / cpop9, 3),
                    round(float(row["dip_cnt"]) / cpop9, 3),
                    round(float(row["deg_cnt"]) / cpop9, 3),
                ],
                "work": [
                    round(float(row["emp_agr"]) / cemp, 3),
                    round(float(row["emp_ind"]) / cemp, 3),
                    round(float(row["emp_trd"]) / cemp, 3),
                    round((float(row["emp_inf"]) + float(row["emp_adv"])) / cemp, 3),
                    round(float(row["emp_pub"]) / cemp, 3),
                ],
            },
        })

    # Ranghi regionali su tutti i 330 Comuni + 5 Comuni simili ("Confronta")
    c_reg_pop = {x["idx"]: r for r, x in enumerate(sorted(comuni_out, key=lambda c: c["pop"], reverse=True), 1)}
    c_reg_inc = {x["idx"]: r for r, x in enumerate(sorted(comuni_out, key=lambda c: c["income"], reverse=True), 1)}
    c_reg_deg = {x["idx"]: r for r, x in enumerate(sorted(comuni_out, key=lambda c: c["degrees"], reverse=True), 1)}
    c_reg_grw = {x["idx"]: r for r, x in enumerate(sorted(comuni_out, key=lambda c: c["growth"], reverse=True), 1)}

    for c_obj in comuni_out:
        c_obj["ranksReg"] = {
            "pop": c_reg_pop[c_obj["idx"]],
            "income": c_reg_inc[c_obj["idx"]],
            "degrees": c_reg_deg[c_obj["idx"]],
            "growth": c_reg_grw[c_obj["idx"]],
        }
        c_peers = sorted(
            [o for o in comuni_out if o["idx"] != c_obj["idx"]],
            key=lambda o: abs(o["pop"] - c_obj["pop"]),
        )[:5]
        c_obj["peers"] = [p["idx"] for p in c_peers]

    provinces_out = []
    for pidx, prow in er_prov_gdf.iterrows():
        uts = int(prow.COD_UTS)
        sub = er_com_gdf[er_com_gdf["COD_UTS"] == uts]
        ppop = float(sub["pop"].sum())
        ppop22 = float(sub["pop22"].sum())
        pgdp = float(nuts3_gdp.get(UTS_TO_NUTS3.get(uts, ""), sub["gdp_mln"].sum()))
        rep = prow.geometry.representative_point()
        gx, gy = utm_to_grid(rep.x, rep.y)
        provinces_out.append({
            "idx": pidx,
            "uts": uts,
            "sigla": str(prow.SIGLA),
            "name": str(prow.DEN_UTS),
            "gx": round(gx, 2),
            "gy": round(gy, 2),
            "areaKm2": round(float(sub["area_km2"].sum()), 1),
            "pop": int(round(ppop)),
            "growth": round((ppop / ppop22 - 1.0) if ppop22 > 0 else 0.0, 4),
            "gdpMln": round(pgdp, 1),
            "gdpPerCap": int(round((pgdp * 1e6) / max(ppop, 1.0))),
            "income": int(round(float(sub["inc_total"].sum()) / max(float(sub["taxpayers"].sum()), 1.0))),
            "degrees": round(float(sub["deg_cnt"].sum()) / max(float(sub["pop9"].sum()), 1.0), 4),
            "unemp": round(float(sub["unemp24"].sum()) / max(float(sub["lf24"].sum()), 1.0), 4),
            "over65": round(float(sub["o65"].sum()) / max(ppop, 1.0), 4),
        })

    print("10b. Integrazione dei 17 Parchi Naturali dell'Emilia-Romagna...")
    parks_out = []
    hex_best_park: dict[int, tuple[int, int]] = {}
    er_area_km2_tot = float(er_com_gdf["area_km2"].sum())
    parks_path = CIV_DIR / "er_17_parchi.geojson"
    if parks_path.exists():
        parks_gdf = gpd.read_file(parks_path).to_crs(CRS_METRIC)
        er_union_geom = er_prov_gdf.geometry.union_all()
        hex_area_m2 = (3.0 * math.sqrt(3.0) / 2.0) * (HEX_R ** 2)

        kind_order = {"nazionale": 0, "interregionale": 1, "regionale": 2}
        park_records = []
        for prow in parks_gdf.itertuples(index=False):
            p_geom_er = prow.geometry.intersection(er_union_geom)
            if p_geom_er.is_empty:
                p_geom_er = prow.geometry
            area_km2 = float(p_geom_er.area) / 1e6
            park_records.append({
                "id": str(prow.id),
                "name": str(prow.name),
                "shortName": str(prow.shortName),
                "kind": str(prow.kind),
                "year": int(prow.year),
                "ente": str(prow.ente),
                "desc": str(prow.desc),
                "geom": p_geom_er,
                "areaKm2": round(area_km2, 1),
            })

        park_records.sort(key=lambda d: (kind_order.get(d["kind"], 9), -d["areaKm2"]))

        for p_idx, prec in enumerate(park_records):
            pgeom = prec["geom"]
            # Intersezione esagonale dentro Emilia-Romagna
            cand_hids = er_hex_gdf[er_hex_gdf.geometry.intersects(pgeom)].copy()
            overlaps: list[tuple[int, float]] = []
            for hrow in cand_hids.itertuples(index=False):
                ia = float(hrow.geometry.intersection(pgeom).area)
                if ia > 0:
                    overlaps.append((int(hrow.hid), ia / hex_area_m2))

            chosen = [(hid, sh) for hid, sh in overlaps if sh >= 0.12]
            if not chosen and overlaps:
                best_pair = max(overlaps, key=lambda x: x[1])
                chosen = [best_pair]
            elif not chosen:
                rp = pgeom.representative_point()
                nhid = min(er_hids, key=lambda h: (hex_records[h][2] - rp.x) ** 2 + (hex_records[h][3] - rp.y) ** 2)
                chosen = [(nhid, 0.15)]

            p_hids = [hid for hid, _ in chosen]
            for hid, sh in chosen:
                pct = min(100, max(1, int(round(sh * 100))))
                prev = hex_best_park.get(hid)
                if prev is None or pct > prev[1]:
                    hex_best_park[hid] = (p_idx, pct)

            # Anchor esagono più vicino al centro della porzione principale del parco
            main_part = max(pgeom.geoms, key=lambda g: g.area) if hasattr(pgeom, "geoms") else pgeom
            anchor_pt = main_part.representative_point()
            anchor_hid = min(
                p_hids,
                key=lambda h: (hex_records[h][2] - anchor_pt.x) ** 2 + (hex_records[h][3] - anchor_pt.y) ** 2,
            )
            ac, ar, ax, ay = hex_records[anchor_hid]
            agx, agy = utm_to_grid(ax, ay)

            # Altitudini, popolazione, biomi dai rispettivi esagoni
            p_elev_min = int(round(min(float(elev_min[h]) for h in p_hids)))
            p_elev_mean = int(round(sum(float(elev_mean[h]) for h in p_hids) / len(p_hids)))
            p_elev_max = int(round(max(float(elev_max[h]) for h in p_hids)))
            p_pop = int(round(sum(hex_pop25.get(h, 0.0) for h in p_hids)))

            p_bcounts: dict[int, int] = {}
            for h in p_hids:
                bm = int(hex_biome[h])
                p_bcounts[bm] = p_bcounts.get(bm, 0) + 1
            p_biomes = [
                {
                    "biome": bm,
                    "name": BIOME_LABELS.get(bm, f"Bioma {bm}"),
                    "share": round(cnt / len(p_hids), 3),
                }
                for bm, cnt in sorted(p_bcounts.items(), key=lambda x: x[1], reverse=True)[:5]
            ]

            # Comuni ER intersecati dal poligono del parco
            p_com_rows = []
            p_area_m2 = max(float(pgeom.area), 1.0)
            for crow in er_com_gdf[er_com_gdf.geometry.intersects(pgeom)].itertuples(index=False):
                ca = float(crow.geometry.intersection(pgeom).area)
                if ca / p_area_m2 < 0.004 and ca < 150_000.0:
                    continue
                pc = int(crow.PRO_COM)
                cidx = procom_to_er_idx.get(pc)
                if cidx is None:
                    continue
                cobj = comuni_out[cidx]
                p_com_rows.append({
                    "comIdx": cidx,
                    "name": cobj["name"],
                    "sigla": cobj["sigla"],
                    "share": round(ca / p_area_m2, 3),
                })
                cobj.setdefault("parkIdxs", []).append(p_idx)
                s_obj = sll_list[cobj["sllIdx"]]
                if p_idx not in s_obj.setdefault("parkIdxs", []):
                    s_obj["parkIdxs"].append(p_idx)

            p_com_rows.sort(key=lambda x: x["share"], reverse=True)

            parks_out.append({
                "idx": p_idx,
                "id": prec["id"],
                "name": prec["name"],
                "shortName": prec["shortName"],
                "kind": prec["kind"],
                "year": prec["year"],
                "ente": prec["ente"],
                "desc": prec["desc"],
                "areaKm2": prec["areaKm2"],
                "erShare": round((prec["areaKm2"] / max(er_area_km2_tot, 1.0)) * 100.0, 2),
                "hexCount": len(p_hids),
                "col": int(ac),
                "row": int(ar),
                "gx": round(agx, 2),
                "gy": round(agy, 2),
                "elevMin": p_elev_min,
                "elevMean": p_elev_mean,
                "elevMax": p_elev_max,
                "pop": p_pop,
                "biomes": p_biomes,
                "comuni": p_com_rows,
                "hexes": [[int(hex_records[h][0]), int(hex_records[h][1])] for h in p_hids],
            })
        print(f"   Integrati {len(parks_out)} parchi ({len(hex_best_park)} esagoni ER in area protetta)")

    print("11. Denominazione frazioni/quartieri ISTAT e impacchettamento esagoni...")

    def clean_place_name(raw_name: str) -> str:
        s = " ".join(raw_name.strip().split())
        s = s.replace("S.", "San ").replace("San  ", "San ")
        for prep in [" Di ", " Del ", " Della ", " Delle ", " Dei ", " In ", " Sul ", " Sulla ", " Al ", " Nel ", " Nell'"]:
            s = s.replace(prep, prep.lower())
        if len(s) > 28 and " - " in s:
            s = s.split(" - ", 1)[0].strip()
        elif len(s) > 28 and "-" in s:
            s = s.split("-", 1)[0].strip()
        return s

    def dir_label(dx: float, dy: float) -> str:
        ang = math.degrees(math.atan2(dy, dx))
        if -22.5 <= ang < 22.5:
            return "Est"
        if 22.5 <= ang < 67.5:
            return "Nord-Est"
        if 67.5 <= ang < 112.5:
            return "Nord"
        if 112.5 <= ang < 157.5:
            return "Nord-Ovest"
        if ang >= 157.5 or ang < -157.5:
            return "Ovest"
        if -157.5 <= ang < -112.5:
            return "Sud-Ovest"
        if -112.5 <= ang < -67.5:
            return "Sud"
        return "Sud-Est"

    # Raggruppa sezioni censuarie per hid per velocità
    sez_by_hid: dict[int, list[tuple[int, int, int, int, int, float]]] = {}
    for sr in sez_in_hex.itertuples(index=False):
        sez_by_hid.setdefault(int(sr.hid), []).append(
            (int(sr.PRO_COM), int(sr.TIPO_LOC), int(sr.LOC21_ID), int(sr.COM_ASC1), int(sr.COM_ASC2), float(sr.POP21))
        )

    com_rep_xy = {
        int(r.PRO_COM): (r.geometry.representative_point().x, r.geometry.representative_point().y)
        for r in er_com_gdf.itertuples(index=False)
    }

    hex_place_info: dict[int, tuple[str, int]] = {}
    # Calcola etichetta frazione/quartiere per ogni Comune ER e deduplica nello stesso Comune
    for pc, hlist in com_hex_map.items():
        com_name = str(com_stats_by_pc[pc]["COMUNE"])
        cx0, cy0 = com_rep_xy.get(pc, (0.0, 0.0))

        if len(hlist) == 1:
            hex_place_info[hlist[0]] = (com_name, 0)
            continue

        raw_assigned: list[tuple[int, str, int, float]] = []
        for hid in hlist:
            s_rows = sez_by_hid.get(hid, [])
            matching = [x for x in s_rows if x[0] == pc]
            pool = matching if matching else s_rows

            picked_name: str | None = None
            picked_kind = 5

            # Aggrega popolazione per LOC21_ID, ASC2 (Bologna) e ASC1
            loc_pop_t1: dict[str, float] = {}
            loc_pop_t2: dict[str, float] = {}
            loc_pop_t3: dict[str, float] = {}
            asc2_pop: dict[str, float] = {}
            asc1_pop: dict[str, float] = {}

            for _, _, loc_id, a1_id, a2_id, spop in pool:
                w = max(spop, 0.5)
                if loc_id in loc_lookup:
                    tl, lnome, ccl = loc_lookup[loc_id]
                    lnome_clean = clean_place_name(lnome)
                    if tl == 1:
                        if ccl == 1 and lnome_clean.lower() == com_name.lower():
                            lnome_clean = f"{com_name} Centro"
                        loc_pop_t1[lnome_clean] = loc_pop_t1.get(lnome_clean, 0.0) + w
                    elif tl == 2:
                        loc_pop_t2[lnome_clean] = loc_pop_t2.get(lnome_clean, 0.0) + w
                    elif tl == 3:
                        loc_pop_t3[lnome_clean] = loc_pop_t3.get(lnome_clean, 0.0) + w
                if a2_id in asc2_lookup:
                    an2 = clean_place_name(asc2_lookup[a2_id])
                    asc2_pop[an2] = asc2_pop.get(an2, 0.0) + w
                if a1_id in asc1_lookup:
                    an1 = clean_place_name(asc1_lookup[a1_id])
                    if not an1.lower().startswith("circoscrizione ") and an1.lower() not in ("ovest", "sud", "nord est"):
                        asc1_pop[an1] = asc1_pop.get(an1, 0.0) + w

            # Priorità A: Quartieri ISTAT (Bologna ASC2 sempre sui quartieri urbani; altre grandi città ASC1 per area urbana o frazioni distinte fuori)
            if pc == 37006 and asc2_pop and (wc_dev_share[hid] >= 0.08 or hex_pop25.get(hid, 0.0) >= 900.0):
                picked_name = max(asc2_pop.items(), key=lambda kv: kv[1])[0]
                picked_kind = 1
            else:
                distinct_frazioni = {k: v for k, v in loc_pop_t1.items() if k != f"{com_name} Centro"}
                if pc in (34027, 36023, 39014, 40007, 40012, 99014) and distinct_frazioni and max(distinct_frazioni.values()) >= 80.0 and wc_dev_share[hid] < 0.25:
                    picked_name = max(distinct_frazioni.items(), key=lambda kv: kv[1])[0]
                    picked_kind = 2
                elif pc in (34027, 35033, 36023, 39014, 40007, 40012, 99014) and asc1_pop and (wc_dev_share[hid] >= 0.12 or hex_pop25.get(hid, 0.0) >= 1200.0):
                    picked_name = max(asc1_pop.items(), key=lambda kv: kv[1])[0]
                    picked_kind = 1
                elif loc_pop_t1:
                    picked_name = max(loc_pop_t1.items(), key=lambda kv: kv[1])[0]
                    picked_kind = 2
                elif loc_pop_t2:
                    picked_name = max(loc_pop_t2.items(), key=lambda kv: kv[1])[0]
                    picked_kind = 3
                elif loc_pop_t3:
                    picked_name = max(loc_pop_t3.items(), key=lambda kv: kv[1])[0]
                    picked_kind = 4

            # Priorità C: Fallback territoriale naturale (valli, crinale, boschi, campagna)
            if not picked_name:
                _, _, ce, cn = hex_records[hid]
                dl = dir_label(ce - cx0, cn - cy0)
                bm = int(hex_biome[hid])
                rl = int(hex_relief[hid])
                if bm in (0, 7):
                    picked_name = f"Valli di {com_name}"
                elif rl >= 2:
                    picked_name = f"Appennino {com_name} {dl}"
                elif rl == 1:
                    picked_name = f"Colline di {com_name} {dl}"
                elif bm == 6:
                    picked_name = f"Campagna {com_name} {dl}"
                elif bm in (1, 2, 3):
                    picked_name = f"Boschi di {com_name} {dl}"
                else:
                    picked_name = f"{com_name} {dl}"
                picked_kind = 5

            raw_assigned.append((hid, picked_name, picked_kind, hex_pop25.get(hid, 0.0)))

        # Deduplica etichette identiche all'interno dello stesso Comune
        by_label: dict[str, list[tuple[int, int, float]]] = {}
        for hid, lbl, pk, hp in raw_assigned:
            by_label.setdefault(lbl, []).append((hid, pk, hp))

        used_final: set[str] = set()
        for lbl, grp in by_label.items():
            grp.sort(key=lambda x: x[2], reverse=True)
            for idx_g, (hid, pk, _) in enumerate(grp):
                if idx_g == 0 and lbl not in used_final:
                    final_lbl = lbl
                else:
                    _, _, ce, cn = hex_records[hid]
                    # Centro del gruppo duplicato
                    gcx = sum(hex_records[x[0]][2] for x in grp) / len(grp)
                    gcy = sum(hex_records[x[0]][3] for x in grp) / len(grp)
                    dl = dir_label(ce - gcx, cn - gcy)
                    cand = f"{lbl} {dl}"
                    if cand in used_final:
                        cand = f"{lbl} ({dl} {idx_g + 1})"
                    final_lbl = cand
                used_final.add(final_lbl)
                hex_place_info[hid] = (final_lbl, pk)

    context_regions: list[str] = []
    ctx_map: dict[str, int] = {}

    def get_ctx_idx(name: str) -> int:
        if name not in ctx_map:
            ctx_map[name] = len(context_regions)
            context_regions.append(name)
        return ctx_map[name]

    hex_area_km2 = (3.0 * math.sqrt(3.0) / 2.0) * (HEX_R / 1000.0) ** 2
    hex_rows = []
    er_hex_count = 0

    for hid in range(len(hex_gdf)):
        c, r, _, _ = hex_records[hid]
        kind = int(hex_kind[hid])
        biome = int(hex_biome[hid])
        relief = int(hex_relief[hid])
        elev = int(round(float(elev_mean[hid])))
        shade = round(float(hex_shade[hid]), 2)

        if kind < 3:
            # Mare o Costa
            hex_rows.append([c, r, kind, biome, relief, elev, shade, -1, -1, -1])
            continue

        info = c_join_dict.get(hid)
        if kind == 3:
            # Regione confinante o San Marino (sotto nebbia strategica)
            ctx_label = "San Marino" if hid in smr_hits else str(info.get("reg_name") or "Oltre confine")
            cidx = get_ctx_idx(ctx_label)
            hex_rows.append([c, r, kind, biome, relief, elev, shade, cidx, -1, -1])
            continue

        # Esagono dell'Emilia-Romagna (kind == 4)!
        er_hex_count += 1
        pc = int(info["PRO_COM"])
        com_idx = procom_to_er_idx.get(pc, 0)
        uts = int(info["COD_UTS"])
        prov_idx = uts_to_prov_idx.get(uts, 0)
        sid = int(info["C_SLL_N"]) if pd.notna(info["C_SLL_N"]) else -1
        sll_idx = sll_id_to_idx.get(sid, 0)

        cs = com_stats_by_pc[pc]
        h_pop = float(hex_pop25.get(hid, 0.0))
        h_dens = round(h_pop / hex_area_km2, 1)
        pl_label, pl_kind = hex_place_info.get(hid, (str(cs["COMUNE"]), 0))
        pk_idx, pk_pct = hex_best_park.get(hid, (-1, 0))

        hex_rows.append([
            c,                                          # 0: col
            r,                                          # 1: row
            kind,                                       # 2: 4 = Emilia-Romagna
            biome,                                      # 3: 0..10 bioma
            relief,                                     # 4: 0..3 rilievo
            elev,                                       # 5: quota media m
            shade,                                      # 6: hillshade NO
            com_idx,                                    # 7: indice Comune (0..329)
            sll_idx,                                    # 8: indice SLL
            prov_idx,                                   # 9: indice Provincia (0..8)
            int(round(h_pop)),                          # 10: pop esagono (per badge Vista Città)
            h_dens,                                     # 11: Lente Popolazione (ab/km²)
            round(float(cs["median_age"]), 1),          # 12: Lente Età mediana
            round(float(cs["over65_share"]), 4),        # 13: Lente Over 65
            round(float(cs["under15_share"]), 4),       # 14: Lente Under 15
            round(float(cs["growth"]), 4),              # 15: Lente Crescita 2022-2025
            round(float(cs["foreign_share"]), 4),       # 16: Lente Stranieri
            int(round(float(cs["income"]))),            # 17: Lente Reddito (€)
            round(float(cs["degrees_share"]), 4),       # 18: Lente Laureati
            round(float(cs["agri_share"]), 4),          # 19: Lente Agricoltura
            round(float(cs["ind_share"]), 4),           # 20: Lente Industria
            round(float(cs["adv_share"]), 4),           # 21: Lente Servizi avanzati
            round(float(cs["unemp_rate"]), 4),          # 22: Lente Disoccupazione
            round(float(wc_for_share[hid]), 3),         # 23: Lente Boschi
            round(float(wc_frm_share[hid]), 3),         # 24: Lente Coltivi
            round(float(wc_dev_share[hid]), 3),         # 25: Lente Costruito
            int(hex_dom_pct[hid]),                      # 26: % copertura suolo prevalente
            pl_label,                                   # 27: Nome frazione / quartiere / località
            pl_kind,                                    # 28: Tipo località (0=comune,1=quartiere,2=frazione,3=nucleo,4=produttiva,5=territorio)
            pk_idx,                                     # 29: Indice parco naturale principale (-1 se nessuno)
            pk_pct,                                     # 30: % copertura parco sull'esagono
        ])

    print(f"   Esagoni Emilia-Romagna effettivi: {er_hex_count:,} (target 10x: ~2.410)")

    # Calcolo percentili 2°–98° sugli esagoni dell'Emilia-Romagna per le 15 lenti quantitative
    er_only = [h for h in hex_rows if h[2] == 4]
    lens_col_map = {
        "elevation": 5,
        "density": 11,
        "age": 12,
        "over65": 13,
        "under15": 14,
        "growth": 15,
        "foreign": 16,
        "income": 17,
        "degrees": 18,
        "agri_share": 19,
        "industry_share": 20,
        "knowledge_share": 21,
        "unemployment": 22,
        "forest": 23,
        "farmland": 24,
        "developed": 25,
    }
    lens_stats = {}
    for lid, col_i in lens_col_map.items():
        vals = np.array([float(h[col_i]) for h in er_only], dtype=np.float64)
        if lid == "density":
            pos = vals[vals > 0.5]
            p02 = float(np.percentile(pos, 2)) if len(pos) else 5.0
            p98 = float(np.percentile(pos, 98)) if len(pos) else 1800.0
        elif lid == "growth":
            lim = float(max(abs(np.percentile(vals, 2)), abs(np.percentile(vals, 98))))
            p02, p98 = -lim, lim
        else:
            p02 = float(np.percentile(vals, 2))
            p98 = float(np.percentile(vals, 98))
        # Istogramma a 28 bin tra p02 e p98 per la legenda interattiva
        if lid == "density":
            lv = np.log10(np.clip(vals, max(p02, 0.5), p98))
            hist, _ = np.histogram(lv, bins=28, range=(math.log10(max(p02, 0.5)), math.log10(p98)))
        else:
            hist, _ = np.histogram(np.clip(vals, p02, p98), bins=28, range=(p02, p98))
        lens_stats[lid] = {
            "p02": round(p02, 4),
            "p50": round(float(np.median(vals)), 4),
            "p98": round(p98, 4),
            "hist": [int(x) for x in hist.tolist()],
        }

    print("12. Estrazione linee vettoriali (fiumi, strade, ferrovie), Meraviglie, Porti/Aeroporti e Centrali...")

    def extract_lines_grid(zip_name: str, simplify_m: float, filter_fn=None) -> list[list[list[float]]]:
        gdf = pyogrio.read_dataframe(
            f"zip://{(CIV_DIR / zip_name).as_posix()}",
            bbox=bbox_wgs.bounds,
        ).to_crs(CRS_METRIC)
        if filter_fn is not None:
            gdf = filter_fn(gdf)
        clipped = gpd.clip(gdf, bbox_metric)
        lines_out: list[list[list[float]]] = []
        for geom in clipped.geometry:
            if geom is None or geom.is_empty:
                continue
            sgeom = geom.simplify(simplify_m, preserve_topology=False)
            parts = list(sgeom.geoms) if hasattr(sgeom, "geoms") else [sgeom]
            for part in parts:
                if part.geom_type != "LineString" or len(part.coords) < 2:
                    continue
                pts = []
                for x, y in part.coords:
                    gx, gy = utm_to_grid(x, y)
                    pts.append([round(gx, 2), round(gy, 2)])
                lines_out.append(pts)
        return lines_out

    def extract_roads_structured() -> tuple[list[dict], list[list[list[float]]], dict[str, list[int]]]:
        gdf = pyogrio.read_dataframe(
            f"zip://{(CIV_DIR / 'ne_10m_roads.zip').as_posix()}",
            bbox=bbox_wgs.bounds,
        ).to_crs(CRS_METRIC)

        # Rimuovi rotte traghetto (Ferry Route) che tagliavano l'Adriatico
        gdf = gdf[
            (gdf["type"].astype(str) != "Ferry Route")
            & (gdf["featurecla"].astype(str) != "Ferry")
        ].copy()

        def classify_row(row) -> str:
            t = str(row.get("type") or "")
            exp_val = row.get("expressway")
            exp = int(exp_val) if pd.notna(exp_val) else 0
            if t == "Major Highway" or exp == 1:
                return "m"
            if t == "Secondary Highway":
                return "p"
            return "s"

        gdf["cls"] = [classify_row(r) for _, r in gdf.iterrows()]

        hw_geoms = gdf[gdf["cls"].isin(["m", "p"])].geometry
        hw_buf = hw_geoms.union_all().buffer(3000.0) if len(hw_geoms) > 0 else None

        clipped = gpd.clip(gdf, bbox_metric)

        MOTORWAY_LABELS = {
            "A14dir": "A14dir",
            "A13": "A13",
            "Fe-PoG": "RA8",
            "E35": "A1",
            "E55": "A14",
            "E45": "A22",
            "E33": "A15",
            "E70": "A21",
        }
        PRIMARY_LABELS = {
            "E45": "E45",
            "S12": "SS12",
        }

        raw_parts: list[dict] = []
        for _, row in clipped.iterrows():
            geom = row.geometry
            if geom is None or geom.is_empty:
                continue
            cls = row["cls"]

            # Elimina tronconi fantasma/duplicati locali sovrapposti ad autostrade/statali (es. diramazione doppia Solarolo-Ravenna)
            if cls == "s":
                if geom.length < 8000.0:
                    continue
                if hw_buf is not None:
                    ov_ratio = geom.intersection(hw_buf).length / max(geom.length, 1.0)
                    if ov_ratio >= 0.50:
                        continue

            raw_lbl = str(row.get("label") or "").strip()
            lbl = ""
            if cls == "m":
                lbl = MOTORWAY_LABELS.get(raw_lbl, "")
            elif cls == "p":
                lbl = PRIMARY_LABELS.get(raw_lbl, "")

            sgeom = geom.simplify(120.0, preserve_topology=False)
            geoms_list = list(sgeom.geoms) if hasattr(sgeom, "geoms") else [sgeom]
            for g in geoms_list:
                if g.geom_type == "LineString" and len(g.coords) >= 2 and g.length >= 300.0:
                    raw_parts.append({"c": cls, "l": lbl, "geom": g})

        # Unisci segmenti autostradali collineari con la stessa sigla (es. A1 4547+5124+4577, A21 5908+5909)
        merged_m_groups: dict[str, list[LineString]] = {}
        parts: list[dict] = []
        for p in raw_parts:
            if p["c"] == "m" and p["l"]:
                merged_m_groups.setdefault(p["l"], []).append(p["geom"])
            else:
                parts.append(p)

        for lbl, gl in merged_m_groups.items():
            # Aggancia estremità vicine (<900 m) tra spezzoni della stessa autostrada prima di linemerge
            coords_list = [list(g.coords) for g in gl]
            for i in range(len(coords_list)):
                for end_i in (0, -1):
                    pt_i = coords_list[i][end_i]
                    for j in range(i + 1, len(coords_list)):
                        for end_j in (0, -1):
                            pt_j = coords_list[j][end_j]
                            d = math.hypot(pt_i[0] - pt_j[0], pt_i[1] - pt_j[1])
                            if 0.5 < d < 900.0:
                                mx = (pt_i[0] + pt_j[0]) * 0.5
                                my = (pt_i[1] + pt_j[1]) * 0.5
                                coords_list[i][end_i] = (mx, my)
                                coords_list[j][end_j] = (mx, my)
            merged = linemerge([LineString(cs) for cs in coords_list])
            m_geoms = list(merged.geoms) if hasattr(merged, "geoms") else [merged]
            for g in m_geoms:
                if g.geom_type == "LineString" and len(g.coords) >= 2:
                    parts.append({"c": "m", "l": lbl, "geom": g})

        tier_rank = {"m": 0, "p": 1, "s": 2}
        parts.sort(key=lambda x: (tier_rank[x["c"]], -x["geom"].length))

        # Snap topologico delle estremità galleggianti alle strade di rango pari o superiore
        for i, pi in enumerate(parts):
            max_snap = 2600.0 if pi["c"] in ("m", "p") else 3200.0
            for at_start in (True, False):
                cs = list(pi["geom"].coords)
                px, py = cs[0] if at_start else cs[-1]
                pt = Point(px, py)
                best_d = max_snap + 1.0
                best_q = None
                # Prima preferenza: strade di rango >= al corrente; fallback: qualsiasi altra strada
                for allow_lower in (False, True):
                    for j, pj in enumerate(parts):
                        if i == j:
                            continue
                        if not allow_lower and tier_rank[pj["c"]] > tier_rank[pi["c"]]:
                            continue
                        d = pt.distance(pj["geom"])
                        if d < best_d:
                            best_d = d
                            best_q = nearest_points(pt, pj["geom"])[1].coords[0]
                    if best_q is not None:
                        break
                if best_q is not None and 10.0 < best_d <= max_snap:
                    if best_d < 950.0:
                        if at_start:
                            cs[0] = best_q
                        else:
                            cs[-1] = best_q
                    else:
                        if at_start:
                            if math.hypot(best_q[0] - cs[0][0], best_q[1] - cs[0][1]) > 1.0:
                                cs.insert(0, best_q)
                        else:
                            if math.hypot(best_q[0] - cs[-1][0], best_q[1] - cs[-1][1]) > 1.0:
                                cs.append(best_q)
                    pi["geom"] = LineString(cs)

        # Genera svincoli a trombetta/Y organici (roadFlares) sugli innesti autostradali (es. A14 / A14dir a Solarolo, A1 / A22 a Modena, A1 / A15 a Parma, A13 / A14 a Bologna, A13 / RA8 a Ferrara)
        flares_out: list[list[list[float]]] = []
        m_indices = [idx for idx, p in enumerate(parts) if p["c"] == "m" and p["geom"].length >= 6000.0]
        # Snapshot dei tronchi autostradali prima del trimming dei rami
        m_trunks_snap = {idx: parts[idx]["geom"] for idx in m_indices}

        for idx in m_indices:
            g_branch = parts[idx]["geom"]
            if g_branch.length < 6000.0:
                continue
            trim_start = 0.0
            trim_end = 0.0
            for at_start in (True, False):
                cs = list(g_branch.coords)
                qx, qy = cs[0] if at_start else cs[-1]
                pt_q = Point(qx, qy)
                best_j = None
                best_s = 0.0
                best_dist = 150.0
                for j, T in m_trunks_snap.items():
                    if j == idx or T.length < 8000.0:
                        continue
                    d = pt_q.distance(T)
                    if d <= best_dist:
                        s = T.project(pt_q)
                        if 1800.0 <= s <= T.length - 1800.0:
                            best_dist = d
                            best_j = j
                            best_s = s
                if best_j is None:
                    continue
                T = m_trunks_snap[best_j]
                flare_dist = min(1550.0, g_branch.length * 0.24)
                if flare_dist < 800.0:
                    continue
                B = g_branch.interpolate(flare_dist if at_start else g_branch.length - flare_dist)
                b_dx, b_dy = B.x - qx, B.y - qy
                b_norm = math.hypot(b_dx, b_dy) or 1.0
                trunk_d = min(1650.0, best_s - 150.0, T.length - best_s - 150.0)
                if trunk_d < 600.0:
                    continue
                U = T.interpolate(best_s - trunk_d)
                D = T.interpolate(best_s + trunk_d)
                t_dx, t_dy = D.x - U.x, D.y - U.y
                t_norm = math.hypot(t_dx, t_dy) or 1.0
                cos_ang = abs((b_dx * t_dx + b_dy * t_dy) / (b_norm * t_norm))
                if cos_ang >= 0.94:
                    continue

                if at_start:
                    trim_start = flare_dist
                else:
                    trim_end = flare_dist

                b_gx, b_gy = utm_to_grid(B.x, B.y)
                q_gx, q_gy = utm_to_grid(qx, qy)
                u_gx, u_gy = utm_to_grid(U.x, U.y)
                d_gx, d_gy = utm_to_grid(D.x, D.y)
                flares_out.append([
                    [round(b_gx, 2), round(b_gy, 2)],
                    [round(q_gx, 2), round(q_gy, 2)],
                    [round(u_gx, 2), round(u_gy, 2)],
                ])
                flares_out.append([
                    [round(b_gx, 2), round(b_gy, 2)],
                    [round(q_gx, 2), round(q_gy, 2)],
                    [round(d_gx, 2), round(d_gy, 2)],
                ])

            if trim_start > 0.0 or trim_end > 0.0:
                new_len = g_branch.length - trim_end
                if new_len - trim_start >= 1000.0:
                    trimmed = substring(g_branch, trim_start, new_len)
                    if trimmed.geom_type == "LineString" and len(trimmed.coords) >= 2:
                        parts[idx]["geom"] = trimmed

        roads_out: list[dict] = []
        labeled_geoms: dict[str, list[LineString]] = {}
        for p in parts:
            pts = []
            for x, y in p["geom"].coords:
                gx, gy = utm_to_grid(x, y)
                pts.append([round(gx, 2), round(gy, 2)])
            item: dict = {"c": p["c"], "p": pts}
            if p["l"]:
                item["l"] = p["l"]
                labeled_geoms.setdefault(p["l"], []).append(p["geom"])
            roads_out.append(item)

        com_pop_map = {int(c["idx"]): int(c["pop"]) for c in comuni_out}
        sindex_com = er_com_gdf.sindex
        road_comuni_map: dict[str, list[int]] = {}
        for lbl, gl in labeled_geoms.items():
            buf_geom = gpd.GeoSeries(gl, crs=CRS_METRIC).union_all().buffer(1400.0)
            cand_pos = list(sindex_com.intersection(buf_geom.bounds))
            matched_idxs: list[int] = []
            for pos in cand_pos:
                row = er_com_gdf.iloc[pos]
                if buf_geom.intersects(row.geometry):
                    cidx = procom_to_er_idx.get(int(row["PRO_COM"]))
                    if cidx is not None:
                        matched_idxs.append(cidx)
            road_comuni_map[lbl] = sorted(set(matched_idxs), key=lambda i: com_pop_map.get(i, 0), reverse=True)

        return roads_out, flares_out, road_comuni_map

    def extract_railways_structured() -> tuple[list[dict], dict[str, list[int]]]:
        gdf = pyogrio.read_dataframe(
            f"zip://{(CIV_DIR / 'ne_10m_railroads.zip').as_posix()}",
            bbox=bbox_wgs.bounds,
        ).to_crs(CRS_METRIC)
        clipped = gpd.clip(gdf, bbox_metric)
        geo_to_utm = Transformer.from_crs(CRS_GEO, CRS_METRIC, always_xy=True)

        corridor_defs: list[tuple[str, str, list[list[tuple[float, float]]]]] = [
            ("rail_mi_bo", "av", [[(9.50, 45.18), (9.70, 45.05), (10.06, 44.87), (10.33, 44.80), (10.63, 44.70), (10.92, 44.65), (11.34, 44.50)]]),
            ("rail_bo_fi", "av", [[(11.34, 44.50), (11.34, 44.38), (11.20, 44.28), (11.15, 44.18), (11.15, 43.95), (11.25, 43.78)]]),
            ("rail_adriatica", "main", [[(11.34, 44.50), (11.71, 44.35), (11.88, 44.29), (12.04, 44.22), (12.24, 44.14), (12.57, 44.06), (12.65, 44.00), (12.74, 43.96), (12.90, 43.90)]]),
            ("rail_bo_pd", "main", [[(11.34, 44.50), (11.36, 44.60), (11.40, 44.70), (11.62, 44.84), (11.64, 44.91), (11.78, 45.07)]]),
            ("rail_bo_vr", "main", [[(11.28, 44.52), (11.18, 44.64), (11.15, 44.72), (11.14, 44.84), (11.07, 44.89), (11.08, 45.05)]]),
            ("rail_pontremolese", "main", [
                [(10.33, 44.80), (10.10, 44.69), (9.98, 44.52), (9.77, 44.49), (9.88, 44.37), (9.83, 44.11)],
                [(10.06, 44.87), (10.10, 44.69)],
            ]),
            ("rail_mo_vr", "main", [[(10.92, 44.65), (10.88, 44.78), (10.86, 44.89), (10.79, 45.16)]]),
            ("rail_fe_rn", "reg", [[(11.62, 44.84), (11.81, 44.70), (11.84, 44.61), (12.04, 44.51), (12.20, 44.42), (12.35, 44.26), (12.57, 44.06)]]),
            ("rail_ra_fa", "reg", [
                [(12.20, 44.42), (12.03, 44.38), (11.88, 44.29)],
                [(12.03, 44.38), (11.91, 44.42), (11.82, 44.45), (11.83, 44.51)],
            ]),
            ("rail_faentina", "reg", [[(11.88, 44.29), (11.77, 44.22), (11.62, 44.08), (11.38, 43.95), (11.25, 43.78)]]),
            ("rail_bo_pm", "reg", [[(11.34, 44.50), (11.47, 44.51), (11.53, 44.54), (11.67, 44.62), (11.81, 44.70)]]),
            ("rail_pc_cr", "reg", [
                [(9.20, 45.05), (9.43, 45.06), (9.70, 45.05), (9.99, 45.10)],
                [(9.99, 45.10), (10.04, 44.98), (10.06, 44.87), (9.98, 44.81)],
            ]),
        ]

        corridor_geoms: list[tuple[str, str, object]] = []
        for cid, ckind, branches in corridor_defs:
            lines_utm = [LineString([geo_to_utm.transform(lon, lat) for lon, lat in br]) for br in branches]
            corridor_geoms.append((cid, ckind, gpd.GeoSeries(lines_utm, crs=CRS_METRIC).union_all()))

        er_union_buf = er_prov_gdf.geometry.union_all().buffer(2200.0)
        rails_out: list[dict] = []
        rail_geoms_by_id: dict[str, list[LineString]] = {}

        for geom in clipped.geometry:
            if geom is None or geom.is_empty:
                continue
            sgeom = geom.simplify(350.0, preserve_topology=False)
            geoms_list = list(sgeom.geoms) if hasattr(sgeom, "geoms") else [sgeom]
            for part in geoms_list:
                if part.geom_type != "LineString" or len(part.coords) < 2:
                    continue
                pts = [[round(gx, 2), round(gy, 2)] for gx, gy in (utm_to_grid(x, y) for x, y in part.coords)]
                if not part.intersects(er_union_buf):
                    rails_out.append({"id": "", "k": "ctx", "p": pts})
                    continue

                er_sub = part.intersection(er_union_buf)
                sub_lines = [g for g in (list(er_sub.geoms) if hasattr(er_sub, "geoms") else [er_sub]) if g.geom_type == "LineString" and g.length > 0]
                if not sub_lines:
                    rails_out.append({"id": "", "k": "ctx", "p": pts})
                    continue
                ref_line = max(sub_lines, key=lambda g: g.length)
                sample_pts = [ref_line.interpolate(f, normalized=True) for f in (0.1, 0.3, 0.5, 0.7, 0.9)]

                best_id = ""
                best_kind = "ctx"
                best_dist = 7500.01
                for cid, ckind, cgeom in corridor_geoms:
                    mean_d = sum(sp.distance(cgeom) for sp in sample_pts) / len(sample_pts)
                    if mean_d < best_dist:
                        best_dist = mean_d
                        best_id = cid
                        best_kind = ckind

                rails_out.append({"id": best_id, "k": best_kind, "p": pts})
                if best_id:
                    rail_geoms_by_id.setdefault(best_id, []).append(part)

        com_pop_map = {int(c["idx"]): int(c["pop"]) for c in comuni_out}
        sindex_com = er_com_gdf.sindex
        rail_comuni_map: dict[str, list[int]] = {}
        for cid, gl in rail_geoms_by_id.items():
            buf_geom = gpd.GeoSeries(gl, crs=CRS_METRIC).union_all().buffer(1400.0)
            cand_pos = list(sindex_com.intersection(buf_geom.bounds))
            matched_idxs: list[int] = []
            for pos in cand_pos:
                row = er_com_gdf.iloc[pos]
                if buf_geom.intersects(row.geometry):
                    cidx = procom_to_er_idx.get(int(row["PRO_COM"]))
                    if cidx is not None:
                        matched_idxs.append(cidx)
            rail_comuni_map[cid] = sorted(set(matched_idxs), key=lambda i: com_pop_map.get(i, 0), reverse=True)

        return rails_out, rail_comuni_map

    def extract_rivers_structured() -> list[dict]:
        rivers_out: list[dict] = []
        er_rivers_path = CIV_DIR / "er_rivers.geojson"
        if er_rivers_path.exists():
            er_riv = gpd.read_file(er_rivers_path).to_crs(CRS_METRIC)
            clipped_er = gpd.clip(er_riv, bbox_metric)
            for _, row in clipped_er.iterrows():
                geom = row.geometry
                if geom is None or geom.is_empty:
                    continue
                sgeom = geom.simplify(180.0, preserve_topology=False)
                parts = list(sgeom.geoms) if hasattr(sgeom, "geoms") else [sgeom]
                for part in parts:
                    if part.geom_type != "LineString" or len(part.coords) < 2:
                        continue
                    pts = [[round(gx, 2), round(gy, 2)] for gx, gy in (utm_to_grid(x, y) for x, y in part.coords)]
                    rivers_out.append({
                        "n": str(row["name"]),
                        "r": int(row["rank"]),
                        "p": pts,
                    })

        # Fiumi di contesto fuori regione (Adige, Mincio, Ticino, Tevere) da Natural Earth
        ne_gdf = pyogrio.read_dataframe(
            f"zip://{(CIV_DIR / 'ne_10m_rivers.zip').as_posix()}",
            bbox=bbox_wgs.bounds,
        ).to_crs(CRS_METRIC)
        if er_rivers_path.exists():
            ne_gdf = ne_gdf[ne_gdf["name"].astype(str) != "Po"].copy()
        clipped_ne = gpd.clip(ne_gdf, bbox_metric)
        for _, row in clipped_ne.iterrows():
            geom = row.geometry
            if geom is None or geom.is_empty:
                continue
            sgeom = geom.simplify(350.0, preserve_topology=False)
            parts = list(sgeom.geoms) if hasattr(sgeom, "geoms") else [sgeom]
            for part in parts:
                if part.geom_type != "LineString" or len(part.coords) < 2:
                    continue
                pts = [[round(gx, 2), round(gy, 2)] for gx, gy in (utm_to_grid(x, y) for x, y in part.coords)]
                rivers_out.append({
                    "n": str(row.get("name_it") or row.get("name") or "Fiume"),
                    "r": 2,
                    "p": pts,
                })
        return rivers_out

    def extract_river_comuni() -> dict[str, list[int]]:
        """Intersezione geometrica reale tra i corsi d'acqua ER (buffer 120 m) e i poligoni comunali ISTAT."""
        out: dict[str, list[int]] = {}
        er_rivers_path = CIV_DIR / "er_rivers.geojson"
        if not er_rivers_path.exists():
            return out
        er_riv = gpd.read_file(er_rivers_path).to_crs(CRS_METRIC)
        com_pop_map = {int(c["idx"]): int(c["pop"]) for c in comuni_out}
        sindex = er_com_gdf.sindex
        for rname, grp in er_riv.groupby("name"):
            geom = grp.geometry.union_all().buffer(120.0)
            cand_pos = list(sindex.intersection(geom.bounds))
            matched_idxs: list[int] = []
            for pos in cand_pos:
                row = er_com_gdf.iloc[pos]
                if geom.intersects(row.geometry):
                    pc = int(row["PRO_COM"])
                    cidx = procom_to_er_idx.get(pc)
                    if cidx is not None:
                        matched_idxs.append(cidx)
            matched_idxs.sort(key=lambda i: com_pop_map.get(i, 0), reverse=True)
            out[str(rname)] = matched_idxs
        # Caso speciale Tevere: sorgente alle Vene sul Monte Fumaiolo (Verghereto, FC)
        ne_gdf = pyogrio.read_dataframe(
            f"zip://{(CIV_DIR / 'ne_10m_rivers.zip').as_posix()}",
            bbox=bbox_wgs.bounds,
        ).to_crs(CRS_METRIC)
        tev = ne_gdf[ne_gdf["name"].astype(str) == "Tevere"]
        if len(tev) > 0:
            tgeom = tev.geometry.union_all().buffer(300.0)
            cand_pos = list(sindex.intersection(tgeom.bounds))
            t_idxs = [
                procom_to_er_idx[int(er_com_gdf.iloc[pos]["PRO_COM"])]
                for pos in cand_pos
                if tgeom.intersects(er_com_gdf.iloc[pos].geometry)
                and int(er_com_gdf.iloc[pos]["PRO_COM"]) in procom_to_er_idx
            ]
            if t_idxs:
                out["Tevere"] = sorted(set(t_idxs), key=lambda i: com_pop_map.get(i, 0), reverse=True)
        return out

    def extract_river_basins() -> dict[str, dict]:
        """Interseca i poligoni ufficiali dei bacini idrografici con la griglia esagonale ER."""
        out: dict[str, dict] = {}
        basins_path = CIV_DIR / "er_river_basins.geojson"
        if not basins_path.exists():
            return out
        basins_gdf = gpd.read_file(basins_path).to_crs(CRS_METRIC)
        er_hex_by_cr = {(int(h[0]), int(h[1])): h for h in er_only}
        com_pop_map = {int(c["idx"]): int(c["pop"]) for c in comuni_out}
        er_hex_centroids = er_hex_gdf.copy()
        er_hex_centroids["centroid"] = er_hex_centroids.geometry.centroid

        sub_children = {
            "Reno": ["Samoggia", "Savena", "Idice", "Sillaro", "Santerno", "Senio"],
            "Taro": ["Stirone"],
            "Idice": ["Savena"],
        }
        scope_notes = {
            "Po": "In mappa è evidenziata la porzione emiliano-romagnola del bacino padano (~71.000 km² totali).",
            "Tevere": "Sorgente e alta valle romagnola del Tevere (Monte Fumaiolo).",
            "Adige": "Porzione marginale nel bacino padano/nord-italiano.",
            "Mincio": "Porzione marginale nel bacino padano/nord-italiano.",
            "Ticino": "Porzione marginale nel bacino padano/nord-italiano.",
        }

        for brow in basins_gdf.itertuples(index=False):
            bname = str(brow.name)
            bgeom = brow.geometry
            if bgeom is None or bgeom.is_empty:
                continue
            cand = er_hex_centroids[er_hex_centroids.geometry.intersects(bgeom)]
            chosen_pairs: list[tuple[int, int]] = []
            for hrow in cand.itertuples(index=False):
                if hrow.centroid.within(bgeom):
                    hc, hr = int(hex_records[int(hrow.hid)][0]), int(hex_records[int(hrow.hid)][1])
                    if (hc, hr) in er_hex_by_cr:
                        chosen_pairs.append((hc, hr))
            if not chosen_pairs and not cand.empty:
                best_hrow = max(
                    cand.itertuples(index=False),
                    key=lambda r: float(r.geometry.intersection(bgeom).area),
                )
                hc, hr = int(hex_records[int(best_hrow.hid)][0]), int(hex_records[int(best_hrow.hid)][1])
                if (hc, hr) in er_hex_by_cr:
                    chosen_pairs.append((hc, hr))
            if not chosen_pairs:
                continue

            chosen_pairs = sorted(set(chosen_pairs))
            elevs = [int(er_hex_by_cr[p][5]) for p in chosen_pairs]
            pop_tot = sum(int(er_hex_by_cr[p][10]) for p in chosen_pairs)
            basin_coms = {int(er_hex_by_cr[p][7]) for p in chosen_pairs} | set(
                river_comuni_map.get(bname, [])
            )
            com_set = sorted(
                basin_coms,
                key=lambda i: com_pop_map.get(i, 0),
                reverse=True,
            )
            row_dict: dict = {
                "hexes": [[c, r] for c, r in chosen_pairs],
                "areaErKm2": round(len(chosen_pairs) * hex_area_km2, 1),
                "elevMin": min(elevs),
                "elevMax": max(elevs),
                "comuniIdxs": com_set,
                "pop": pop_tot,
                "source": str(brow.source),
            }
            if bname in scope_notes:
                row_dict["scopeNote"] = scope_notes[bname]
            out[bname] = row_dict

        for parent_n, kids in sub_children.items():
            if parent_n in out:
                avail_kids = [k for k in kids if k in out]
                if avail_kids:
                    out[parent_n]["subBasins"] = avail_kids
        print(f"   Integrati {len(out)} bacini idrografici su griglia esagonale ER")
        return out

    rivers_lines = extract_rivers_structured()
    river_comuni_map = extract_river_comuni()
    river_basins_map = extract_river_basins()
    roads_lines, road_flares, road_comuni_map = extract_roads_structured()
    rails_lines, rail_comuni_map = extract_railways_structured()

    # Etichette regioni confinanti (nel loro baricentro visibile dentro la cornice)
    ctx_labels_out = []
    for rg_row in reg_gdf[reg_gdf["COD_REG"] != 8].itertuples(index=False):
        inter_g = rg_row.geometry.intersection(bbox_metric)
        if not inter_g.is_empty and inter_g.area > 80_000_000:
            rp = inter_g.representative_point()
            gx, gy = utm_to_grid(rp.x, rp.y)
            ctx_labels_out.append({
                "name": str(rg_row.DEN_REG).upper(),
                "gx": round(gx, 2),
                "gy": round(gy, 2),
            })

    # Converti Meraviglie, Porti/Aeroporti e Centrali elettriche in coordinate esagonali
    def snap_to_hex(lon: float, lat: float) -> tuple[int, int, float, float]:
        e, n = Transformer.from_crs(CRS_GEO, CRS_METRIC, always_xy=True).transform(lon, lat)
        gx, gy = utm_to_grid(e, n)
        best_h = min(
            range(len(hex_records)),
            key=lambda h: (hex_records[h][2] - e) ** 2 + (hex_records[h][3] - n) ** 2,
        )
        return hex_records[best_h][0], hex_records[best_h][1], round(gx, 2), round(gy, 2)

    wonders_out = []
    for w in WONDERS_RAW:
        hc, hr, gx, gy = snap_to_hex(w["lon"], w["lat"])
        wonders_out.append({**w, "col": hc, "row": hr, "gx": gx, "gy": gy})

    hubs_out = []
    for hb in HUBS_RAW:
        hc, hr, gx, gy = snap_to_hex(hb["lon"], hb["lat"])
        hubs_out.append({**hb, "col": hc, "row": hr, "gx": gx, "gy": gy})

    geo_to_metric = Transformer.from_crs(CRS_GEO, CRS_METRIC, always_xy=True)
    peaks_out = []
    for pk in PEAKS_RAW:
        e, n = geo_to_metric.transform(pk["lon"], pk["lat"])
        gx, gy = utm_to_grid(e, n)
        peaks_out.append({
            "id": pk["id"],
            "name": pk["name"],
            "kind": pk["kind"],
            "elevM": pk["elevM"],
            "prov": pk["prov"],
            "gx": round(gx, 2),
            "gy": round(gy, 2),
        })

    # Centrali elettriche in Emilia-Romagna da WRI GPPD (>= 50 MW o impianti idroelettrici storici regionali)
    with zipfile.ZipFile(CIV_DIR / "WRI_GPPD_v130.zip") as z:
        wri_df = pd.read_csv(z.open("global_power_plant_database.csv"), low_memory=False)
    it_plants = wri_df[(wri_df["country"] == "ITA") & (wri_df["capacity_mw"] >= 45.0)].copy()
    pts_wri = gpd.GeoDataFrame(
        it_plants,
        geometry=gpd.points_from_xy(it_plants["longitude"], it_plants["latitude"]),
        crs=CRS_GEO,
    ).to_crs(CRS_METRIC)
    er_poly_union = er_prov_gdf.geometry.union_all().buffer(2500.0)
    er_plants = pts_wri[pts_wri.geometry.within(er_poly_union)].sort_values("capacity_mw", ascending=False)

    resources_out = []
    for prow in er_plants.itertuples(index=False):
        hc, hr, gx, gy = snap_to_hex(float(prow.longitude), float(prow.latitude))
        fuel = str(prow.primary_fuel)
        kind_it = "Centrale idroelettrica" if fuel == "Hydro" else ("Centrale a gas" if fuel == "Gas" else f"Centrale ({fuel})")
        resources_out.append({
            "name": str(prow.name).title(),
            "fuel": fuel.lower(),
            "typeLabel": kind_it,
            "mw": int(round(float(prow.capacity_mw))),
            "col": hc,
            "row": hr,
            "gx": gx,
            "gy": gy,
        })

    # Riepilogo regionale Emilia-Romagna (identico alla scheda REGIONE di ItaliaCiv!)
    er_lead_slls = [s for s in sll_list if s["isERLead"]]
    er_sec_totals: dict[str, int] = {}
    for s in er_lead_slls:
        for sec in s["sectors"]:
            er_sec_totals[sec["code"]] = er_sec_totals.get(sec["code"], 0) + sec["jobs"]
    er_asia_sum = max(sum(er_sec_totals.values()), 1)
    er_top_sectors = []
    for scode, jobs in sorted(er_sec_totals.items(), key=lambda x: x[1], reverse=True)[:10]:
        nat_sh = float(nat_asia_by_sec.get(scode, 0.0)) / nat_asia_tot
        sh = jobs / er_asia_sum
        er_top_sectors.append({
            "code": scode,
            "name": ATECO_LABELS[scode],
            "jobs": jobs,
            "share": round(sh, 3),
            "lq": round(sh / nat_sh if nat_sh > 0 else 1.0, 2),
        })

    er_pop = int(round(float(er_com_gdf["pop"].sum())))
    er_pop22 = float(er_com_gdf["pop22"].sum())
    er_emp24 = int(round(float(er_com_gdf["emp24"].sum())))
    er_gdp_mld = round(sum(p["gdpMln"] for p in provinces_out) / 1000.0, 1)

    biome_counts: dict[int, int] = {}
    for h in er_only:
        b = int(h[3])
        biome_counts[b] = biome_counts.get(b, 0) + 1
    landcover_summary = [
        {
            "biome": b,
            "name": BIOME_LABELS[b],
            "hexes": cnt,
            "share": round(cnt / max(er_hex_count, 1), 4),
            "areaKm2": round(cnt * hex_area_km2, 1),
        }
        for b, cnt in sorted(biome_counts.items(), key=lambda x: x[1], reverse=True)
    ]

    region_card = {
        "name": "EMILIA-ROMAGNA",
        "code": "EMR · codice ISTAT 08",
        "pop": er_pop,
        "employed": er_emp24,
        "growth": round((er_pop / er_pop22 - 1.0) if er_pop22 > 0 else 0.008, 4),
        "areaKm2": round(float(er_com_gdf["area_km2"].sum()), 1),
        "hexCount": er_hex_count,
        "italyCivHexCount": 241,
        "scaleFactor": 10,
        "gdpMld": er_gdp_mld,
        "gdpPerCap": int(round((er_gdp_mld * 1e9) / max(er_pop, 1))),
        "income": int(round(float(er_com_gdf["inc_total"].sum()) / max(float(er_com_gdf["taxpayers"].sum()), 1.0))),
        "unemp": round(float(er_com_gdf["unemp24"].sum()) / max(float(er_com_gdf["lf24"].sum()), 1.0), 4),
        "degrees": round(float(er_com_gdf["deg_cnt"].sum()) / max(float(er_com_gdf["pop9"].sum()), 1.0), 4),
        "foreign": round(float(er_com_gdf["frn9_cnt"].sum()) / max(float(er_com_gdf["pop9"].sum()), 1.0), 4),
        "medianAge": round(float((er_com_gdf["median_age"] * er_com_gdf["pop"]).sum()) / max(er_pop, 1), 1),
        "over65": round(float(er_com_gdf["o65"].sum()) / max(er_pop, 1), 4),
        "under15": round(float(er_com_gdf["u15"].sum()) / max(er_pop, 1), 4),
        "yields": {
            "food": int(round(float(er_com_gdf["emp_agr"].sum()))),
            "prod": sum(s["yields"]["prod"] for s in er_lead_slls),
            "gold": er_gdp_mld,
            "sci": sum(s["yields"]["sci"] for s in er_lead_slls),
            "cul": sum(s["yields"]["cul"] for s in er_lead_slls),
        },
        "itRanks": {"food": 5, "prod": 3, "gold": 4, "sci": 4, "cul": 3},
        "itBenchmarks": {"unemp": 0.071, "income": 24831, "degrees": 0.168, "over65": 0.247, "medianAge": 49.0, "foreign": 0.09},
        "topSectors": er_top_sectors,
        "landcover": landcover_summary,
    }

    payload = {
        "grid": {
            "cols": cols,
            "rows": rows,
            "hexRadiusM": round(HEX_R, 2),
            "hexDiameterKm": round(2.0 * HEX_R / 1000.0, 2),
            "hexAreaKm2": round(hex_area_km2, 3),
        },
        "region": region_card,
        "provinces": provinces_out,
        "slls": sll_list,
        "comuni": comuni_out,
        "parks": parks_out,
        "contextRegions": context_regions,
        "contextLabels": ctx_labels_out,
        "lensStats": lens_stats,
        "overlays": {
            "rivers": rivers_lines,
            "riverComuni": river_comuni_map,
            "riverBasins": river_basins_map,
            "peaks": peaks_out,
            "roads": roads_lines,
            "roadFlares": road_flares,
            "roadComuni": road_comuni_map,
            "railways": rails_lines,
            "railComuni": rail_comuni_map,
            "wonders": wonders_out,
            "hubs": hubs_out,
            "resources": resources_out,
        },
        "hexes": hex_rows,
    }

    out_file = OUT_DIR / "emiliaciv.json"
    out_file.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    mb = out_file.stat().st_size / (1024 * 1024)
    print(f"\n[COMPLETATO] {out_file} ({mb:.2f} MB) in {time.perf_counter() - t0:.1f}s!")
    print(f"   Esagoni ER: {er_hex_count} | SLL: {len(sll_list)} | Comuni: {len(comuni_out)} | Centrali: {len(resources_out)}")


if __name__ == "__main__":
    main()
