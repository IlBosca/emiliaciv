import { describe, expect, it } from "vitest";
import {
  HEX_IDX,
  LENSES,
  elevationBand,
  fmtCompact,
  sampleHypsometric,
  sampleRamp,
} from "../civTypes";
import { ER_RIVERS_LIST, RIVERS_CATALOG, getRiverProfile } from "../data/riversCatalog";
import {
  ER_HUBS_LIST,
  ER_RAILS_LIST,
  ER_ROADS_LIST,
  getHubProfile,
  getRailProfile,
  getRoadProfile,
} from "../data/infraCatalog";
import {
  PARKS_WIKI,
  WONDERS_CATALOG,
  getComuneWikiUrl,
  getParkWikiUrl,
  getWonderInfo,
} from "../data/wikiCatalog";
import {
  HALF_SQRT3,
  SQRT3,
  hexToBoard,
  hitTestRailPolyline,
  hitTestRiverLabel,
  hitTestRiverPolyline,
  hitTestRoadPolyline,
  pointToSegmentDistSq,
} from "../map/mapGeometry";

describe("civTypes & HEX_IDX", () => {
  it("keeps HEX_IDX aligned with LENSES tupleIndex values", () => {
    expect(HEX_IDX.COL).toBe(0);
    expect(HEX_IDX.ROW).toBe(1);
    expect(HEX_IDX.KIND).toBe(2);
    expect(HEX_IDX.PLACE_NAME).toBe(27);
    expect(HEX_IDX.PARK_IDX).toBe(29);
    expect(HEX_IDX.PARK_SHARE).toBe(30);
    const byId = Object.fromEntries(LENSES.map((l) => [l.id, l.tupleIndex]));
    expect(byId.density).toBe(HEX_IDX.DENSITY);
    expect(byId.income).toBe(HEX_IDX.INCOME);
    expect(byId.elevation).toBe(HEX_IDX.ELEV);
    expect(byId.forest).toBe(HEX_IDX.FOREST);
    expect(byId.developed).toBe(HEX_IDX.DEVELOPED);
  });

  it("samples hypsometric elevation ramp and contour bands accurately", () => {
    const subZero = sampleHypsometric(-3);
    expect(subZero[2]).toBeGreaterThan(subZero[0]);
    expect(subZero[2]).toBeGreaterThan(subZero[1]);

    const plain = sampleHypsometric(10);
    expect(plain[1]).toBeGreaterThan(plain[0]);
    expect(plain[1]).toBeGreaterThan(plain[2]);

    const crest = sampleHypsometric(1750);
    expect(crest[0]).toBeGreaterThan(210);
    expect(crest[1]).toBeGreaterThan(210);
    expect(crest[2]).toBeGreaterThan(210);

    expect(elevationBand(-2)).toBe(0);
    expect(elevationBand(50)).toBe(1);
    expect(elevationBand(200)).toBe(2);
    expect(elevationBand(1500)).toBe(6);
  });

  it("formats compact Italian population/yield numbers", () => {
    expect(fmtCompact(4_461_998)).toBe("4,46M");
    expect(fmtCompact(907_154)).toBe("907K");
    expect(fmtCompact(850)).toBe("850");
  });

  it("clamps sampleRamp within palette bounds", () => {
    const ramp = ["#000000", "#ffffff"];
    expect(sampleRamp(-10, 0, 100, ramp)).toEqual([0, 0, 0]);
    expect(sampleRamp(200, 0, 100, ramp)).toEqual([255, 255, 255]);
  });
});

describe("riversCatalog & wikiCatalog", () => {
  it("contains 27 ER rivers and 31 total unique profiles with Italian Wikipedia links", () => {
    expect(ER_RIVERS_LIST.length).toBe(27);
    expect(Object.keys(RIVERS_CATALOG).length).toBe(31);
    for (const rv of Object.values(RIVERS_CATALOG)) {
      expect(rv.lengthKm).toBeGreaterThan(0);
      expect(rv.wikiUrl.startsWith("https://it.wikipedia.org/wiki/")).toBe(true);
    }
    expect(getRiverProfile("  reno  ")?.displayTitle).toBe("Fiume Reno");
    expect(getRiverProfile("Po di Goro")?.rank).toBe(3);
  });

  it("covers all 5 UNESCO wonders with history & official links, 17 parks, and prefers exact Comune wikiUrl", () => {
    expect(Object.keys(WONDERS_CATALOG).length).toBe(5);
    for (const wd of Object.values(WONDERS_CATALOG)) {
      expect(wd.shortTitle.length).toBeGreaterThan(3);
      expect(wd.history.length).toBeGreaterThanOrEqual(2);
      expect(wd.highlights.length).toBeGreaterThanOrEqual(3);
      expect(wd.quote.length).toBeGreaterThan(10);
      expect(wd.officialUrl.startsWith("https://")).toBe(true);
      expect(wd.unescoUrl.startsWith("https://whc.unesco.org/en/list/")).toBe(true);
    }
    expect(Object.keys(PARKS_WIKI).length).toBe(17);
    expect(getWonderInfo("unesco_bo")?.wikiUrl).toContain("Portici_di_Bologna");
    expect(getParkWikiUrl("pn_casentinesi")).toContain("Foreste_Casentinesi");
    expect(
      getComuneWikiUrl("Medicina", "https://it.wikipedia.org/wiki/Medicina_(Italia)")
    ).toBe("https://it.wikipedia.org/wiki/Medicina_(Italia)");
    expect(getComuneWikiUrl("Medicina")).toContain("Medicina_(Italia)");
  });
});

