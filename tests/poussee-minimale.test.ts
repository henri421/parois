// Tests d'acceptation (PLAN-berlinoise-ggu.md, T4). A ne pas modifier par l'executant.
// Poussee minimale des couches coherentes, EAB (3e ed. anglaise, 2014) R 4, 3 a 5 : la plus grande de la
// poussee calculee avec phi et c, et de celle d'un angle de frottement equivalent (40°, ou 45° sur mesures),
// sans cohesion ; delta_a transpose par k_tan_delta. Couches sans cohesion : inchangees (R 4, 4 a).
import { describe, expect, it } from 'vitest';
import { coefficientKq, pressionsEn, verifierParoi, type Couche, type DonneesParoi, type Jeu } from '../src/parois';
import { lireSaisie, saisieParDefaut } from '../app/src/form';

const K: Jeu = { nom: 'caracteristique', gG: 1, gQ: 1, gE: 1, gPhi: 1, gC: 1, gCu: 1, gRe: 1, coefficients: [] };
const rad = (d: number): number => (d * Math.PI) / 180;

const couche = (phi: number, c: number, kDeltaA = 0): Couche =>
  ({ nom: 'Sol', h: 40, gamma: 18, gammaSat: 20, phi, c, kDeltaA, kDeltaP: 0, KaImpose: null, KpImpose: null });

function paroi(phi: number, c: number, pm: DonneesParoi['pousseeMinimale'], kDeltaA = 0, q = 0): DonneesParoi {
  return {
    H: 12, L: 20, EI: 2e4, EA: 2e6,
    couches: [couche(phi, c, kDeltaA)],
    eau: { zTerre: 50, zFouille: 50, ecoulement: false },
    charges: q > 0 ? [{ type: 'repartie', nature: 'variable', q }] : [],
    appuis: [{ nom: 'B1', type: 'buton', z: 1, inclinaison: 0, entraxe: 3, EA: null, longueur: null, effortImpose: null, lierne: null }],
    degreEncastrement: 0, partK0: 0, redistribution: { forme: 'aucune' },
    norme: { generation: 2, cc: 'CC2', approche: 'a+b' },
    // Comparaison point par point : le comportement verifie ici (04/12 : 'couche' devient le defaut, EAB R 4, 4 b).
    ...(pm === undefined ? {} : { pousseeMinimale: pm && { comparaison: 'point' as const, ...pm } }),
  };
}

