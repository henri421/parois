// Tests d'acceptation (PLAN-berlinoise-ggu.md, T2 et T3). A ne pas modifier par l'executant.
// Berlinoise : actions arretees au fond de fouille, butee spatiale devant les profiles (EAB R 14, 1 ;
// DIN 4085:2017 d'apres Hettler, Bautechnik 94 (2017) eq. 11 a 13, et le manuel DC-Baugrube p. 46 a 48).
import { describe, expect, it } from 'vitest';
import { pressionsEn, verifierParoi, type Couche, type DonneesParoi, type Jeu } from '../src/parois';
import { facteursFormeDin4085 } from '../src/butee-spatiale';
import { lireSaisie, saisieParDefaut } from '../app/src/form';

const K: Jeu = { nom: 'caracteristique', gG: 1, gQ: 1, gE: 1, gPhi: 1, gC: 1, gCu: 1, gRe: 1, coefficients: [] };
const T30 = Math.tan((30 * Math.PI) / 180);
const T20 = Math.tan((20 * Math.PI) / 180);

const couche = (phi: number, c: number, kDeltaP: number): Couche =>
  ({ nom: 'Sol', h: 40, gamma: 18, gammaSat: 20, phi, c, kDeltaA: 2 / 3, kDeltaP, KaImpose: null, KpImpose: null });

/** Console de 3 m, fiche h = L - H ; sans eau. */
function paroi(phi: number, c: number, kDeltaP: number, h: number, berlinoise?: DonneesParoi['berlinoise']): DonneesParoi {
  return {
    H: 3, L: 3 + h, EI: 2e4, EA: 2e6,
    couches: [couche(phi, c, kDeltaP)],
    eau: { zTerre: 50, zFouille: 50, ecoulement: false },
    charges: [{ type: 'repartie', nature: 'variable', q: 10 }],
    appuis: [],
    degreEncastrement: 1, partK0: 0, redistribution: { forme: 'aucune' },
    norme: { generation: 2, cc: 'CC2', approche: 'a+b' },
    efforts: 'fiche-minimale',
    ...(berlinoise === undefined ? {} : { berlinoise }),
  };
}

describe('T3 facteurs de forme DIN 4085:2017', () => {
  it('profile etroit, b/h < 0,3 : mu_pgh = 0,55 (1 + 2 tan phi) racine(h/b), mu_pch = 1,1 (1 + 0,75 tan phi) racine(h/b)', () => {
    const m = facteursFormeDin4085(T30, 0.3, 2);
    expect(m.g).toBeCloseTo(0.55 * (1 + 2 * T30) * Math.sqrt(2 / 0.3), 12); // 3,0599
    expect(m.c).toBeCloseTo(1.1 * (1 + 0.75 * T30) * Math.sqrt(2 / 0.3), 12); // 4,0700
  });

  it('profile large, b/h >= 0,3 : mu_pgh = 1 + 0,6 (h/b) tan phi, mu_pch = 1 + 0,3 (h/b)(1 + 1,5 tan phi)', () => {
    const m = facteursFormeDin4085(T20, 0.3, 0.8);
    expect(m.g).toBeCloseTo(1 + 0.6 * (0.8 / 0.3) * T20, 12); // 1,5824
    expect(m.c).toBeCloseTo(1 + 0.3 * (0.8 / 0.3) * (1 + 1.5 * T20), 12); // 2,2368
    expect(facteursFormeDin4085(T20, 0.3, 1).g).toBeCloseTo(1 + 2 * T20, 12); // b/h = 0,3 : branche large, h/b = 3,33
  });

  it('les deux branches se raccordent en b/h = 0,3 a 0,5 % pres', () => {
    for (const t of [0, T20, T30, 1]) {
      const etroit = facteursFormeDin4085(t, 0.3, 1.0001);
      const large = facteursFormeDin4085(t, 0.3, 1);
      expect(Math.abs(etroit.g / large.g - 1)).toBeLessThan(5e-3);
      expect(Math.abs(etroit.c / large.c - 1)).toBeLessThan(5e-3);
    }
  });

  it('pas de fiche (h <= 0) : facteurs 1 ; donnees impossibles refusees', () => {
    expect(facteursFormeDin4085(T30, 0.3, 0)).toEqual({ g: 1, c: 1 });
    expect(() => facteursFormeDin4085(T30, 0, 1)).toThrow();
    expect(() => facteursFormeDin4085(-0.1, 0.3, 1)).toThrow();
  });
});

