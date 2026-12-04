// Tests d'acceptation : poussee minimale comparee couche par couche, ecrits par Claude le 04/12/2026.
// Source lue : EAB 2014 (3e ed. anglaise), R 4, 3 a 5, et R 6, 4.
// - R 4, 3 a) : tractions de la cohesion non prises en compte ; R 4, 3 b) : phi_equiv = 40°, sans cohesion.
// - R 4, 4 b) : pour chaque couche coherente, la plus grande des deux RESULTANTES gouverne la couche entiere.
// - R 6, 4 : la poussee des surcharges reparties se calcule toujours avec phi_k, meme quand phi_equiv gouverne,
//   et ne se compense pas avec les tractions dues a la cohesion.
// Le plancher point par point (ancien comportement, comme GGU) reste disponible : comparaison 'point'.
//
// Calcul a la main (phi = 25°, delta = 0, gamma = 19, paroi de 9 m, couche unique, sans eau) :
//   K_a(25°) = tan²(32,5°) = 0,40586 ; 2 sqrt(K_a) = 1,27414 ; K_a(40°) = tan²(25°) = 0,21744.
//   E_min = 0,21744 x 19 x 9² / 2 = 167,3 kN/m.
//   c = 10 : z_0 = 12,741 / 7,7113 = 1,652 m ; E_classique = 7,7113 x (9 - 1,652)² / 2 = 208,2 > 167,3 : classique.
//   c = 20 : z_0 = 3,305 m ; E_classique = 7,7113 x (9 - 3,305)² / 2 = 125,1 < 167,3 : minimale.
import { describe, expect, it } from 'vitest';
import { coefficientKq, pressionsEn, verifierParoi, type Couche, type DonneesParoi, type Jeu } from '../src/parois';

const K: Jeu = { nom: 'caracteristique', gG: 1, gQ: 1, gE: 1, gPhi: 1, gC: 1, gCu: 1, gRe: 1, coefficients: [] };
const rad = (d: number): number => (d * Math.PI) / 180;
const Ka25 = coefficientKq(rad(25), 0, true);
const Ka40 = coefficientKq(rad(40), 0, true);

const argile = (c: number, h = 40): Couche =>
  ({ nom: 'Argile', h, gamma: 19, gammaSat: 19, phi: 25, c, kDeltaA: 0, kDeltaP: 0, KaImpose: null, KpImpose: null });

function paroi(couches: Couche[], pm: DonneesParoi['pousseeMinimale'], q = 10): DonneesParoi {
  return {
    H: 5, L: 9, EI: 2e4, EA: 2e6, couches,
    eau: { zTerre: 50, zFouille: 50, ecoulement: false },
    charges: q > 0 ? [{ type: 'repartie', nature: 'variable', q }] : [],
    appuis: [{ nom: 'B1', type: 'buton', z: 1, inclinaison: 0, entraxe: 3, EA: null, longueur: null, effortImpose: null, lierne: null }],
    degreEncastrement: 0, partK0: 0, redistribution: { forme: 'aucune' },
    norme: { generation: 1, profil: 'recommande', approche: 'DA2' },
    pousseeMinimale: pm,
  };
}

const PHI40 = { mode: 'phi', phiEquiv: 40 } as const;

