"""
Scarica i dataset pubblici ufficiali elencati nell'Almanacco di ItaliaCiv
per costruire EmiliaCiv (scala 10x, ~2.410 esagoni regolari flat-top):
- Confini amministrativi ISTAT 2025 (Limiti01012025_g.zip)
- Sistemi Locali del Lavoro ISTAT 2021 (SLL_2021.zip) + Specializzazioni 2026 (.xlsx)
- Demografia ISTAT POSAS 2022 e 2025 per singolo anno di età comunale
- Redditi IRPEF comunali MEF 2023
- Occupati residenti per settore Ateco comunale (ISTAT SDMX)
- Addetti unità locali imprese per SLL e sezione Ateco (ISTAT ASIA 2024 SDMX)
- Disoccupazione, istruzione e stranieri Censimento Permanente 2024 (ISTAT SDMX)
- PIL e Valore Aggiunto provinciale NUTS3 (Eurostat API)
- Reti geografiche Natural Earth 1:10m (strade, ferrovie, fiumi, paesi, batimetria)
- Centrali elettriche WRI Global Power Plant Database v1.3
"""

from __future__ import annotations

from pathlib import Path
import requests

CIV_RAW = Path(__file__).resolve().parent / "data_raw" / "civ"

FILES = {
    "Limiti01012025_g.zip": (
        "https://www.istat.it/storage/cartografia/confini_amministrativi/generalizzati/2025/Limiti01012025_g.zip",
        {},
    ),
    "SLL_2021.zip": (
        "https://www.istat.it/wp-content/uploads/2025/09/SLL_2021.zip",
        {},
    ),
    "Specializzazione_SLL_2021.xlsx": (
        "https://www.istat.it/wp-content/uploads/2026/02/20260202_Specializzazione_produttiva_SLL.xlsx",
        {},
    ),
    "POSAS_2025_it_Comuni.zip": (
        "https://demo.istat.it/data/posas/POSAS_2025_it_Comuni.zip",
        {},
    ),
    "POSAS_2022_it_Comuni.zip": (
        "https://demo.istat.it/data/posas/POSAS_2022_it_Comuni.zip",
        {},
    ),
    "MEF_IRPEF_2023.zip": (
        "https://www1.finanze.gov.it/finanze/analisi_stat/public/v_4_0_0/contenuti/Redditi_e_principali_variabili_IRPEF_su_base_comunale_CSV_2023.zip",
        {},
    ),
    "ISTAT_EMPL_COM_2021.csv": (
        "https://esploradati.istat.it/SDMXWS/rest/data/DF_DCSS_EMPLP_2_COM/A..EMPLP.T.Y_GE15.99.",
        {"Accept": "application/vnd.sdmx.data+csv;version=1.0.0"},
    ),
    "ISTAT_ASIA_SLL_2024.csv": (
        "https://esploradati.istat.it/SDMXWS/rest/data/183_285_DF_DICA_ASIAULP_10/A..LUEMPDAA..TOTAL?startPeriod=2024",
        {"Accept": "application/vnd.sdmx.data+csv;version=1.0.0"},
    ),
    "EUROSTAT_GDP_NUTS3.json": (
        "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nama_10r_3gdp?unit=MIO_EUR&time=2022&time=2023",
        {},
    ),
    "EUROSTAT_GVA_NUTS3.json": (
        "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nama_10r_3gva?unit=MIO_EUR&time=2021&time=2022",
        {},
    ),
    "WRI_GPPD_v130.zip": (
        "https://wri-dataportal-prod.s3.amazonaws.com/manual/global_power_plant_database_v_1_3.zip",
        {},
    ),
    "ne_10m_rivers.zip": (
        "https://naciscdn.org/naturalearth/10m/physical/ne_10m_rivers_lake_centerlines.zip",
        {},
    ),
    "ne_10m_lakes.zip": (
        "https://naciscdn.org/naturalearth/10m/physical/ne_10m_lakes.zip",
        {},
    ),
    "ne_10m_roads.zip": (
        "https://naciscdn.org/naturalearth/10m/cultural/ne_10m_roads.zip",
        {},
    ),
    "ne_10m_railroads.zip": (
        "https://naciscdn.org/naturalearth/10m/cultural/ne_10m_railroads.zip",
        {},
    ),
    "ne_10m_countries.zip": (
        "https://naciscdn.org/naturalearth/10m/cultural/ne_10m_admin_0_countries.zip",
        {},
    ),
    "ne_10m_bathymetry_K_200.zip": (
        "https://naciscdn.org/naturalearth/10m/physical/ne_10m_bathymetry_K_200.zip",
        {},
    ),
}


def fetch_one(name: str, url: str, headers: dict[str, str]) -> None:
    dest = CIV_RAW / name
    if dest.exists() and dest.stat().st_size > 200:
        print(f"[OK] {name} ({dest.stat().st_size / 1e6:.2f} MB)")
        return
    req_headers = {
        "User-Agent": "Mozilla/5.0 (EmiliaCiv Data Pipeline; Educational Project)",
        **headers,
    }
    print(f"[GET] {name} ...")
    try:
        with requests.get(url, headers=req_headers, stream=True, timeout=120) as r:
            r.raise_for_status()
            with dest.open("wb") as f:
                for chunk in r.iter_content(chunk_size=262144):
                    if chunk:
                        f.write(chunk)
        print(f"  -> Salvato {name} ({dest.stat().st_size / 1e6:.2f} MB)")
    except Exception as exc:
        if dest.exists():
            dest.unlink(missing_ok=True)
        print(f"  [WARN] Fallito {name}: {exc}")


def main() -> None:
    CIV_RAW.mkdir(parents=True, exist_ok=True)
    for name, (url, headers) in FILES.items():
        fetch_one(name, url, headers)


if __name__ == "__main__":
    main()
