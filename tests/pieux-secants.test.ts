// Tests d'acceptation du noyau des pieux secants armes (etape 16, T-P2). A ne pas modifier.
// Valeurs de reference : beton-ec2 appele directement sur la meme section (cage et section
// reconstruites ici avec les memes appels), et calcul a la main ecrit en dur.
import { describe, expect, it } from 'vitest';
import {
  circularRebarCage, circularSection, createConcrete, createSteel, ec2Recommended, rectangularSection,
  shearWithLinks, shearWithoutLinks, verifyUniaxial,
} from 'beton-ec2';
import { controlerPieuArme, verifierPieuArme, type PieuArme } from '../src/pieux-secants';
import type { ResultatParoi } from '../src/parois';

/** Pieu de reference : D = 0,8 m, C30/37, S500, 12 HA25, c = 7,5 cm a l'axe, entraxe 1,2 m, sans cadres. */
const PIEU: PieuArme = { diametre: 0.8, entraxe: 1.2, fck: 30, fyk: 500, nBarres: 12, phiBarre: 25, enrobage: 0.075, cadres: null };

/** Enveloppe minimale : seuls les moments et tranchants signes des combinaisons sont lus. */
function resultat(combinaisons: { M: number[]; V: number[] }[]): ResultatParoi {
  return { combinaisons: combinaisons.map((c) => ({ courbes: { z: [], q: [], V: c.V, M: c.M, N: [] } })) } as unknown as ResultatParoi;
}

/** Cage de reference, avec les memes appels que le noyau : rotation d'un demi-pas, barres a l'axe c. */
function cage(p: PieuArme) {
  const profil = ec2Recommended();
  return circularRebarCage({
    diameter: p.diametre * 1000,
    cover: p.enrobage * 1000 - p.phiBarre / 2,
    barDiameter: p.phiBarre,
    count: p.nBarres,
    steel: createSteel(p.fyk, 200000, profil),
    rotationOffset: Math.PI / p.nBarres,
  });
}

describe('flexion : M_Rd du pieu', () => {
  it('egal a beton-ec2 appele directement sur la meme cage (1e-9)', () => {
    const v = verifierPieuArme(resultat([{ M: [100, -100], V: [10] }]), PIEU);
    const profil = ec2Recommended();
    const section = circularSection({ diameter: 800, concrete: createConcrete(30, profil), rebars: cage(PIEU) });
    const attendu = verifyUniaxial(section, { N: 0, M: 0 }, profil).M_Rd;
    expect(v.MRd).toBeCloseTo(attendu, 9);
  });

  it('borne haute a la main : M_Rd <= A_s,tot . f_yd . (r_s + D/2)', () => {
    // Effort de traction au plus A_s,tot . f_yd, bras de levier au plus de la barre extreme (r_s = 0,325 m)
    // a la fibre comprimee extreme (D/2 = 0,4 m) : 5 890 x 434,8 x 0,725 = 1 857 kN.m. (La regle
    // « 0,3 . A_s . f_yd . D » du plan etait grossiere : M_Rd = 754 kN.m, retiree par la seance maitre.)
    const borne = 5890.5 * (500 / 1.15) * (0.325 + 0.4) / 1000;
    expect(verifierPieuArme(resultat([{ M: [1], V: [1] }]), PIEU).MRd).toBeLessThan(borne);
  });

  it('encadrement a la main : au-dessus du moment plastique de l acier seul, sum A_i f_yd |y_i|', () => {
    // 12 barres de 490,9 mm² a l'axe R = 0,4 - 0,075 = 0,325 m ; angles a pi/12 + 2 pi i/12.
    // Acier seul, plastique symetrique : M = sum A f_yd |y| = 490,9 × 434,8 × 2,577 m ≈ 550 kN·m.
    const fyd = 500 / 1.15;
    const R = 0.4 - 0.075;
    const sommeSin = Array.from({ length: 12 }, (_, i) => Math.abs(Math.sin(Math.PI / 12 + (2 * Math.PI * i) / 12))).reduce((a, b) => a + b, 0);
    const acierSeul = 490.87 * fyd * sommeSin * R / 1000;
    expect(verifierPieuArme(resultat([{ M: [1], V: [1] }]), PIEU).MRd).toBeGreaterThan(acierSeul);
  });

  it('M_Ed = M maximal en valeur absolue × entraxe des pieux armés', () => {
    const v = verifierPieuArme(resultat([{ M: [50, -30], V: [0] }, { M: [-20, 10], V: [0] }]), PIEU);
    expect(v.MEd).toBeCloseTo(50 * 1.2, 9);
  });
});

