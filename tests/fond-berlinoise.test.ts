// T6 (PLAN-berlinoise-ggu.md) : equilibre vertical de la berlinoise, EAB R 9. La composante verticale de la
// butee suit la butee spatiale de pressionsEn (T3) ; la poussee, donc son adherence, s'arrete au fond (T2).
import { describe, expect, it } from 'vitest';
import { verifierParoi, type Couche, type DonneesParoi } from '../src/parois';
import { verifierFond } from '../src/fond';

const argile: Couche = { nom: 'Argile', h: 40, gamma: 19, gammaSat: 19, phi: 0, c: 40, kDeltaA: 0.5, kDeltaP: 0.5, KaImpose: null, KpImpose: null };
const sable: Couche = { nom: 'Sable', h: 40, gamma: 18, gammaSat: 20, phi: 32, c: 0, kDeltaA: 2 / 3, kDeltaP: 2 / 3, KaImpose: null, KpImpose: null };

function paroi(c: Couche, berlinoise: DonneesParoi['berlinoise']): DonneesParoi {
  return {
    H: 3, L: 7, EI: 2e4, EA: 2e6, couches: [c],
    eau: { zTerre: 50, zFouille: 50, ecoulement: false },
    charges: [], appuis: [{ nom: 'B1', type: 'buton', z: 0.5, inclinaison: 0, entraxe: 3, EA: null, longueur: null, effortImpose: null, lierne: null }],
    degreEncastrement: 0, partK0: 0, redistribution: { forme: 'aucune' },
    norme: { generation: 2, cc: 'CC2', approche: 'a+b' }, efforts: 'fiche-minimale',
    ...(berlinoise === null ? {} : { berlinoise }),
  };
}
const B = { largeur: 0.3, entraxe: 1.5 };
const v = (d: DonneesParoi) => verifierFond(d, verifierParoi(d)).vertical[0];

describe('T6 equilibre vertical de la berlinoise (EAB R 9)', () => {
  it('argile non drainee : adherence active comptee jusqu au fond seulement', () => {
    const cont = v(paroi(argile, null));
    const berl = v(paroi(argile, B));
    // Continue : adherence sur 7 m ; berlinoise : sur 3 m.
    expect(berl.pousseeBas / cont.pousseeBas).toBeCloseTo(3 / 7, 3);
  });

  it('sable : la composante verticale de la butee suit la butee spatiale, plus petite que celle de la paroi continue', () => {
    expect(v(paroi(sable, B)).buteeHaut).toBeLessThan(v(paroi(sable, null)).buteeHaut);
  });
});
