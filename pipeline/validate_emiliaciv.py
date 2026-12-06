"""
Validazione automatica dell'output statico EmiliaCiv (web/public/data/emiliaciv.json + stemmi locali).
Esegui dopo build_emiliaciv.py per garantire l'integrità dei dati prima del build frontend.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
WEB_PUBLIC = BASE_DIR.parent / "web" / "public"
DATA_PATH = WEB_PUBLIC / "data" / "emiliaciv.json"

ER_RIVER_NAMES = {
    "Po", "Reno", "Secchia", "Panaro", "Taro", "Trebbia", "Enza", "Parma",
    "Santerno", "Lamone", "Savio", "Marecchia", "Nure", "Arda", "Stirone",
    "Crostolo", "Samoggia", "Savena", "Idice", "Sillaro", "Senio", "Montone",
    "Ronco", "Rubicone", "Conca", "Po di Goro", "Po di Volano",
}


def main() -> int:
    assert DATA_PATH.exists(), f"Dataset mancante: {DATA_PATH}"
    d = json.loads(DATA_PATH.read_text(encoding="utf-8"))

    comuni = d["comuni"]
    slls = d["slls"]
    hexes = d["hexes"]
    overlays = d["overlays"]

    assert len(comuni) == 330, f"Attesi 330 comuni, trovati {len(comuni)}"
    zero_hex = [c["name"] for c in comuni if c["hexCount"] == 0]
    assert not zero_hex, f"Comuni con 0 esagoni: {zero_hex}"

    er_hexes = [h for h in hexes if h[2] == 4]
    assert 2350 <= len(er_hexes) <= 2460, f"Esagoni ER fuori soglia: {len(er_hexes)}"

    tot_com_pop = sum(c["pop"] for c in comuni)
    tot_hex_pop = sum(h[10] for h in er_hexes)
    pop_diff_ratio = abs(tot_hex_pop - tot_com_pop) / max(tot_com_pop, 1)
    assert pop_diff_ratio < 0.002, f"Scarto popolazione troppo alto: {pop_diff_ratio:.4%}"

    er_slls = [s for s in slls if s.get("isERLead")]
    extra_slls = [s for s in slls if not s.get("isERLead")]
    assert len(er_slls) == 31, f"Attesi 31 SLL ER-lead, trovati {len(er_slls)}"
    assert len(extra_slls) == 4, f"Attesi 4 SLL extra-regionali, trovati {len(extra_slls)}"

    missing_coats: list[str] = []
    missing_local: list[str] = []
    missing_wiki: list[str] = []
    for c in comuni:
        curl = c.get("coatUrl") or ""
        if not curl:
            missing_coats.append(c["name"])
        elif curl.startswith("./coats/"):
            p = WEB_PUBLIC / curl[2:]
            if not p.exists() or p.stat().st_size < 200:
                missing_local.append(c["name"])
        wurl = c.get("wikiUrl") or ""
        if not wurl.startswith("https://it.wikipedia.org/wiki/"):
            missing_wiki.append(c["name"])

    assert not missing_coats, f"Comuni senza coatUrl: {missing_coats[:10]}"
    assert not missing_local, f"Stemmi locali mancanti o vuoti: {missing_local[:10]}"
    assert not missing_wiki, f"Comuni senza wikiUrl valida: {missing_wiki[:10]}"

    assert "elevation" in d["lensStats"], "Statistiche lente elevation mancanti"
    assert len(d["lensStats"]["elevation"]["hist"]) == 28, "Istogramma elevation deve avere 28 bin"

    peaks = overlays.get("peaks") or []
    assert len(peaks) == 15, f"Attese 15 vette/passi, trovate {len(peaks)}"
    for pk in peaks:
        assert pk["elevM"] > 500 and pk["gx"] > 0 and pk["gy"] > 0, f"Vetta non valida: {pk}"

    river_comuni = overlays.get("riverComuni") or {}
    missing_rc = sorted(ER_RIVER_NAMES - set(river_comuni.keys()))
    assert not missing_rc, f"Fiumi ER senza intersezione comunale: {missing_rc}"
    for rname, cidxs in river_comuni.items():
        assert isinstance(cidxs, list) and all(0 <= i < 330 for i in cidxs), (
            f"Indici comuni non validi per {rname}: {cidxs}"
        )

    river_basins = overlays.get("riverBasins") or {}
    req_basins = {
        "Po", "Reno", "Secchia", "Panaro", "Taro", "Trebbia", "Enza", "Parma",
        "Santerno", "Lamone", "Savio", "Marecchia", "Conca",
    }
    missing_basins = sorted(req_basins - set(river_basins.keys()))
    assert not missing_basins, f"Bacini principali mancanti: {missing_basins}"
    for bname, bobj in river_basins.items():
        assert len(bobj.get("hexes", [])) > 0, f"Bacino senza esagoni: {bname}"
        assert bobj.get("areaErKm2", 0) > 0, f"Area non valida per bacino: {bname}"
        assert bobj["elevMin"] <= bobj["elevMax"], f"Altitudini non valide per bacino: {bname}"

    # Regressioni idrografiche (omonimia Samoggia in Romagna + continuità Parma Langhirano->Porporano)
    parma_com_names = {comuni[i]["name"] for i in river_comuni["Parma"]}
    assert {"Langhirano", "Parma"}.issubset(parma_com_names), (
        f"Tracciato Parma incompleto, comuni trovati: {sorted(parma_com_names)}"
    )
    sam_provs = {comuni[i]["sigla"] for i in river_comuni["Samoggia"]}
    assert not (sam_provs & {"RA", "FC", "RN"}), (
        f"Rilevato omonimo Samoggia in Romagna ({sam_provs})!"
    )

    rivers_geo = BASE_DIR / "data_raw" / "civ" / "er_rivers.geojson"
    basins_geo = BASE_DIR / "data_raw" / "civ" / "er_river_basins.geojson"
    if rivers_geo.exists() and basins_geo.exists():
        import geopandas as gpd
        rg = gpd.read_file(rivers_geo).to_crs("EPSG:32632")
        bg = gpd.read_file(basins_geo).to_crs("EPSG:32632")
        bmap = dict(zip(bg["name"], bg.geometry))
        for rrow in rg.itertuples(index=False):
            bpoly = bmap.get(rrow.name)
            if bpoly is not None:
                assert rrow.geometry.distance(bpoly) <= 3500.0, (
                    f"Segmento fuori bacino per {rrow.name}"
                )
        sam_wgs = rg[rg["name"] == "Samoggia"].to_crs("EPSG:4326")
        assert not sam_wgs.empty and float(sam_wgs.total_bounds[2]) <= 11.45, (
            f"Samoggia supera lon 11.45: {sam_wgs.total_bounds}"
        )
        par_utm = rg[rg["name"] == "Parma"]
        par_wgs = par_utm.to_crs("EPSG:4326")
        assert float(par_wgs.total_bounds[1]) <= 44.50 and float(par_wgs.total_bounds[3]) >= 44.90, (
            f"Estensione Parma insufficiente: {par_wgs.total_bounds}"
        )
        p_geoms = list(par_utm.geometry)
        if len(p_geoms) > 1:
            p_max_gap = max(
                min(p_geoms[i].distance(p_geoms[j]) for j in range(len(p_geoms)) if j != i)
                for i in range(len(p_geoms))
            )
            assert p_max_gap < 2000.0, f"Discontinuità Parma {p_max_gap:.0f} m >= 2000 m"

    ER_RAIL_IDS = {
        "rail_mi_bo", "rail_bo_fi", "rail_adriatica", "rail_bo_pd", "rail_bo_vr",
        "rail_pontremolese", "rail_mo_vr", "rail_fe_rn", "rail_ra_fa",
        "rail_faentina", "rail_bo_pm", "rail_pc_cr",
    }
    ER_ROAD_CODES = {"A1", "A14", "A13", "A15", "A21", "A22", "A14dir", "RA8", "E45", "SS12"}

    railways = overlays.get("railways") or []
    assert len(railways) > 0 and isinstance(railways[0], dict), "overlays.railways deve contenere oggetti {id, k, p}"
    for rw in railways:
        assert "id" in rw and rw.get("k") in {"av", "main", "reg", "ctx"} and len(rw.get("p", [])) >= 2, (
            f"Segmento ferroviario non valido: {rw}"
        )
    rail_ids_present = {rw["id"] for rw in railways if rw.get("id")}
    missing_rails = sorted(ER_RAIL_IDS - rail_ids_present)
    assert not missing_rails, f"Corridoi ferroviari ER mancanti in railways: {missing_rails}"

    rail_comuni = overlays.get("railComuni") or {}
    missing_rail_com = sorted(ER_RAIL_IDS - set(rail_comuni.keys()))
    assert not missing_rail_com, f"Corridoi ferroviari senza comuni: {missing_rail_com}"
    for rid, cidxs in rail_comuni.items():
        assert isinstance(cidxs, list) and len(cidxs) > 0 and all(0 <= i < 330 for i in cidxs), (
            f"Indici comuni non validi per ferrovia {rid}: {cidxs}"
        )

    road_comuni = overlays.get("roadComuni") or {}
    missing_road_com = sorted(ER_ROAD_CODES - set(road_comuni.keys()))
    assert not missing_road_com, f"Strade/autostrade senza comuni: {missing_road_com}"
    for rcode, cidxs in road_comuni.items():
        assert isinstance(cidxs, list) and len(cidxs) > 0 and all(0 <= i < 330 for i in cidxs), (
            f"Indici comuni non validi per strada {rcode}: {cidxs}"
        )

    local_cnt = sum(1 for c in comuni if (c.get("coatUrl") or "").startswith("./coats/"))
    print(
        f"[OK] Validazione superata: {len(comuni)} comuni ({local_cnt} stemmi locali, "
        f"{len(comuni) - len(missing_wiki)}/330 wikiUrl), {len(er_hexes)} esagoni ER, "
        f"scarto pop {pop_diff_ratio:.4%}, {len(er_slls)}+{len(extra_slls)} SLL, "
        f"{len(river_comuni)} fiumi, {len(river_basins)} bacini, {len(peaks)} vette/passi."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
