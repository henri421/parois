// Tests d'acceptation (PLAN-berlinoise-ggu.md, T7). A ne pas modifier par l'executant.
// teteLibre : hauteur de paroi au-dessus du terrain cote terres (m). Les profondeurs H, L, appuis, nappes et
// charges ponctuelles ou imposees restent comptees depuis la tete ; les couches et les surcharges (repartie,
// bande) partent du terrain.
import { describe, expect, it } from 'vitest';
import { jeuxParoi, pressionsEn, verifierParoi, type Appui, type Couche, type DonneesParoi } from '../src/parois';
import { lireSaisie, saisieParDefaut } from '../app/src/form';

const c = (nom: string, h: number, g: number, gs: number, phi: number, co: number): Couche =>
  ({ nom, h, gamma: g, gammaSat: gs, phi, c: co, kDeltaA: 2 / 3, kDeltaP: 2 / 3, KaImpose: null, KpImpose: null });
const buton = (z: number): Appui =>
  ({ nom: 'B1', type: 'buton', z, inclinaison: 0, entraxe: 3, EA: null, longueur: null, effortImpose: null, lierne: null });
const rel = (a: number, b: number): number => Math.abs(a - b) / Math.max(Math.abs(b), 1e-9);

/** Paroi dont le terrain est a `a` sous la tete ; tout le reste decale de `a`. */
function cas(a: number, avecTete: boolean, appuiZ: number): DonneesParoi {
  return {
    H: 4 + a, L: 12 + a, EI: 1e5, EA: 5e6,
    couches: [c('Remblai', 2, 18, 20, 30, 0), c('Limon', 3, 19, 20, 26, 5), c('Sable', 30, 19, 21, 35, 0)],
    eau: { zTerre: 3 + a, zFouille: 5 + a, ecoulement: true },
    charges: [
      { type: 'repartie', nature: 'variable', q: 10 },
      { type: 'bande', nature: 'permanente', q: 20, a: 1, b: 2, rigide: false },
      { type: 'force', nature: 'variable', z: 1 + a, H: 5 },
    ],
    appuis: [buton(appuiZ + a)],
    degreEncastrement: 0.5, partK0: 0, redistribution: { forme: 'aucune' },
    norme: { generation: 2, cc: 'CC2', approche: 'a+b' },
    efforts: 'fiche-minimale',
    ...(avecTete ? { teteLibre: a } : {}),
  };
}

describe('T7 tete au-dessus du terrain', () => {
  it('teteLibre = 0 : resultat identique a l absence du champ', () => {
    const a = verifierParoi(cas(0, false, 0.5));
    const b = verifierParoi({ ...cas(0, false, 0.5), teteLibre: 0 });
    expect(b.Md).toBe(a.Md);
    expect(b.combinaisons.map((x) => x.ficheMinimale)).toEqual(a.combinaisons.map((x) => x.ficheMinimale));
  });

  it('translation : appui sous le terrain, memes fiche, moment, tranchant et reaction qu une paroi sans tete libre', () => {
    const ref = verifierParoi(cas(0, false, 0.5));
    const t = verifierParoi(cas(1.5, true, 0.5));
    ref.combinaisons.forEach((x, k) => {
      const y = t.combinaisons[k];
      expect(rel(y.ficheMinimale as number, x.ficheMinimale as number)).toBeLessThan(1e-3);
      expect(rel(y.Mmax, x.Mmax)).toBeLessThan(2e-3);
      // V_max lu aux noeuds d'une grille de 5 cm qui ne tombe pas aux memes endroits : 0,1 a 0,3 % d'ecart.
      expect(rel(y.Vmax, x.Vmax)).toBeLessThan(5e-3);
      expect(rel(y.appuis[0].Rh, x.appuis[0].Rh)).toBeLessThan(2e-3);
      expect(rel(y.mobilisation, x.mobilisation)).toBeLessThan(2e-3);
    });
  });

  it('aucune pression au-dessus du terrain, meme avec surcharge et nappe', () => {
    const d = cas(1.5, true, -1);
    const j = jeuxParoi(d)[0];
    for (const z of [0, 0.7, 1.49]) {
      const p = pressionsEn(d, j, z, 1e-7, d.L);
      expect([p.eG, p.eQ, p.eau, p.butee]).toEqual([0, 0, 0, 0]);
    }
    expect(pressionsEn(d, j, 2, 1e-7, d.L).eQ).toBeGreaterThan(0);
  });

  it('buton au-dessus du terrain (cas GGU) : meme resultat qu une couche fictive sans poids', () => {
    const base = cas(1.5, true, -1); // buton a 0,5 m de la tete, 1 m au-dessus du terrain
    const sansSurcharge = { ...base, charges: base.charges.filter((x) => x.type === 'force') };
    const t = verifierParoi(sansSurcharge);
    const fictive = verifierParoi({
      ...sansSurcharge, teteLibre: undefined,
      couches: [c('Air', 1.5, 1e-9, 1e-9, 30, 0), ...sansSurcharge.couches],
    });
    fictive.combinaisons.forEach((x, k) => {
      const y = t.combinaisons[k];
      expect(rel(y.ficheMinimale as number, x.ficheMinimale as number)).toBeLessThan(1e-3);
      expect(rel(y.Mmax, x.Mmax)).toBeLessThan(2e-3);
      expect(rel(y.appuis[0].axial, x.appuis[0].axial)).toBeLessThan(2e-3);
    });
  });

  it('refus : teteLibre negative ou >= H', () => {
    expect(() => verifierParoi({ ...cas(1.5, true, 0.5), teteLibre: -0.1 })).toThrow(/terrain/);
    expect(() => verifierParoi({ ...cas(1.5, true, 0.5), teteLibre: 5.5 })).toThrow(/terrain/);
  });

  it('nappe au-dessus du terrain (batardeau, admise : cas JRC A.6) : l eau agit sur la partie hors sol', () => {
    const d = { ...cas(1.5, true, 0.5), eau: { zTerre: 0.5, zFouille: 6.5, ecoulement: false } };
    const p = pressionsEn(d, jeuxParoi(d)[0], 1.2, 1e-7, d.L);
    expect([p.eG, p.eQ, p.butee]).toEqual([0, 0, 0]);
    expect(p.eau).toBeCloseTo(10 * 0.7, 9);
  });

  it('saisie : champ teteLibre lu (virgule decimale), 0 par defaut', () => {
    const s = saisieParDefaut();
    expect(s.teteLibre).toBe('0');
    const l = lireSaisie({ ...s, teteLibre: '1,5', zTerre: '3', zFouille: '7' });
    if (!l.ok) throw new Error(l.message);
    expect(l.calcul.donnees.teteLibre).toBe(1.5);
  });
});
