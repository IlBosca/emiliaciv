"""
Scarica e ricampiona (tramite Cloud-Optimized GeoTIFF overviews su AWS S3, senza scaricare GB di dati):
1. Copernicus DEM GLO-90 (~250m/px) sull'area estesa Emilia-Romagna + regioni confinanti
   (lon 9.0..13.0, lat 43.5..45.4) per calcolare quota media, quota max, deviazione standard
   e ombreggiatura direzionale NO (Pianura, Colline, Montagne, Vette).
2. ESA WorldCover 2021 v200 (~300m/px, classi 10 Alberi, 20 Arbusti, 30 Prateria, 40 Coltivi,
   50 Costruito, 60 Roccia/Suolo nudo, 70 Neve, 80 Acqua, 90 Zone umide).
Salva due compatti file .npz in pipeline/data_raw/civ/ (~2-4 MB totali).
"""

from __future__ import annotations

import os
from pathlib import Path
import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.windows import from_bounds

os.environ["AWS_NO_SIGN_REQUEST"] = "YES"
os.environ["GDAL_DISABLE_READDIR_ON_OPEN"] = "EMPTY_DIR"

CIV_RAW = Path(__file__).resolve().parent / "data_raw" / "civ"

LON_MIN, LON_MAX = 9.0, 13.0
LAT_MIN, LAT_MAX = 43.5, 45.4


def fetch_copernicus_dem() -> None:
    out_path = CIV_RAW / "copernicus_dem_er.npz"
    if out_path.exists():
        print(f"[OK] {out_path.name} già presente")
        return

    # 360 campioni per grado (~300 m) -> griglia uniforme (3*360, 4*360) = (1080, 1440) su lat 43..46, lon 9..13
    n_per_deg = 360
    lats = [43, 44, 45]
    lons = [9, 10, 11, 12]
    grid = np.zeros((len(lats) * n_per_deg, len(lons) * n_per_deg), dtype=np.float32)

    for i_lat, lat in enumerate(reversed(lats)):  # riga 0 = Nord (46°N)
        for i_lon, lon in enumerate(lons):
            url = (
                f"/vsicurl/https://copernicus-dem-90m.s3.amazonaws.com/"
                f"Copernicus_DSM_COG_30_N{lat:02d}_00_E{lon:03d}_00_DEM/"
                f"Copernicus_DSM_COG_30_N{lat:02d}_00_E{lon:03d}_00_DEM.tif"
            )
            print(f"[DEM] Lettura overview N{lat:02d}E{lon:03d}...")
            try:
                with rasterio.open(url) as src:
                    arr = src.read(
                        1,
                        out_shape=(n_per_deg, n_per_deg),
                        resampling=Resampling.average,
                    )
                    arr = np.where(arr < -500, 0.0, arr)
                    r0 = i_lat * n_per_deg
                    c0 = i_lon * n_per_deg
                    grid[r0 : r0 + n_per_deg, c0 : c0 + n_per_deg] = arr
            except Exception as exc:
                print(f"  [INFO] Tile mare/assente N{lat:02d}E{lon:03d}: {exc}")

    # Ritaglia a lat [43.5, 45.4], lon [9.0, 13.0]
    # La griglia completa copre lat [43.0, 46.0] dall'alto (46.0) al basso (43.0)
    row_top = int(round((46.0 - LAT_MAX) * n_per_deg))
    row_bot = int(round((46.0 - LAT_MIN) * n_per_deg))
    dem_crop = grid[row_top:row_bot, :]

    np.savez_compressed(
        out_path,
        dem=dem_crop.astype(np.float16),
        lon_min=LON_MIN,
        lon_max=LON_MAX,
        lat_min=LAT_MIN,
        lat_max=LAT_MAX,
    )
    print(f"[COMPLETATO] {out_path.name} shape={dem_crop.shape} ({out_path.stat().st_size / 1e6:.2f} MB)")


def fetch_worldcover() -> None:
    out_path = CIV_RAW / "esa_worldcover_er.npz"
    if out_path.exists():
        print(f"[OK] {out_path.name} già presente")
        return

    # 360 px per grado (~308 m a lat 44.5, identico ai ~330m dell'Almanacco ItaliaCiv!)
    n_per_deg = 360
    h = int(round((LAT_MAX - LAT_MIN) * n_per_deg))
    w = int(round((LON_MAX - LON_MIN) * n_per_deg))
    wc_grid = np.zeros((h, w), dtype=np.uint8)

    # I tile ESA WorldCover 3x3° che intersecano [9..13, 43.5..45.4] sono:
    # N42E009 (lon 9..12, lat 42..45), N42E012 (lon 12..15, lat 42..45),
    # N45E009 (lon 9..12, lat 45..48), N45E012 (lon 12..15, lat 45..48)
    tiles = [
        (42, 9, 9.0, 12.0, 43.5, 45.0),
        (42, 12, 12.0, 13.0, 43.5, 45.0),
        (45, 9, 9.0, 12.0, 45.0, 45.4),
        (45, 12, 12.0, 13.0, 45.0, 45.4),
    ]

    for t_lat, t_lon, x0, x1, y0, y1 in tiles:
        url = (
            f"/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/"
            f"v200/2021/map/ESA_WorldCover_10m_2021_v200_N{t_lat:02d}E{t_lon:03d}_Map.tif"
        )
        sub_h = int(round((y1 - y0) * n_per_deg))
        sub_w = int(round((x1 - x0) * n_per_deg))
        print(f"[WorldCover] Lettura finestra N{t_lat:02d}E{t_lon:03d} ({x0}..{x1}, {y0}..{y1})...")
        try:
            with rasterio.open(url) as src:
                win = from_bounds(x0, y0, x1, y1, src.transform)
                arr = src.read(
                    1,
                    window=win,
                    out_shape=(sub_h, sub_w),
                    resampling=Resampling.mode,
                )
                r0 = int(round((LAT_MAX - y1) * n_per_deg))
                c0 = int(round((x0 - LON_MIN) * n_per_deg))
                wc_grid[r0 : r0 + sub_h, c0 : c0 + sub_w] = arr
        except Exception as exc:
            print(f"  [WARN] Tile WorldCover N{t_lat:02d}E{t_lon:03d}: {exc}")

    np.savez_compressed(
        out_path,
        wc=wc_grid,
        lon_min=LON_MIN,
        lon_max=LON_MAX,
        lat_min=LAT_MIN,
        lat_max=LAT_MAX,
    )
    print(f"[COMPLETATO] {out_path.name} shape={wc_grid.shape} ({out_path.stat().st_size / 1e6:.2f} MB)")


def main() -> None:
    CIV_RAW.mkdir(parents=True, exist_ok=True)
    fetch_copernicus_dem()
    fetch_worldcover()


if __name__ == "__main__":
    main()
