// Tests d'acceptation (PLAN-berlinoise-ggu.md, T5). A ne pas modifier par l'executant.
// Surlongueur de fiche d'un pied encastre, EAB (3e ed. anglaise, 2014) :
// - R 25, 7 (berlinoise) et R 26, 5 sans analyse : Delta t1 = 0,20 t1 (comportement actuel, 'forfait') ;
// - R 26, 6 (palplanches, parois moulees ; Lackner) : Delta t1 = max(0,10 t1 ; C_h,d / (2 e_phC,d)),
//   e_phC,d = [(sigma'_v + p) K_pgh,C + c K_pch] / gamma_R,e au pied theorique, cote terres ('lackner').
import { describe, expect, it } from 'vitest';
import { coefficientKq, jeuxParoi, verifierParoi, type Couche, type DonneesParoi } from '../src/parois';
import { lireSaisie, saisieParDefaut } from '../app/src/form';

const rad = (d: number): number => (d * Math.PI) / 180;
const sable: Couche = { nom: 'Sable', h: 40, gamma: 18, gammaSat: 20, phi: 32, c: 0, kDeltaA: 2 / 3, kDeltaP: 0, KaImpose: null, KpImpose: null };

function console_(surlongueur: DonneesParoi['surlongueur'], extra: Partial<DonneesParoi> = {}): DonneesParoi {
  return {
    H: 3, L: 12, EI: 2e4, EA: 2e6, couches: [sable],
    eau: { zTerre: 50, zFouille: 50, ecoulement: false },
    charges: [{ type: 'repartie', nature: 'variable', q: 10 }],
    appuis: [], degreEncastrement: 1, partK0: 0, redistribution: { forme: 'aucune' },
    norme: { generation: 2, cc: 'CC2', approche: 'a+b' }, efforts: 'fiche-minimale',
    ...(surlongueur === undefined ? {} : { surlongueur }),
    ...extra,
  };
}
// Pied libre ou encastrement partiel : il faut un appui porteur (controle existant).
const buton = { appuis: [{ nom: 'B1', type: 'buton' as const, z: 0.5, inclinaison: 0, entraxe: 3, EA: null, longueur: null, effortImpose: null, lierne: null }] };
const rel = (a: number, b: number): number => Math.abs(a - b) / Math.abs(b);

describe('T5 surlongueur de fiche (EAB R 25, R 26)', () => {
  it('forfait (defaut) : resultats identiques a l absence du champ ; t1 et Delta t1 = 0,20 t1 rendus', () => {
    const a = verifierParoi(console_(undefined));
    const b = verifierParoi(console_('forfait'));
    expect(b.combinaisons.map((x) => x.ficheMinimale)).toEqual(a.combinaisons.map((x) => x.ficheMinimale));
    expect(b.Md).toBe(a.Md);
    for (const x of b.combinaisons) {
      const s = x.surlongueur!;
      expect(s.mode).toBe('forfait');
      expect(rel(s.delta, 0.2 * s.t1)).toBeLessThan(1e-9);
      expect(rel(x.ficheMinimale as number, s.t1 + s.delta)).toBeLessThan(1e-9);
    }
  });

  it('Lackner : Delta t1 = max(0,10 t1 ; C_h,d / (2 e_phC,d)), fiche = t1 + Delta t1', () => {
    for (const x of verifierParoi(console_('lackner')).combinaisons) {
      const s = x.surlongueur!;
      expect(s.mode).toBe('lackner');
      expect(s.Ch).toBeGreaterThan(0);
      expect(s.ephC).toBeGreaterThan(0);
      expect(rel(s.delta, Math.max(0.1 * s.t1, s.Ch! / (2 * s.ephC!)))).toBeLessThan(1e-9);
      expect(rel(x.ficheMinimale as number, s.t1 + s.delta)).toBeLessThan(1e-9);
    }
  });

  it('meme pied theorique t1 dans les deux modes ; Lackner plus court ici', () => {
    const f = verifierParoi(console_('forfait')).combinaisons;
    const l = verifierParoi(console_('lackner')).combinaisons;
    f.forEach((x, k) => {
      expect(rel(l[k].surlongueur!.t1, x.surlongueur!.t1)).toBeLessThan(2e-3);
      expect(l[k].ficheMinimale as number).toBeLessThan(x.ficheMinimale as number);
    });
  });

  it('e_phC,d a la main : K_p(phi_d, delta_C = 0) sigma_v au pied, surcharge variable non comptee, / gamma_R,e', () => {
    const d = console_('lackner');
    const j = jeuxParoi(d)[0];
    const s = verifierParoi(d).combinaisons[0].surlongueur!;
    const phiD = Math.atan(Math.tan(rad(32)) / j.gPhi);
    const attendu = (coefficientKq(phiD, 0, false) * 18 * (3 + s.t1)) / j.gRe;
    expect(rel(s.ephC!, attendu)).toBeLessThan(1e-9);
  });

  it('pied libre : pas de surlongueur ; berlinoise : Lackner refuse (R 25, 7)', () => {
    for (const x of verifierParoi(console_('lackner', { ...buton, degreEncastrement: 0 })).combinaisons) expect(x.surlongueur).toBeNull();
    expect(() => verifierParoi(console_('lackner', { berlinoise: { largeur: 0.3, entraxe: 1.5 } }))).toThrow();
    expect(() => verifierParoi(console_('forfait', { berlinoise: { largeur: 0.3, entraxe: 1.5 } }))).not.toThrow();
  });

  it('encastrement partiel : surlongueur interpolee avec le degre (R 26, 4 et 5)', () => {
    const g = 0.5;
    const libre = verifierParoi(console_('lackner', { ...buton, degreEncastrement: 0 })).combinaisons;
    const demi = verifierParoi(console_('lackner', { ...buton, degreEncastrement: g })).combinaisons;
    demi.forEach((x, k) => {
      const s = x.surlongueur!;
      const fixe = s.t1 + s.delta / g; // surlongueur rendue deja multipliee par g
      expect(rel(x.ficheMinimale as number, (1 - g) * (libre[k].ficheMinimale as number) + g * fixe)).toBeLessThan(1e-9);
    });
  });

  it('saisie : forfait par defaut, Lackner au choix', () => {
    const s = saisieParDefaut();
    expect(s.surlongueur).toBe('forfait');
    const l = lireSaisie({ ...s, typeParoi: 'palplanches', WelPalplanche: '2600', WplPalplanche: '3060', AvPalplanche: '60', degre: '100', surlongueur: 'lackner' });
    if (!l.ok) throw new Error(l.message);
    expect(l.calcul.donnees.surlongueur).toBe('lackner');
  });
});
