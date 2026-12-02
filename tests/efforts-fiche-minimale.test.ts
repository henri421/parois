// Tests d'acceptation (PLAN-berlinoise-ggu.md, T1 et D3). A ne pas modifier par l'executant.
// T1 (choix de l'utilisateur, 01/12/2026) : efforts a H + fiche minimale quand la paroi saisie est plus longue,
// ceux a la longueur saisie rendus a part pour information.
// D3 : le gradient hydraulique devenait infini quand le pied passait au-dessus de la nappe cote fouille
// ((L - zTerre) + (L - zFouille) = 0) ; la recherche de fiche s'arretait sur cette singularite.
import { describe, expect, it } from 'vitest';
import { gradientHydraulique, verifierParoi, type Couche, type DonneesParoi } from '../src/parois';

const c = (nom: string, h: number, gamma: number, gammaSat: number, phi: number, co: number): Couche =>
  ({ nom, h, gamma, gammaSat, phi, c: co, kDeltaA: 2 / 3, kDeltaP: 2 / 3, KaImpose: null, KpImpose: null });

/** Console de 3 m, nappe a 2,5 m cote terre et 6,5 m cote fouille avec ecoulement. */
const console3 = (L: number, efforts?: 'longueur' | 'fiche-minimale'): DonneesParoi => ({
  H: 3, L, EI: 125000, EA: 5e6,
  couches: [c('Remblai', 3, 18, 20, 30, 0), c('Limon', 4, 19, 20, 26, 5), c('Sable', 30, 19, 21, 35, 0)],
  eau: { zTerre: 2.5, zFouille: 6.5, ecoulement: true },
  charges: [{ type: 'repartie', nature: 'variable', q: 10 }],
  appuis: [], degreEncastrement: 1, partK0: 0, redistribution: { forme: 'aucune' },
  norme: { generation: 2, cc: 'CC2', approche: 'a+b' },
  ...(efforts === undefined ? {} : { efforts }),
});
const rel = (a: number, b: number): number => Math.abs(a - b) / Math.abs(b);

describe('D3 gradient hydraulique', () => {
  it('nul tant que le pied est au-dessus de la nappe cote fouille, fini au-dela', () => {
    for (const L of [4, 6, 6.5]) expect(gradientHydraulique(console3(L), L)).toBe(0);
    expect(gradientHydraulique(console3(8), 8)).toBeCloseTo(4 / (5.5 + 1.5), 12);
  });
  it('mobilisation decroissante avec la longueur, sans saut a l infini', () => {
    for (const k of [0, 1]) {
      let avant = Infinity;
      for (let L = 3.2; L <= 9; L += 0.05) {
        const m = verifierParoi(console3(L)).combinaisons[k].mobilisation;
        expect(Number.isFinite(m)).toBe(true);
        expect(m).toBeLessThanOrEqual(avant * 1.001);
        avant = m;
      }
    }
  }, 60_000); // 232 calculs complets (fiche comprise) : bien plus de 5 s sur une machine chargee.
  it('fiche minimale : butee juste suffisante (taux > 1 juste au-dessus, <= 1 juste au-dessous)', () => {
    for (const [k, x] of verifierParoi(console3(12)).combinaisons.entries()) {
      const f = x.ficheMinimale as number;
      expect(verifierParoi(console3(3 + f - 0.05)).combinaisons[k].mobilisation).toBeGreaterThan(1);
      expect(verifierParoi(console3(3 + f + 0.01)).combinaisons[k].mobilisation).toBeLessThanOrEqual(1);
    }
  });
});

describe('T1 efforts a la fiche minimale', () => {
  it('sans option : comportement inchange (efforts a la longueur saisie)', () => {
    const r = verifierParoi(console3(12));
    for (const x of r.combinaisons) {
      expect(x.longueurCalcul).toBe(12);
      expect(x.aLongueurSaisie).toBeNull();
    }
    expect(r.longueurSaisie).toBeNull();
  });
  it('paroi trop longue : efforts egaux a ceux d une paroi de longueur H + fiche minimale', () => {
    const r = verifierParoi(console3(12, 'fiche-minimale'));
    for (const [k, x] of r.combinaisons.entries()) {
      const Lc = 3 + (x.ficheMinimale as number);
      expect(Math.abs(x.longueurCalcul - Lc)).toBeLessThan(1e-4);
      const ref = verifierParoi(console3(x.longueurCalcul)).combinaisons[k];
      expect(rel(x.Mmax, ref.Mmax)).toBeLessThan(1e-9);
      expect(rel(x.Vmax, ref.Vmax)).toBeLessThan(1e-9);
      const saisie = verifierParoi(console3(12)).combinaisons[k];
      expect(x.mobilisation).toBe(saisie.mobilisation); // le taux reste celui de la paroi saisie
      expect(rel(x.aLongueurSaisie!.Mmax, saisie.Mmax)).toBeLessThan(1e-9);
    }
    expect(r.longueurSaisie!.Md).toBeGreaterThan(r.Md);
    expect(r.alertes.some((a) => a.startsWith('Paroi plus longue que la fiche minimale'))).toBe(true);
  });
  it('le moment ne depend plus de la longueur saisie au-dela de la fiche', () => {
    const a = verifierParoi(console3(9, 'fiche-minimale'));
    const b = verifierParoi(console3(20, 'fiche-minimale'));
    expect(rel(a.Md, b.Md)).toBeLessThan(1e-3);
  });
  it('paroi trop courte (butee insuffisante) : efforts a la longueur saisie', () => {
    const r = verifierParoi(console3(4, 'fiche-minimale'));
    expect(r.combinaisons.every((x) => x.mobilisation > 1 && x.longueurCalcul === 4 && x.aLongueurSaisie === null)).toBe(true);
  });
});