describe('T2 et T3 pressions de la berlinoise', () => {
  const B = { largeur: 0.3, entraxe: 1.5 };

  it('sans berlinoise (champ absent ou null) : pressions inchangees', () => {
    const a = pressionsEn(paroi(30, 0, 0, 2), K, 4, 1e-7, 5);
    const b = pressionsEn(paroi(30, 0, 0, 2, null), K, 4, 1e-7, 5);
    expect(b).toEqual(a);
  });

  it('sous le fond : poussee, surcharge et eau nulles ; au-dessus : inchangees', () => {
    const d = paroi(30, 0, 0, 2, B);
    const sous = pressionsEn(d, K, 4, 1e-7, 5);
    expect([sous.eG, sous.eQ, sous.eau]).toEqual([0, 0, 0]);
    const ref = pressionsEn(paroi(30, 0, 0, 2), K, 2, 1e-7, 5);
    const dessus = pressionsEn(d, K, 2, 1e-7, 5);
    expect(dessus).toEqual(ref);
  });

  it('sable, coins sans chevauchement : butee x b mu_pgh / a = 0,612', () => {
    const plan = pressionsEn(paroi(30, 0, 0, 2), K, 4, 1e-7, 5).butee;
    const b = pressionsEn(paroi(30, 0, 0, 2, B), K, 4, 1e-7, 5).butee;
    const mu = 0.55 * (1 + 2 * T30) * Math.sqrt(2 / 0.3);
    expect(b / plan).toBeCloseTo((0.3 * mu) / 1.5, 9);
  });

  it('sable, profiles rapproches : la paroi continue gouverne, delta_p = 0 entre les profiles', () => {
    const proche = { largeur: 0.3, entraxe: 0.6 };
    const eDelta = pressionsEn(paroi(30, 0, 2 / 3, 2), K, 4, 1e-7, 5).butee;
    const eZero = pressionsEn(paroi(30, 0, 0, 2), K, 4, 1e-7, 5).butee;
    expect(eDelta).toBeGreaterThan(eZero);
    const b = pressionsEn(paroi(30, 0, 2 / 3, 2, proche), K, 4, 1e-7, 5).butee;
    // Spatial : largeur b mu = 0,918 bornee a a = 0,6, soit eDelta ; continue : (0,3 eDelta + 0,3 eZero) / 0,6.
    expect(b).toBeCloseTo((0.3 * eDelta + 0.3 * eZero) / 0.6, 9);
  });

  it('sol coherent : mu_pgh sur la part du poids, mu_pch sur celle de la cohesion, sans reduction de moitie', () => {
    const h = 0.8;
    const z = 3.5;
    const eG = pressionsEn(paroi(20, 0, 0, h), K, z, 1e-7, 3 + h).butee;
    const eGC = pressionsEn(paroi(20, 10, 0, h), K, z, 1e-7, 3 + h).butee;
    const eC = eGC - eG;
    expect(eC).toBeGreaterThan(0);
    const mg = 1 + 0.6 * (h / 0.3) * T20;
    const mc = 1 + 0.3 * (h / 0.3) * (1 + 1.5 * T20);
    const b = pressionsEn(paroi(20, 10, 0, h, B), K, z, 1e-7, 3 + h).butee;
    expect(b).toBeCloseTo(Math.min((0.3 * mg * eG + 0.3 * mc * eC) / 1.5, eGC), 9);
  });

  it('argile non drainee (phi = 0) : facteurs a tan phi = 0', () => {
    const plan0 = pressionsEn(paroi(0, 0, 0, 2), K, 4, 1e-7, 5).butee; // poids seul (c_u = 0)
    const planC = pressionsEn(paroi(0, 30, 0, 2), K, 4, 1e-7, 5).butee;
    const m = facteursFormeDin4085(0, 0.3, 2);
    const b = pressionsEn(paroi(0, 30, 0, 2, B), K, 4, 1e-7, 5).butee;
    expect(b).toBeCloseTo(Math.min((0.3 * m.g * plan0 + 0.3 * m.c * (planC - plan0)) / 1.5, planC), 9);
  });
});

describe('T2 et T3 verification et saisie', () => {
  it('console en sable : a actions egales, un profile etroit demande plus de fiche ; donnees impossibles refusees', () => {
    // Arreter la poussee sous le fond raccourcit la fiche plus que la butee reduite ne l'allonge (constate) :
    // on compare donc deux berlinoises. Avec b = a, la butee spatiale vaut la butee plane.
    const large = verifierParoi(paroi(30, 0, 2 / 3, 4, { largeur: 1.5, entraxe: 1.5 }));
    const etroit = verifierParoi(paroi(30, 0, 2 / 3, 4, { largeur: 0.3, entraxe: 1.5 }));
    const f = (r: typeof etroit): number => Math.max(...r.combinaisons.map((x) => x.ficheMinimale as number));
    expect(f(etroit)).toBeGreaterThan(f(large));
    expect(() => verifierParoi(paroi(30, 0, 0, 4, { largeur: 0, entraxe: 1.5 }))).toThrow();
    expect(() => verifierParoi(paroi(30, 0, 0, 4, { largeur: 2, entraxe: 1.5 }))).toThrow();
  });

  it('saisie : largeur d appui vide = paroi continue ; saisie = berlinoise avec l entraxe des profiles', () => {
    const s = saisieParDefaut();
    expect(s.largeurAppui).toBe('');
    const vide = lireSaisie(s);
    if (!vide.ok) throw new Error(vide.message);
    expect(vide.calcul.donnees.berlinoise ?? null).toBeNull();
    const l = lireSaisie({ ...s, typeParoi: 'berlinoise', largeurAppui: '0,3', entraxeProfils: '1,5' });
    if (!l.ok) throw new Error(l.message);
    expect(l.calcul.donnees.berlinoise).toEqual({ largeur: 0.3, entraxe: 1.5 });
    const autre = lireSaisie({ ...s, typeParoi: 'paroi-moulee', largeurAppui: '0,3' });
    if (!autre.ok) throw new Error(autre.message);
    expect(autre.calcul.donnees.berlinoise ?? null).toBeNull();
  });
});
