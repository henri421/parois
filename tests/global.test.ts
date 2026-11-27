// Lot G4 : coefficient global sur tan φ (methode classique). Attendus a la main (Rankine, appui
// simple en tete, pied libre), cas d'ecole 1 de docs/validation/cas-ecole-palplanches.md. A ne pas modifier.
import { describe, expect, it } from 'vitest';
import { facteurGlobal, SEUIL_CLASSIQUE } from '../src/global';
import type { DonneesParoi } from '../src/parois';

function paroi(L: number): DonneesParoi {
  return {
    H: 5, L, EI: 1e5, EA: 1e7,
    couches: [{ nom: 'Sable', h: 40, gamma: 20, gammaSat: 20, phi: 30, c: 0, kDeltaA: 0, kDeltaP: 0, KaImpose: null, KpImpose: null }],
    eau: { zTerre: 100, zFouille: 100, ecoulement: false },
    charges: [],
    appuis: [{ nom: 'A', type: 'buton', z: 0, inclinaison: 0, entraxe: 1, EA: null, longueur: null, effortImpose: null, lierne: null }],
    degreEncastrement: 0, partK0: 0, redistribution: { forme: 'aucune' },
    norme: { generation: 2, cc: 'CC2', approche: 'a+b' },
  };
}

/** F tel que les moments autour de l'appui s'equilibrent pour une fiche d, Ka et Kp de Rankine. */
function main(H: number, d: number): number {
  const ecart = (F: number): number => {
    const phi = Math.atan(Math.tan(Math.PI / 6) / F);
    const Ka = Math.tan(Math.PI / 4 - phi / 2) ** 2;
    const Kp = Math.tan(Math.PI / 4 + phi / 2) ** 2;
    return Kp * d * d * (H + (2 * d) / 3) - Ka * (H + d) ** 2 * ((2 * (H + d)) / 3);
  };
  let a = 1;
  let b = 5;
  for (let i = 0; i < 100; i++) { const m = (a + b) / 2; if (ecart(m) > 0) a = m; else b = m; }
  return (a + b) / 2;
}

describe('G4 : coefficient global de la paroi', () => {
  it('a la fiche du cas d ecole (3,858 m), F = 1,6', () => {
    expect(facteurGlobal(paroi(5 + 3.858)).F).toBeCloseTo(1.6, 3);
  });
  it('fiche de 5 m : F egal au calcul a la main, quelle que soit la norme saisie', () => {
    const ref = main(5, 5);
    expect(facteurGlobal(paroi(10)).F).toBeCloseTo(ref, 3);
    expect(facteurGlobal({ ...paroi(10), norme: { generation: 1, profil: 'recommande', approche: 'DA1' } }).F).toBeCloseTo(ref, 3);
  });
  it('seuil 1,6 par defaut ; taux, verdict ; refus d un seuil nul', () => {
    expect(SEUIL_CLASSIQUE).toBe(1.6);
    const g = facteurGlobal(paroi(10));
    expect(g.Fmin).toBe(1.6);
    expect(g.taux).toBeCloseTo(1.6 / g.F, 12);
    expect(g.conforme).toBe(true);
    expect(facteurGlobal(paroi(10), 2.5).conforme).toBe(false);
    expect(() => facteurGlobal(paroi(10), 0)).toThrow();
  });
});