describe('T4 poussee minimale (EAB R 4)', () => {
  it('sans option (absente ou null) : pressions inchangees', () => {
    const a = pressionsEn(paroi(20, 10, undefined), K, 2, 1e-7, 20);
    expect(pressionsEn(paroi(20, 10, null), K, 2, 1e-7, 20)).toEqual(a);
  });

  it('argile phi = 20°, c = 10 a 2 m : la poussee de phi = 40° gouverne', () => {
    const avant = pressionsEn(paroi(20, 10, null), K, 2, 1e-7, 20).eG;
    const eq = coefficientKq(rad(40), 0, true) * 18 * 2; // delta = 0 : K_a(40°) sigma'_v
    expect(eq).toBeGreaterThan(avant);
    expect(pressionsEn(paroi(20, 10, { mode: 'phi', phiEquiv: 40 }), K, 2, 1e-7, 20).eG).toBeCloseTo(eq, 9);
  });

  it('meme argile a 10 m : la poussee calculee avec phi et c gouverne, inchangee', () => {
    const avant = pressionsEn(paroi(20, 10, null), K, 10, 1e-7, 20).eG;
    expect(avant).toBeGreaterThan(coefficientKq(rad(40), 0, true) * 180);
    expect(pressionsEn(paroi(20, 10, { mode: 'phi', phiEquiv: 40 }), K, 10, 1e-7, 20).eG).toBeCloseTo(avant, 12);
  });

  it('phi_equiv = 45° sur mesures ; delta transpose par k_tan_delta (delta = atan(k tan 45°))', () => {
    const k = 2 / 3;
    const da = Math.atan(k * Math.tan(rad(45)));
    const eq = coefficientKq(rad(45), da, true) * Math.cos(da) * 18 * 2;
    expect(pressionsEn(paroi(20, 10, { mode: 'phi', phiEquiv: 45 }, k), K, 2, 1e-7, 20).eG).toBeCloseTo(eq, 9);
  });

  it('k_ah saisi (0,179 comme GGU) : e = k_ah sigma_v + q', () => {
    // A 1 m, k_ah gouverne avec et sans surcharge (la poussee calculee y est au plancher 0,1 sigma'_v).
    const p = pressionsEn(paroi(20, 10, { mode: 'kah', kah: 0.179 }, 0, 10), K, 1, 1e-7, 20);
    expect(p.eG).toBeCloseTo(0.179 * 18, 9);
    expect(p.eQ).toBeCloseTo(0.179 * 10, 9);
  });

  it('phi_equiv suit le coefficient partiel du jeu : atan(tan 40° / gamma_phi)', () => {
    const J: Jeu = { ...K, gPhi: 1.25 };
    const phiD = Math.atan(Math.tan(rad(40)) / 1.25);
    const eq = coefficientKq(phiD, 0, true) * 36;
    expect(pressionsEn(paroi(20, 10, { mode: 'phi', phiEquiv: 40 }), J, 2, 1e-7, 20).eG).toBeCloseTo(eq, 9);
  });

  it('sable sans cohesion : inchange meme avec l option (R 4, 4 a)', () => {
    const a = pressionsEn(paroi(30, 0, null), K, 2, 1e-7, 20);
    expect(pressionsEn(paroi(30, 0, { mode: 'phi', phiEquiv: 40 }), K, 2, 1e-7, 20)).toEqual(a);
  });

  it('argile non drainee (phi = 0, c_u = 40) : la poussee minimale s applique aussi, delta = 0', () => {
    const avant = pressionsEn(paroi(0, 40, null), K, 2, 1e-7, 20).eG;
    const eq = coefficientKq(rad(40), 0, true) * 36;
    expect(pressionsEn(paroi(0, 40, { mode: 'phi', phiEquiv: 40 }), K, 2, 1e-7, 20).eG).toBeCloseTo(Math.max(avant, eq), 9);
  });

  it('K_a impose : minimale appliquee par defaut, retirable (siKaImpose: false)', () => {
    const avecKa = (pm: DonneesParoi['pousseeMinimale']): DonneesParoi => {
      const d = paroi(20, 10, pm);
      return { ...d, couches: [{ ...d.couches[0], KaImpose: 0.3 }] };
    };
    const sans = pressionsEn(avecKa(null), K, 2, 1e-7, 20).eG;
    const defaut = pressionsEn(avecKa({ mode: 'phi', phiEquiv: 40 }), K, 2, 1e-7, 20).eG;
    const eq = coefficientKq(rad(40), 0, true) * 36;
    expect(eq).toBeGreaterThan(sans);
    expect(defaut).toBeCloseTo(eq, 9);
    expect(pressionsEn(avecKa({ mode: 'phi', phiEquiv: 40, siKaImpose: false }), K, 2, 1e-7, 20).eG).toBeCloseTo(sans, 12);
    // Sans K_a impose, l'option est sans effet.
    expect(pressionsEn(paroi(20, 10, { mode: 'phi', phiEquiv: 40, siKaImpose: false }), K, 2, 1e-7, 20).eG).toBeCloseTo(eq, 9);
  });

  it('saisie : case coche par defaut ; decochee, siKaImpose false', () => {
    const s = saisieParDefaut();
    expect(s.minimaleSiKaImpose).toBe(true);
    const l = lireSaisie({ ...s, phiEquiv: '40', minimaleSiKaImpose: false });
    if (!l.ok) throw new Error(l.message);
    expect(l.calcul.donnees.pousseeMinimale).toEqual({ mode: 'phi', phiEquiv: 40, siKaImpose: false });
  });

  it('verification : refus d un phi_equiv hors de ]0 ; 60] ou d un k_ah hors de ]0 ; 1[', () => {
    expect(() => verifierParoi(paroi(20, 10, { mode: 'phi', phiEquiv: 0 }))).toThrow();
    expect(() => verifierParoi(paroi(20, 10, { mode: 'phi', phiEquiv: 70 }))).toThrow();
    expect(() => verifierParoi(paroi(20, 10, { mode: 'kah', kah: 1 }))).toThrow();
    expect(() => verifierParoi(paroi(20, 10, { mode: 'phi', phiEquiv: 40 }))).not.toThrow();
  });

  it('saisie : vide par defaut ; phi_equiv ou k_ah, pas les deux', () => {
    const s = saisieParDefaut();
    expect([s.phiEquiv, s.kahMin]).toEqual(['', '']);
    const vide = lireSaisie(s);
    if (!vide.ok) throw new Error(vide.message);
    expect(vide.calcul.donnees.pousseeMinimale ?? null).toBeNull();
    const a = lireSaisie({ ...s, phiEquiv: '40' });
    if (!a.ok) throw new Error(a.message);
    expect(a.calcul.donnees.pousseeMinimale).toEqual({ mode: 'phi', phiEquiv: 40 });
    const b = lireSaisie({ ...s, kahMin: '0,179' });
    if (!b.ok) throw new Error(b.message);
    expect(b.calcul.donnees.pousseeMinimale).toEqual({ mode: 'kah', kah: 0.179 });
    expect(lireSaisie({ ...s, phiEquiv: '40', kahMin: '0,179' }).ok).toBe(false);
  });
});
