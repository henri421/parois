// Tests d'acceptation du noyau de paroi moulee (etape 16, T-P1). A ne pas modifier.
// Valeurs de reference : beton-ec2 appele directement sur la meme section, et calcul a la main
// (As fyd d) ecrit en dur. Le noyau ne doit rien recoder de la section.
import { describe, expect, it } from 'vitest';
import { createConcrete, createSteel, ec2Recommended, rectangularSection, shearWithoutLinks, verifyUniaxial } from 'beton-ec2';
import { controlerPanneau, verifierPanneau, type PanneauBeton } from '../src/beton';
import type { ResultatParoi } from '../src/parois';

/** Panneau de reference : 0,6 m, C30/37, S500, enrobages 6 cm, 1500 mm²/m sur les deux faces. */
const PANNEAU: PanneauBeton = { epaisseur: 0.6, fck: 30, fyk: 500, aTerre: 0.06, aFouille: 0.06, AsTerre: 1500, AsFouille: 1500 };

/** Enveloppe minimale : seuls les moments et tranchants signes des combinaisons sont lus. */
function resultat(combinaisons: { M: number[]; V: number[] }[]): ResultatParoi {
  return { combinaisons: combinaisons.map((c) => ({ courbes: { z: [], q: [], V: c.V, M: c.M, N: [] } })) } as unknown as ResultatParoi;
}

/** Section de reference construite directement avec beton-ec2 ; `hautFouille` : fibre superieure cote fouille. */
function reference(p: PanneauBeton, hautFouille: boolean) {
  const profil = ec2Recommended();
  const h = p.epaisseur * 1000;
  const acier = createSteel(p.fyk, 200000, profil);
  const barres = hautFouille
    ? [{ depthFromTop: p.aFouille * 1000, area: p.AsFouille, steel: acier }, { depthFromTop: h - p.aTerre * 1000, area: p.AsTerre, steel: acier }]
    : [{ depthFromTop: p.aTerre * 1000, area: p.AsTerre, steel: acier }, { depthFromTop: h - p.aFouille * 1000, area: p.AsFouille, steel: acier }];
  return rectangularSection({ width: 1000, height: h, concrete: createConcrete(p.fck, profil), rebars: barres });
}

describe('flexion : M_Rd', () => {
  it('egal a beton-ec2 appele directement sur la meme section (1e-9)', () => {
    const r = resultat([{ M: [120, -70], V: [40] }]);
    const v = verifierPanneau(r, PANNEAU);
    // Face terre tendue : compression cote fouille, donc fibre superieure = fouille.
    const attendu = verifyUniaxial(reference(PANNEAU, true), { N: 0, M: 0 }, ec2Recommended()).M_Rd;
    expect(v.flexion[0].MRd).toBeCloseTo(attendu, 9);
    // Face fouille tendue : compression cote terre.
    const attenduF = verifyUniaxial(reference(PANNEAU, false), { N: 0, M: 0 }, ec2Recommended()).M_Rd;
    expect(v.flexion[1].MRd).toBeCloseTo(attenduF, 9);
  });

  it('ordre de grandeur a la main : A_s fyd d = 300 × 434,8 × 440 = 57,4 kN·m/m, a 5 % pres', () => {
    // Calcul a la main : fyd = 500/1,15 = 434,8 MPa ; d = 500 - 60 = 440 mm ; x ~ 8 mm, donc z ~ d.
    // La nappe fouille est fixee a 1 mm²/m : avec 300 mm²/m, elle serait tendue elle aussi (x > 0
    // ne la met pas en compression) et le moment serait celui des deux nappes, ~63,5 kN·m.
    const MANUEL = 57.4;
    const p: PanneauBeton = { ...PANNEAU, epaisseur: 0.5, AsTerre: 300, AsFouille: 1 };
    const v = verifierPanneau(resultat([{ M: [60], V: [10] }]), p);
    expect(Math.abs(v.flexion[0].MRd / MANUEL - 1)).toBeLessThan(0.05);
  });

  it('la face tendue suit le signe du moment, avec l armature de cette face', () => {
    // Armature terre plus forte : la face terre tendue doit avoir le plus grand M_Rd.
    const p: PanneauBeton = { ...PANNEAU, AsTerre: 1500, AsFouille: 600 };
    const v = verifierPanneau(resultat([{ M: [80, -30], V: [10] }]), p);
    expect(v.flexion[0].face).toBe('terre');
    expect(v.flexion[0].MEd).toBe(80);
    expect(v.flexion[1].face).toBe('fouille');
    expect(v.flexion[1].MEd).toBe(30);
    expect(v.flexion[0].MRd).toBeGreaterThan(v.flexion[1].MRd);
    const w = verifierPanneau(resultat([{ M: [-80], V: [10] }]), p);
    expect(w.flexion[1].MEd).toBe(80);
    expect(w.flexion[0].MEd).toBe(0);
    expect(w.flexion[0].tauxM).toBe(0);
  });

  it('enveloppe : M+ et M- maximaux sur toutes les combinaisons', () => {
    const v = verifierPanneau(resultat([{ M: [10, -20], V: [0] }, { M: [35, -5], V: [0] }]), PANNEAU);
    expect(v.flexion[0].MEd).toBe(35);
    expect(v.flexion[1].MEd).toBe(20);
  });
});

describe('tranchant sans armatures : V_Rd,c', () => {
  it('egal a beton-ec2 (plus petit des deux sens de moment), 1e-9', () => {
    const r = resultat([{ M: [1], V: [-150, 90] }]);
    const v = verifierPanneau(r, PANNEAU);
    const profil = ec2Recommended();
    const s = reference(PANNEAU, false);
    const attendu = Math.min(
      shearWithoutLinks(s, 0, profil, { sensDuMoment: 1 }).VRdc,
      shearWithoutLinks(s, 0, profil, { sensDuMoment: -1 }).VRdc,
    );
    expect(v.VRdc).toBeCloseTo(attendu, 9);
    expect(v.VEd).toBe(150);
    expect(v.tauxV).toBeCloseTo(150 / attendu, 9);
  });

  it('conforme : taux maximal inferieur ou egal a 1, sinon refus', () => {
    const doux = verifierPanneau(resultat([{ M: [10], V: [10] }]), PANNEAU);
    expect(doux.tauxMax).toBeLessThanOrEqual(1);
    expect(doux.conforme).toBe(true);
    const fort = verifierPanneau(resultat([{ M: [900], V: [10] }]), PANNEAU);
    expect(fort.tauxMax).toBeGreaterThan(1);
    expect(fort.conforme).toBe(false);
  });
});

describe('refus', () => {
  it.each([
    ['épaisseur nulle', { epaisseur: 0 }, 'épaisseur'],
    ['fck nul', { fck: 0 }, 'fck'],
    ['fyk négatif', { fyk: -1 }, 'fyk'],
    ['armature terre nulle', { AsTerre: 0 }, 'AsTerre'],
    ['armature fouille nulle', { AsFouille: 0 }, 'AsFouille'],
    ['enrobage terre nul', { aTerre: 0 }, 'aTerre'],
    ['enrobages plus grands que l épaisseur', { aTerre: 0.4, aFouille: 0.3 }, 'aTerre'],
  ])('%s : levée d une Error nommant la grandeur', (_nom, change, mot) => {
    const p = { ...PANNEAU, ...change };
    expect(() => controlerPanneau(p)).toThrow(mot);
    expect(() => verifierPanneau(resultat([{ M: [1], V: [1] }]), p)).toThrow(mot);
  });
});
