/*
 * ASCE 7-16 / 7-22 Components & Cladding wind pressures — buildings with h > 60 ft
 * 7-16: Chapter 30 Part 3 (Sec. 30.5, Fig. 30.5-1), parapets Sec. 30.8.
 * 7-22: Chapter 30 Part 2 (Sec. 30.4, Fig. 30.4-1), parapets Sec. 30.6.
 * Parameters per Chapter 26. Customary units (ft, mph, psf).
 *
 * Pure functions only; works in the browser (window.Wind) and in Node (require).
 */
(function (root) {
  'use strict';

  // ---------- Edition-specific data ----------
  // Table 26.11-1 terrain exposure constants, Table 26.10-1 Kz, and section references.
  const KZ_Z = [15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 120, 140, 160, 180, 200, 250, 300, 350, 400, 450, 500];
  const EDITIONS = {
    '7-16': {
      label: 'ASCE 7-16',
      kzCoef: 2.01,
      exposure: { B: { alpha: 7.0, zg: 1200 }, C: { alpha: 9.5, zg: 900 }, D: { alpha: 11.5, zg: 700 } },
      kz: {
        B: [0.57, 0.62, 0.66, 0.70, 0.76, 0.81, 0.85, 0.89, 0.93, 0.96, 0.99, 1.04, 1.09, 1.13, 1.17, 1.20, 1.28, 1.35, 1.41, 1.47, 1.52, 1.56],
        C: [0.85, 0.90, 0.94, 0.98, 1.04, 1.09, 1.13, 1.17, 1.21, 1.24, 1.26, 1.31, 1.36, 1.39, 1.43, 1.46, 1.53, 1.59, 1.64, 1.69, 1.73, 1.77],
        D: [1.03, 1.08, 1.12, 1.16, 1.22, 1.27, 1.31, 1.34, 1.38, 1.40, 1.43, 1.48, 1.52, 1.55, 1.58, 1.61, 1.68, 1.73, 1.78, 1.82, 1.86, 1.89],
      },
      kdInQ: true,          // Eq. 26.10-1: qz = 0.00256 Kz Kzt Kd Ke V²
      flatRoofMax: 10,      // Fig. 30.5-1 Note 6
      ref: { part: 'Part 3', sec: '30.5', fig: '30.5-1', eq: '30.5-1', parapet: '30.8', parapetFig: '30.8-1', exception: '30.5.2', lowPart: 'Part 1 (Sec. 30.3)', open: 'Part 5 (Sec. 30.7)', loadLRFD: '2.3.1', loadASD: '2.4.1' },
    },
    '7-22': {
      label: 'ASCE 7-22',
      kzCoef: 2.41,
      exposure: { B: { alpha: 7.5, zg: 3280 }, C: { alpha: 9.8, zg: 2460 }, D: { alpha: 11.5, zg: 1935 } },
      kz: {
        B: [0.57, 0.62, 0.66, 0.70, 0.74, 0.79, 0.83, 0.86, 0.90, 0.92, 0.95, 1.00, 1.04, 1.08, 1.11, 1.14, 1.21, 1.27, 1.33, 1.38, 1.42, 1.46],
        C: [0.85, 0.90, 0.94, 0.98, 1.04, 1.09, 1.13, 1.17, 1.21, 1.24, 1.26, 1.31, 1.34, 1.39, 1.41, 1.44, 1.51, 1.57, 1.62, 1.66, 1.70, 1.74],
        D: [1.03, 1.08, 1.12, 1.16, 1.22, 1.27, 1.31, 1.34, 1.38, 1.40, 1.43, 1.48, 1.52, 1.55, 1.58, 1.61, 1.68, 1.73, 1.78, 1.82, 1.86, 1.89],
      },
      kdInQ: false,         // Eq. 26.10-1: qz = 0.00256 Kz Kzt Ke V²; Kd moves to Eq. 30.4-1 / 30.6-1
      flatRoofMax: 7,       // Fig. 30.4-1 Note 6
      ref: { part: 'Part 2', sec: '30.4', fig: '30.4-1', eq: '30.4-1', parapet: '30.6', parapetFig: '30.6-1', exception: '30.4.2.1', lowPart: 'Part 1 (Sec. 30.3)', open: 'Part 3 (Sec. 30.5)', loadLRFD: '2.3.1', loadASD: '2.4.1' },
    },
  };
  const ed = e => EDITIONS[e] || EDITIONS['7-16'];

  // Back-compat exports (7-16 values)
  const EXPOSURE = EDITIONS['7-16'].exposure;
  const KZ_TABLE = { z: KZ_Z, ...EDITIONS['7-16'].kz };

  /** Kz by the Note 1 formula of Table 26.10-1 (7-16: 2.01, 7-22: 2.41; constant above zg). */
  function kzFormula(z, exposure, edition) {
    const E = ed(edition), { alpha, zg } = E.exposure[exposure];
    const zz = Math.min(Math.max(z, 15), zg);
    return E.kzCoef * Math.pow(zz / zg, 2 / alpha);
  }

  /** Kz by linear interpolation of Table 26.10-1 (Note 3); formula above 500 ft. */
  function kzTable(z, exposure, edition) {
    const zs = KZ_Z, ks = ed(edition).kz[exposure];
    if (z <= zs[0]) return ks[0];
    if (z > zs[zs.length - 1]) return kzFormula(z, exposure, edition);
    for (let i = 1; i < zs.length; i++) {
      if (z <= zs[i]) {
        const t = (z - zs[i - 1]) / (zs[i] - zs[i - 1]);
        return ks[i - 1] + t * (ks[i] - ks[i - 1]);
      }
    }
    return ks[ks.length - 1];
  }

  function kz(z, exposure, method, edition) {
    return method === 'formula' ? kzFormula(z, exposure, edition) : kzTable(z, exposure, edition);
  }

  // ---------- Section 26.9 / Table 26.9-1 ground elevation factor ----------
  function keFactor(elevFt) {
    return Math.exp(-0.0000362 * elevFt);
  }

  // ---------- Section 26.8 / Fig. 26.8-1 topographic factor ----------
  const TOPO = {
    ridge: { k1: { B: 1.30, C: 1.45, D: 1.55 }, gamma: 3.0, muUp: 1.5, muDown: 1.5, label: '2D ridge' },
    escarpment: { k1: { B: 0.75, C: 0.85, D: 0.95 }, gamma: 2.5, muUp: 1.5, muDown: 4.0, label: '2D escarpment' },
    hill: { k1: { B: 0.95, C: 1.05, D: 1.15 }, gamma: 4.0, muUp: 1.5, muDown: 1.5, label: '3D axisymmetrical hill' },
  };

  /**
   * Kzt at height z. topo = { shape, H, Lh, x, downwind (bool) } in ft.
   * Returns { kzt, applies, reason, K1, K2, K3 }. Kzt = 1.0 when the
   * Section 26.8.1 conditions 4 and 5 are not met (conditions 1-3 are site
   * judgements the user must confirm).
   */
  function kztAt(z, exposure, topo) {
    if (!topo || !topo.shape || topo.shape === 'none') return { kzt: 1, applies: false, reason: 'No topographic feature' };
    const p = TOPO[topo.shape];
    const H = +topo.H, Lh0 = +topo.Lh, x = Math.abs(+topo.x || 0);
    if (!(H > 0) || !(Lh0 > 0)) return { kzt: 1, applies: false, reason: 'H and Lh required' };
    const ratio = H / Lh0;
    if (ratio < 0.2) return { kzt: 1, applies: false, reason: 'H/Lh < 0.2 (26.8.1 cond. 4)' };
    const Hmin = exposure === 'B' ? 60 : 15;
    if (H < Hmin) return { kzt: 1, applies: false, reason: `H < ${Hmin} ft for Exposure ${exposure} (26.8.1 cond. 5)` };
    // Fig. 26.8-1 note b: for H/Lh > 0.5 use 0.5 for K1 and Lh = 2H for K2, K3
    const r = Math.min(ratio, 0.5);
    const Lh = ratio > 0.5 ? 2 * H : Lh0;
    const K1 = p.k1[exposure] * r;
    const mu = topo.downwind ? p.muDown : p.muUp;
    const K2 = Math.max(0, 1 - x / (mu * Lh));
    const K3 = Math.exp(-p.gamma * z / Lh);
    return { kzt: Math.pow(1 + K1 * K2 * K3, 2), applies: true, K1, K2, K3 };
  }

  // ---------- Table 26.13-1 internal pressure + 26.13.1 Ri ----------
  const GCPI = { enclosed: 0.18, partiallyEnclosed: 0.55, partiallyOpen: 0.18 };

  function riFactor(Vi, Aog) {
    if (!(Vi > 0) || !(Aog > 0)) return 1.0;
    return Math.min(1.0, 0.5 * (1 + 1 / Math.sqrt(1 + Vi / (22800 * Aog))));
  }

  // ---------- Eq. 26.10-1 velocity pressure ----------
  function velocityPressure(Kz, Kzt, Kd, Ke, V) {
    return 0.00256 * Kz * Kzt * Kd * Ke * V * V;
  }

  // ---------- Fig. 30.5-1 (GCp), h > 60 ft ----------
  // Each curve: constant at g1 for A <= A1, log-linear to g2 at A2, constant beyond.
  const GCP_CURVES = {
    wallPos: { A1: 20, g1: 0.9, A2: 500, g2: 0.6 },   // Zones 4 & 5
    wall4: { A1: 20, g1: -0.9, A2: 500, g2: -0.7 },
    wall5: { A1: 20, g1: -1.8, A2: 500, g2: -1.0 },
    roof1: { A1: 10, g1: -1.4, A2: 500, g2: -0.9 },
    roof2: { A1: 10, g1: -2.3, A2: 500, g2: -1.6 },
    roof3: { A1: 10, g1: -3.2, A2: 500, g2: -2.3 },
  };

  function curve(c, A) {
    if (A <= c.A1) return c.g1;
    if (A >= c.A2) return c.g2;
    const t = Math.log10(A / c.A1) / Math.log10(c.A2 / c.A1);
    return c.g1 + t * (c.g2 - c.g1);
  }

  /**
   * (GCp) for a zone at effective area A.
   * zone: '1','2','3' (roof), '4','5' (wall). parapet3ft: Note 7 (zone 3 -> zone 2).
   * Roof zones carry no positive (GCp) in Fig. 30.5-1.
   */
  function gcp(zone, A, parapet3ft) {
    switch (String(zone)) {
      case '4': return { pos: curve(GCP_CURVES.wallPos, A), neg: curve(GCP_CURVES.wall4, A) };
      case '5': return { pos: curve(GCP_CURVES.wallPos, A), neg: curve(GCP_CURVES.wall5, A) };
      case '1': return { pos: null, neg: curve(GCP_CURVES.roof1, A) };
      case '2': return { pos: null, neg: curve(GCP_CURVES.roof2, A) };
      case '3': return { pos: null, neg: curve(parapet3ft ? GCP_CURVES.roof2 : GCP_CURVES.roof3, A) };
      default: throw new Error('Unknown zone ' + zone);
    }
  }

  const DEFAULT_AREAS = [10, 20, 50, 100, 200, 500];

  // ASCE 7-16 wind loads are strength level (W). Load factor on W in the basic combinations:
  // LRFD 1.0W (Sec. 2.3.1; NYC Eqs. 16-4, 16-6), ASD 0.6W (Sec. 2.4.1; NYC Eqs. 16-16, 16-19).
  const LOAD_FACTOR = { LRFD: 1.0, ASD: 0.6 };
  const MIN_PRESSURE = 16; // psf, ASCE 7-16 Section 30.2.2

  function applyMin(p, min = MIN_PRESSURE) {
    if (p === null) return { value: null, governedByMin: false };
    if (Math.abs(p) < min) return { value: Math.sign(p || 1) * min, governedByMin: true };
    return { value: p, governedByMin: false };
  }

  // ---------- NYC Building Code 2022, Chapter 16 modifications ----------
  const NYC = {
    // Table 1609.3 basic design wind speed (mph, 3-s gust, 33 ft, Exp. C)
    V: { I: 110, II: 117, III: 127, IV: 132 },
    V_CONSTRUCTION: 110,      // 1609.8.1, construction period < 5 years
    TEMP_FACTOR: 0.8,         // 1619.3.3 / 1619.4.3, temporary installations & structures
    MIN_CC: 32,               // 1609.1.3, C&C net pressure minimum (psf)
    SHORE_DIST: 2600,         // Fig. 1609.4.3 notes (ft)
    // Table 1609.7 attached canopies, h > 60 ft, hc/h < 0.5
    CANOPY: {
      hOverHc: [2, 3, 6, 12, 18, 24, 30],
      up: [-0.60, -0.70, -0.95, -1.04, -1.16, -1.30, -1.30],
      down: 0.90,
    },
  };

  /** (GCpn) for an attached canopy per NYC Table 1609.7 (linear interpolation on h/hc). */
  function nycCanopyGCpn(h, hc) {
    const t = NYC.CANOPY, r = h / hc;
    if (!(hc > 0) || r < 2) return null; // Sec. 1609.7.2 requires hc/h < 0.5
    let up;
    if (r >= t.hOverHc[t.hOverHc.length - 1]) up = t.up[t.up.length - 1];
    else for (let i = 1; i < t.hOverHc.length; i++) {
      if (r <= t.hOverHc[i]) {
        const k = (r - t.hOverHc[i - 1]) / (t.hOverHc[i] - t.hOverHc[i - 1]);
        up = t.up[i - 1] + k * (t.up[i] - t.up[i - 1]);
        break;
      }
    }
    return { ratio: r, up, down: t.down };
  }

  /**
   * NYC 1609.6 simplified procedure for C&C (alternative to Ch. 30).
   * Applies to enclosed, Risk Cat. I/II, Exposure B, h <= 200 ft (<= 300 ft in Manhattan).
   */
  function nycSimplified({ risk, enclosure, exposure, h, manhattan, buildingWidth }) {
    const hMax = manhattan ? 300 : 200;
    const reasons = [];
    if (!(risk === 'I' || risk === 'II')) reasons.push('Risk Category must be I or II');
    if (enclosure !== 'enclosed') reasons.push('building must be enclosed');
    if (exposure !== 'B') reasons.push('site must not be Exposure C or D');
    if (h > hMax) reasons.push(`h must be ≤ ${hMax} ft${manhattan ? ' (Manhattan)' : ''}`);
    const bands = [{ from: 0, to: Math.min(h, 99.99), corner: 48 }];
    if (h >= 100) bands.push({ from: 100, to: Math.min(h, 199.99), corner: 64 });
    if (h >= 200) bands.push({ from: 200, to: Math.min(h, 300), corner: 72 });
    return {
      applies: reasons.length === 0, reasons, hMax,
      field: 48, roof: 48, cornerWidth: 0.1 * (+buildingWidth || 0), bands,
    };
  }

  /**
   * Main calculation.
   * inp: {
   *   V, exposure, h, leastDim, roofSlope, Kd, Ke (or elev + useKe), kzMethod,
   *   topo, enclosure, Vi, Aog, qiAtZ (height of highest opening, partially enclosed, optional),
   *   parapetHeight, parapetGCpi, roofAreas: [A,...], wallAreas: [A,...], wallHeights: [z,...]
   * }
   */
  function calculate(inp) {
    const warnings = [];
    const V = +inp.V, h = +inp.h, exposure = inp.exposure;
    const Kd = inp.Kd != null ? +inp.Kd : 0.85;
    const minP = inp.minPressure > 0 ? +inp.minPressure : MIN_PRESSURE;
    const Ke = inp.useKe ? keFactor(+inp.elev || 0) : 1.0;
    const method = inp.kzMethod || 'table';
    const edition = EDITIONS[inp.edition] ? inp.edition : '7-16';
    const E = ed(edition), R = E.ref;
    // Where Kd sits: in qz (7-16) or in the pressure equation (7-22). Pressures are identical for a given Kd.
    const KdQ = E.kdInQ ? Kd : 1;   // factor inside velocity pressure
    const KdP = E.kdInQ ? 1 : Kd;   // factor applied in the pressure equation
    const Kzf = z => kz(z, exposure, method, edition);

    if (!(h > 60)) warnings.push(`h ≤ 60 ft: ${R.part} (Sec. ${R.sec}) applies to h > 60 ft. Use ${R.lowPart} for this building.`);
    if (+inp.roofSlope > E.flatRoofMax) warnings.push(`Roof slope > ${E.flatRoofMax}°: Fig. ${R.fig} roof coefficients do not apply. Note 6 directs you to Fig. 30.3-2A–I / 30.3-5A–B (not implemented here). Wall results remain valid.`);
    if (h > 60 && h < 90) warnings.push(`60 ft < h < 90 ft: the Sec. ${R.exception} Exception permits Figs. 30.3-1 through 30.3-6 if h does not exceed the least horizontal dimension. This tool uses Fig. ${R.fig} only.`);
    if (edition === '7-22' && (inp.risk === 'III' || inp.risk === 'IV')) warnings.push('ASCE 7-22 Sec. 26.1.1: Risk Category III and IV buildings must also be designed for tornado loads (Chapter 32), not computed here.');

    // Edge zone width a (Fig. 30.5-1 / 30.4-1)
    const a = Math.max(0.1 * +inp.leastDim, 3);

    // Internal pressure
    const encl = inp.enclosure || 'enclosed';
    let GCpi = encl === 'open' ? 0 : GCPI[encl];
    let Ri = 1;
    if (encl === 'partiallyEnclosed') {
      Ri = riFactor(+inp.Vi, +inp.Aog);
      GCpi *= Ri;
    }
    if (encl === 'open') warnings.push(`Open building: use ${R.open}, CN coefficients. Results here are not applicable.`);

    const kztH = kztAt(h, exposure, inp.topo);
    if (inp.topo && inp.topo.shape && inp.topo.shape !== 'none' && !kztH.applies) {
      warnings.push('Kzt = 1.0: ' + kztH.reason + '.');
    }

    const KzH = Kzf(h);
    const qh = velocityPressure(KzH, kztH.kzt, KdQ, Ke, V);

    // qi: qh for enclosed and for negative internal in partially enclosed.
    // Positive internal for partially enclosed may use qz at highest opening (conservatively qh).
    let qiPos = qh;
    if (encl === 'partiallyEnclosed' && +inp.qiAtZ > 0) {
      const zo = +inp.qiAtZ;
      qiPos = velocityPressure(Kzf(zo), kztAt(zo, exposure, inp.topo).kzt, KdQ, Ke, V);
    }
    const qiNeg = qh;

    const parapet3ft = +inp.parapetHeight >= 3;
    // Roofs and walls usually have different effective wind areas, so each gets its own list.
    // A legacy `areas` list is used for both when the separate lists are not given.
    const pick = list => (list && list.length ? list : (inp.areas && inp.areas.length ? inp.areas : DEFAULT_AREAS)).map(Number);
    const roofAreas = pick(inp.roofAreas);
    const wallAreas = pick(inp.wallAreas);

    // Net pressure at qh for every zone/area.
    // Positive net = q(GCp+) - qi(-GCpi); negative net = q(GCp-) - qi(+GCpi).
    const rows = [];
    for (const [zones, areaList] of [[['1', '2', '3'], roofAreas], [['4', '5'], wallAreas]]) {
      for (const A of areaList) for (const zone of zones) {
        const c = gcp(zone, A, parapet3ft);
        const pos = c.pos === null ? null : KdP * (qh * c.pos + qiNeg * GCpi); // windward walls at z=h (top)
        const neg = KdP * (qh * c.neg - qiPos * GCpi);
        const P = applyMin(pos, minP), N = applyMin(neg, minP);
        rows.push({ A, zone, gcpPos: c.pos, gcpNeg: c.neg, pPos: P.value, pNeg: N.value, minPos: P.governedByMin, minNeg: N.governedByMin, rawPos: pos, rawNeg: neg });
      }
    }

    // Windward wall positive pressure profile using qz (Note 4); negative uses qh.
    const heights = (inp.wallHeights && inp.wallHeights.length ? inp.wallHeights : defaultHeights(h)).map(Number).filter(z => z > 0 && z <= h);
    const profile = heights.map(z => {
      const Kz = Kzf(z);
      const kzt = kztAt(z, exposure, inp.topo).kzt;
      const qz = velocityPressure(Kz, kzt, KdQ, Ke, V);
      const byArea = wallAreas.map(A => {
        const g = curve(GCP_CURVES.wallPos, A);
        const p = applyMin(KdP * (qz * g + qiNeg * GCpi), minP);
        return { A, gcp: g, p: p.value, min: p.governedByMin };
      });
      return { z, Kz, Kzt: kzt, qz, byArea };
    });

    // Parapets (7-16 Sec. 30.8 / 7-22 Sec. 30.6). qp at top of parapet.
    let parapet = null;
    if (+inp.parapetHeight > 0) {
      const zp = h + +inp.parapetHeight;
      const Kzp = Kzf(zp);
      const qp = velocityPressure(Kzp, kztAt(zp, exposure, inp.topo).kzt, KdQ, Ke, V);
      const qpK = qp * KdP;   // 7-22 Eq. 30.6-1: p = qp Kd [(GCp) − (GCpi)]
      const pGCpi = +inp.parapetGCpi || 0;
      parapet = {
        zp, Kz: Kzp, qp, GCpi: pGCpi,
        // Parapet cladding is a wall-type element: use the wall effective areas.
        cases: wallAreas.map(A => {
          const out = {};
          for (const [label, wallZone, roofZone] of [['Interior/edge', '4', '2'], ['Corner', '5', '3']]) {
            const wPos = curve(GCP_CURVES.wallPos, A);
            const wNeg = gcp(wallZone, A).neg;
            // Case A uses actual roof zone (Note 7 does not reduce the parapet's own back-face load).
            const rNeg = gcp(roofZone, A, false).neg;
            // Face pressures (+ = toward that face), each with the governing sign of (GCpi)
            // for a hollow/porous parapet. Net across the parapet: the internal term cancels,
            // so net = qp[(GCp)front - (GCp)back], acting toward the roof.
            const caseA = { front: qpK * (wPos + pGCpi), back: qpK * (rNeg - pGCpi), net: qpK * (wPos - rNeg) };
            const caseB = { front: qpK * (wPos + pGCpi), back: qpK * (wNeg - pGCpi), net: qpK * (wPos - wNeg) };
            out[label] = { wallZone, roofZone, wPos, wNeg, rNeg, caseA, caseB };
          }
          return { A, ...out };
        }),
      };
    }

    // NYC Table 1609.7 attached canopy (h > 60 ft, hc/h < 0.5): p = qh (GCpn).
    // NYC Eq. 16-42 uses the 7-16 qh (which includes Kd); with 7-22, Kd is applied explicitly.
    let canopy = null;
    if (+inp.canopyHeight > 0) {
      const g = nycCanopyGCpn(h, +inp.canopyHeight);
      canopy = g ? { hc: +inp.canopyHeight, ...g, pUp: KdP * qh * g.up, pDown: KdP * qh * g.down }
                 : { hc: +inp.canopyHeight, ratio: h / +inp.canopyHeight, notApplicable: true };
    }

    return {
      minP, canopy, roofAreas, wallAreas, edition, KdQ, KdP, ref: R, flatRoofMax: E.flatRoofMax,
      inputs: { V, exposure, h, Kd, Ke, method, encl, a, leastDim: +inp.leastDim },
      a, GCpi, Ri, KzH, kztH, qh, qiPos, qiNeg, parapet3ft,
      rows, profile, parapet, warnings,
    };
  }

  // ---------- ANSI/SPRI RP-4 2022 ----------
  // Table II A–F: maximum allowable basic wind speed (mph, Vult per RP-4 Sec. 2.5) for ballasted systems.
  // Row = building height band; columns = [Sys1 C, Sys1 B, Sys2 C, Sys2 B, Sys3 C, Sys3 B]; null = "No".
  const N = null;
  const RP4_HT = [15, 30, 45, 60, 75, 90, 105, 120, 135, 150];
  const RP4_TABLES = [
    { id: 'A', from: 2, to: 6, rows: [[110,130,140,140,140,140],[100,105,140,140,140,140],[95,100,125,140,140,140],[90,95,120,140,140,140],[90,95,115,140,140,140],
      [N,N,N,N,N,N],[N,N,N,N,N,N],[N,N,N,N,N,N],[N,N,N,N,N,N],[N,N,N,N,N,N]] },
    { id: 'B', from: 6, to: 12, rows: [[115,140,140,140,140,140],[100,125,140,140,140,140],[100,115,125,140,140,140],[90,110,120,140,140,140],[90,100,115,140,140,140],
      [N,N,N,N,N,N],[N,N,N,N,N,N],[N,N,N,N,N,N],[N,N,N,N,N,N],[N,N,N,N,N,N]] },
    { id: 'C', from: 12, to: 18, rows: [[125,140,140,140,140,140],[105,130,140,140,140,140],[100,120,130,140,140,140],[95,110,120,140,140,140],[90,105,115,140,140,140],
      [90,105,115,140,140,140],[90,100,115,125,140,140],[85,100,105,125,125,140],[N,N,N,125,125,140],[N,N,N,120,125,140]] },
    { id: 'D', from: 18, to: 24, rows: [[140,140,140,140,140,140],[115,135,140,140,140,140],[105,120,140,140,140,140],[100,115,120,140,140,140],[95,110,115,140,140,140],
      [90,105,115,140,140,140],[90,100,115,125,140,140],[90,100,115,125,140,140],[85,95,115,125,140,140],[N,N,N,125,140,140]] },
    { id: 'E', from: 24, to: 36, rows: [[140,140,140,140,140,140],[120,140,140,140,140,140],[105,125,140,140,140,140],[100,115,125,140,140,140],[95,110,115,140,140,140],
      [95,105,115,140,140,140],[90,105,115,125,140,140],[90,100,115,125,140,140],[85,100,115,125,140,140],[85,95,115,125,140,140]] },
    { id: 'F', from: 36, to: 72, rows: [[140,140,140,140,140,140],[130,140,140,140,140,140],[115,135,140,140,140,140],[105,120,130,140,140,140],[100,115,125,140,140,140],
      [95,110,125,140,140,140],[95,105,125,140,140,140],[90,105,125,140,140,140],[90,100,125,140,140,140],[85,100,125,140,140,140]] },
  ];

  /**
   * RP-4 Table II lookup. Returns the lowest system (1–3) whose maximum allowable speed ≥ V,
   * or system null with the reason the prescriptive tables do not cover the roof.
   * Exposure D: per Commentary C6, use the Exposure C column with V + 20 mph.
   */
  function rp4TableII({ h, parapetIn, exposure, V }) {
    const notes = [];
    let exp = exposure, Vd = V;
    if (exposure === 'D') { exp = 'C'; Vd = V + 20; notes.push('Exposure D: Exposure C column used with V + 20 mph (RP-4 Commentary C6).'); }
    const out = { V: Vd, exp, notes, system: null, table: null, band: null, limits: null };
    if (h > 150) { out.reason = 'Building height > 150 ft: prescriptive tables do not apply (RP-4 Sec. 5.6.1).'; return out; }
    if (Vd > 140) { out.reason = 'Wind speed > 140 mph: prescriptive tables do not apply (RP-4 Sec. 3.10).'; return out; }
    const t = RP4_TABLES.find(t => parapetIn >= t.from && parapetIn < t.to);
    if (!t) { out.reason = parapetIn < 2 ? 'Parapet / edge height < 2 in.: not covered by Table II.' : 'Parapet ≥ 72 in.: not covered by Table II (special design).'; return out; }
    const bi = RP4_HT.findIndex(x => h <= x);
    const row = t.rows[bi], c = exp === 'B' ? 1 : 0;
    out.table = t.id; out.band = `${bi === 0 ? 0 : RP4_HT[bi - 1]}–${RP4_HT[bi]} ft`;
    out.limits = [row[c], row[2 + c], row[4 + c]];
    const k = out.limits.findIndex(v => v != null && Vd <= v);
    if (k < 0) out.reason = `V = ${Vd} mph exceeds every system in Table II.${t.id} for this height: design by a registered design professional (e.g., the C5.6 paver procedure).`;
    else out.system = k + 1;
    return out;
  }

  /** RP-4 Fig. C5.6.1-1: R1 vs gap / space-under ratio G/Hs (digitized; 0.261 at G/Hs = 0.2 per Table C5.6.1-1). */
  const R1_PTS = [[0, 0.72], [0.0333, 0.45], [0.0833, 0.305], [0.2, 0.261]];
  function rp4R1(ratio) {
    if (!(ratio > 0)) return R1_PTS[0][1];
    for (let i = 1; i < R1_PTS.length; i++) {
      const [x0, y0] = R1_PTS[i - 1], [x1, y1] = R1_PTS[i];
      if (ratio <= x1) return y0 + (ratio - x0) / (x1 - x0) * (y1 - y0);
    }
    return R1_PTS[R1_PTS.length - 1][1];
  }

  /** RP-4 Fig. C5.6.1-2: R2 vs hp/H. */
  function rp4R2(ratio) {
    if (ratio <= 0.1) return 1.0;
    if (ratio >= 0.3) return -1.8 * 0.3 + 1.18;
    return -1.8 * ratio + 1.18;
  }

  /**
   * RP-4 Commentary C5.6 paver uplift / overturning check (Steps 1–5), per zone.
   * q = velocity pressure at h including Kd (Kd applied explicitly for ASCE 7-22).
   * Cp = (GCp) for roof zones 3/2/1 at A = paver area (Note 7 parapet reduction NOT applied;
   * the parapet benefit is taken through R2).
   * deadFactor: 1.0 (RP-4 commentary example, W vs D) or 0.9 (LRFD 0.9D + 1.0W).
   */
  function paverUplift({ q, L = 2, w = 22, R1, hp, H, deadFactor = 1.0, e = 0.15 }) {
    const A = L * L, R2 = rp4R2(hp / H);
    const zones = ['3', '2', '1'].map(zone => {
      const Cp = gcp(zone, A, false).neg;
      const CL = R1 * R2 * Cp;
      const p = q * CL;                       // uplift pressure (negative = upward)
      const F = Math.abs(p) * A;              // uplift force on one paver
      const arm = L / 2 + e;                  // Step 3: resultant 0.15 ft off center
      const Mot = F * arm;
      const Mr = deadFactor * w * A * (L / 2); // Step 4
      const ratio = Mot / Mr;
      const MotS = 0.4 * Mot;                 // Step 5: strapped, 0.4 × CLnet
      const okUn = Mr > Mot, okS = Mr > MotS;
      return {
        zone, Cp, CL, p, F, arm, Mot, Mr, ratio, okUn, MotS, okS,
        straps: okUn ? 0 : (ratio - 1 < 0.15 ? 1 : 2),
        wReq: Math.abs(p) * arm / (deadFactor * L / 2),   // unstrapped paver weight needed (psf)
        wReqS: 0.4 * Math.abs(p) * arm / (deadFactor * L / 2),
      };
    });
    return { A, R1, R2, hpH: hp / H, q, L, w, e, deadFactor, zones };
  }

  function defaultHeights(h) {
    const hs = [15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 120, 140, 160, 180, 200, 250, 300, 350, 400, 450, 500].filter(z => z < h);
    hs.push(h);
    return hs;
  }

  const api = { EDITIONS, EXPOSURE, KZ_TABLE, TOPO, GCP_CURVES, kz, kzFormula, kzTable, keFactor, kztAt, riFactor, velocityPressure, gcp, curve, calculate, MIN_PRESSURE, LOAD_FACTOR, NYC, nycCanopyGCpn, nycSimplified, rp4TableII, rp4R1, rp4R2, paverUplift, RP4_TABLES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Wind = api;
})(typeof window !== 'undefined' ? window : globalThis);
