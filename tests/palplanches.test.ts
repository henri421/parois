// Tests d'acceptation du noyau des palplanches (etape 16, T-P3b). A ne pas modifier.
// Reference : verifierPalplanche de sections-ec3 appele directement, et calcul a la main ecrit en dur.
import { describe, expect, it } from 'vitest';
import { verifierPalplanche, type DonneesPalplanche } from 'sections-ec3';
import { controlerPalplanche, effortsPalplanche, verifierPalplancheParoi } from '../src/palplanches';
import type { ResultatParoi } from '../src/parois';

/** Palplanche fictive de reference : AZ fictif, classe 1, W_pl = 2 000 cm³/m, f_y = 355 MPa, γ_M0 = 1. */
const AZ: DonneesPalplanche = { nom: 'AZ fictif', forme: 'Z', W_el: 1800, W_pl: 2000, A_v: 60, classe: 1, fy: 355 };

/** Enveloppe minimale : seuls les moments et tranchants des combinaisons sont lus. */
function resultat(combinaisons: { M: number[]; V: number[] }[]): ResultatParoi {
  return { combinaisons: combinaisons.map((c) => ({ courbes: { z: [], q: [], V: c.V, M: c.M, N: [] } })) } as unknown as ResultatParoi;
}

describe('resistance : M_c,Rd et V_pl,Rd a la main et egaux a sections-ec3', () => {
  it('M_c,Rd = 710 kN·m/m et V_pl,Rd = 1 229,76 kN/m, egaux a verifierPalplanche (1e-9)', () => {
    const v = verifierPalplancheParoi(resultat([{ M: [100], V: [10] }]), AZ);
    const direct = verifierPalplanche(AZ, { M: 100, V: 10 });
    expect(v.McRd).toBeCloseTo(710, 9);
    expect(v.McRd).toBeCloseTo(direct.McRd, 9);
    expect(v.VplRd).toBeCloseTo(1229.756, 2);
    expect(v.VplRd).toBeCloseTo(direct.VplRd, 9);
    expect(v.MvRd).toBeCloseTo(direct.MvRd, 9);
    expect(v.tauxM).toBeCloseTo(direct.tauxM, 9);
    expect(v.tauxV).toBeCloseTo(direct.tauxV, 9);
    expect(v.conforme).toBe(direct.conforme);
    expect(v.interaction).toBe(false);
  });

  it('classe 3 : W_el = 1 800 donne 639 kN·m/m', () => {
    expect(verifierPalplancheParoi(resultat([{ M: [1], V: [1] }]), { ...AZ, classe: 3 }).McRd).toBeCloseTo(639, 9);
  });

  it('β_B = 0,8 multiplie M_c,Rd par 0,8 ; β_B absent vaut 1', () => {
    expect(verifierPalplancheParoi(resultat([{ M: [1], V: [1] }]), { ...AZ, beta_B: 0.8 }).McRd).toBeCloseTo(710 * 0.8, 9);
    expect(verifierPalplancheParoi(resultat([{ M: [1], V: [1] }]), { ...AZ, beta_B: undefined }).McRd).toBeCloseTo(710, 9);
  });
});

describe('interaction M-V', () => {
  it('V = 800 kN/m > 0,5 V_pl,Rd : M_v,Rd = (1 − ρ) M_c,Rd, ρ = (2 V/V_pl,Rd − 1)²', () => {
    const v = verifierPalplancheParoi(resultat([{ M: [300], V: [800] }]), AZ);
    const rho = (2 * (800 / v.VplRd) - 1) ** 2;
    expect(v.interaction).toBe(true);
    expect(v.MvRd).toBeCloseTo((1 - rho) * 710, 6);
    expect(v.MvRd).toBeCloseTo(645.6, 0);
    expect(v.tauxM).toBeCloseTo(300 / v.MvRd, 9);
  });

  it('V inferieur a 0,5 V_pl,Rd : pas de reduction, M_v,Rd = M_c,Rd', () => {
    const v = verifierPalplancheParoi(resultat([{ M: [300], V: [400] }]), AZ);
    expect(v.interaction).toBe(false);
    expect(v.MvRd).toBeCloseTo(710, 9);
  });
});

describe('efforts : enveloppe des combinaisons, par metre, valeurs absolues', () => {
  it('M_Ed = max |M| et V_Ed = max |V| sur toutes les combinaisons, sans facteur d entraxe', () => {
    const e = effortsPalplanche(resultat([{ M: [50, -30], V: [0, 12] }, { M: [-20, 10], V: [-40] }]));
    expect(e).toEqual({ M: 50, V: 40 });
    const v = verifierPalplancheParoi(resultat([{ M: [50, -30], V: [0, 12] }, { M: [-20, 10], V: [-40] }]), AZ);
    expect(v.MEd).toBe(50);
    expect(v.VEd).toBe(40);
  });

  it('verifierPalplancheParoi egale verifierPalplanche appele avec les memes efforts (1e-9)', () => {
    const r = resultat([{ M: [250, -120], V: [300, -90] }]);
    const v = verifierPalplancheParoi(r, AZ);
    const d = verifierPalplanche(AZ, { M: 250, V: 300 });
    expect(v.MvRd).toBeCloseTo(d.MvRd, 9);
    expect(v.tauxMax).toBeCloseTo(d.tauxMax, 9);
    expect(v.conforme).toBe(d.conforme);
  });
});

describe('refus de la saisie', () => {
  it('classe 4, β_B = 0 et β_B = 1,2 sont refuses', () => {
    expect(() => controlerPalplanche({ ...AZ, classe: 4 as 1 })).toThrow();
    expect(() => controlerPalplanche({ ...AZ, beta_B: 0 })).toThrow();
    expect(() => controlerPalplanche({ ...AZ, beta_B: 1.2 })).toThrow();
  });

  it('β_B = 1 et classes 1, 2, 3 sont acceptes', () => {
    for (const classe of [1, 2, 3] as const) expect(() => controlerPalplanche({ ...AZ, classe, beta_B: 1 })).not.toThrow();
  });

  it('modules, aire et f_y nuls ou negatifs sont refuses', () => {
    expect(() => controlerPalplanche({ ...AZ, W_pl: 0 })).toThrow();
    expect(() => controlerPalplanche({ ...AZ, W_el: -1 })).toThrow();
    expect(() => controlerPalplanche({ ...AZ, A_v: 0 })).toThrow();
    expect(() => controlerPalplanche({ ...AZ, fy: 0 })).toThrow();
  });
});