describe('tranchant : V_Rd,c sans cadres, V_Rd avec cadres', () => {
  it('sans cadres : V_Rd,c egal a beton-ec2 sur la section equivalente (1e-9), V_Ed = V × e_a', () => {
    const v = verifierPieuArme(resultat([{ M: [1], V: [-40, 25] }]), PIEU);
    const profil = ec2Recommended();
    const D = 800;
    const rect = rectangularSection({
      width: D, height: D, concrete: createConcrete(30, profil),
      rebars: cage(PIEU).map((b) => ({ depthFromTop: D / 2 + b.z, area: b.area, steel: b.steel })),
    });
    const attendu = shearWithoutLinks(rect, 0, profil).VRdc;
    expect(v.VRdc).toBeCloseTo(attendu, 9);
    expect(v.avecCadres).toBe(false);
    expect(v.VRd).toBeCloseTo(attendu, 9);
    expect(v.VEd).toBeCloseTo(40 * 1.2, 9);
  });

  it('avec cadres : V_Rd egal a beton-ec2 (shearWithLinks), A_sw = deux brins du cadre, s = pas', () => {
    const p: PieuArme = { ...PIEU, cadres: { phi: 12, pas: 0.15 } };
    const v = verifierPieuArme(resultat([{ M: [1], V: [60] }]), p);
    const profil = ec2Recommended();
    const D = 800;
    const rect = rectangularSection({
      width: D, height: D, concrete: createConcrete(30, profil),
      rebars: cage(p).map((b) => ({ depthFromTop: D / 2 + b.z, area: b.area, steel: b.steel })),
    });
    const attendu = shearWithLinks(rect, { Asw: 2 * Math.PI * 12 * 12 / 4, s: 150, fywk: 500 }, profil).VRd;
    expect(v.VRd).toBeCloseTo(attendu, 9);
    expect(v.avecCadres).toBe(true);
  });
});

describe('verdict et refus', () => {
  it('conforme si le plus grand taux est inferieur ou egal a 1', () => {
    expect(verifierPieuArme(resultat([{ M: [10], V: [5] }]), PIEU).conforme).toBe(true);
    const fort = verifierPieuArme(resultat([{ M: [5000], V: [5] }]), PIEU);
    expect(fort.tauxMax).toBeGreaterThan(1);
    expect(fort.conforme).toBe(false);
  });

  it.each([
    ['diametre nul', { diametre: 0 }, 'diamètre'],
    ['entraxe nul', { entraxe: 0 }, 'entraxe'],
    ['nombre de barres inferieur a 4', { nBarres: 3 }, 'barres'],
    ['barre de diametre nul', { phiBarre: 0 }, 'diamètre des barres'],
    ['enrobage qui laisse la cage hors du pieu', { enrobage: 0.4 }, 'enrobage'],
    ['cadres de pas nul', { cadres: { phi: 12, pas: 0 } }, 'pas'],
  ])('%s : levee d une Error nommant la grandeur', (_nom, change, mot) => {
    const p = { ...PIEU, ...change } as PieuArme;
    expect(() => controlerPieuArme(p)).toThrow(mot);
    expect(() => verifierPieuArme(resultat([{ M: [1], V: [1] }]), p)).toThrow(mot);
  });
});
