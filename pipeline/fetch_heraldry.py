"""
Estrae gli stemmi ufficiali (e le bandiere/gonfaloni) per tutti i 330 Comuni dell'Emilia-Romagna
combinando:
  1. Wikidata SPARQL (wdt:P94, wdt:P41 e titolo voce su it.wikipedia.org via COD_ISTAT wdt:P635)
  2. Infobox Wikipedia in italiano (parametro |stemma= della sezione iniziale)
  3. MediaWiki API imageinfo (iiurlwidth=240) per risolvere l'URL diretto CDN upload.wikimedia.org
     sia per file su Wikimedia Commons sia per file locali su it.wikipedia.org.

Salva in pipeline/data_raw/civ/er_heraldry.json:
  { "<codice_istat_6_cifre>": { "coat": "<https_upload_url>", "flag": "<https_upload_url|null>" } }
"""

from __future__ import annotations

import json
import re
import time
import urllib.parse
from pathlib import Path
import requests

BASE_DIR = Path(__file__).resolve().parent
OUT_PATH = BASE_DIR / "data_raw" / "civ" / "er_heraldry.json"
EMILIACIV_JSON = BASE_DIR.parent / "web" / "public" / "data" / "emiliaciv.json"
COATS_DIR = BASE_DIR.parent / "web" / "public" / "coats"

SPARQL_URL = "https://query.wikidata.org/sparql"
ITWIKI_API = "https://it.wikipedia.org/w/api.php"
HEADERS = {
    "User-Agent": "EmiliaCiv/2.0 (Educational Atlas; contact: local)",
}

QUERY = """
SELECT ?istat ?stemma ?bandiera ?itTitle WHERE {
  ?c wdt:P635 ?istat .
  FILTER(
    STRSTARTS(?istat, "033") || STRSTARTS(?istat, "034") || STRSTARTS(?istat, "035") ||
    STRSTARTS(?istat, "036") || STRSTARTS(?istat, "037") || STRSTARTS(?istat, "038") ||
    STRSTARTS(?istat, "039") || STRSTARTS(?istat, "040") || STRSTARTS(?istat, "099")
  )
  ?c wdt:P31/wdt:P279* wd:Q747074 .
  OPTIONAL { ?c wdt:P94 ?stemma }
  OPTIONAL { ?c wdt:P41 ?bandiera }
  OPTIONAL {
    ?article schema:about ?c ;
             schema:isPartOf <https://it.wikipedia.org/> ;
             schema:name ?itTitle .
  }
}
"""

COMMENT_RE = re.compile(r"<!--.*?-->", re.DOTALL)
STEMMA_PARAM_RE = re.compile(r"\|\s*stemma\s*=\s*([^\n|}]+)", re.IGNORECASE)
INVALID_STEMMA = {
    "", "nessuno", "nessuna", "no", "null", "none", "-", "—", "?",
    "stemma.svg", "stemma.png", "comune senza stemma",
}


def extract_filename_from_url(raw_url: str | None) -> str | None:
    if not raw_url:
        return None
    url = raw_url.strip()
    if "Special:FilePath/" in url:
        fname = url.split("Special:FilePath/", 1)[1].split("?")[0]
        return urllib.parse.unquote(fname).replace("_", " ").strip()
    if "/" in url:
        fname = url.rsplit("/", 1)[-1].split("?")[0]
        return urllib.parse.unquote(fname).replace("_", " ").strip()
    return None


def clean_wikitext_filename(raw_val: str | None) -> str | None:
    if not raw_val:
        return None
    s = COMMENT_RE.sub("", raw_val).strip()
    # Rimuovi eventuale [[File:...]] o [[Immagine:...]] o pipe residuo
    if s.startswith("[[") and "]]" in s:
        s = s[2:].split("]]", 1)[0]
    s = s.split("|", 1)[0].strip()
    for prefix in ("File:", "file:", "Immagine:", "immagine:", "Image:", "image:"):
        if s.startswith(prefix):
            s = s[len(prefix):].strip()
    s = urllib.parse.unquote(s).replace("_", " ").strip()
    if s.lower() in INVALID_STEMMA or "." not in s:
        return None
    return s


def score_filename(fname: str) -> int:
    low = fname.lower()
    if low.endswith(".svg"):
        return 3
    if low.endswith(".png"):
        return 2
    return 1


def load_er_comuni() -> dict[str, str]:
    """Carica i 330 comuni ER (code -> name) dal dataset locale, se disponibile."""
    if EMILIACIV_JSON.exists():
        data = json.loads(EMILIACIV_JSON.read_text("utf-8"))
        return {
            str(c["code"]).zfill(6): str(c["name"])
            for c in data.get("comuni", [])
        }
    return {}


def api_get_with_retry(session: requests.Session, params: dict) -> dict:
    for attempt in range(5):
        resp = session.get(ITWIKI_API, params=params, headers=HEADERS, timeout=45)
        if resp.status_code == 429:
            wait_s = int(resp.headers.get("Retry-After") or (3 * (attempt + 1)))
            time.sleep(max(2, wait_s))
            continue
        resp.raise_for_status()
        return resp.json()
    resp.raise_for_status()
    return {}


