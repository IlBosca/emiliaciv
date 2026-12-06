import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlmanacModal,
  type AdvisorId,
  AdvisorsPanel,
} from "./components/AdvisorsAndModals";
import { CityAndRegionSidebar } from "./components/CityAndRegionSidebar";
import {
  type CameraState,
  CivMapCanvas,
  type CivMapHandle,
  getWonderBoardPos,
  hexToBoard,
} from "./components/CivMapCanvas";
import { CivTip } from "./components/CivTooltip";
import {
  IconAdvisors,
  IconAge,
  IconAlmanac,
  IconCulture,
  IconFood,
  IconGold,
  IconLayers,
  IconLenses,
  IconPop,
  IconProd,
  IconResources,
  IconScience,
  IconScroll,
  IconSearch,
  IconShare,
  IconStar,
  IconTerrain,
  IconWork,
} from "./components/CivIcons";
import {
  BIOME_COLORS,
  type EmiliaCivData,
  HEX_IDX,
  LENSES,
  type LensCategory,
  type LensId,
  type MapLayerFlags,
  type RawHexTuple,
  fmtCompact,
  sampleHypsometric,
  sampleRamp,
} from "./civTypes";
import {
  ER_HUBS_LIST,
  ER_RAILS_LIST,
  ER_ROADS_LIST,
  getHubProfile,
  getRailProfile,
  getRoadProfile,
} from "./data/infraCatalog";
import { RIVERS_CATALOG, getRiverProfile } from "./data/riversCatalog";
import { getWonderInfo } from "./data/wikiCatalog";

const LENS_CATEGORIES: LensCategory[] = [
  "Mappa di base",
  "Persone",
  "Prosperità",
  "Conoscenza",
  "Lavoro",
  "Territorio",
];

function parseInitialHash() {
  const raw = window.location.hash.replace(/^#/, "");
  const p = new URLSearchParams(raw);
  const lensRaw = p.get("lens") as LensId | null;
  const lens: LensId = LENSES.some((l) => l.id === lensRaw)
    ? lensRaw!
    : "terrain";
  const cityCode = p.get("city");
  const comCode = p.get("com");
  const parkId = p.get("park");
  const riverName = p.get("river");
  const roadCode = p.get("road");
  const railId = p.get("rail");
  const hubId = p.get("hub");
  const wonderId = p.get("wonder");
  const cityView = p.get("view") === "city";
  const atRaw = p.get("at");
  let cam: CameraState | null = null;
  if (atRaw) {
    const parts = atRaw.split(",").map(Number);
    if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
      cam = { gx: parts[0], gy: parts[1], scale: parts[2] };
    }
  }
  return {
    lens,
    cityCode,
    comCode,
    parkId,
    riverName,
    roadCode,
    railId,
    hubId,
    wonderId,
    cityView,
    cam,
  };
}

