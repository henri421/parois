// Tests d'acceptation (PLAN-berlinoise-ggu.md, T8). Butee a surfaces de glissement planes (Coulomb), admise par
// la DIN 4085:2017 (Hettler, Bautechnik 94, 2017, § 3.1) sous les conditions de l'EAB (3e ed. 2014) :
// R 89, 5 b et R 19, 1 b : phi_k <= 35°, |delta_p| <= 2/3 phi_k (palplanches et pieux). Au-dela de 35° : surfaces
// courbes (methode actuelle), avec une alerte.
import { describe, expect, it } from 'vitest';
import { kpCoulombPlan, pressionsEn, verifierParoi, type Couche, type DonneesParoi, type Jeu } from '../src/parois';
import { lireSaisie, saisieParDefaut } from '../app/src/form';

const K: Jeu = { nom: 'caracteristique', gG: 1, gQ: 1, gE: 1, gPhi: 1, gC: 1, gCu: 1, gRe: 1, coefficients: [] };
const rad = (d: number): number => (d * Math.PI) / 180;
const kDe = (phi: number, delta: number): number => Math.tan(rad(delta)) / Math.tan(rad(phi));
const couche = (phi: number, kDeltaP: number, c = 0): Couche =>
  ({ nom: 'Sol', h: 40, gamma: 18, gammaSat: 20, phi, c, kDeltaA: 2 / 3, kDeltaP, KaImpose: null, KpImpose: null });
function paroi(phi: number, kDeltaP: number, methode?: 'courbe' | 'plane', c = 0): DonneesParoi {
  return {
    H: 4, L: 9, EI: 2e4, EA: 2e6, couches: [couche(phi, kDeltaP, c)],
    eau: { zTerre: 50, zFouille: 50, ecoulement: false }, charges: [],
    appuis: [{ nom: 'B1', type: 'buton', z: 0.5, inclinaison: 0, entraxe: 3, EA: null, longueur: null, effortImpose: null, lierne: null }],
    degreEncastrement: 0, partK0: 0, redistribution: { forme: 'aucune' },
    norme: { generation: 1, profil: 'recommande', approche: 'DA2' },
    ...(methode === undefined ? {} : { methodeButee: methode }),
  };
}
// A 6 m : 2 m sous le fond, sigma'_v cote fouille = 36 kPa.
const butee = (d: DonneesParoi): number => pressionsEn(d, K, 6, 1e-7, 9).butee;

describe('T8 coefficient de Coulomb a surface plane', () => {
  it('delta = 0 : Rankine (1 + sin phi)/(1 - sin phi) ; phi = 30°, delta = 20° : 6,105', () => {
    expect(kpCoulombPlan(rad(30), 0)).toBeCloseTo(3, 12);
    const p = rad(30);
    const d = rad(20);
    const attendu = Math.cos(p) ** 2 / (Math.cos(d) * (1 - Math.sqrt((Math.sin(p + d) * Math.sin(p)) / Math.cos(d))) ** 2);
    expect(kpCoulombPlan(p, d)).toBeCloseTo(attendu, 12);
    expect(kpCoulombPlan(p, d)).toBeCloseTo(6.105, 3);
  });
});

describe('T8 butee plane dans la paroi', () => {
  it('champ absent ou courbe : pressions inchangees', () => {
    expect(butee(paroi(30, kDe(30, 15), 'courbe'))).toBe(butee(paroi(30, kDe(30, 15))));
  });

  it('sable phi = 30°, delta_p = 15° : e_ph = K_p,Coulomb cos delta sigma_v', () => {
    const attendu = kpCoulombPlan(rad(30), rad(15)) * Math.cos(rad(15)) * 36;
    expect(butee(paroi(30, kDe(30, 15), 'plane'))).toBeCloseTo(attendu, 9);
  });

  it('delta_p borne a 2/3 phi (EAB R 89) : delta = phi saisi donne la butee de delta = 20°, avec une alerte', () => {
    const attendu = kpCoulombPlan(rad(30), rad(20)) * Math.cos(rad(20)) * 36;
    expect(butee(paroi(30, 1, 'plane'))).toBeCloseTo(attendu, 9);
    expect(verifierParoi(paroi(30, 1, 'plane')).alertes.some((a) => a.includes('R 89'))).toBe(true);
    expect(verifierParoi(paroi(30, kDe(30, 15), 'plane')).alertes.some((a) => a.includes('R 89'))).toBe(false);
  });

  it('phi > 35° : surfaces courbes gardees pour la couche, avec une alerte (EAB R 19, 1 b)', () => {
    expect(butee(paroi(38, kDe(38, 20), 'plane'))).toBe(butee(paroi(38, kDe(38, 20))));
    expect(verifierParoi(paroi(38, kDe(38, 20), 'plane')).alertes.some((a) => a.includes('R 19'))).toBe(true);
  });

  it('cohesion : K_pc = (K_p - 1/cos delta)/tan phi avec le K_p plan', () => {
    const p = rad(25);
    const d = rad(10);
    const Kp = kpCoulombPlan(p, d);
    const Kpc = (Kp - 1 / Math.cos(d)) / Math.tan(p);
    expect(butee(paroi(25, kDe(25, 10), 'plane', 10))).toBeCloseTo((Kp * 36 + Kpc * 10) * Math.cos(d), 9);
  });

  it('saisie : surfaces courbes par defaut (champ absent des donnees), planes au choix', () => {
    const s = saisieParDefaut();
    expect(s.methodeButee).toBe('courbe');
    const a = lireSaisie(s);
    if (!a.ok) throw new Error(a.message);
    expect(a.calcul.donnees.methodeButee ?? 'courbe').toBe('courbe');
    const b = lireSaisie({ ...s, methodeButee: 'plane' });
    if (!b.ok) throw new Error(b.message);
    expect(b.calcul.donnees.methodeButee).toBe('plane');
  });
});