def resolve_imageinfo_urls(session: requests.Session, filenames: list[str]) -> dict[str, str]:
    """Risolve File:<nome> -> URL CDN diretto 240px (upload.wikimedia.org) tramite it.wikipedia API."""
    resolved: dict[str, str] = {}
    unique_names = sorted({f for f in filenames if f})

    for i in range(0, len(unique_names), 50):
        batch = unique_names[i : i + 50]
        titles = [f"File:{f}" for f in batch]
        data = api_get_with_retry(
            session,
            {
                "action": "query",
                "prop": "imageinfo",
                "iiprop": "url",
                "iiurlwidth": 240,
                "redirects": 1,
                "format": "json",
                "titles": "|".join(titles),
            },
        )
        q = data.get("query", {})

        # Costruisci mappa inversa redirect / normalizzazioni: final_title -> URL
        norm_map = {n["from"]: n["to"] for n in q.get("normalized", [])}
        redir_map = {r["from"]: r["to"] for r in q.get("redirects", [])}

        # Per ogni pagina restituita con imageinfo valida, associa l'URL al suo titolo canonico
        page_url_by_title: dict[str, str] = {}
        for page in q.get("pages", {}).values():
            ii = page.get("imageinfo")
            title = page.get("title", "")
            if ii and isinstance(ii, list):
                info = ii[0]
                u = info.get("thumburl") or info.get("url")
                if u:
                    if u.startswith("http://"):
                        u = "https://" + u[len("http://"):]
                    page_url_by_title[title] = u

        for orig_f in batch:
            t = f"File:{orig_f}"
            t = norm_map.get(t, t)
            t = redir_map.get(t, t)
            t = norm_map.get(t, t)
            url = page_url_by_title.get(t)
            if url:
                resolved[orig_f] = url
        time.sleep(0.8)

    return resolved


def fetch_itwiki_infostemmi(
    session: requests.Session,
    titles_by_code: dict[str, str],
) -> dict[str, str]:
    """Estrae il parametro |stemma= dalla sezione 0 delle voci it.wikipedia in batch da 50."""
    stemmi: dict[str, str] = {}
    items = list(titles_by_code.items())

    for i in range(0, len(items), 50):
        batch = items[i : i + 50]
        titles = [t for _, t in batch]
        data = api_get_with_retry(
            session,
            {
                "action": "query",
                "prop": "revisions",
                "rvprop": "content",
                "rvslots": "main",
                "rvsection": 0,
                "redirects": 1,
                "format": "json",
                "titles": "|".join(titles),
            },
        )
        q = data.get("query", {})
        norm_map = {n["from"]: n["to"] for n in q.get("normalized", [])}
        redir_map = {r["from"]: r["to"] for r in q.get("redirects", [])}

        wikitext_by_title: dict[str, str] = {}
        for page in q.get("pages", {}).values():
            title = page.get("title", "")
            revs = page.get("revisions", [])
            if revs:
                content = (
                    revs[0].get("slots", {}).get("main", {}).get("*")
                    or revs[0].get("*", "")
                )
                wikitext_by_title[title] = content

        for code, orig_t in batch:
            t = norm_map.get(orig_t, orig_t)
            t = redir_map.get(t, t)
            t = norm_map.get(t, t)
            wt = wikitext_by_title.get(t, "")
            if not wt:
                continue
            wt_clean = COMMENT_RE.sub("", wt)
            m = STEMMA_PARAM_RE.search(wt_clean)
            if m:
                fname = clean_wikitext_filename(m.group(1))
                if fname:
                    stemmi[code] = fname

    return stemmi


def download_coat_file(
    session: requests.Session, code: str, coat_url: str
) -> str | None:
    COATS_DIR.mkdir(parents=True, exist_ok=True)
    raw_ext = coat_url.split("?")[0].rsplit(".", 1)[-1].lower()
    ext = "jpg" if raw_ext in ("jpg", "jpeg") else "png"
    target = COATS_DIR / f"{code}.{ext}"
    if target.exists() and target.stat().st_size > 200:
        return f"./coats/{code}.{ext}"

    for attempt in range(4):
        try:
            r = session.get(coat_url, headers=HEADERS, timeout=25)
            if r.status_code == 200 and len(r.content) > 200:
                target.write_bytes(r.content)
                return f"./coats/{code}.{ext}"
            if r.status_code in (429, 502, 503, 504):
                time.sleep(1.5 * (attempt + 1))
                continue
            break
        except Exception:
            time.sleep(1.0 * (attempt + 1))
    return None


