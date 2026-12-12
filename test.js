// Hand-check tests: node test.js
const W = require('./wind.js');
let fails = 0;
function near(label, got, want, tol = 0.01) {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}: got ${got.toFixed(4)}, want ${want}`);
}

// Fig. 30.5-1 break points
near('Zone 3 @10', W.gcp('3', 10).neg, -3.2);
near('Zone 3 @500', W.gcp('3', 500).neg, -2.3);
near('Zone 3 @1000', W.gcp('3', 1000).neg, -2.3);
near('Zone 2 @5', W.gcp('2', 5).neg, -2.3);
near('Zone 1 @500', W.gcp('1', 500).neg, -0.9);
near('Zone 4 @20', W.gcp('4', 20).neg, -0.9);
near('Zone 5 @500', W.gcp('5', 500).neg, -1.0);
near('Wall + @20', W.gcp('4', 20).pos, 0.9);
near('Wall + @500', W.gcp('5', 500).pos, 0.6);
// log-linear midpoint: sqrt(20*500)=100 -> halfway
near('Zone 5 @100 (log mid)', W.gcp('5', 100).neg, -1.4);
near('Zone 3 w/ parapet >=3ft @10', W.gcp('3', 10, true).neg, -2.3);

// Kz
near('Kz table B @100', W.kz(100, 'B', 'table'), 0.99);
near('Kz table C @45', W.kz(45, 'C', 'table'), 1.065);
near('Kz formula C @33', W.kzFormula(33, 'C'), 1.0, 0.01);

// Ri
near('Ri no inputs', W.riFactor(0, 0), 1.0);

// Example: V=115, Exp B, h=100, Kd=0.85, enclosed
const r = W.calculate({ V: 115, exposure: 'B', h: 100, leastDim: 100, roofSlope: 0, Kd: 0.85, enclosure: 'enclosed', areas: [10] });
const qh = 0.00256 * 0.99 * 1 * 0.85 * 1 * 115 * 115;
near('qh', r.qh, qh);
const z3 = r.rows.find(x => x.zone === '3');
near('Zone 3 net @10 = qh(-3.2-0.18)', z3.pNeg, qh * (-3.2 - 0.18));
const z4 = r.rows.find(x => x.zone === '4');
near('Zone 4 + net @10 = qh(0.9+0.18)', z4.pPos, qh * (0.9 + 0.18));
near('a = max(0.1*100, 3)', r.a, 10);

// Topographic: 2D escarpment, Exp C, H=80, Lh=100, x=50 upwind, z=30
const t = W.kztAt(30, 'C', { shape: 'escarpment', H: 80, Lh: 100, x: 50, downwind: false });
// H/Lh=0.8>0.5 -> K1=0.85*0.5=0.425, Lh=160, K2=1-50/(1.5*160)=0.79167, K3=exp(-2.5*30/160)=0.62578
near('Kzt escarpment', t.kzt, Math.pow(1 + 0.425 * 0.791667 * Math.exp(-2.5 * 30 / 160), 2), 1e-6);

// NYC Building Code 2022
near('NYC V RC II', W.NYC.V.II, 117);
const n = W.calculate({ V: 117, exposure: 'B', h: 100, leastDim: 100, enclosure: 'enclosed', areas: [500], minPressure: 32, canopyHeight: 25 });
const n4 = n.rows.find(x => x.zone === '4');
near('NYC 32 psf minimum governs Zone 4 +', n4.pPos, 32);
near('Canopy h/hc = 4 interp', W.nycCanopyGCpn(100, 25).up, -0.70 + (1/3) * (-0.95 + 0.70));
near('Canopy p up = qh*GCpn', n.canopy.pUp, n.qh * W.nycCanopyGCpn(100, 25).up);
near('Canopy not applicable hc/h>=0.5', W.nycCanopyGCpn(100, 60) === null ? 1 : 0, 1);
const s1 = W.nycSimplified({ risk: 'II', enclosure: 'enclosed', exposure: 'B', h: 250, manhattan: true, buildingWidth: 150 });
near('Simplified applies Manhattan 250 ft', s1.applies ? 1 : 0, 1);
near('Simplified top corner band 72 psf', s1.bands[2].corner, 72);
near('Simplified not outside Manhattan 250 ft', W.nycSimplified({ risk: 'II', enclosure: 'enclosed', exposure: 'B', h: 250, manhattan: false }).applies ? 1 : 0, 0);

// Separate roof / wall effective areas
const sp = W.calculate({ V: 117, exposure: 'B', h: 100, leastDim: 100, enclosure: 'enclosed', roofAreas: [10, 200], wallAreas: [50], parapetHeight: 4 });
near('Roof rows use roof areas', sp.rows.filter(x => ['1','2','3'].includes(x.zone)).length, 6);
near('Wall rows use wall areas', sp.rows.filter(x => ['4','5'].includes(x.zone)).length, 2);
near('Wall row area = 50', sp.rows.find(x => x.zone === '5').A, 50);
near('Profile uses wall areas', sp.profile[0].byArea.length, 1);
near('Parapet uses wall areas', sp.parapet.cases.length, 1);

// Load basis
near('LRFD factor', W.LOAD_FACTOR.LRFD, 1.0);
near('ASD factor', W.LOAD_FACTOR.ASD, 0.6);

// ASCE 7-22
near('7-22 Kz table B @100', W.kz(100, 'B', 'table', '7-22'), 0.95);
near('7-22 Kz table C @200', W.kz(200, 'C', 'table', '7-22'), 1.44);
near('7-22 Kz formula C @33', W.kzFormula(33, 'C', '7-22'), 2.41 * Math.pow(33 / 2460, 2 / 9.8), 1e-9);
near('7-22 Kz formula B @15 floor', W.kzFormula(5, 'B', '7-22'), 2.41 * Math.pow(15 / 3280, 2 / 7.5), 1e-9);
const e16 = W.calculate({ edition: '7-16', V: 120, exposure: 'C', h: 100, leastDim: 100, enclosure: 'enclosed', roofAreas: [10], wallAreas: [10], parapetHeight: 4 });
const e22 = W.calculate({ edition: '7-22', V: 120, exposure: 'C', h: 100, leastDim: 100, enclosure: 'enclosed', roofAreas: [10], wallAreas: [10], parapetHeight: 4 });
// Exposure C Kz at 100 ft is 1.26 in both editions, so only Kd placement differs.
near('7-22 qh excludes Kd', e22.qh, 0.00256 * 1.26 * 120 * 120);
near('7-22 qh = 7-16 qh / Kd', e22.qh, e16.qh / 0.85);
near('7-22 Zone 3 p = qh Kd (GCp - GCpi)', e22.rows.find(x => x.zone === '3').pNeg, e22.qh * 0.85 * (-2.3 - 0.18)); // 4 ft parapet: Note 7, Zone 3 -> Zone 2
near('Zone 3 equal across editions (same Kz)', e22.rows.find(x => x.zone === '3').pNeg, e16.rows.find(x => x.zone === '3').pNeg);
near('7-22 parapet net includes Kd', e22.parapet.cases[0].Corner.caseA.net, e22.parapet.qp * 0.85 * (0.9 + 3.2));
const b22 = W.calculate({ edition: '7-22', V: 120, exposure: 'B', h: 100, leastDim: 100, enclosure: 'enclosed', roofAreas: [10] });
near('7-22 Exp B Zone 3 uses Kz 0.95', b22.rows.find(x => x.zone === '3').pNeg, 0.00256 * 0.95 * 120 * 120 * 0.85 * (-3.38));
near('7-22 flat roof limit 7 deg', W.calculate({ edition: '7-22', V: 120, exposure: 'C', h: 100, leastDim: 100, roofSlope: 8 }).warnings.some(w => w.includes('> 7°')) ? 1 : 0, 1);
near('7-22 tornado warning RC III', W.calculate({ edition: '7-22', risk: 'III', V: 120, exposure: 'C', h: 100, leastDim: 100 }).warnings.some(w => w.includes('tornado')) ? 1 : 0, 1);

// ANSI/SPRI RP-4 C5.6 paver procedure — reproduce the commentary example (ASCE 7-10, 30 ft, 185 mph, Exp B)
near('R1 pedestal G/Hs=0.2', W.rp4R1(0.2), 0.261);
near('R1 butted', W.rp4R1(0), 0.72);
near('R2 hp/H=0.095', W.rp4R2(2.92 / 30), 1.0);
near('R2 hp/H=0.233', W.rp4R2(7 / 30), 0.76, 0.005);
{
  const q = 0.00256 * 0.70 * 1 * 0.85 * 185 * 185;  // 52.13 psf
  near('Example q', q, 52.13);
  // Example uses Cp = -2.8 (ASCE 7-10 low-rise Zone 3): CLnet = 0.261 x 1 x -2.8 = -0.73
  const CL = 0.261 * 1 * -2.8, p = q * CL, Mot = Math.abs(p) * 4 * 1.15, Mr = 22 * 4 * 1;
  near('Example uplift', p, -38.06, 0.15);
  near('Example OTM', Mot, 175, 1);
  near('Example strapped OTM', 0.4 * Mot, 70, 0.5);
  // Engine with h > 60 ft coefficients (Fig. 30.5-1 Zone 3 = -3.2 at 4 ft²)
  const pv = W.paverUplift({ q, L: 2, w: 22, R1: 0.261, hp: 2.92, H: 30 });
  const z3p = pv.zones[0];
  near('Engine Zone 3 Cp', z3p.Cp, -3.2);
  near('Engine Zone 3 OTM', z3p.Mot, q * 0.261 * 3.2 * 4 * 1.15, 1e-9);
  near('Engine Mr', z3p.Mr, 88);
  near('Engine strap count 2', z3p.straps, 2);
  near('Engine strapped OK', z3p.okS ? 1 : 0, 1);
}
// RP-4 Table II
near('Table II.C 100 ft Exp B 117 mph -> Sys 2', W.rp4TableII({ h: 100, parapetIn: 12, exposure: 'B', V: 117 }).system, 2);
near('Table II.A 100 ft -> none', W.rp4TableII({ h: 100, parapetIn: 4, exposure: 'B', V: 117 }).system === null ? 1 : 0, 1);
near('Table II h>150 -> none', W.rp4TableII({ h: 200, parapetIn: 48, exposure: 'B', V: 117 }).system === null ? 1 : 0, 1);
near('Table II Exp D -> C col, V+20', W.rp4TableII({ h: 40, parapetIn: 40, exposure: 'D', V: 110 }).V, 130);

console.log(fails ? `\n${fails} failure(s)` : '\nAll checks passed');
process.exit(fails ? 1 : 0);
