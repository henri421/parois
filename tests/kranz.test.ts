// Lot G6a : stabilite du massif d'ancrage (Kranz). Formes fermees et verification independante. A ne pas modifier.
import { describe, expect, it } from 'vitest';
import { coefficientKq, verifierParoi, type Couche, type DonneesParoi } from '../src/parois';
import { kranz, piedTheorique, verifierKranz, type EntreeKranz } from '../src/kranz';

const rad = (d: number): number => (d * Math.PI) / 180;
const sable = (k = 0): Couche => ({ nom: 'Sable', h: 40, gamma: 18, gammaSat: 20, phi: 30, c: 0, kDeltaA: k, kDeltaP: k, KaImpose: null, KpImpose: null });
const base = (extra: Partial<EntreeKranz> = {}): EntreeKranz => ({
  couches: [sable()], zTerre: 100, qG: 0, qQ: 0, zF: 8, zA: 1.5, inclinaison: 20, s: 7.3484,
  gPhi: 1, gC: 1, gCu: 1, ...extra,
});

describe('Kranz : formes fermees', () => {
  it('ligne profonde a phi, sable sec, delta = 0 : A = (Eah - E1h) / cos(i), reaction verticale', () => {
    // s choisi pour que (zF - zB) / xB = tan 30.
    const s = 6.5 / (Math.sin(rad(20)) + Math.tan(rad(30)) * Math.cos(rad(20)));
    const r = kranz(base({ s }));
    expect(r.theta).toBeCloseTo(30, 6);
    const Ka = (1 - Math.sin(rad(30))) / (1 + Math.sin(rad(30)));
    const zB = 1.5 + s * Math.sin(rad(20));
    expect(r.Eah).toBeCloseTo(0.5 * Ka * 18 * 64, 1);
    expect(r.E1h).toBeCloseTo(0.5 * Ka * 18 * zB * zB, 1);
    expect(r.Aposs).toBeCloseTo((r.Eah - r.E1h) / Math.cos(rad(20)), 6);
    expect(r.Aposs).toBeCloseTo(152.9, 0);
  });
  it('cas general (delta = 2/3 phi, surcharge permanente) : projection independante du polygone', () => {
    const k = 2 / 3;
    const e = base({ couches: [sable(k)], qG: 10, s: 9, inclinaison: 15 });
    const r = kranz(e);
    // Recalcul independant : geometrie, poids, poussees, puis A en eliminant Q par projection.
    const i = rad(15);
    const xB = 9 * Math.cos(i);
    const zB = 1.5 + 9 * Math.sin(i);
    const th = Math.atan2(8 - zB, xB);
    const W = 18 * xB * (8 + zB) / 2 + 10 * xB;
    const da = Math.atan(k * Math.tan(rad(30)));
    const Ka = coefficientKq(rad(30), da, true) * Math.cos(da);
    const Ka0 = (1 - Math.sin(rad(30))) / (1 + Math.sin(rad(30)));
    const Eah = 0.5 * Ka * 18 * 64 + Ka * 10 * 8;
    const E1h = 0.5 * Ka0 * 18 * zB * zB + Ka0 * 10 * zB;
    expect(r.W).toBeCloseTo(W, 0);
    expect(r.Eah).toBeCloseTo(Eah, 0);
    expect(r.E1h).toBeCloseTo(E1h, 0);
    // Q incline de (phi - theta) sur la verticale : la normale a Q elimine Q.
    const qd = [Math.sin(rad(30) - th), -Math.cos(rad(30) - th)];
    const perp = [-qd[1], qd[0]];
    const K = [Eah - E1h, W - Eah * Math.tan(da)];
    const ad = [-Math.cos(i), -Math.sin(i)];
    const A = -(K[0] * perp[0] + K[1] * perp[1]) / (ad[0] * perp[0] + ad[1] * perp[1]);
    expect(r.Aposs).toBeCloseTo(A, 0);
    expect(r.Q).toBeGreaterThan(0);
  });
  it('gamma_phi reduit la force possible ; la nappe aussi', () => {
    const r1 = kranz(base({ s: 9 }));
    expect(kranz(base({ s: 9, gPhi: 1.25 })).Aposs).toBeLessThan(r1.Aposs);
    expect(kranz(base({ s: 9, zTerre: 3 })).Aposs).toBeLessThan(r1.Aposs);
  });
  it('surcharge variable : comptee seulement si defavorable', () => {
    const sans = kranz(base({ s: 9 }));
    const r = kranz(base({ s: 9, qQ: 20 }));
    expect(r.Aposs).toBeLessThanOrEqual(sans.Aposs + 1e-9);
    if (r.avecQ) expect(r.Aposs).toBeLessThan(sans.Aposs);
  });
  it('bloc tenant seul : force possible infinie, avec une alerte', () => {
    // Ligne profonde nettement plus raide que phi et tirant court : bloc tres lourd.
    const r = kranz(base({ s: 1, zF: 8 }));
    if (r.Aposs === Infinity) expect(r.alertes.join(' ')).toMatch(/tient sans tirant/);
    expect(() => kranz(base({ s: 0 }))).toThrow(/Kranz/);
  });
});