export default function App() {
  const initHash = useMemo(() => parseInitialHash(), []);
  const mapRef = useRef<CivMapHandle>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [data, setData] = useState<EmiliaCivData | null>(null);
  const [lensId, setLensId] = useState<LensId>(initHash.lens);
  const [rangeFilter, setRangeFilter] = useState<[number, number] | null>(null);
  const [legendExpanded, setLegendExpanded] = useState<boolean>(false);

  const [layers, setLayers] = useState<MapLayerFlags>({
    rivers: true,
    roads: true,
    railways: true,
    hubs: true,
    wonders: true,
    parks: false,
    resources: false,
    comBorders: true,
  });

  const [camera, setCamera] = useState<CameraState>(
    initHash.cam ?? { gx: 76, gy: 46, scale: 7.4 }
  );

  const [selectedSllIdx, setSelectedSllIdx] = useState<number | null>(null);
  const [cityView, setCityView] = useState<boolean>(initHash.cityView);
  const [selectedComuneIdx, setSelectedComuneIdx] = useState<number | null>(
    null
  );
  const [selectedParkIdx, setSelectedParkIdx] = useState<number | null>(null);
  const [parkReturnTo, setParkReturnTo] = useState<{
    label: string;
    onBack: () => void;
  } | null>(null);
  const [selectedRiverName, setSelectedRiverName] = useState<string | null>(null);
  const [showRiverBasin, setShowRiverBasin] = useState<boolean>(true);
  const [riverReturnTo, setRiverReturnTo] = useState<{
    label: string;
    onBack: () => void;
  } | null>(null);
  const [selectedRoadCode, setSelectedRoadCode] = useState<string | null>(null);
  const [selectedRailId, setSelectedRailId] = useState<string | null>(null);
  const [selectedHubId, setSelectedHubId] = useState<string | null>(null);
  const [infraReturnTo, setInfraReturnTo] = useState<{
    label: string;
    onBack: () => void;
  } | null>(null);
  const [selectedWonderId, setSelectedWonderId] = useState<string | null>(null);
  const [wonderReturnTo, setWonderReturnTo] = useState<{
    label: string;
    onBack: () => void;
  } | null>(null);
  const [selectedHexKey, setSelectedHexKey] = useState<string | null>(null);
  const [rightSidebarOpen, setRightSidebarOpen] = useState<boolean>(true);

  const [advisorOpen, setAdvisorOpen] = useState<boolean>(false);
  const [activeAdvisor, setActiveAdvisor] = useState<AdvisorId>("prosperity");

  const [lensPickerOpen, setLensPickerOpen] = useState<boolean>(false);
  const [layersMenuOpen, setLayersMenuOpen] = useState<boolean>(false);
  const [terrainLegendOpen, setTerrainLegendOpen] = useState<boolean>(false);
  const [shareMenuOpen, setShareMenuOpen] = useState<boolean>(false);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);
  const [almanacOpen, setAlmanacOpen] = useState<boolean>(false);
  const [yieldReport, setYieldReport] = useState<
    "pop" | "food" | "prod" | "gold" | "sci" | "cul" | "unemp" | null
  >(null);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [searchFocused, setSearchFocused] = useState<boolean>(false);
  const [copiedMsg, setCopiedMsg] = useState<boolean>(false);

  // Caricamento dataset statico emiliaciv.json (620 KB)
  useEffect(() => {
    fetch("./data/emiliaciv.json")
      .then((r) => r.json())
      .then((d: EmiliaCivData) => {
        setData(d);
        if (!initHash.cam) {
          const maxX = (d.grid.cols - 1) * 1.5;
          const maxY = (d.grid.rows - 1) * Math.sqrt(3);
          const sbW = 388;
          const availW = Math.max(420, window.innerWidth - sbW - 36);
          const availH = Math.max(380, window.innerHeight - 120);
          const fit = Math.min(availW / (maxX * 0.86), availH / (maxY * 0.86));
          const sc = Math.max(4.9, Math.min(9.5, fit));
          setCamera({
            gx: maxX * 0.51 + (sbW * 0.5) / sc,
            gy: maxY * 0.50,
            scale: sc,
          });
        }
        if (initHash.wonderId) {
          const wObj = d.overlays.wonders.find((w) => w.id === initHash.wonderId);
          if (wObj) {
            setSelectedWonderId(wObj.id);
            setLayers((prev) => ({ ...prev, wonders: true }));
            setCityView(false);
            setRightSidebarOpen(true);
            if (!initHash.cam) {
              const [wgx, wgy] = getWonderBoardPos(wObj);
              setCamera({ gx: wgx + 2, gy: wgy, scale: 19 });
            }
          }
        } else if (initHash.roadCode) {
          const rd = getRoadProfile(initHash.roadCode);
          if (rd) {
            setSelectedRoadCode(rd.code);
            setLayers((prev) => ({ ...prev, roads: true }));
            setCityView(false);
            setRightSidebarOpen(true);
          }
        } else if (initHash.railId) {
          const rw = getRailProfile(initHash.railId);
          if (rw) {
            setSelectedRailId(rw.id);
            setLayers((prev) => ({ ...prev, railways: true }));
            setCityView(false);
            setRightSidebarOpen(true);
          }
        } else if (initHash.hubId) {
          const hb = getHubProfile(initHash.hubId);
          const hbRaw = d.overlays.hubs.find((h) => h.id === initHash.hubId);
          if (hb && hbRaw) {
            setSelectedHubId(hb.id);
            setLayers((prev) => ({ ...prev, hubs: true }));
            setCityView(false);
            setRightSidebarOpen(true);
            if (!initHash.cam) {
              setCamera({ gx: hbRaw.gx + 2, gy: hbRaw.gy, scale: 17.5 });
            }
          }
        } else if (initHash.riverName) {
          const rp = getRiverProfile(initHash.riverName);
          if (rp) {
            setSelectedRiverName(rp.name);
            setLayers((prev) => ({ ...prev, rivers: true }));
            setCityView(false);
            setRightSidebarOpen(true);
          }
        } else if (initHash.parkId) {
          const pkIdx = (d.parks ?? []).findIndex((pk) => pk.id === initHash.parkId);
          if (pkIdx >= 0) {
            const pk = d.parks[pkIdx];
            setSelectedParkIdx(pkIdx);
            setLayers((prev) => ({ ...prev, parks: true }));
            setCityView(false);
            setRightSidebarOpen(true);
            if (!initHash.cam) {
              setCamera({ gx: pk.gx + 2, gy: pk.gy, scale: 14.5 });
            }
          }
        } else if (initHash.comCode) {
          const comIdx = d.comuni.findIndex((c) => c.code === initHash.comCode);
          if (comIdx >= 0) {
            const com = d.comuni[comIdx];
            setSelectedComuneIdx(comIdx);
            setSelectedSllIdx(com.sllIdx);
            setCityView(false);
            setRightSidebarOpen(true);
            if (!initHash.cam) {
              setCamera({ gx: com.gx + 2, gy: com.gy, scale: 18 });
            }
          }
        } else if (initHash.cityCode) {
          const foundIdx = d.slls.findIndex(
            (s) =>
              s.code === initHash.cityCode ||
              String(s.id) === initHash.cityCode ||
              (initHash.cityCode === "0311" && s.name === "Bologna")
          );
          if (foundIdx >= 0) {
            setSelectedSllIdx(foundIdx);
            setRightSidebarOpen(true);
            if (!initHash.cam) {
              const sll = d.slls[foundIdx];
              const [gx, gy] = hexToBoard(sll.hqCol, sll.hqRow);
              setCamera({ gx: gx + 5, gy, scale: 14.5 });
            }
          }
        }
      })
      .catch((err) => console.error("Errore caricamento emiliaciv.json:", err));
  }, [initHash]);

  // Reset filtro istogramma al cambio lente
  useEffect(() => {
    setRangeFilter(null);
  }, [lensId]);

  // Sync stato -> URL hash (identico a ItaliaCiv: #lens=age&city=0815&com=037006&park=...&at=x,y,z&view=city|comune|park)
  useEffect(() => {
    if (!data) return;
    const p = new URLSearchParams();
    p.set("lens", lensId);
    if (selectedWonderId) {
      p.set("wonder", selectedWonderId);
    } else if (selectedRoadCode) {
      p.set("road", selectedRoadCode);
    } else if (selectedRailId) {
      p.set("rail", selectedRailId);
    } else if (selectedHubId) {
      p.set("hub", selectedHubId);
    } else if (selectedRiverName) {
      p.set("river", selectedRiverName);
    } else if (selectedParkIdx !== null && data.parks?.[selectedParkIdx]) {
      p.set("park", data.parks[selectedParkIdx].id);
    } else {
      if (selectedSllIdx !== null && data.slls[selectedSllIdx]) {
        p.set("city", data.slls[selectedSllIdx].code);
      }
      if (selectedComuneIdx !== null && data.comuni[selectedComuneIdx]) {
        p.set("com", data.comuni[selectedComuneIdx].code);
      }
    }
    p.set(
      "at",
      `${camera.gx.toFixed(1)},${camera.gy.toFixed(1)},${camera.scale.toFixed(2)}`
    );
    if (selectedWonderId) {
      p.set("view", "wonder");
    } else if (selectedRoadCode) {
      p.set("view", "road");
    } else if (selectedRailId) {
      p.set("view", "rail");
    } else if (selectedHubId) {
      p.set("view", "hub");
    } else if (selectedRiverName) {
      p.set("view", "river");
    } else if (selectedParkIdx !== null) {
      p.set("view", "park");
    } else if (selectedComuneIdx !== null) {
      p.set("view", "comune");
    } else if (cityView && selectedSllIdx !== null) {
      p.set("view", "city");
    }
    window.history.replaceState(null, "", `#${p.toString()}`);
  }, [
    camera,
    cityView,
    data,
    lensId,
    selectedComuneIdx,
    selectedHubId,
    selectedParkIdx,
    selectedRailId,
    selectedRiverName,
    selectedRoadCode,
    selectedSllIdx,
    selectedWonderId,
  ]);

  // Scorciatoie globali: / cerca, L scorre lenti, R risorse, ? aiuto, Esc chiudi
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        if (e.key === "Escape") {
          (e.target as HTMLElement).blur();
          setSearchFocused(false);
        }
        return;
      }
      if (e.key === "/" || (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      } else if (e.key.toLowerCase() === "l") {
        setLensId((prev) => {
          const i = LENSES.findIndex((x) => x.id === prev);
          return LENSES[(i + 1) % LENSES.length].id;
        });
      } else if (e.key.toLowerCase() === "r") {
        setLayers((prev) => ({ ...prev, resources: !prev.resources }));
      } else if (e.key === "?") {
        setHelpOpen((v) => !v);
      } else if (e.key === "Escape") {
        const hadPopover =
          lensPickerOpen ||
          layersMenuOpen ||
          terrainLegendOpen ||
          shareMenuOpen ||
          helpOpen ||
          almanacOpen ||
          yieldReport !== null;
        setLensPickerOpen(false);
        setLayersMenuOpen(false);
        setTerrainLegendOpen(false);
        setShareMenuOpen(false);
        setHelpOpen(false);
        setAlmanacOpen(false);
        setYieldReport(null);
        if (!hadPopover && advisorOpen) {
          setAdvisorOpen(false);
        } else if (!hadPopover && rightSidebarOpen) {
          setRightSidebarOpen(false);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    advisorOpen,
    almanacOpen,
    helpOpen,
    layersMenuOpen,
    lensPickerOpen,
    rightSidebarOpen,
    shareMenuOpen,
    terrainLegendOpen,
    yieldReport,
  ]);

  const clearInfraSelection = useCallback(() => {
    setSelectedRoadCode(null);
    setSelectedRailId(null);
    setSelectedHubId(null);
    setInfraReturnTo(null);
  }, []);

  const handleSelectSll = useCallback(
    (sllIdx: number, enterCity: boolean) => {
      if (!data) return;
      const sll = data.slls[sllIdx];
      if (!sll) return;
      setSelectedParkIdx(null);
      setParkReturnTo(null);
      setSelectedRiverName(null);
      setRiverReturnTo(null);
      clearInfraSelection();
      setSelectedWonderId(null);
      setWonderReturnTo(null);
      setSelectedSllIdx(sllIdx);
      setSelectedComuneIdx(null);
      setSelectedHexKey(null);
      setCityView(enterCity);
      setRightSidebarOpen(true);
      const [gx, gy] = hexToBoard(sll.hqCol, sll.hqRow);
      mapRef.current?.flyTo(gx + 3.5, gy, enterCity ? 15.5 : 12.5);
    },
    [clearInfraSelection, data]
  );

  const handleSelectComune = useCallback(
    (comIdx: number) => {
      if (!data) return;
      const com = data.comuni[comIdx];
      if (!com) return;
      setSelectedParkIdx(null);
      setParkReturnTo(null);
      setSelectedRiverName(null);
      setRiverReturnTo(null);
      clearInfraSelection();
      setSelectedWonderId(null);
      setWonderReturnTo(null);
      setSelectedSllIdx(com.sllIdx);
      setSelectedComuneIdx(comIdx);
      setSelectedHexKey(null);
      setCityView(false);
      setRightSidebarOpen(true);
      const targetScale = com.hexCount >= 20 ? 14.5 : com.hexCount >= 6 ? 17.5 : 21;
      mapRef.current?.flyTo(com.gx + 2, com.gy, targetScale);
    },
    [clearInfraSelection, data]
  );

  const handleSelectPark = useCallback(
    (parkIdx: number, returnTo?: { label: string; onBack: () => void }) => {
      if (!data) return;
      const pk = (data.parks ?? [])[parkIdx];
      if (!pk) return;
      setSelectedSllIdx(null);
      setSelectedComuneIdx(null);
      setSelectedHexKey(null);
      setSelectedRiverName(null);
      setRiverReturnTo(null);
      clearInfraSelection();
      setSelectedWonderId(null);
      setWonderReturnTo(null);
      setCityView(false);
      setSelectedParkIdx(parkIdx);
      setParkReturnTo(returnTo ?? null);
      setLayers((prev) => ({ ...prev, parks: true }));
      setRightSidebarOpen(true);
      const targetScale =
        pk.hexCount >= 25 ? 11.5 : pk.hexCount >= 8 ? 14.5 : 17.5;
      mapRef.current?.flyTo(pk.gx + 2, pk.gy, targetScale);
    },
    [clearInfraSelection, data]
  );

  const handleSelectRiver = useCallback(
    (riverName: string, returnTo?: { label: string; onBack: () => void }) => {
      if (!data) return;
      const rp = getRiverProfile(riverName);
      const canonicalName = rp?.name ?? riverName;
      setSelectedSllIdx(null);
      setSelectedComuneIdx(null);
      setSelectedHexKey(null);
      setSelectedParkIdx(null);
      setParkReturnTo(null);
      clearInfraSelection();
      setSelectedWonderId(null);
      setWonderReturnTo(null);
      setCityView(false);
      setSelectedRiverName(canonicalName);
      setShowRiverBasin(true);
      setRiverReturnTo(returnTo ?? null);
      setLayers((prev) => ({ ...prev, rivers: true }));
      setRightSidebarOpen(true);

      const polys = data.overlays.rivers.filter((rv) => rv.n === canonicalName);
      if (polys.length > 0) {
        const boardMaxX = (data.grid.cols - 1) * 1.5;
        const boardMaxY = (data.grid.rows - 1) * Math.sqrt(3);
        let minGx = Infinity;
        let maxGx = -Infinity;
        let minGy = Infinity;
        let maxGy = -Infinity;
        for (const rv of polys) {
          for (const [gx, gy] of rv.p) {
            const cgx = Math.max(0, Math.min(boardMaxX, gx));
            const cgy = Math.max(0, Math.min(boardMaxY, gy));
            if (cgx < minGx) minGx = cgx;
            if (cgx > maxGx) maxGx = cgx;
            if (cgy < minGy) minGy = cgy;
            if (cgy > maxGy) maxGy = cgy;
          }
        }
        const spanX = Math.max(6, maxGx - minGx);
        const spanY = Math.max(6, maxGy - minGy);
        const availW = Math.max(360, window.innerWidth - 420);
        const availH = Math.max(300, window.innerHeight - 160);
        const fitScale = Math.min(availW / spanX, availH / spanY) * 0.84;
        const targetScale = Math.max(5.8, Math.min(15.5, fitScale));
        const sbOffset = 190 / targetScale;
        mapRef.current?.flyTo(
          (minGx + maxGx) * 0.5 + sbOffset,
          (minGy + maxGy) * 0.5,
          targetScale
        );
      }
    },
    [clearInfraSelection, data]
  );

  const handleSelectRoad = useCallback(
    (code: string, returnTo?: { label: string; onBack: () => void }) => {
      if (!data) return;
      const rd = getRoadProfile(code);
      if (!rd) return;
      setSelectedSllIdx(null);
      setSelectedComuneIdx(null);
      setSelectedHexKey(null);
      setSelectedParkIdx(null);
      setParkReturnTo(null);
      setSelectedRiverName(null);
      setRiverReturnTo(null);
      setSelectedWonderId(null);
      setWonderReturnTo(null);
      setSelectedRailId(null);
      setSelectedHubId(null);
      setCityView(false);
      setSelectedRoadCode(rd.code);
      setInfraReturnTo(returnTo ?? null);
      setLayers((prev) => ({ ...prev, roads: true }));
      setRightSidebarOpen(true);

      const polys = data.overlays.roads.filter((r) => r.l === rd.code);
      if (polys.length > 0) {
        const boardMaxX = (data.grid.cols - 1) * 1.5;
        const boardMaxY = (data.grid.rows - 1) * Math.sqrt(3);
        let minGx = Infinity;
        let maxGx = -Infinity;
        let minGy = Infinity;
        let maxGy = -Infinity;
        for (const r of polys) {
          for (const [gx, gy] of r.p) {
            const cgx = Math.max(0, Math.min(boardMaxX, gx));
            const cgy = Math.max(0, Math.min(boardMaxY, gy));
            if (cgx < minGx) minGx = cgx;
            if (cgx > maxGx) maxGx = cgx;
            if (cgy < minGy) minGy = cgy;
            if (cgy > maxGy) maxGy = cgy;
          }
        }
        const spanX = Math.max(8, maxGx - minGx);
        const spanY = Math.max(8, maxGy - minGy);
        const availW = Math.max(360, window.innerWidth - 420);
        const availH = Math.max(300, window.innerHeight - 160);
        const fitScale = Math.min(availW / spanX, availH / spanY) * 0.84;
        const targetScale = Math.max(5.5, Math.min(15.0, fitScale));
        const sbOffset = 190 / targetScale;
        mapRef.current?.flyTo(
          (minGx + maxGx) * 0.5 + sbOffset,
          (minGy + maxGy) * 0.5,
          targetScale
        );
      }
    },
    [data]
  );

  const handleSelectRail = useCallback(
    (id: string, returnTo?: { label: string; onBack: () => void }) => {
      if (!data) return;
      const rw = getRailProfile(id);
      if (!rw) return;
      setSelectedSllIdx(null);
      setSelectedComuneIdx(null);
      setSelectedHexKey(null);
      setSelectedParkIdx(null);
      setParkReturnTo(null);
      setSelectedRiverName(null);
      setRiverReturnTo(null);
      setSelectedWonderId(null);
      setWonderReturnTo(null);
      setSelectedRoadCode(null);
      setSelectedHubId(null);
      setCityView(false);
      setSelectedRailId(rw.id);
      setInfraReturnTo(returnTo ?? null);
      setLayers((prev) => ({ ...prev, railways: true }));
      setRightSidebarOpen(true);

      const polys = data.overlays.railways.filter((r) => r.id === rw.id);
      if (polys.length > 0) {
        const boardMaxX = (data.grid.cols - 1) * 1.5;
        const boardMaxY = (data.grid.rows - 1) * Math.sqrt(3);
        let minGx = Infinity;
        let maxGx = -Infinity;
        let minGy = Infinity;
        let maxGy = -Infinity;
        for (const r of polys) {
          for (const [gx, gy] of r.p) {
            const cgx = Math.max(0, Math.min(boardMaxX, gx));
            const cgy = Math.max(0, Math.min(boardMaxY, gy));
            if (cgx < minGx) minGx = cgx;
            if (cgx > maxGx) maxGx = cgx;
            if (cgy < minGy) minGy = cgy;
            if (cgy > maxGy) maxGy = cgy;
          }
        }
        const spanX = Math.max(8, maxGx - minGx);
        const spanY = Math.max(8, maxGy - minGy);
        const availW = Math.max(360, window.innerWidth - 420);
        const availH = Math.max(300, window.innerHeight - 160);
        const fitScale = Math.min(availW / spanX, availH / spanY) * 0.84;
        const targetScale = Math.max(5.5, Math.min(15.0, fitScale));
        const sbOffset = 190 / targetScale;
        mapRef.current?.flyTo(
          (minGx + maxGx) * 0.5 + sbOffset,
          (minGy + maxGy) * 0.5,
          targetScale
        );
      }
    },
    [data]
  );

  const handleSelectHub = useCallback(
    (id: string, returnTo?: { label: string; onBack: () => void }) => {
      if (!data) return;
      const hbProfile = getHubProfile(id);
      const hbRaw = data.overlays.hubs.find((h) => h.id === id);
      if (!hbProfile || !hbRaw) return;
      setSelectedSllIdx(null);
      setSelectedComuneIdx(null);
      setSelectedHexKey(null);
      setSelectedParkIdx(null);
      setParkReturnTo(null);
      setSelectedRiverName(null);
      setRiverReturnTo(null);
      setSelectedWonderId(null);
      setWonderReturnTo(null);
      setSelectedRoadCode(null);
      setSelectedRailId(null);
      setCityView(false);
      setSelectedHubId(hbProfile.id);
      setInfraReturnTo(returnTo ?? null);
      setLayers((prev) => ({ ...prev, hubs: true }));
      setRightSidebarOpen(true);

      const targetScale = 17.5;
      const sbOffset = 190 / targetScale;
      mapRef.current?.flyTo(hbRaw.gx + sbOffset, hbRaw.gy, targetScale);
    },
    [data]
  );

  const handleSelectWonder = useCallback(
    (wonderId: string, returnTo?: { label: string; onBack: () => void }) => {
      if (!data) return;
      const w = data.overlays.wonders.find((item) => item.id === wonderId);
      if (!w) return;
      setSelectedSllIdx(null);
      setSelectedComuneIdx(null);
      setSelectedHexKey(null);
      setSelectedParkIdx(null);
      setParkReturnTo(null);
      setSelectedRiverName(null);
      setRiverReturnTo(null);
      clearInfraSelection();
      setCityView(false);
      setSelectedWonderId(w.id);
      setWonderReturnTo(returnTo ?? null);
      setLayers((prev) => ({ ...prev, wonders: true }));
      setRightSidebarOpen(true);
      const [wgx, wgy] =
        w.kind === "unesco" ? getWonderBoardPos(w) : [w.gx, w.gy];
      const targetScale = 19;
      const sbOffset = 190 / targetScale;
      mapRef.current?.flyTo(wgx + sbOffset, wgy, targetScale);
    },
    [clearInfraSelection, data]
  );

  const handleSelectHex = useCallback(
    (hex: RawHexTuple | null) => {
      if (!hex || hex[HEX_IDX.KIND] !== 4) {
        setSelectedComuneIdx(null);
        setSelectedHexKey(null);
        setSelectedParkIdx(null);
        setParkReturnTo(null);
        setSelectedRiverName(null);
        setRiverReturnTo(null);
        clearInfraSelection();
        setSelectedWonderId(null);
        setWonderReturnTo(null);
        if (selectedSllIdx !== null) {
          setSelectedSllIdx(null);
          setCityView(false);
        }
        return;
      }
      setSelectedParkIdx(null);
      setParkReturnTo(null);
      setSelectedRiverName(null);
      setRiverReturnTo(null);
      clearInfraSelection();
      setSelectedWonderId(null);
      setWonderReturnTo(null);
      setSelectedSllIdx(hex[HEX_IDX.SLL_IDX]);
      setSelectedComuneIdx(hex[HEX_IDX.COM_IDX]);
      setSelectedHexKey(`${hex[HEX_IDX.COL]},${hex[HEX_IDX.ROW]}`);
      setCityView(false);
      setRightSidebarOpen(true);
      const com = data?.comuni[hex[HEX_IDX.COM_IDX]];
      if (com) {
        const [gx, gy] = hexToBoard(hex[HEX_IDX.COL], hex[HEX_IDX.ROW]);
        mapRef.current?.flyTo(gx + 1.5, gy, Math.max(camera.scale, 16));
      }
    },
    [camera.scale, clearInfraSelection, data, selectedSllIdx]
  );

  const handleSelectHexCoords = useCallback((col: number, row: number) => {
    setSelectedHexKey(`${col},${row}`);
    const [gx, gy] = hexToBoard(col, row);
    mapRef.current?.flyTo(gx + 1.2, gy, 21);
  }, []);

  const searchResults = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return data.slls
        .filter((s) => s.isERLead)
        .slice(0, 8)
        .map((s) => ({
          kind: "Città (SLL)" as const,
          label: s.name,
          sub: `${fmtCompact(s.pop)} ab. · ${s.specTitle}`,
          onPick: () => handleSelectSll(s.idx, true),
        }));
    }
    const items: {
      kind: string;
      label: string;
      sub: string;
      onPick: () => void;
    }[] = [];

    for (const s of data.slls) {
      if (s.name.toLowerCase().includes(q)) {
        items.push({
          kind: s.isERLead ? "Sistema Locale" : "SLL extra-regionale",
          label: s.name,
          sub: s.isERLead
            ? `${fmtCompact(s.pop)} ab. · ${s.hexCount} esagoni`
            : `${fmtCompact(s.pop)} ab. (${s.regLabel}) · fuori ER`,
          onPick: () => handleSelectSll(s.idx, true),
        });
      }
    }
    for (const c of data.comuni) {
      if (c.name.toLowerCase().includes(q) || c.sigla.toLowerCase() === q) {
        items.push({
          kind: `Comune (${c.sigla})`,
          label: c.name,
          sub: `${c.pop.toLocaleString("it-IT")} ab. · €${(c.income / 1000).toFixed(1)}K`,
          onPick: () => {
            setSelectedSllIdx(null);
            setCityView(false);
            handleSelectComune(c.idx);
          },
        });
      }
    }
    for (const pk of data.parks ?? []) {
      if (
        pk.name.toLowerCase().includes(q) ||
        pk.shortName.toLowerCase().includes(q) ||
        (q.includes("parco") && pk.kind === "nazionale")
      ) {
        items.push({
          kind:
            pk.kind === "nazionale"
              ? "Parco Nazionale"
              : pk.kind === "interregionale"
              ? "Parco Interreg."
              : "Parco Regionale",
          label: pk.shortName,
          sub: `${pk.areaKm2} km² · ${pk.hexCount} esagoni`,
          onPick: () => handleSelectPark(pk.idx),
        });
      }
    }
    for (const rv of Object.values(RIVERS_CATALOG)) {
      if (
        rv.name.toLowerCase().includes(q) ||
        rv.displayTitle.toLowerCase().includes(q) ||
        (q.includes("fiume") && rv.isER) ||
        (q.includes("torrente") && rv.displayTitle.toLowerCase().includes("torrente"))
      ) {
        items.push({
          kind: rv.isER ? "Fiume ER" : "Fiume limite ER",
          label: rv.displayTitle,
          sub: `${rv.lengthKm} km · ${rv.mouth}`,
          onPick: () => handleSelectRiver(rv.name),
        });
      }
    }
    for (const w of data.overlays.wonders) {
      const wd = getWonderInfo(w.id);
      if (
        w.name.toLowerCase().includes(q) ||
        w.city.toLowerCase().includes(q) ||
        (wd?.shortTitle.toLowerCase().includes(q) ?? false) ||
        q.includes("unesco") ||
        q.includes("meravigli")
      ) {
        items.push({
          kind: w.kind === "unesco" ? "Meraviglia UNESCO" : "Parco Nazionale",
          label: wd?.shortTitle ?? w.name,
          sub: `${w.city} · UNESCO ${w.year}`,
          onPick: () => handleSelectWonder(w.id),
        });
      }
    }
    for (const rd of ER_ROADS_LIST) {
      if (
        rd.code.toLowerCase().includes(q) ||
        rd.name.toLowerCase().includes(q) ||
        rd.route.toLowerCase().includes(q) ||
        q.includes("autostrad") ||
        q.includes("strada")
      ) {
        items.push({
          kind: rd.kindLabel,
          label: rd.displayTitle,
          sub: `${rd.lengthErKm} km in ER · ${rd.route}`,
          onPick: () => handleSelectRoad(rd.code),
        });
      }
    }
    for (const rw of ER_RAILS_LIST) {
      if (
        rw.shortName.toLowerCase().includes(q) ||
        rw.name.toLowerCase().includes(q) ||
        rw.route.toLowerCase().includes(q) ||
        rw.mainStations.some((st) => st.toLowerCase().includes(q)) ||
        q.includes("ferrovi") ||
        q.includes("treno") ||
        (q.includes("alta velocit") && rw.kind === "av")
      ) {
        items.push({
          kind: rw.kind === "av" ? "Alta Velocità" : "Ferrovia ER",
          label: rw.shortName,
          sub: `${rw.lengthErKm} km in ER · max ${rw.maxSpeedKmh} km/h`,
          onPick: () => handleSelectRail(rw.id),
        });
      }
    }
    for (const hb of ER_HUBS_LIST) {
      if (
        hb.shortName.toLowerCase().includes(q) ||
        hb.name.toLowerCase().includes(q) ||
        hb.code.toLowerCase() === q ||
        hb.city.toLowerCase().includes(q) ||
        (q.includes("aeroport") && hb.kind === "airport") ||
        (q.includes("porto") && hb.kind === "port")
      ) {
        items.push({
          kind: hb.kind === "port" ? "Porto" : `Aeroporto (${hb.code})`,
          label: hb.shortName,
          sub: `${hb.city} · ${hb.metric}`,
          onPick: () => handleSelectHub(hb.id),
        });
      }
    }
    return items.slice(0, 12);
  }, [
    data,
    handleSelectComune,
    handleSelectHub,
    handleSelectPark,
    handleSelectRail,
    handleSelectRiver,
    handleSelectRoad,
    handleSelectSll,
    handleSelectWonder,
    searchQuery,
  ]);

  if (!data) {
    return (
      <div className="civ-loading-screen">
        <div className="civ-loading-box">
          <div className="civ-eyebrow">EMILIACIV · SCALA 10×</div>
          <h1>Generazione della Mappa Strategica...</h1>
          <p>Caricamento dei 2.401 esagoni, 31 Sistemi Locali ER e 330 Comuni</p>
        </div>
      </div>
    );
  }

  const reg = data.region;
  const activeLens = LENSES.find((l) => l.id === lensId) ?? LENSES[0];
  const lStats = data.lensStats[lensId];
  const activeMapLayerCount =
    (layers.rivers ? 1 : 0) +
    (layers.roads ? 1 : 0) +
    (layers.railways ? 1 : 0) +
    (layers.hubs ? 1 : 0) +
    (layers.wonders ? 1 : 0) +
    (layers.parks ? 1 : 0) +
    (layers.comBorders ? 1 : 0);

  const selectedCityObj =
    selectedSllIdx !== null ? data.slls[selectedSllIdx] ?? null : null;
  const selectedComObj =
    selectedComuneIdx !== null ? data.comuni[selectedComuneIdx] ?? null : null;
  const selectedParkObj =
    selectedParkIdx !== null ? (data.parks ?? [])[selectedParkIdx] ?? null : null;
  const selectedRiverObj = getRiverProfile(selectedRiverName);
  const selectedRoadObj = getRoadProfile(selectedRoadCode);
  const selectedRailObj = getRailProfile(selectedRailId);
  const selectedHubObj = getHubProfile(selectedHubId);
  const selectedWonderObj =
    selectedWonderId !== null
      ? data.overlays.wonders.find((w) => w.id === selectedWonderId) ?? null
      : null;

  return (
    <div className="civ-root">
      {/* 1. BARRA SUPERIORE STILE CIVILIZATION (7 RESE + RICERCA + STRUMENTI) */}
      <header className="civ-topbar">
        <div className="civ-topbar-left">
          <button
            className="civ-star-emblem"
            onClick={() => {
              setSelectedSllIdx(null);
              setSelectedComuneIdx(null);
              setSelectedParkIdx(null);
              setParkReturnTo(null);
              setSelectedRiverName(null);
              setRiverReturnTo(null);
              clearInfraSelection();
              setSelectedWonderId(null);
              setWonderReturnTo(null);
              setCityView(false);
              setRightSidebarOpen(true);
              mapRef.current?.resetCamera();
            }}
            title="EmiliaCiv — Torna alla panoramica regionale"
            aria-label="EmiliaCiv — Torna alla panoramica regionale"
          >
            <IconStar size={13} />
          </button>

          <CivTip
            title="Popolazione Emilia-Romagna"
            body="Residenti al 1° gennaio 2025 (ISTAT POSAS). Clicca per la classifica dei 31 Sistemi Locali dell'Emilia-Romagna."
            inline
          >
            <button
              className="civ-top-yield"
              onClick={() => setYieldReport("pop")}
            >
              <IconPop size={14} />
              <strong style={{ color: "#e8dcc0" }}>{fmtCompact(reg.pop)}</strong>
            </button>
          </CivTip>

          <CivTip
            title="Cibo · Agricoltura"
            badge="#5 in Italia"
            body="Occupati residenti in agricoltura, silvicoltura e pesca (Censimento ISTAT). Clicca per classifica."
            inline
          >
            <button
              className="civ-top-yield"
              onClick={() => setYieldReport("food")}
            >
              <IconFood size={14} />
              <strong style={{ color: "#7fbf3f" }}>
                {fmtCompact(reg.yields.food)}
              </strong>
            </button>
          </CivTip>

          <CivTip
            title="Produzione · Industria"
            badge="#3 in Italia"
            body="Addetti medi annui in manifattura, estrazione, energia e costruzioni (ISTAT ASIA 2024). Clicca per classifica."
            inline
          >
            <button
              className="civ-top-yield"
              onClick={() => setYieldReport("prod")}
            >
              <IconProd size={14} />
              <strong style={{ color: "#d9823b" }}>
                {fmtCompact(reg.yields.prod)}
              </strong>
            </button>
          </CivTip>

          <CivTip
            title="Oro · PIL Regionale"
            badge="#4 in Italia"
            body="Prodotto Interno Lordo a prezzi correnti (Eurostat NUTS 3, 2023). Clicca per classifica."
            inline
          >
            <button
              className="civ-top-yield"
              onClick={() => setYieldReport("gold")}
            >
              <IconGold size={14} />
              <strong style={{ color: "#f2c94c" }}>
                €{reg.yields.gold.toFixed(0)} mld
              </strong>
            </button>
          </CivTip>

          <CivTip
            title="Scienza · Conoscenza e ICT"
            badge="#4 in Italia"
            body="Addetti in informazione, comunicazione e attività professionali/scientifiche (ISTAT ASIA 2024). Clicca per classifica."
            inline
          >
            <button
              className="civ-top-yield"
              onClick={() => setYieldReport("sci")}
            >
              <IconScience size={14} />
              <strong style={{ color: "#5fa8e0" }}>
                {fmtCompact(reg.yields.sci)}
              </strong>
            </button>
          </CivTip>

          <CivTip
            title="Cultura · Arti e Spettacolo"
            badge="#3 in Italia"
            body="Addetti in attività artistiche, teatri, musei, sport e intrattenimento (ISTAT ASIA 2024). Clicca per classifica."
            inline
          >
            <button
              className="civ-top-yield"
              onClick={() => setYieldReport("cul")}
            >
              <IconCulture size={14} />
              <strong style={{ color: "#b37feb" }}>
                {fmtCompact(reg.yields.cul)}
              </strong>
            </button>
          </CivTip>

          <CivTip
            title="Disoccupazione"
            badge="IT 7,1%"
            body="Persone in cerca di occupazione diviso le forze di lavoro (Censimento ISTAT 2024). Clicca per classifica."
            inline
          >
            <button
              className="civ-top-yield"
              onClick={() => setYieldReport("unemp")}
            >
              <IconWork size={14} />
              <strong style={{ color: "#e8dcc0" }}>
                {(reg.unemp * 100).toFixed(1).replace(".", ",")}%
              </strong>
            </button>
          </CivTip>
        </div>

        <div className="civ-topbar-right">
          {/* Barra Cerca */}
          <div className="civ-search-wrap">
            <span className="civ-search-ico"><IconSearch size={13} /></span>
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Cerca..."
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
            />
            <kbd>/</kbd>

            {searchFocused && searchResults.length > 0 && (
              <div className="civ-search-popover">
                {searchResults.map((item, idx) => (
                  <button
                    key={idx}
                    className="civ-search-item"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      item.onPick();
                      setSearchQuery("");
                      setSearchFocused(false);
                    }}
                  >
                    <div>
                      <strong>{item.label}</strong>
                      <small>{item.sub}</small>
                    </div>
                    <span className="civ-search-tag">{item.kind}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <CivTip
            title="Consiglieri & Cartografo"
            body="8 consiglieri tematici con scatter plot Reddito/Lavoro, uso del suolo e tabella di tutti i 330 Comuni."
            inline
          >
            <button
              className={`civ-top-icon-btn ${advisorOpen ? "active" : ""}`}
              aria-label="Consiglieri e Cartografo"
              onClick={() =>
                setAdvisorOpen((v) => {
                  const next = !v;
                  if (next) setRightSidebarOpen(false);
                  return next;
                })
              }
            >
              <IconAdvisors size={15} />
            </button>
          </CivTip>

          <div className="civ-rel">
            <CivTip
              title="Condividi o Esporta"
              body="Copia il link esatto alla vista attuale o scarica uno screenshot PNG 1600×900."
              inline
            >
              <button
                className={`civ-top-icon-btn ${shareMenuOpen ? "active" : ""}`}
                aria-label="Condividi o Esporta"
                onClick={() => setShareMenuOpen((v) => !v)}
              >
                <IconShare size={14} />
              </button>
            </CivTip>
            {shareMenuOpen && (
              <div className="civ-share-popover">
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(window.location.href);
                    setCopiedMsg(true);
                    setTimeout(() => setCopiedMsg(false), 1800);
                  }}
                >
                  {copiedMsg ? "✓ Link copiato!" : "📋 Copia link a questa vista"}
                </button>
                <button
                  onClick={() => {
                    mapRef.current?.exportPng();
                    setShareMenuOpen(false);
                  }}
                >
                  🖼 Scarica immagine PNG (1600×900)
                </button>
              </div>
            )}
          </div>

          <CivTip title="Scorciatoie (?)" body="Mostra tutti i comandi rapidi da tastiera e mouse." inline>
            <button
              className={`civ-top-icon-btn ${helpOpen ? "active" : ""}`}
              onClick={() => setHelpOpen((v) => !v)}
            >
              ?
            </button>
          </CivTip>

          <CivTip title="Almanacco di EmiliaCiv" body="Metodologia, regole di calcolo, fonti ISTAT/MEF/Eurostat e legende." inline>
            <button
              className={`civ-top-icon-btn ${almanacOpen ? "active" : ""}`}
              aria-label="Almanacco di EmiliaCiv"
              onClick={() => setAlmanacOpen(true)}
            >
              <IconAlmanac size={15} />
            </button>
          </CivTip>
        </div>
      </header>

      {/* 2. AREA CENTRALE DELLA MAPPA STRATEGICA 2D */}
      <main className="civ-stage">
        <CivMapCanvas
          ref={mapRef}
          data={data}
          lensId={lensId}
          rangeFilter={rangeFilter}
          layers={layers}
          selectedSllIdx={selectedSllIdx}
          cityView={cityView}
          selectedComuneIdx={selectedComuneIdx}
          selectedParkIdx={selectedParkIdx}
          selectedRiverName={selectedRiverName}
          showRiverBasin={showRiverBasin}
          selectedRoadCode={selectedRoadCode}
          selectedRailId={selectedRailId}
          selectedHubId={selectedHubId}
          selectedWonderId={selectedWonderId}
          selectedHexKey={selectedHexKey}
          camera={camera}
          onCameraChange={setCamera}
          onSelectSll={handleSelectSll}
          onSelectPark={(pkIdx) => handleSelectPark(pkIdx)}
          onSelectRiver={(rName) => handleSelectRiver(rName)}
          onSelectRoad={(code) => handleSelectRoad(code)}
          onSelectRail={(id) => handleSelectRail(id)}
          onSelectHub={(id) => handleSelectHub(id)}
          onSelectWonder={(wId) => handleSelectWonder(wId)}
          onSelectHex={handleSelectHex}
        />

        {/* TARGA ESPLICATIVA IN ALTO A SINISTRA IN VISTA MERAVIGLIA / FIUME / PARCO / CITTÀ / COMUNE */}
        {selectedWonderObj && !advisorOpen ? (
          (() => {
            const wd = getWonderInfo(selectedWonderObj.id);
            return (
              <div className="civ-cityview-plaque">
                <div className="cvp-head">
                  <span className="cvp-gold-dot" />
                  <strong>
                    {(wd?.shortTitle ?? selectedWonderObj.name).toUpperCase()}
                  </strong>
                  <span style={{ whiteSpace: "nowrap" }}>· UNESCO {selectedWonderObj.year}</span>
                </div>
                <div className="cvp-row">
                  <span className="cvp-pill">🏛</span>
                  <span>
                    {selectedWonderObj.city} ·{" "}
                    {wd?.keyMetricValue ?? selectedWonderObj.name}
                  </span>
                </div>
                <div className="cvp-row">
                  <span className="cvp-pill">🏺</span>
                  <span>{wd?.era ?? "Patrimonio Mondiale UNESCO"}</span>
                </div>
              </div>
            );
          })()
        ) : selectedRoadObj && !advisorOpen ? (
          <div className="civ-cityview-plaque">
            <div className="cvp-head">
              <span className="cvp-amber-dot" />
              <strong>{selectedRoadObj.displayTitle.toUpperCase()}</strong>
              <span>· {selectedRoadObj.lengthErKm} km</span>
            </div>
            <div className="cvp-row">
              <span className="cvp-pill">🛣</span>
              <span>arteria evidenziata · {selectedRoadObj.provinces.join(" · ")}</span>
            </div>
            <div className="cvp-row">
              <span className="cvp-pill">📍</span>
              <span>{selectedRoadObj.route}</span>
            </div>
          </div>
        ) : selectedRailObj && !advisorOpen ? (
          <div className="civ-cityview-plaque">
            <div className="cvp-head">
              <span className="cvp-rail-dot" />
              <strong>{selectedRailObj.shortName.toUpperCase()}</strong>
              <span>· {selectedRailObj.maxSpeedKmh} km/h</span>
            </div>
            <div className="cvp-row">
              <span className="cvp-pill">{selectedRailObj.kind === "av" ? "🚄" : "🚆"}</span>
              <span>linea ferroviaria evidenziata · {selectedRailObj.lengthErKm} km ER</span>
            </div>
            <div className="cvp-row">
              <span className="cvp-pill">📍</span>
              <span>{selectedRailObj.route}</span>
            </div>
          </div>
        ) : selectedHubObj && !advisorOpen ? (
          <div className="civ-cityview-plaque">
            <div className="cvp-head">
              <span className="cvp-hub-dot" />
              <strong>{selectedHubObj.shortName.toUpperCase()}</strong>
              <span>· {selectedHubObj.code}</span>
            </div>
            <div className="cvp-row">
              <span className="cvp-pill">{selectedHubObj.kind === "port" ? "⚓" : "✈"}</span>
              <span>{selectedHubObj.metric}</span>
            </div>
            <div className="cvp-row">
              <span className="cvp-pill">📍</span>
              <span>{selectedHubObj.city} ({selectedHubObj.prov})</span>
            </div>
          </div>
        ) : selectedRiverObj && !advisorOpen ? (
          <div className="civ-cityview-plaque">
            <div className="cvp-head">
              <span className="cvp-aqua-dot" />
              <strong>{selectedRiverObj.displayTitle.toUpperCase()}</strong>
              <span>· {selectedRiverObj.lengthKm} km</span>
            </div>
            <div className="cvp-row">
              <span className="cvp-pill">🌊</span>
              <span>
                {showRiverBasin && data.overlays.riverBasins?.[selectedRiverObj.name]
                  ? `corso e bacino evidenziati · ${data.overlays.riverBasins[selectedRiverObj.name].areaErKm2.toLocaleString("it-IT")} km² in ER`
                  : `corso evidenziato sulla mappa · bacino ${selectedRiverObj.basinKm2.toLocaleString("it-IT")} km²`}
              </span>
            </div>
            <div className="cvp-row">
              <span className="cvp-pill">📍</span>
              <span>{selectedRiverObj.source} → {selectedRiverObj.mouth}</span>
            </div>
          </div>
        ) : selectedParkObj && !advisorOpen ? (
          <div className="civ-cityview-plaque">
            <div className="cvp-head">
              <span className="cvp-emerald-dot" />
              <strong>{selectedParkObj.shortName.toUpperCase()}</strong>
              <span>· {selectedParkObj.hexCount} esagoni</span>
            </div>
            <div className="cvp-row">
              <span className="cvp-pill">🌲</span>
              <span>perimetro verde = estensione esagonale area protetta</span>
            </div>
            <div className="cvp-row">
              <span className="cvp-pill">⛰</span>
              <span>
                {selectedParkObj.areaKm2.toLocaleString("it-IT")} km² in ER ·{" "}
                {selectedParkObj.elevMin}–{selectedParkObj.elevMax} m s.l.m.
              </span>
            </div>
          </div>
        ) : selectedComObj && !advisorOpen ? (
          <div className="civ-cityview-plaque">
            <div className="cvp-head">
              <span className="cvp-gold-dot" />
              <strong>{selectedComObj.name.toUpperCase()} ({selectedComObj.sigla})</strong>
              <span>· {selectedComObj.hexCount} esagoni</span>
            </div>
            <div className="cvp-row">
              <span className="cvp-pill">⬡</span>
              <span>perimetro oro = confini comunali · ciano = SLL {selectedCityObj?.name}</span>
            </div>
            <div className="cvp-row">
              <span className="cvp-pill">📍</span>
              <span>etichette = quartieri e frazioni ufficiali ISTAT</span>
            </div>
          </div>
        ) : (
          cityView &&
          selectedCityObj &&
          !advisorOpen && (
            <div className="civ-cityview-plaque">
              <div className="cvp-head">
                <span className="cvp-cyan-dot" />
                <strong>{selectedCityObj.name.toUpperCase()}</strong>
                <span>· {selectedCityObj.hexCount} esagoni</span>
              </div>
              <div className="cvp-row">
                <span className="cvp-pill">≈ ab.</span>
                <span>residenti stimati per esagono (9,35 km²)</span>
              </div>
              <div className="cvp-row">
                <span className="cvp-pill">%</span>
                <span>quota uso del suolo prevalente (WorldCover)</span>
              </div>
              <div className="cvp-row">
                <span className="cvp-pill">⬡</span>
                <span>distretti reali (ISTAT ASIA, QL ≥ 1,25, posiz. schematica)</span>
              </div>
            </div>
          )
        )}

        {/* LEGENDA CON ISTOGRAMMA FILTRABILE IN ALTO A DESTRA (accanto alla sidebar) */}
        {lensId !== "terrain" && lStats && (
          <div
            className={`civ-legend-card ${
              rightSidebarOpen ? "shifted-left" : "below-reopen"
            }`}
          >
            <div className="lg-head">
              <strong>{activeLens.name}</strong>
              <div className="lg-btns">
                {rangeFilter && (
                  <button
                    className="lg-mini-btn"
                    onClick={() => setRangeFilter(null)}
                    title="Azzera filtro intervallo"
                  >
                    Reset
                  </button>
                )}
                <button
                  className="lg-mini-btn"
                  onClick={() => setLegendExpanded((v) => !v)}
                  title="Mostra/nascondi istogramma e filtro"
                >
                  {legendExpanded ? "−" : "+"}
                </button>
                <button
                  className="lg-mini-btn"
                  onClick={() => setLensId("terrain")}
                  title="Torna alla mappa Terreno"
                >
                  ✕
                </button>
              </div>
            </div>

            <div
              className="lg-ramp"
              style={{
                background: `linear-gradient(90deg, ${activeLens.ramp.join(",")})`,
              }}
            />

            <div className="lg-labels">
              {lensId === "elevation" ? (
                <>
                  <span>&lt; 0 m</span>
                  <span>100 m</span>
                  <span>550 m</span>
                  <span>≥ 1.350 m</span>
                </>
              ) : (
                <>
                  <span>≤ {activeLens.shortFormat(lStats.p02)}</span>
                  <span>{activeLens.shortFormat(lStats.p50)}</span>
                  <span>≥ {activeLens.shortFormat(lStats.p98)}</span>
                </>
              )}
            </div>

            {legendExpanded && (
              <div className="lg-hist-box">
                <div className="lg-hist-bars">
                  {lStats.hist.map((cnt, bi) => {
                    const maxCnt = Math.max(...lStats.hist, 1);
                    const nBins = lStats.hist.length;
                    const binLo = activeLens.log
                      ? Math.pow(
                          10,
                          Math.log10(Math.max(lStats.p02, 0.5)) +
                            (bi / nBins) *
                              (Math.log10(lStats.p98) -
                                Math.log10(Math.max(lStats.p02, 0.5)))
                        )
                      : lStats.p02 +
                        (bi / nBins) * (lStats.p98 - lStats.p02);
                    const binHi = activeLens.log
                      ? Math.pow(
                          10,
                          Math.log10(Math.max(lStats.p02, 0.5)) +
                            ((bi + 1) / nBins) *
                              (Math.log10(lStats.p98) -
                                Math.log10(Math.max(lStats.p02, 0.5)))
                        )
                      : lStats.p02 +
                        ((bi + 1) / nBins) * (lStats.p98 - lStats.p02);
                    const inSel =
                      !rangeFilter ||
                      (binHi >= rangeFilter[0] && binLo <= rangeFilter[1]);
                    const midVal = (binLo + binHi) * 0.5;
                    const barRgb =
                      lensId === "elevation"
                        ? sampleHypsometric(midVal)
                        : sampleRamp(
                            midVal,
                            lStats.p02,
                            lStats.p98,
                            activeLens.ramp,
                            activeLens.log
                          );
                    return (
                      <div
                        key={bi}
                        className={`lg-bar ${inSel ? "active" : "dim"}`}
                        style={{
                          height: `${Math.max(8, (cnt / maxCnt) * 100)}%`,
                          backgroundColor: `rgb(${barRgb[0]},${barRgb[1]},${barRgb[2]})`,
                        }}
                        title={`${activeLens.shortFormat(binLo)} – ${activeLens.shortFormat(binHi)}: ${cnt} esagoni (clicca per filtrare)`}
                        onClick={() => {
                          if (
                            rangeFilter &&
                            Math.abs(rangeFilter[0] - binLo) < 1e-4
                          ) {
                            setRangeFilter(null);
                          } else {
                            setRangeFilter([binLo, binHi]);
                          }
                        }}
                      />
                    );
                  })}
                </div>
                <div className="lg-source-note">{activeLens.sourceNote}</div>
              </div>
            )}
          </div>
        )}

        {/* LEGENDA COMPATTA VISTA TERRENO (richiudibile) */}
        {lensId === "terrain" && (
          <div
            className={`civ-terrain-legend-wrap ${
              rightSidebarOpen ? "shifted-left" : ""
            }`}
          >
            <button
              className={`civ-terrain-legend-btn ${terrainLegendOpen ? "active" : ""}`}
              onClick={() => setTerrainLegendOpen((v) => !v)}
              aria-expanded={terrainLegendOpen}
              aria-label="Apri o chiudi legenda terreno"
            >
              <IconLayers size={12} /> Legenda {terrainLegendOpen ? "▴" : "▾"}
            </button>
            {terrainLegendOpen && (
              <div className="civ-terrain-legend-card" role="region" aria-label="Legenda mappa terreno">
                <div className="tl-head">
                  <strong>LEGENDA TERRENO</strong>
                  <button
                    className="lg-mini-btn"
                    onClick={() => setTerrainLegendOpen(false)}
                    aria-label="Chiudi legenda terreno"
                  >
                    ✕
                  </button>
                </div>
                <div className="tl-group">
                  <span className="tl-title">BIOMI & RILIEVI</span>
                  <div className="tl-grid">
                    {[
                      [6, "Coltivi padani"],
                      [5, "Praterie / colline"],
                      [4, "Arbusteto"],
                      [1, "Bosco e macchia"],
                      [2, "Bosco latifoglie"],
                      [3, "Bosco conifere"],
                      [7, "Zone umide / delta"],
                      [9, "Rocce e crinali"],
                    ].map(([bIdx, lbl]) => {
                      const rgb = BIOME_COLORS[bIdx as number] ?? [120, 140, 80];
                      return (
                        <span key={lbl} className="tl-item">
                          <i
                            className="tl-swatch"
                            style={{ background: `rgb(${rgb[0]},${rgb[1]},${rgb[2]})` }}
                          />
                          {lbl}
                        </span>
                      );
                    })}
                  </div>
                </div>
                <div className="tl-group">
                  <span className="tl-title">RETI E SIMBOLI INTERATTIVI</span>
                  <div className="tl-grid">
                    <span className="tl-item">
                      <i className="tl-line" style={{ background: "#eba838", border: "1px solid #472a15" }} />
                      Autostrade (cliccabili)
                    </span>
                    <span className="tl-item">
                      <i className="tl-line" style={{ background: "#b84238", border: "1px solid #f7cfc4" }} />
                      Ferrovie AV (cliccabili)
                    </span>
                    <span className="tl-item">
                      <i className="tl-line" style={{ background: "#4ce0ff" }} />
                      Fiumi (cliccabili)
                    </span>
                    <span className="tl-item">🏛 UNESCO · ⚓✈ Hub</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* PULSANTE RIAPRI SCHEDA REGIONE SE CHIUSA */}
        {!rightSidebarOpen && (
          <button
            className="civ-reopen-sb-btn"
            onClick={() => setRightSidebarOpen(true)}
          >
            <IconScroll size={13} /> Scheda{" "}
            {selectedRoadObj
              ? selectedRoadObj.code
              : selectedRailObj
              ? selectedRailObj.shortName
              : selectedHubObj
              ? selectedHubObj.shortName
              : selectedRiverObj
              ? selectedRiverObj.displayTitle
              : selectedParkObj
              ? selectedParkObj.shortName
              : selectedComObj
              ? selectedComObj.name
              : selectedCityObj
              ? selectedCityObj.name
              : "Emilia-Romagna"}
          </button>
        )}

        {/* CONTROLLI ZOOM RAPIDI (+ / -) */}
        <div
          className={`civ-zoom-btns ${rightSidebarOpen ? "shifted-left" : ""}`}
        >
          <button
            onClick={() => mapRef.current?.zoomBy(1.3)}
            title="Ingrandisci (+)"
            aria-label="Ingrandisci mappa"
          >
            +
          </button>
          <button
            onClick={() => mapRef.current?.zoomBy(1 / 1.3)}
            title="Riduci (−)"
            aria-label="Riduci mappa"
          >
            −
          </button>
          <button
            onClick={() => mapRef.current?.resetCamera()}
            title="Inquadra tutta l'Emilia-Romagna"
            aria-label="Inquadra tutta l'Emilia-Romagna"
          >
            ⌂
          </button>
        </div>

        {/* 3. BARRA INFERIORE STILE ITALIACIV (Risorse, Mappa 4, Terreno, Popolazione, Reddito, Età, Lenti) */}
        <div
          className={`civ-bottom-dock ${
            rightSidebarOpen ? "shifted-left" : ""
          }`}
        >
          <CivTip title="Centrali Elettriche (R)" body="Mostra o nasconde le centrali idroelettriche e termoelettriche WRI in Emilia-Romagna." inline>
            <button
              className={`civ-dock-btn ${layers.resources ? "active" : ""}`}
              onClick={() =>
                setLayers((p) => ({ ...p, resources: !p.resources }))
              }
            >
              <IconResources size={13} /> Risorse
            </button>
          </CivTip>

          <div className="civ-rel">
            <CivTip title="Livelli della mappa" body="Attiva o spegni confini comunali, strade, ferrovie, porti/aeroporti e siti UNESCO." inline>
              <button
                className={`civ-dock-btn ${layersMenuOpen ? "active" : ""}`}
                onClick={() => {
                  setLayersMenuOpen((v) => !v);
                  setLensPickerOpen(false);
                }}
              >
                <IconLayers size={13} /> Mappa <span className="civ-count-badge">{activeMapLayerCount}</span>
              </button>
            </CivTip>

            {layersMenuOpen && (
              <div className="civ-layers-popover">
                <div className="civ-pop-title">LIVELLI DELLA MAPPA</div>
                {(
                  [
                    ["comBorders", "🗺 Confini comunali"],
                    ["parks", "🌲 Parchi naturali (17)"],
                    ["rivers", "🌊 Fiumi"],
                    ["roads", "🛣 Strade"],
                    ["railways", "🚆 Ferrovie"],
                    ["hubs", "⚓ Porti e aeroporti"],
                    ["wonders", "🏛 Siti UNESCO"],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key}>
                    <label className="civ-switch-row">
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={layers[key]}
                        onChange={() =>
                          setLayers((prev) => ({ ...prev, [key]: !prev[key] }))
                        }
                      />
                    </label>
                    {key === "roads" && layers.roads && (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "12px",
                          padding: "2px 6px 6px 22px",
                          fontSize: "11px",
                          color: "rgba(232, 224, 200, 0.78)",
                        }}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                          <span
                            style={{
                              display: "inline-block",
                              width: "18px",
                              height: "5px",
                              borderRadius: "2px",
                              background:
                                "linear-gradient(180deg, #eba838 0%, #eba838 38%, #fff5d4 45%, #fff5d4 55%, #eba838 62%, #eba838 100%)",
                              border: "1px solid #472a15",
                            }}
                          />
                          Autostrade
                        </span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                          <span
                            style={{
                              display: "inline-block",
                              width: "16px",
                              height: "4px",
                              borderRadius: "2px",
                              background: "#f3e8cc",
                              border: "1px solid #52432f",
                            }}
                          />
                          Statali
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {(
            [
              ["terrain", "Terreno", <IconTerrain key="t" size={13} />, "Mappa di base illustrata: biomi ESA WorldCover e rilievo Copernicus DEM."],
              ["density", "Popolazione", <IconPop key="p" size={13} />, "Densità abitativa 2025 distribuita sulle 60.171 sezioni censuarie ISTAT."],
              ["income", "Reddito", <IconGold key="g" size={13} />, "Reddito IRPEF medio per contribuente (MEF 2023) su base comunale."],
              ["age", "Età", <IconAge key="a" size={13} />, "Età mediana dei residenti al 1° gennaio 2025 (ISTAT POSAS)."],
            ] as const
          ).map(([id, label, icon, tip]) => (
            <CivTip key={id} body={tip} inline>
              <button
                className={`civ-dock-btn ${lensId === id ? "active" : ""}`}
                onClick={() => {
                  setLensId(id);
                  setLensPickerOpen(false);
                }}
              >
                {icon} {label}
              </button>
            </CivTip>
          ))}

          <div className="civ-rel">
            <button
              className={`civ-dock-btn ${
                lensPickerOpen ||
                !["terrain", "density", "income", "age"].includes(lensId)
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                setLensPickerOpen((v) => !v);
                setLayersMenuOpen(false);
              }}
            >
              <IconLenses size={13} /> Lenti ▴
            </button>

            {/* FINESTRA "SCEGLI UNA LENTE" CON LE 6 CATEGORIE IDENTICHE A STEP_30.PNG! */}
            {lensPickerOpen && (
              <div className="civ-lens-modal">
                <div className="civ-lens-modal-head">
                  <span>SCEGLI UNA LENTE ({LENSES.length})</span>
                  <button
                    className="civ-close-btn"
                    onClick={() => setLensPickerOpen(false)}
                  >
                    ✕
                  </button>
                </div>
                <div className="civ-lens-categories">
                  {LENS_CATEGORIES.map((cat) => (
                    <div key={cat} className="civ-lens-cat-group">
                      <div className="civ-lens-cat-title">
                        {cat.toUpperCase()}
                      </div>
                      <div className="civ-lens-cat-grid">
                        {LENSES.filter((l) => l.category === cat).map((item) => (
                          <button
                            key={item.id}
                            className={`civ-lens-tile ${
                              lensId === item.id ? "active" : ""
                            }`}
                            onClick={() => {
                              setLensId(item.id);
                              setLensPickerOpen(false);
                            }}
                          >
                            <div className="clt-name">{item.name}</div>
                            <div
                              className="clt-bar"
                              style={{
                                background: `linear-gradient(90deg, ${item.ramp.join(",")})`,
                              }}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 4. CONSIGLIERI & CARTOGRAFO A SINISTRA */}
        {advisorOpen && (
          <AdvisorsPanel
            data={data}
            activeAdvisor={activeAdvisor}
            onChangeAdvisor={setActiveAdvisor}
            onSelectLens={(l) => setLensId(l)}
            onSelectSll={(idx) => handleSelectSll(idx, true)}
            onSelectComune={(cIdx) => handleSelectComune(cIdx)}
            onSelectRiver={(rName) => handleSelectRiver(rName)}
            onSelectWonder={(wId) => handleSelectWonder(wId)}
            onFlyToGrid={(gx, gy, sc) => mapRef.current?.flyTo(gx, gy, sc)}
            onClose={() => setAdvisorOpen(false)}
          />
        )}

        {/* 5. PANNELLO DESTRO: VISTA MERAVIGLIA, PARCO, FIUME, REGIONE, VISTA CITTÀ (SLL) O VISTA COMUNE */}
        {rightSidebarOpen && (
          <CityAndRegionSidebar
            data={data}
            selectedSllIdx={selectedSllIdx}
            selectedComuneIdx={selectedComuneIdx}
            selectedParkIdx={selectedParkIdx}
            selectedRiverName={selectedRiverName}
            selectedRoadCode={selectedRoadCode}
            selectedRailId={selectedRailId}
            selectedHubId={selectedHubId}
            selectedWonderId={selectedWonderId}
            showRiverBasin={showRiverBasin}
            isOrographyLens={lensId === "elevation"}
            selectedHexKey={selectedHexKey}
            parkReturnTo={parkReturnTo}
            riverReturnTo={riverReturnTo}
            infraReturnTo={infraReturnTo}
            wonderReturnTo={wonderReturnTo}
            onToggleRiverBasin={() => setShowRiverBasin((v) => !v)}
            onSwitchToOrography={() =>
              setLensId((prev) => (prev === "elevation" ? "terrain" : "elevation"))
            }
            onSelectRegion={() => {
              setSelectedSllIdx(null);
              setSelectedComuneIdx(null);
              setSelectedParkIdx(null);
              setParkReturnTo(null);
              setSelectedRiverName(null);
              setRiverReturnTo(null);
              clearInfraSelection();
              setSelectedWonderId(null);
              setWonderReturnTo(null);
              setSelectedHexKey(null);
              setCityView(false);
              mapRef.current?.resetCamera();
            }}
            onSelectSll={handleSelectSll}
            onSelectComune={handleSelectComune}
            onSelectPark={handleSelectPark}
            onSelectRiver={handleSelectRiver}
            onSelectRoad={handleSelectRoad}
            onSelectRail={handleSelectRail}
            onSelectHub={handleSelectHub}
            onSelectWonder={handleSelectWonder}
            onSelectHexCoords={handleSelectHexCoords}
            onClose={() => {
              if (selectedWonderId !== null) {
                if (wonderReturnTo) {
                  wonderReturnTo.onBack();
                } else {
                  setSelectedWonderId(null);
                  setWonderReturnTo(null);
                }
              } else if (selectedRoadCode !== null || selectedRailId !== null || selectedHubId !== null) {
                if (infraReturnTo) {
                  infraReturnTo.onBack();
                } else {
                  clearInfraSelection();
                }
              } else if (selectedRiverName !== null) {
                if (riverReturnTo) {
                  riverReturnTo.onBack();
                } else {
                  setSelectedRiverName(null);
                  setRiverReturnTo(null);
                }
              } else if (selectedParkIdx !== null) {
                if (parkReturnTo) {
                  parkReturnTo.onBack();
                } else {
                  setSelectedParkIdx(null);
                  setParkReturnTo(null);
                }
              } else if (selectedComuneIdx !== null) {
                setSelectedComuneIdx(null);
                setSelectedHexKey(null);
                setCityView(selectedSllIdx !== null);
              } else if (selectedSllIdx !== null) {
                setSelectedSllIdx(null);
                setCityView(false);
              } else {
                setRightSidebarOpen(false);
              }
            }}
          />
        )}
      </main>

      {/* 6. MODALE RAPPORTO RESA REGIONALE (Click sui contatori in alto) */}
      {yieldReport && (
        <div
          className="civ-modal-backdrop"
          onClick={() => setYieldReport(null)}
        >
          <div
            className="civ-yield-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Rapporto regionale Emilia-Romagna"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="civ-modal-header">
              <div>
                <div className="civ-eyebrow">RAPPORTO REGIONALE · EMILIA-ROMAGNA</div>
                <h2 className="civ-serif-title">
                  {yieldReport === "pop" && "POPOLAZIONE E SISTEMI LOCALI"}
                  {yieldReport === "food" && "CIBO · OCCUPATI IN AGRICOLTURA"}
                  {yieldReport === "prod" && "PRODUZIONE · INDUSTRIA E COSTRUZIONI"}
                  {yieldReport === "gold" && "ORO · PRODOTTO INTERNO LORDO"}
                  {yieldReport === "sci" && "SCIENZA · RICERCA, ICT E PROFESSIONI"}
                  {yieldReport === "cul" && "CULTURA · ARTI, TEATRI E SPETTACOLO"}
                  {yieldReport === "unemp" && "LAVORO · DISOCCUPAZIONE LOCALE"}
                </h2>
              </div>
              <button
                className="civ-close-btn"
                onClick={() => setYieldReport(null)}
              >
                ✕
              </button>
            </div>

            <div className="civ-yield-modal-body">
              <div className="civ-section-rule">
                <span>CLASSIFICA DEI SISTEMI LOCALI DELL'EMILIA-ROMAGNA</span>
              </div>
              <div className="civ-sll-list">
                {data.slls
                  .filter((s) => s.isERLead)
                  .slice()
                  .sort((a, b) => {
                    if (yieldReport === "pop") return b.pop - a.pop;
                    if (yieldReport === "unemp") return a.unemp - b.unemp;
                    return b.yields[yieldReport] - a.yields[yieldReport];
                  })
                  .slice(0, 15)
                  .map((s, idx) => (
                    <button
                      key={s.id}
                      className="civ-sll-row"
                      onClick={() => {
                        setYieldReport(null);
                        handleSelectSll(s.idx, true);
                      }}
                    >
                      <div>
                        <strong>
                          #{idx + 1} {s.name}
                        </strong>{" "}
                        <small>({s.regLabel})</small>
                        <div className="civ-sll-spec-sub">{s.specTitle}</div>
                      </div>
                      <div className="civ-sll-right">
                        <strong>
                          {yieldReport === "pop" && s.pop.toLocaleString("it-IT")}
                          {yieldReport === "gold" &&
                            `€${(s.gdpMln / 1000).toFixed(1).replace(".", ",")} mld`}
                          {yieldReport === "unemp" &&
                            `${(s.unemp * 100).toFixed(1).replace(".", ",")}%`}
                          {!["pop", "gold", "unemp"].includes(yieldReport) &&
                            fmtCompact(
                              s.yields[
                                yieldReport as "food" | "prod" | "sci" | "cul"
                              ]
                            )}
                        </strong>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. MODALE SCORCIATOIE / AIUTO (?) */}
      {helpOpen && (
        <div className="civ-modal-backdrop" onClick={() => setHelpOpen(false)}>
          <div
            className="civ-yield-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Comandi e scorciatoie"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="civ-modal-header">
              <div>
                <div className="civ-eyebrow">GUIDA RAPIDA</div>
                <h2 className="civ-serif-title">COMANDI E SCORCIATOIE</h2>
              </div>
              <button
                className="civ-close-btn"
                onClick={() => setHelpOpen(false)}
              >
                ✕
              </button>
            </div>
            <div className="civ-yield-modal-body civ-help-grid">
              <div><kbd>Trascina / WASD</kbd> <span>Muovi la mappa strategica</span></div>
              <div><kbd>Rotella / + / −</kbd> <span>Ingrandisci o riduci lo zoom</span></div>
              <div><kbd>Click su Città</kbd> <span>Apri Vista Città (perimetro ciano + distretti)</span></div>
              <div><kbd>Click su Esagono</kbd> <span>Ispeziona il Comune sotto il cursore</span></div>
              <div><kbd>/</kbd> oppure <kbd>Ctrl+K</kbd> <span>Cerca tra 31 SLL, 330 Comuni e Meraviglie</span></div>
              <div><kbd>L</kbd> <span>Scorri tutte le {LENSES.length} lenti tematiche</span></div>
              <div><kbd>R</kbd> <span>Mostra o nascondi le centrali elettriche</span></div>
              <div><kbd>Esc</kbd> <span>Chiudi finestre e menu aperti</span></div>
            </div>
          </div>
        </div>
      )}

      {/* 8. ALMANACCO COMPLETO A 7 PAGINE */}
      {almanacOpen && <AlmanacModal onClose={() => setAlmanacOpen(false)} />}
    </div>
  );
}