describe('poussee minimale par couche (EAB R 4, 4 b et R 6, 4)', () => {
  it('valeurs de la main : K_a(25°) et K_a(40°)', () => {
    expect(Ka25).toBeCloseTo(0.40586, 4);
    expect(Ka40).toBeCloseTo(0.21744, 4);
  });

  it('c = 20 : la resultante minimale gouverne la couche ; surcharge avec K_a(phi_k)', () => {
    const p = pressionsEn(paroi([argile(20)], PHI40), K, 4, 1e-7, 9);
    expect(p.eG).toBeCloseTo(Ka40 * 19 * 4, 9);
    expect(p.eQ).toBeCloseTo(Ka25 * 10, 9);
    // Plus haut dans la meme couche, toujours la minimale.
    expect(pressionsEn(paroi([argile(20)], PHI40), K, 1, 1e-7, 9).eG).toBeCloseTo(Ka40 * 19, 9);
  });

  it('c = 10 : la resultante classique gouverne toute la couche, meme la ou la minimale serait plus grande', () => {
    // A 1,5 m (z < z_0) : partie propre en traction, nulle ; reste le plancher 0,1 sigma'_v.
    const p = pressionsEn(paroi([argile(10)], PHI40), K, 1.5, 1e-7, 9);
    expect(p.eG).toBeCloseTo(0.1 * 19 * 1.5, 9);
    // Surcharge non compensee par la traction : total = K_a q (> 0,1 (sigma'_v + q)).
    expect(p.eG + p.eQ).toBeCloseTo(Ka25 * 10, 9);
    // A 4 m : classique.
    const p4 = pressionsEn(paroi([argile(10)], PHI40), K, 4, 1e-7, 9);
    expect(p4.eG).toBeCloseTo(Ka25 * 19 * 4 - 2 * Math.sqrt(Ka25) * 10, 6);
    expect(p4.eQ).toBeCloseTo(Ka25 * 10, 9);
  });

  it('k_ah saisi : meme comparaison des resultantes, surcharge avec K_a(phi_k)', () => {
    // E(k_ah = 0,3) = 0,3 x 19 x 81 / 2 = 230,9 > 208,2 : k_ah gouverne pour c = 10.
    const p = pressionsEn(paroi([argile(10)], { mode: 'kah', kah: 0.3 }), K, 4, 1e-7, 9);
    expect(p.eG).toBeCloseTo(0.3 * 19 * 4, 9);
    expect(p.eQ).toBeCloseTo(Ka25 * 10, 9);
  });

  it('chaque couche est jugee seule ; sable sans cohesion inchange (R 4, 4 a)', () => {
    const sable: Couche = { nom: 'Sable', h: 2, gamma: 19, gammaSat: 19, phi: 30, c: 0, kDeltaA: 0, kDeltaP: 0, KaImpose: null, KpImpose: null };
    const sans = pressionsEn(paroi([sable, argile(20)], null), K, 1, 1e-7, 9);
    expect(pressionsEn(paroi([sable, argile(20)], PHI40), K, 1, 1e-7, 9)).toEqual(sans);
    // Argile de 2 a 9 m : sigma'_v = 38 + 19 (z - 2). E_classique = int max(K_a sigma - 1,27414 x 20, 0)
    // = 7,7113 / 2 x (9 - 3,305)² = 125,1 (z_0 inchange : 38 K_a + 7,7113 (z - 2) = 25,48 donne z = 3,305) ;
    // E_min = K_a(40°) x (38 x 7 + 19 x 7² / 2) = 0,21744 x 731,5 = 159,1 > 125,1 : minimale.
    expect(pressionsEn(paroi([sable, argile(20)], PHI40), K, 4, 1e-7, 9).eG).toBeCloseTo(Ka40 * 19 * 4, 9);
  });

  it('argile non drainee sous la nappe : contraintes effectives, eau a part (EAB R 94, R 95, 3)', () => {
    // c_u = 30, gamma = gamma_sat = 18, nappe en surface : sigma'_v = 8 z. Classique : max(8 z - 60, 0), nulle jusqu a 7,5 m,
    // E = 4 (81 - 56,25) - 60 x 1,5 = 9 ; minimale : 0,21744 x 8 x 81 / 2 = 70,4 : retenue. A 4 m : K_a(40°) x 32, eau 40 a part.
    const nd: Couche = { nom: 'Argile molle', h: 40, gamma: 18, gammaSat: 18, phi: 0, c: 30, kDeltaA: 0, kDeltaP: 0, KaImpose: null, KpImpose: null };
    const d = { ...paroi([nd], PHI40, 0), eau: { zTerre: 0, zFouille: 5, ecoulement: false } };
    const p = pressionsEn(d, K, 4, 1e-7, 9);
    expect(p.eG).toBeCloseTo(Ka40 * 32, 9);
    expect(p.eau).toBeCloseTo(40, 9);
  });

  it('comparaison « point » : ancien plancher point par point (comme GGU), surcharge comprise', () => {
    const pm = { ...PHI40, comparaison: 'point' } as const;
    const p = pressionsEn(paroi([argile(10)], pm), K, 1.5, 1e-7, 9);
    expect(p.eG).toBeCloseTo(Ka40 * 19 * 1.5, 9);
    expect(p.eG + p.eQ).toBeCloseTo(Ka40 * (19 * 1.5 + 10), 9);
  });

  it('l alerte dit quelle couche est gouvernee par la poussee minimale', () => {
    const r = verifierParoi(paroi([argile(20)], PHI40));
    expect(r.alertes.some((a) => /Poussée minimale/.test(a) && /Argile/.test(a) && /R 4/.test(a))).toBe(true);
    const r10 = verifierParoi(paroi([argile(10)], PHI40));
    expect(r10.alertes.some((a) => /Poussée minimale/.test(a) && /Argile/.test(a) && /gouverne/.test(a))).toBe(false);
  });
});