def main() -> None:
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    session = requests.Session()

    er_comuni = load_er_comuni()
    print(f"1. Comuni Emilia-Romagna attesi: {len(er_comuni) or 'da SPARQL'}")

    existing: dict[str, dict[str, str | None]] = (
        json.loads(OUT_PATH.read_text("utf-8")) if OUT_PATH.exists() else {}
    )

    print("2. Interrogazione Wikidata SPARQL per P94, P41 e titoli it.wikipedia...")
    resp = session.get(
        SPARQL_URL,
        params={"format": "json", "query": QUERY},
        headers={**HEADERS, "Accept": "application/sparql-results+json"},
        timeout=60,
    )
    resp.raise_for_status()
    bindings = resp.json().get("results", {}).get("bindings", [])

    p94_by_code: dict[str, str] = {}
    p41_by_code: dict[str, str] = {}
    wiki_title_by_code: dict[str, str] = {}

    for row in bindings:
        istat = str(row.get("istat", {}).get("value", "")).strip().zfill(6)
        if len(istat) != 6 or not istat.isdigit():
            continue
        if er_comuni and istat not in er_comuni:
            continue
        coat_fn = extract_filename_from_url(row.get("stemma", {}).get("value"))
        flag_fn = extract_filename_from_url(row.get("bandiera", {}).get("value"))
        it_title = str(row.get("itTitle", {}).get("value", "")).strip()

        if it_title:
            wiki_title_by_code[istat] = it_title
        if coat_fn and (
            istat not in p94_by_code or score_filename(coat_fn) > score_filename(p94_by_code[istat])
        ):
            p94_by_code[istat] = coat_fn
        if flag_fn and (
            istat not in p41_by_code or score_filename(flag_fn) > score_filename(p41_by_code[istat])
        ):
            p41_by_code[istat] = flag_fn

    for code, name in er_comuni.items():
        if code not in wiki_title_by_code:
            wiki_title_by_code[code] = name

    need_resolve = [
        c for c in (er_comuni.keys() or wiki_title_by_code.keys())
        if not existing.get(c, {}).get("coat")
    ]
    result: dict[str, dict[str, str | None]] = {
        k: dict(v) for k, v in existing.items()
    }

    if need_resolve:
        print(f"3. Estrazione parametro |stemma= da it.wikipedia ({len(wiki_title_by_code)} voci)...")
        wiki_stemmi = fetch_itwiki_infostemmi(session, wiki_title_by_code)
        print(f"   Trovati {len(wiki_stemmi)} stemmi negli infobox Wikipedia; P94 Wikidata: {len(p94_by_code)}")

        chosen_coat_fn: dict[str, str] = {}
        all_codes = sorted(set(er_comuni.keys()) | set(p94_by_code.keys()) | set(wiki_stemmi.keys()))
        for code in all_codes:
            wfn = wiki_stemmi.get(code)
            pfn = p94_by_code.get(code)
            if wfn and pfn:
                chosen_coat_fn[code] = wfn if score_filename(wfn) >= score_filename(pfn) else pfn
            elif wfn:
                chosen_coat_fn[code] = wfn
            elif pfn:
                chosen_coat_fn[code] = pfn

        print(f"4. Risoluzione URL CDN diretti 240px per {len(chosen_coat_fn)} stemmi...")
        url_map = resolve_imageinfo_urls(session, list(chosen_coat_fn.values()))
        fallback_files = [p94_by_code[c] for c, f in chosen_coat_fn.items() if f not in url_map and c in p94_by_code]
        if fallback_files:
            url_map.update(resolve_imageinfo_urls(session, fallback_files))

        for code in all_codes:
            if result.get(code, {}).get("coat"):
                continue
            cf = chosen_coat_fn.get(code)
            coat_url = url_map.get(cf) if cf else None
            if not coat_url and code in p94_by_code:
                coat_url = url_map.get(p94_by_code[code])
            if coat_url:
                result[code] = {"coat": coat_url, "flag": None}
    else:
        print(f"3. Riutilizzo {len(result)} URL stemmi già presenti in er_heraldry.json")

    print(f"4. Cache locale stemmi in {COATS_DIR} e aggiunta wikiTitle esatti...")
    local_ok = 0
    for idx_c, code in enumerate(sorted(result.keys()), 1):
        entry = result[code]
        entry["wikiTitle"] = wiki_title_by_code.get(code) or entry.get("wikiTitle")
        coat_url = entry.get("coat")
        if coat_url:
            local_path = download_coat_file(session, code, coat_url)
            if local_path:
                entry["localCoat"] = local_path
                local_ok += 1
        if idx_c % 50 == 0:
            print(f"   Scaricati/verificati {idx_c}/{len(result)} stemmi ({local_ok} locali)...")
            time.sleep(0.25)

    OUT_PATH.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    coats_cnt = sum(1 for v in result.values() if v.get("coat"))
    titles_cnt = sum(1 for v in result.values() if v.get("wikiTitle"))
    print(
        f"\nSalvato {OUT_PATH.name}: {len(result)} comuni ({coats_cnt} URL, "
        f"{local_ok} file locali, {titles_cnt} wikiTitle)"
    )
    missing = [er_comuni[c] for c in er_comuni if not result.get(c, {}).get("localCoat")]
    if missing:
        print(f"Senza cache locale ({len(missing)}): {', '.join(missing[:15])}")


if __name__ == "__main__":
    main()
