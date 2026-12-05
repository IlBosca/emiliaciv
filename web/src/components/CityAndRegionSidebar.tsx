import { useEffect, useMemo, useRef } from "react";
import {
  type ComuneRow,
  type EmiliaCivData,
  HEX_IDX,
  type ParkRow,
  type SllCity,
} from "../civTypes";
import { getRiverProfile } from "../data/riversCatalog";
import { HALF_SQRT3, SQRT3 } from "../map/mapGeometry";
import { ComuneView } from "./sidebar/ComuneView";
import { ParkView } from "./sidebar/ParkView";
import { RegionView } from "./sidebar/RegionView";
import { RiverView } from "./sidebar/RiverView";
import { SllCityView } from "./sidebar/SllCityView";
import { WonderView } from "./sidebar/WonderView";

export interface SidebarProps {
  data: EmiliaCivData;
  selectedSllIdx: number | null;
  selectedComuneIdx: number | null;
  selectedParkIdx: number | null;
  selectedRiverName: string | null;
  selectedWonderId: string | null;
  showRiverBasin: boolean;
  isOrographyLens: boolean;
  selectedHexKey: string | null;
  parkReturnTo?: { label: string; onBack: () => void } | null;
  riverReturnTo?: { label: string; onBack: () => void } | null;
  wonderReturnTo?: { label: string; onBack: () => void } | null;
  onToggleRiverBasin: () => void;
  onSwitchToOrography: () => void;
  onSelectRegion: () => void;
  onSelectSll: (sllIdx: number, enterCityView: boolean) => void;
  onSelectComune: (comIdx: number) => void;
  onSelectPark: (parkIdx: number, returnTo?: { label: string; onBack: () => void }) => void;
  onSelectRiver: (riverName: string, returnTo?: { label: string; onBack: () => void }) => void;
  onSelectWonder: (wonderId: string, returnTo?: { label: string; onBack: () => void }) => void;
  onSelectHexCoords: (col: number, row: number) => void;
  onClose: () => void;
}

