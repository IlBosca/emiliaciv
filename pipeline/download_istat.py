"""
Scarica automaticamente i dataset ufficiali ISTAT per l'Emilia-Romagna (codice regione 08):
1. Basi territoriali 2021 (poligoni delle 60.171 sezioni di censimento in WGS84 UTM 32N)
2. Confini amministrativi generalizzati 2021 (Comuni e Province)
3. Variabili censuarie 2021 per sezione di censimento (estrazione selettiva R08 via HTTP Range
   dall'archivio nazionale ISTAT senza dover scaricare tutti i 255 MB nazionali).
"""

from __future__ import annotations

import struct
import zlib
from pathlib import Path
import requests

BASE_DIR = Path(__file__).resolve().parent
RAW_DIR = BASE_DIR / "data_raw"

URLS = {
    "R08_21.zip": "https://www.istat.it/storage/cartografia/basi_territoriali/2021/R08_21.zip",
    "Limiti2021_g.zip": "https://www.istat.it/storage/cartografia/confini_amministrativi/generalizzati/Limiti2021_g.zip",
}
SUBCOM_ZIP_URL = "https://esploradati.istat.it/databrowser/DWL/PERMPOP/SUBCOM/Dati_regionali_2021.zip"


def download_file(url: str, dest: Path) -> None:
    if dest.exists() and dest.stat().st_size > 0:
        print(f"[OK] Già presente: {dest.name} ({dest.stat().st_size / 1e6:.1f} MB)")
        return
    print(f"[DOWNLOAD] {dest.name} <- {url}")
    with requests.get(url, stream=True, timeout=120) as r:
        r.raise_for_status()
        with dest.open("wb") as f:
            for chunk in r.iter_content(chunk_size=1024 * 256):
                if chunk:
                    f.write(chunk)
    print(f"[COMPLETATO] {dest.name} ({dest.stat().st_size / 1e6:.1f} MB)")


def download_zip_member_via_range(zip_url: str, member_prefix: str, dest: Path) -> None:
    if dest.exists() and dest.stat().st_size > 0:
        print(f"[OK] Già presente: {dest.name} ({dest.stat().st_size / 1e6:.1f} MB)")
        return

    head = requests.head(zip_url, timeout=30, allow_redirects=True)
    head.raise_for_status()
    total_len = int(head.headers["Content-Length"])

    tail_size = min(65536, total_len)
    tail_resp = requests.get(
        zip_url,
        headers={"Range": f"bytes={total_len - tail_size}-{total_len - 1}"},
        timeout=60,
    )
    tail_resp.raise_for_status()
    tail = tail_resp.content

    eocd_pos = tail.rfind(b"PK\x05\x06")
    if eocd_pos == -1:
        raise RuntimeError("EOCD non trovato nella coda dello ZIP remoto.")

    _, _, _, _, total_entries, _, cd_offset, _ = struct.unpack(
        "<4sHHHHIIH", tail[eocd_pos : eocd_pos + 22]
    )
    pos = len(tail) - (total_len - cd_offset)

    target = None
    for _ in range(total_entries):
        if tail[pos : pos + 4] != b"PK\x01\x02":
            break
        comp_size, uncomp_size, fn_len, extra_len, comm_len = struct.unpack(
            "<IIHHH", tail[pos + 20 : pos + 34]
        )
        local_hdr_off = struct.unpack("<I", tail[pos + 42 : pos + 46])[0]
        fname = tail[pos + 46 : pos + 46 + fn_len].decode("utf-8", errors="replace")
        if fname.upper().startswith(member_prefix.upper()):
            target = (fname, comp_size, uncomp_size, local_hdr_off)
            break
        pos += 46 + fn_len + extra_len + comm_len

    if target is None:
        raise RuntimeError(f"Voce '{member_prefix}' non trovata in {zip_url}")

    fname, comp_size, _, local_hdr_off = target
    end_byte = local_hdr_off + 30 + 256 + comp_size
    print(f"[DOWNLOAD RANGE] {fname} ({comp_size / 1e6:.1f} MB compressi)...")
    slice_resp = requests.get(
        zip_url,
        headers={"Range": f"bytes={local_hdr_off}-{end_byte}"},
        timeout=180,
    )
    slice_resp.raise_for_status()
    buf = slice_resp.content

    comp_method = struct.unpack("<H", buf[8:10])[0]
    fn_len, extra_len = struct.unpack("<HH", buf[26:30])
    data_start = 30 + fn_len + extra_len
    payload = buf[data_start : data_start + comp_size]

    raw_bytes = payload if comp_method == 0 else zlib.decompress(payload, -zlib.MAX_WBITS)
    dest.write_bytes(raw_bytes)
    print(f"[COMPLETATO] {dest.name} ({len(raw_bytes) / 1e6:.1f} MB)")


def main() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    for name, url in URLS.items():
        download_file(url, RAW_DIR / name)
    download_zip_member_via_range(
        SUBCOM_ZIP_URL, "TRACCIATO", RAW_DIR / "TRACCIATO_FILE_REGIONALI.xlsx"
    )
    download_zip_member_via_range(
        SUBCOM_ZIP_URL, "R08_indicatori_2021", RAW_DIR / "R08_indicatori_2021_sezioni.xlsx"
    )


if __name__ == "__main__":
    main()
