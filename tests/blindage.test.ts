// Tests d'acceptation du blindage en beton projete de la berlinoise (etape 16, T-P4). A ne pas modifier.
// Valeurs de reference : statique a la main (p l²/8, p l/2) et beton-ec2 appele directement sur la
// meme section (une seule nappe cote fouille, fibre superieure cote terre).
import { describe, expect, it } from 'vitest';
import { createConcrete, createSteel, ec2Recommended, rectangularSection, shearWithoutLinks, verifyUniaxial } from 'beton-ec2';
import { controlerBlindage, porteeBlindage, verifierBlindage, type BlindageBeton } from '../src/blindage';
import type { ResultatParoi } from '../src/parois';

/** Blindage de reference : 15 cm, C30/37, S500, 500 mm²/m a 3 cm du parement fouille, eta = 1. */
const BLINDAGE: BlindageBeton = { epaisseur: 0.15, fck: 30, fyk: 500, As: 500, enrobage: 0.03, eta: 1 };

/** Enveloppe minimale : pression (courbes.q) et efforts lus par le noyau. */
function resultat(combinaisons: { z: number[]; q: number[] }[]): ResultatParoi {
  return { combinaisons: combinaisons.map((c) => ({ courbes: { z: c.z, q: c.q, V: [], M: [], N: [] } })) } as unknown as ResultatParoi;
}

/** Section de reference : fibre superieure cote terre, nappe a l'enrobage depuis la fouille. */
function reference(b: BlindageBeton) {
  const profil = ec2Recommended();
  const h = b.epaisseur * 1000;
  const acier = createSteel(b.fyk, 200000, profil);
  return rectangularSection({
    width: 1000, height: h, concrete: createConcrete(b.fck, profil),
    rebars: [{ depthFromTop: h - b.enrobage * 1000, area: b.As, steel: acier }],
  });
}

describe('portee et statique', () => {
  it('portee = entraxe - largeur d aile du profil catalogue (HEB 300 : 300 mm)', () => {
    expect(porteeBlindage('HEB 300', 2.1)).toBeCloseTo(1.8, 9);
  });

  it('refus : entraxe ne depassant pas la largeur d aile, profil absent du catalogue', () => {
    expect(() => porteeBlindage('HEB 300', 0.3)).toThrow();
    expect(() => porteeBlindage('HEB 300', 0.2)).toThrow();
    expect(() => porteeBlindage('PROFIL INCONNU', 2.1)).toThrow();
  });

  it('a la main : p = 40 kPa, l = 1,8 m : M = 16,2 kN·m/m, V = 36 kN/m', () => {
    const v = verifierBlindage(resultat([{ z: [0, 3, 6], q: [10, 40, 20] }]), 6, 1.8, BLINDAGE);
    expect(v.pression).toBeCloseTo(40, 9);
    expect(v.MEd).toBeCloseTo(16.2, 9);
    expect(v.VEd).toBeCloseTo(36, 9);
  });

  it('pression : seuls les points de z entre 0 et H comptent, enveloppe sur toutes les combinaisons', () => {
    const r = resultat([{ z: [0, 4, 8], q: [5, 12, 90] }, { z: [0, 6, 9], q: [7, 30, 99] }]);
    const v = verifierBlindage(r, 6, 1.8, BLINDAGE);
    expect(v.pression).toBeCloseTo(30, 9);
  });

  it('coefficient de voute eta : pression, moment et tranchant proportionnels, defaut 1', () => {
    const r = resultat([{ z: [0, 6], q: [40, 40] }]);
    const plein = verifierBlindage(r, 6, 1.8, BLINDAGE);
    const demi = verifierBlindage(r, 6, 1.8, { ...BLINDAGE, eta: 0.5 });
    expect(demi.pression).toBeCloseTo(20, 9);
    expect(demi.MEd).toBeCloseTo(plein.MEd / 2, 9);
    expect(demi.VEd).toBeCloseTo(plein.VEd / 2, 9);
  });
});

describe('resistances : beton-ec2', () => {
  it('M_Rd (face fouille tendue) egal a beton-ec2 appele directement, 1e-9', () => {
    const v = verifierBlindage(resultat([{ z: [0, 6], q: [40, 40] }]), 6, 1.8, BLINDAGE);
    const attendu = verifyUniaxial(reference(BLINDAGE), { N: 0, M: 0 }, ec2Recommended()).M_Rd;
    expect(v.MRd).toBeCloseTo(attendu, 9);
  });

  it('V_Rd,c egal a beton-ec2 (sens du moment de la face fouille tendue), 1e-9', () => {
    const v = verifierBlindage(resultat([{ z: [0, 6], q: [40, 40] }]), 6, 1.8, BLINDAGE);
    const attendu = shearWithoutLinks(reference(BLINDAGE), 0, ec2Recommended(), { sensDuMoment: 1 }).VRdc;
    expect(v.VRd).toBeCloseTo(attendu, 9);
    expect(v.tauxV).toBeCloseTo(v.VEd / attendu, 9);
    expect(v.tauxM).toBeCloseTo(v.MEd / v.MRd, 9);
  });

  it('conforme : faible pression oui, forte pression non', () => {
    const doux = verifierBlindage(resultat([{ z: [0, 6], q: [5, 5] }]), 6, 1.8, BLINDAGE);
    expect(doux.tauxMax).toBeLessThanOrEqual(1);
    expect(doux.conforme).toBe(true);
    const fort = verifierBlindage(resultat([{ z: [0, 6], q: [400, 400] }]), 6, 1.8, BLINDAGE);
    expect(fort.tauxMax).toBeGreaterThan(1);
    expect(fort.conforme).toBe(false);
  });
});

describe('refus des donnees', () => {
  it.each([
    ['épaisseur nulle', { epaisseur: 0 }, 'épaisseur'],
    ['fck nul', { fck: 0 }, 'fck'],
    ['fyk negatif', { fyk: -1 }, 'fyk'],
    ['armature nulle', { As: 0 }, 'As'],
    ['enrobage nul', { enrobage: 0 }, 'enrobage'],
    ['enrobage plus grand que l epaisseur', { enrobage: 0.2 }, 'enrobage'],
    ['eta nul', { eta: 0 }, 'η'],
    ['eta superieur a 1', { eta: 1.2 }, 'η'],
  ])('%s : levee d une Error nommant la grandeur', (_nom, change, mot) => {
    const b = { ...BLINDAGE, ...change };
    expect(() => controlerBlindage(b)).toThrow(mot);
    expect(() => verifierBlindage(resultat([{ z: [0, 6], q: [40, 40] }]), 6, 1.8, b)).toThrow(mot);
  });
});