export function CityAndRegionSidebar({
  data,
  selectedSllIdx,
  selectedComuneIdx,
  selectedParkIdx,
  selectedRiverName,
  selectedWonderId,
  showRiverBasin,
  isOrographyLens,
  selectedHexKey,
  parkReturnTo,
  riverReturnTo,
  wonderReturnTo,
  onToggleRiverBasin,
  onSwitchToOrography,
  onSelectRegion,
  onSelectSll,
  onSelectComune,
  onSelectPark,
  onSelectRiver,
  onSelectWonder,
  onSelectHexCoords,
  onClose,
}: SidebarProps) {
  const sidebarRef = useRef<HTMLElement>(null);

  useEffect(() => {
    sidebarRef.current?.scrollTo({ top: 0 });
  }, [selectedWonderId, selectedParkIdx, selectedRiverName, selectedComuneIdx, selectedSllIdx]);

  const erLeadSlls = useMemo(
    () => data.slls.filter((s) => s.isERLead),
    [data.slls]
  );
  const borderSlls = useMemo(
    () => data.slls.filter((s) => !s.isERLead),
    [data.slls]
  );

  const activePark: ParkRow | null =
    selectedParkIdx !== null ? (data.parks ?? [])[selectedParkIdx] ?? null : null;
  const activeWonder =
    selectedWonderId !== null
      ? data.overlays.wonders.find((w) => w.id === selectedWonderId) ?? null
      : null;
  const activeCom: ComuneRow | null =
    selectedComuneIdx !== null ? data.comuni[selectedComuneIdx] ?? null : null;
  const city: SllCity | null =
    selectedSllIdx !== null
      ? data.slls[selectedSllIdx] ?? null
      : activeCom
      ? data.slls[activeCom.sllIdx] ?? null
      : null;

  const activeRiver = useMemo(
    () => getRiverProfile(selectedRiverName),
    [selectedRiverName]
  );

  const activeRiverBasin = useMemo(() => {
    if (!selectedRiverName) return null;
    return data.overlays.riverBasins?.[selectedRiverName] ?? null;
  }, [data.overlays.riverBasins, selectedRiverName]);

  const riverBasinComuni = useMemo(() => {
    if (!activeRiverBasin?.comuniIdxs?.length) return [] as ComuneRow[];
    return activeRiverBasin.comuniIdxs
      .map((idx) => data.comuni[idx])
      .filter((c): c is ComuneRow => Boolean(c));
  }, [activeRiverBasin, data.comuni]);

  const riverCrossedComuni = useMemo(() => {
    if (!selectedRiverName) return [] as ComuneRow[];
    const precomputed = data.overlays.riverComuni?.[selectedRiverName];
    if (precomputed && precomputed.length > 0) {
      return precomputed
        .map((idx) => data.comuni[idx])
        .filter((c): c is ComuneRow => Boolean(c));
    }
    const polys = data.overlays.rivers.filter((rv) => rv.n === selectedRiverName);
    if (polys.length === 0) return [] as ComuneRow[];

    let minGx = Infinity;
    let maxGx = -Infinity;
    let minGy = Infinity;
    let maxGy = -Infinity;
    const samples: [number, number][] = [];
    for (const rv of polys) {
      const pts = rv.p;
      for (let i = 0; i < pts.length; i++) {
        const [px, py] = pts[i];
        samples.push([px, py]);
        if (px < minGx) minGx = px;
        if (px > maxGx) maxGx = px;
        if (py < minGy) minGy = py;
        if (py > maxGy) maxGy = py;
        if (i + 1 < pts.length) {
          const [nx, ny] = pts[i + 1];
          samples.push([(px + nx) * 0.5, (py + ny) * 0.5]);
        }
      }
    }

    const pad = 1.6;
    const threshSq = 1.25 * 1.25;
    const matched = new Set<number>();
    for (const h of data.hexes) {
      if (h[HEX_IDX.KIND] !== 4) continue;
      const comIdx = h[HEX_IDX.COM_IDX];
      if (matched.has(comIdx)) continue;
      const col = h[HEX_IDX.COL];
      const row = h[HEX_IDX.ROW];
      const hx = col * 1.5;
      const hy = row * SQRT3 + (col % 2 === 1 ? HALF_SQRT3 : 0);
      if (
        hx < minGx - pad ||
        hx > maxGx + pad ||
        hy < minGy - pad ||
        hy > maxGy + pad
      ) {
        continue;
      }
      for (let i = 0; i < samples.length; i++) {
        const dx = hx - samples[i][0];
        const dy = hy - samples[i][1];
        if (dx * dx + dy * dy <= threshSq) {
          matched.add(comIdx);
          break;
        }
      }
    }

    return Array.from(matched)
      .map((idx) => data.comuni[idx])
      .filter((c): c is ComuneRow => Boolean(c))
      .sort((a, b) => b.pop - a.pop);
  }, [data.comuni, data.hexes, data.overlays.riverComuni, data.overlays.rivers, selectedRiverName]);

  if (activeWonder) {
    return (
      <WonderView
        sidebarRef={sidebarRef}
        data={data}
        activeWonder={activeWonder}
        wonderReturnTo={wonderReturnTo}
        onSelectRegion={onSelectRegion}
        onSelectComune={onSelectComune}
        onSelectPark={onSelectPark}
        onSelectWonder={onSelectWonder}
        onClose={onClose}
      />
    );
  }

  if (activePark) {
    return (
      <ParkView
        sidebarRef={sidebarRef}
        data={data}
        activePark={activePark}
        parkReturnTo={parkReturnTo}
        onSelectRegion={onSelectRegion}
        onSelectComune={onSelectComune}
        onSelectPark={onSelectPark}
        onClose={onClose}
      />
    );
  }

  if (activeRiver) {
    return (
      <RiverView
        sidebarRef={sidebarRef}
        activeRiver={activeRiver}
        crossedComuni={riverCrossedComuni}
        basinData={activeRiverBasin}
        basinComuni={riverBasinComuni}
        showRiverBasin={showRiverBasin}
        isOrographyLens={isOrographyLens}
        riverReturnTo={riverReturnTo}
        onToggleRiverBasin={onToggleRiverBasin}
        onSwitchToOrography={onSwitchToOrography}
        onSelectRegion={onSelectRegion}
        onSelectComune={onSelectComune}
        onSelectRiver={onSelectRiver}
        onClose={onClose}
      />
    );
  }

  if (!city && !activeCom) {
    return (
      <RegionView
        sidebarRef={sidebarRef}
        data={data}
        erLeadSlls={erLeadSlls}
        borderSlls={borderSlls}
        onSelectSll={onSelectSll}
        onSelectPark={(pkIdx) => onSelectPark(pkIdx)}
        onSelectRiver={(rName) => onSelectRiver(rName)}
        onClose={onClose}
      />
    );
  }

  if (activeCom) {
    return (
      <ComuneView
        sidebarRef={sidebarRef}
        data={data}
        activeCom={activeCom}
        selectedHexKey={selectedHexKey}
        onSelectRegion={onSelectRegion}
        onSelectSll={onSelectSll}
        onSelectComune={onSelectComune}
        onSelectPark={onSelectPark}
        onSelectHexCoords={onSelectHexCoords}
        onClose={onClose}
      />
    );
  }

  return (
    <SllCityView
      sidebarRef={sidebarRef}
      data={data}
      sllCity={city!}
      erLeadCount={erLeadSlls.length}
      onSelectRegion={onSelectRegion}
      onSelectSll={onSelectSll}
      onSelectComune={onSelectComune}
      onSelectPark={onSelectPark}
      onClose={onClose}
    />
  );
}
