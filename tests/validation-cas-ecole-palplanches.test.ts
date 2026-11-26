// Validation sur deux cas d'ecole de palplanches (methode classique, coefficient global sur tan φ).
// Voir docs/validation/cas-ecole-palplanches.md.
import { describe, expect, it } from 'vitest';
import { verifierParoi, type DonneesParoi } from '../src/parois';

function donnees(H: number, L: number, gamma: number, phi: number, zA: number, encastrement: number, gPhi: number, type: 'buton' | 'tirant'): DonneesParoi {
  return {
    H, L, EI: 1e5, EA: 1e7,
    couches: [{ nom: 'Sable', h: 40, gamma, gammaSat: gamma, phi, c: 0, kDeltaA: 0, kDeltaP: 0, KaImpose: null, KpImpose: null }],
    eau: { zTerre: 100, zFouille: 100, ecoulement: false },
    charges: [],
    appuis: [{ nom: 'A', type, z: zA, inclinaison: 0, entraxe: 1, EA: null, longueur: null, effortImpose: null, lierne: null }],
    degreEncastrement: encastrement, partK0: 0, redistribution: { forme: 'aucune' },
    norme: { generation: 1, profil: 'recommande', approche: 'DA2' },
    modifications: { gG: 1, gQ: 1, gPhi, gC: 1, gRe: 1 },
  };
}
const ecart = (x: number, ref: number): number => Math.abs(x - ref) / ref;

/** Appui simple en tete, pied libre, Rankine : equilibre des moments autour de l'appui, par dichotomie. */
function mainAppuiSimple(H: number, gamma: number, phiDeg: number, Fs: number): { d: number; P: number } {
  const phi = Math.atan(Math.tan((phiDeg * Math.PI) / 180) / Fs);
  const Ka = Math.tan(Math.PI / 4 - phi / 2) ** 2;
  const Kp = Math.tan(Math.PI / 4 + phi / 2) ** 2;
  const m = (d: number): number => 0.5 * Kp * gamma * d * d * (H + (2 * d) / 3) - 0.5 * Ka * gamma * (H + d) ** 2 * ((2 * (H + d)) / 3);
  let a = 0.1;
  let b = 3 * H;
  for (let i = 0; i < 100; i++) { const c = (a + b) / 2; if (m(c) < 0) a = c; else b = c; }
  const d = (a + b) / 2;
  return { d, P: 0.5 * Ka * gamma * (H + d) ** 2 - 0.5 * Kp * gamma * d * d };
}

describe('cas d ecole 1 : palplanche butonnee en tete, appui simple, Fs = 1,6 sur tan φ', () => {
  const ref = mainAppuiSimple(5, 20, 30, 1.6);
  const fiche = verifierParoi(donnees(5, 30, 20, 30, 0, 0, 1.6, 'buton')).combinaisons[0].ficheMinimale!;
  const c = verifierParoi(donnees(5, 5 + fiche + 1e-6, 20, 30, 0, 0, 1.6, 'buton')).combinaisons[0];
  it('fiche et effort de butonnage egaux au calcul a la main (Ka, Kp exacts)', () => {
    expect(ecart(ref.d, 3.858)).toBeLessThan(5e-4);
    expect(ecart(fiche, ref.d)).toBeLessThan(2e-3);
    expect(ecart(c.appuis[0].Rh, ref.P)).toBeLessThan(5e-3);
  });
  it('proche de la reponse du manuel (d ≈ 4 m, P ≈ 85 kN/m, Ka et Kp arrondis a 0,5 et 2)', () => {
    expect(ecart(fiche, 4)).toBeLessThan(0.04);
    expect(ecart(c.appuis[0].Rh, 85)).toBeLessThan(0.01);
  });
});

describe('cas d ecole 2 : palplanche ancree a 1,5 m, pied encastre (Blum dans le manuel)', () => {
  const fiche = verifierParoi(donnees(7.3, 30, 18, 27, 1.5, 1, 1, 'tirant')).combinaisons[0].ficheMinimale!;
  const c = verifierParoi(donnees(7.3, 7.3 + fiche + 1e-6, 18, 27, 1.5, 1, 1, 'tirant')).combinaisons[0];
  it('valeurs de l outil figees', () => {
    expect(ecart(fiche, 6.18)).toBeLessThan(0.005);
    expect(ecart(c.appuis[0].Rh, 98.96)).toBeLessThan(0.005);
  });
  it('ecart au manuel (f = 6,1 m, T = 95,95 kN/m) sous 4 % : hypothese de la poutre equivalente de Blum', () => {
    expect(ecart(fiche, 6.1)).toBeLessThan(0.04);
    expect(ecart(c.appuis[0].Rh, 95.95)).toBeLessThan(0.04);
  });
});
