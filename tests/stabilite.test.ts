// Lot G6b : stabilite generale du site autour de la paroi (Bishop, sol-ec7). A ne pas modifier.
import { describe, expect, it } from 'vitest';
import { analyserCercle } from 'sol-ec7';
import { verifierParoi, type DonneesParoi } from '../src/parois';
import { combinaisonsParoi, donneesBishopParoi, forcesTirants, verifierStabiliteParoi } from '../src/stabilite';

const paroi = (tirant: boolean, approche: 'DA1' | 'DA2' | 'DA3' = 'DA3'): DonneesParoi => ({
  H: 6, L: 11, EI: 50000, EA: 1e7,
  couches: [
    { nom: 'Limon', h: 4, gamma: 19, gammaSat: 20, phi: 26, c: 5, kDeltaA: 2 / 3, kDeltaP: 2 / 3, KaImpose: null, KpImpose: null },
    { nom: 'Sable', h: 40, gamma: 19, gammaSat: 21, phi: 32, c: 0, kDeltaA: 2 / 3, kDeltaP: 2 / 3, KaImpose: null, KpImpose: null },
  ],
  eau: { zTerre: 3, zFouille: 6.5, ecoulement: false },
  charges: [{ type: 'repartie', nature: 'variable', q: 10 }],
  appuis: tirant
    ? [{ nom: 'T1', type: 'tirant', z: 1.5, inclinaison: 20, entraxe: 2, EA: null, longueur: null, effortImpose: null, lierne: null }]
    : [],
  degreEncastrement: tirant ? 0 : 1, partK0: 0, redistribution: { forme: 'aucune' },
  norme: { generation: 1, profil: 'recommande', approche },
});

describe('G6b : stabilite generale autour de la paroi', () => {
  it('cercle critique sous le pied, sortie devant la paroi, une entree par combinaison', () => {
    const d = paroi(false);
    const r = verifierParoi(d);
    const s = verifierStabiliteParoi(d, r, []);
    expect(s.map((x) => x.nom)).toEqual(combinaisonsParoi(d).map((c) => c.nom));
    for (const x of s) {
      const { xc, yc, R } = x.cercle;
      expect(yc - R).toBeLessThanOrEqual(-d.L + 1e-6);
      // L'arc passe sous le pied : a x = 0, le bas du cercle est sous -L.
      expect(yc - Math.sqrt(R * R - xc * xc)).toBeLessThan(-d.L);
      expect(xc - R).toBeLessThan(0);
      expect(x.F).toBeGreaterThan(0);
      expect(x.taux).toBeCloseTo(1 / x.F, 9);
      expect(x.conforme).toBe(x.taux <= 1);
    }
  });
  it('coherence : le F rendu est celui de sol-ec7 sur le meme cercle', () => {
    const d = paroi(false);
    const r = verifierParoi(d);
    const s = verifierStabiliteParoi(d, r, [])[0];
    const a = analyserCercle(donneesBishopParoi(d, combinaisonsParoi(d)[0], [], []), s.cercle);
    expect(a.valide && a.F).toBeCloseTo(s.F, 9);
  });
  it('tirant : force favorable = plus petite force de calcul, horizontale, par metre', () => {
    const d = paroi(true);
    const r = verifierParoi(d);
    const Rt = forcesTirants(d, r);
    const min = Math.min(...r.combinaisons.map((c) => c.appuis[0].axial)) / 2;
    expect(Rt[0]).toBeCloseTo(min * Math.cos((20 * Math.PI) / 180), 9);
  });
  it('tirant : nul si le cercle passe au-dela du scellement, entier s il coupe la longueur libre', () => {
    const d = paroi(true);
    const r = verifierParoi(d);
    const cercle = { xc: 2, yc: 2, R: 15 };
    const sans = verifierStabiliteParoi(d, r, [null], cercle)[0];
    // Scellement entier a l'interieur du cercle : armature sans effet.
    const court = verifierStabiliteParoi(d, r, [{ libre: 2, scellement: 3 }], cercle)[0];
    expect(court.F).toBeCloseTo(sans.F, 9);
    expect(court.tirants).toEqual([]);
    // Scellement au-dela du cercle : force entiere.
    const long = verifierStabiliteParoi(d, r, [{ libre: 20, scellement: 6 }], cercle)[0];
    expect(long.tirants).toHaveLength(1);
    expect(long.tirants[0].T).toBeCloseTo(forcesTirants(d, r)[0], 9);
    expect(long.F).toBeGreaterThan(sans.F);
  });
  it('cercle impose invalide : refuse ; norme 2e generation : combinaisons de sol-ec7', () => {
    const d = paroi(false);
    const r = verifierParoi(d);
    expect(() => verifierStabiliteParoi(d, r, [], { xc: 100, yc: 100, R: 1 })).toThrow(/cercle/);
    const d2: DonneesParoi = { ...d, norme: { generation: 2, cc: 'CC2', approche: 'a+b' } };
    const s2 = verifierStabiliteParoi(d2, verifierParoi(d2), []);
    expect(s2.map((x) => x.nom)).toEqual(combinaisonsParoi(d2).map((c) => c.nom));
  });
});