describe('Kranz : branchement sur la paroi', () => {
  const paroi = (encastrement: number): DonneesParoi => ({
    H: 6, L: 11, EI: 50000, EA: 1e7,
    couches: [sable(2 / 3)],
    eau: { zTerre: 100, zFouille: 100, ecoulement: false },
    charges: [{ type: 'repartie', nature: 'variable', q: 10 }],
    appuis: [{ nom: 'T1', type: 'tirant', z: 1.5, inclinaison: 20, entraxe: 2, EA: null, longueur: null, effortImpose: null, lierne: null }],
    degreEncastrement: encastrement, partK0: 0, redistribution: { forme: 'aucune' },
    norme: { generation: 1, profil: 'recommande', approche: 'DA1' },
  });
  it('pied theorique : le pied en butee simple ; un tranchant nul sous le fond en fiche encastree', () => {
    const d0 = paroi(0);
    const c0 = verifierParoi(d0).combinaisons[0];
    expect(piedTheorique(d0, c0.courbes.z, c0.courbes.V)).toBe(11);
    const d1 = paroi(1);
    const c1 = verifierParoi(d1).combinaisons[0];
    const zF = piedTheorique(d1, c1.courbes.z, c1.courbes.V);
    expect(zF).toBeGreaterThan(6);
    expect(zF).toBeLessThan(11);
  });
  it('une verification par combinaison ; Ed = effort axial / entraxe ; taux = Ed gRe / Aposs', () => {
    const d = paroi(0);
    const r = verifierParoi(d);
    const k = verifierKranz(d, r, [{ libre: 8, scellement: 6 }]);
    expect(k.map((x) => x.combinaison)).toEqual(r.combinaisons.map((c) => c.nom));
    k.forEach((x, i) => {
      expect(x.Ed).toBeCloseTo(r.combinaisons[i].appuis[0].axial / 2, 9);
      expect(x.Rd).toBeCloseTo(x.Aposs / x.gRe, 9);
      expect(x.taux).toBeCloseTo(x.Ed / x.Rd, 9);
      expect(x.conforme).toBe(x.taux <= 1);
      expect(Number.isFinite(x.taux)).toBe(true);
    });
    expect(verifierKranz(d, r, [null])).toEqual([]);
  });
  it('tirant plus long : force possible plus grande', () => {
    const d = paroi(0);
    const r = verifierParoi(d);
    const court = verifierKranz(d, r, [{ libre: 6, scellement: 4 }])[0];
    const long = verifierKranz(d, r, [{ libre: 10, scellement: 6 }])[0];
    expect(long.Aposs).toBeGreaterThan(court.Aposs);
  });
});