describe("mapGeometry", () => {
  it("converts even and odd hex columns accurately", () => {
    expect(hexToBoard(0, 0)).toEqual([0, 0]);
    const [gx1, gy1] = hexToBoard(1, 0);
    expect(gx1).toBeCloseTo(1.5, 6);
    expect(gy1).toBeCloseTo(HALF_SQRT3, 6);
    const [gx2, gy2] = hexToBoard(2, 1);
    expect(gx2).toBeCloseTo(3.0, 6);
    expect(gy2).toBeCloseTo(SQRT3, 6);
  });

  it("performs rotated hitbox hit-testing on river labels", () => {
    const rects = [
      { name: "Reno", cx: 200, cy: 150, hw: 24, hh: 11, angle: Math.PI / 6 },
    ];
    expect(hitTestRiverLabel(200, 150, rects)?.name).toBe("Reno");
    expect(hitTestRiverLabel(215, 158, rects)?.name).toBe("Reno");
    expect(hitTestRiverLabel(260, 200, rects)).toBeUndefined();
  });

  it("computes segment distance and hits visible river polylines", () => {
    expect(pointToSegmentDistSq(5, 3, 0, 0, 10, 0)).toBeCloseTo(9, 6);
    const identity = (gx: number, gy: number): [number, number] => [gx, gy];
    const rivers = [
      { n: "Po", r: 1 as const, p: [[0, 100], [100, 100]] },
      { n: "Rubicone", r: 3 as const, p: [[50, 20], [80, 20]] },
    ];
    expect(hitTestRiverPolyline(42, 103, rivers, identity, 10, null)).toBe("Po");
    // Rank 3 hidden at low zoom R=5 unless selected
    expect(hitTestRiverPolyline(65, 21, rivers, identity, 5, null)).toBeNull();
    expect(hitTestRiverPolyline(65, 21, rivers, identity, 14, null)).toBe("Rubicone");
  });

  it("validates infraCatalog (10 roads, 12 rails, 5 hubs) and hit-tests roads/rails", () => {
    expect(ER_ROADS_LIST.length).toBe(10);
    expect(ER_RAILS_LIST.length).toBe(12);
    expect(ER_HUBS_LIST.length).toBe(5);
    for (const r of ER_ROADS_LIST) {
      expect(r.lengthErKm).toBeGreaterThan(0);
      expect(r.wikiUrl.startsWith("https://it.wikipedia.org/wiki/")).toBe(true);
    }
    for (const rw of ER_RAILS_LIST) {
      expect(rw.maxSpeedKmh).toBeGreaterThan(0);
      expect(rw.wikiUrl.startsWith("https://it.wikipedia.org/wiki/")).toBe(true);
    }
    for (const hb of ER_HUBS_LIST) {
      expect(hb.wikiUrl.startsWith("https://it.wikipedia.org/wiki/")).toBe(true);
      expect(hb.officialUrl.startsWith("https://")).toBe(true);
    }
    expect(getRoadProfile("a1")?.name).toBe("Autostrada del Sole");
    expect(getRailProfile("rail_mi_bo")?.kind).toBe("av");
    expect(getHubProfile("air_blq")?.code).toBe("BLQ");

    const identity = (gx: number, gy: number): [number, number] => [gx, gy];
    const roads = [
      { c: "m" as const, l: "A1", p: [[10, 50], [100, 50]] },
      { c: "s" as const, p: [[10, 80], [100, 80]] },
    ];
    expect(hitTestRoadPolyline(45, 52, roads, identity, 10, null)).toBe("A1");
    expect(hitTestRoadPolyline(45, 81, roads, identity, 10, null)).toBeNull();

    const rails = [
      { id: "rail_mi_bo", k: "av" as const, p: [[10, 120], [100, 120]] },
      { id: "", k: "ctx" as const, p: [[10, 150], [100, 150]] },
    ];
    expect(hitTestRailPolyline(50, 122, rails, identity, 10, null)).toBe("rail_mi_bo");
    expect(hitTestRailPolyline(50, 151, rails, identity, 10, null)).toBeNull();
  });
});
