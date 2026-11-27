/**
 * Coefficient de securite global, methode classique (hors Eurocode), lot G4.
 *
 * F est le facteur de reduction de la resistance du sol (tan φ′, c′ et c_u divises par F, en
 * poussee comme en butee) qui amene la paroi a l'equilibre limite pour sa fiche reelle :
 * mobilisation de la butee = 1. Actions et resistances a 1 (EN 1997-1:2004, DA2, coefficients
 * modifies). Recherche par dichotomie sur F dans [0,2 ; 20].
 */
import { verifierParoi, type DonneesParoi } from './parois';

export interface FacteurGlobal {
  F: number;
  Fmin: number;
  taux: number;
  conforme: boolean;
}

/** Seuil usuel de la methode classique : Fs = 1,6 sur tan φ. */
export const SEUIL_CLASSIQUE = 1.6;

function mobilisation(d: DonneesParoi, F: number): number {
  const r = verifierParoi({
    ...d,
    norme: { generation: 1, profil: 'recommande', approche: 'DA2' },
    modifications: { gG: 1, gQ: 1, gPhi: F, gC: F, gCu: F, gRe: 1 },
  });
  return Math.max(...r.combinaisons.map((c) => c.mobilisation));
}

export function facteurGlobal(d: DonneesParoi, Fmin = SEUIL_CLASSIQUE): FacteurGlobal {
  if (!(Fmin > 0)) throw new Error(`Le seuil global doit être strictement positif ; valeur saisie : ${Fmin}.`);
  let bas = 0.2;
  let haut = 20;
  if (mobilisation(d, bas) > 1) throw new Error('Butée insuffisante même avec une résistance du sol multipliée par 5 : le coefficient global n’est pas calculable.');
  if (mobilisation(d, haut) <= 1) {
    return { F: haut, Fmin, taux: Fmin / haut, conforme: Fmin <= haut };
  }
  for (let i = 0; i < 25; i++) {
    const m = Math.sqrt(bas * haut);
    if (mobilisation(d, m) <= 1) bas = m;
    else haut = m;
  }
  const F = Math.sqrt(bas * haut);
  return { F, Fmin, taux: Fmin / F, conforme: Fmin / F <= 1 };
}
