// Test d'acceptation (PLAN-berlinoise-ggu.md, T0). A ne pas modifier par l'executant.
// Une limite de charge tombant a quelques centiemes de millimetre d'un noeud de la grille creait un
// element quasi nul : matrice singuliere et refus « Système instable » sur une saisie banale
// (console de 2,50 m, trois couches, pression imposee de 0,29 a 9,17 m).
import { describe, expect, it } from 'vitest';
import { verifierParoi, type Couche, type DonneesParoi } from '../src/parois';

const k = (phi: number, r: number): number => Math.tan((r * phi * Math.PI) / 180) / Math.tan((phi * Math.PI) / 180);
const c = (nom: string, h: number, g: number, phi: number, co: number): Couche =>
  ({ nom, h, gamma: g, gammaSat: g, phi, c: co, kDeltaA: k(phi, 0.667), kDeltaP: k(phi, 0.667), KaImpose: null, KpImpose: null });
const cas = (z2: number): DonneesParoi => ({
  H: 2.5, L: 30, EI: 1.576e4, EA: 1e7,
  couches: [c('Remblais', 1.4, 20, 30, 1), c('Argiles', 4.6, 18, 20, 7), c('Schistes', 20, 21, 40, 25)],
  eau: { zTerre: 5, zFouille: 5.1, ecoulement: false },
  charges: [{ type: 'pression', nature: 'variable', z1: 0.29, z2, p1: 2.68, p2: 2.68 }],
  appuis: [], degreEncastrement: 1, partK0: 0, redistribution: { forme: 'aucune' },
  norme: { generation: 1, profil: 'recommande', approche: 'DA2' },
});

describe('T0 maillage : noeuds tres proches', () => {
  it('pas de refus, et fiche continue en z2 (9,15 / 9,17 / 9,19 m a 0,5 % pres)', () => {
    const fiche = (z2: number): number => verifierParoi(cas(z2)).combinaisons[0].ficheMinimale as number;
    const f = fiche(9.17);
    for (const z2 of [9.15, 9.19]) expect(Math.abs(fiche(z2) - f) / f).toBeLessThan(5e-3);
  });
  it('aucun element de longueur inferieure a 1 mm dans les courbes', () => {
    const z = verifierParoi(cas(9.17)).combinaisons[0].courbes.z;
    const pas = z.slice(1).map((v, i) => v - z[i]).filter((l) => l > 0);
    expect(Math.min(...pas)).toBeGreaterThanOrEqual(1e-3);
  });
});
