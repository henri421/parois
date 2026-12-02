// Tests d'acceptation : EAB R 9, 4 (2014, section 4.7) et principe de l'Eurocode (action variable favorable : 0).
// Equilibre vertical : si une action variable favorise Sigma V, refaire le calcul sans elle et garder le pire.
import { describe, expect, it } from 'vitest';
import { verifierParoi, type Couche, type DonneesParoi } from '../src/parois';
import { verifierFond } from '../src/fond';

const sable: Couche = { nom: 'Sable', h: 40, gamma: 18, gammaSat: 20, phi: 32, c: 0, kDeltaA: 2 / 3, kDeltaP: 2 / 3, KaImpose: null, KpImpose: null };
function paroi(q: number): DonneesParoi {
  return {
    H: 5, L: 9, EI: 2e4, EA: 2e6, couches: [sable],
    eau: { zTerre: 50, zFouille: 50, ecoulement: false },
    charges: q > 0 ? [{ type: 'repartie', nature: 'variable', q }, { type: 'repartie', nature: 'permanente', q: 5 }] : [{ type: 'repartie', nature: 'permanente', q: 5 }],
    appuis: [{ nom: 'T1', type: 'tirant', z: 1, inclinaison: 30, entraxe: 2.5, EA: null, longueur: null, effortImpose: null, lierne: null }],
    degreEncastrement: 0, partK0: 0, redistribution: { forme: 'aucune' },
    norme: { generation: 2, cc: 'CC2', approche: 'a+b' }, efforts: 'fiche-minimale',
  };
}
const vert = (d: DonneesParoi) => verifierFond(d, verifierParoi(d)).vertical;

describe('EAB R 9, 4 : actions variables favorables ecartees de Sigma V', () => {
  it('taux retenu = pire des calculs avec et sans actions variables', () => {
    const avec = vert(paroi(40));
    const sans = vert(paroi(0));
    avec.forEach((v, k) => {
      expect(v.taux).toBeGreaterThanOrEqual(sans[k].taux - 1e-12);
      if (v.variablesEcartees) expect(v.taux).toBeCloseTo(sans[k].taux, 12);
    });
  });

  it('sans action variable : rien ne change, variablesEcartees faux', () => {
    for (const v of vert(paroi(0))) expect(v.variablesEcartees).toBe(false);
  });
});
