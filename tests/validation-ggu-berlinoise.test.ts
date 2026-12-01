// Validation sur deux notes GGU-Retain de berlinoise (PLAN-berlinoise-ggu.md, T9 intermediaire).
// Valeurs de GGU relevees dans ses notes de calcul (DIN EN 1997-1, BS-P) ; notes hors depot.
// Etat au 01/12/2026 : berlinoise traitee en paroi continue (ni Weissenbach, ni poussee nulle sous le fond,
// ni K_a minimal, ni surlongueur de Blum). Les valeurs de l'outil sont figees ; les ecarts a GGU sont bornes
// a leur niveau actuel et seront resserres a chaque tache T2 a T8.
import { describe, expect, it } from 'vitest';
import { verifierParoi, type Couche, type DonneesParoi } from '../src/parois';

const k = (phi: number, r: number): number => Math.tan((r * phi * Math.PI) / 180) / Math.tan((phi * Math.PI) / 180);
const ecart = (x: number, ref: number): number => (x - ref) / ref;

/** top : tete de paroi (cote) ; terrain a 321,60 ; fond de fouille ; delta_p / phi. */
function cas(top: number, fond: number, rp: number, buton: boolean): DonneesParoi {
  const c = (nom: string, h: number, g: number, phi: number, co: number): Couche =>
    ({ nom, h, gamma: g, gammaSat: g, phi, c: co, kDeltaA: k(phi, 0.667), kDeltaP: k(phi, rp), KaImpose: null, KpImpose: null });
  return {
    H: top - fond, L: 15, EI: 1.576e4, EA: 1e7,
    couches: [
      // Tete au-dessus du terrain : couche fictive sans poids ni cohesion (en attendant T7).
      ...(top > 321.6 ? [c('Air', top - 321.6, 1e-6, 30, 0)] : []),
      c('Remblais', 321.6 - 320.2, 20, 30, 1), c('Argiles', 320.2 - 315.6, 18, 20, 7), c('Schistes', 30, 21, 40, 25),
    ],
    eau: { zTerre: top - 316.6, zFouille: top - 316.5, ecoulement: false },
    // Surcharge de 10 kPa en bande : traduite par GGU en 2,68 kPa rectangulaires des 321,31, arretee ici au fond.
    charges: [{ type: 'pression', nature: 'variable', z1: top - 321.31, z2: top - fond, p1: 2.68, p2: 2.68 }],
    appuis: buton ? [{ nom: 'B1', type: 'buton', z: top - 322.6, inclinaison: 0, entraxe: 3, EA: null, longueur: null, effortImpose: null, lierne: null }] : [],
    degreEncastrement: 1, partK0: 0, redistribution: { forme: buton ? 'rectangle' : 'aucune' },
    norme: { generation: 1, profil: 'recommande', approche: 'DA2' },
    efforts: 'fiche-minimale',
  };
}

const proche = (x: number, attendu: number, rel = 2e-3) => expect(Math.abs(ecart(x, attendu))).toBeLessThanOrEqual(rel);

describe('GGU berlinoise sans buton (console, fouille 2,50 m)', () => {
  // GGU : fiche t_g = 2,75 m ; max M_d = 44,1 kN.m/m ; max Q_d = 73,9 kN/m.
  const x = verifierParoi(cas(321.6, 319.1, 0.667, false)).combinaisons[0];
  it('valeurs de l outil figees', () => {
    proche(x.ficheMinimale as number, 2.887);
    proche(x.Mmax, 36.85);
    proche(x.Vmax, 62.85);
  });
  it('ecarts a GGU (01/12) : fiche +5 %, moment -16 %, tranchant -15 %', () => {
    expect(Math.abs(ecart(x.ficheMinimale as number, 2.75))).toBeLessThan(0.06);
    expect(Math.abs(ecart(x.Mmax, 44.1))).toBeLessThan(0.17);
    expect(Math.abs(ecart(x.Vmax, 73.9))).toBeLessThan(0.16);
  });
});

describe('GGU berlinoise avec buton (fouille 4,60 m, buton a 0,50 m de la tete)', () => {
  // GGU : fiche t_g = 2,15 m ; max M_d = 18,2 kN.m/m ; max Q_d = 38,0 kN/m ; buton N_d = -65,36 kN (entraxe 3 m).
  const x = verifierParoi(cas(323.1, 318.5, 0.35, true)).combinaisons[0];
  it('valeurs de l outil figees', () => {
    proche(x.ficheMinimale as number, 2.778);
    proche(x.Mmax, 18.52);
    proche(x.Vmax, 32.65);
    proche(x.appuis[0].axial, -53.38);
  });
  it('ecarts a GGU (01/12) : fiche +29 %, moment +2 %, tranchant -14 %, buton -18 %', () => {
    expect(Math.abs(ecart(x.ficheMinimale as number, 2.15))).toBeLessThan(0.30);
    expect(Math.abs(ecart(x.Mmax, 18.2))).toBeLessThan(0.03);
    expect(Math.abs(ecart(x.Vmax, 38.0))).toBeLessThan(0.15);
    expect(Math.abs(ecart(x.appuis[0].axial, -65.36))).toBeLessThan(0.19);
  });
});
