/**
 * Rigidites EI (kN·m²/m) et EA (kN/m) de la paroi, par metre de paroi, calculees depuis le type de paroi
 * quand l'utilisateur ne les saisit pas.
 *
 * - Paroi moulee : panneau plein d'epaisseur e, E_cm = 22 000 ((f_ck + 8)/10)^0,3 MPa (EN 1992-1-1,
 *   tableau 3.1), EI = E_cm e³/12, EA = E_cm e.
 * - Pieux secants : pieux armes seuls, de diametre D a l'entraxe e_a, EI = E_cm π D⁴/64 / e_a,
 *   EA = E_cm π D²/4 / e_a. Les pieux non armes sont ignores (ils ne portent pas la flexion dans la
 *   verification des pieux) : choix de l'outil.
 * - Berlinoise : profile du catalogue sections-ec3 a l'entraxe e, E = 210 000 MPa (EN 1993-1-1, 3.2.6),
 *   EI = E I_y / e, EA = E A / e ; le blindage n'est pas compte.
 * - Palplanches : I n'est pas saisi, la rigidite reste a saisir.
 *
 * Beton non fissure : la rigidite fissuree est plus faible (souvent prise entre 50 et 70 % de la valeur
 * brute) ; l'utilisateur la saisit s'il veut en tenir compte. Une rigidite plus forte attire plus de
 * moment et donne des deplacements plus faibles.
 */

import { profilCatalogue, proprietes } from 'sections-ec3';

/** Module de l'acier de construction (MPa), EN 1993-1-1, 3.2.6. */
const E_ACIER_MPA = 210000;
/** kPa par MPa : les rigidites sont exprimees en kN et m. */
const KPA_PAR_MPA = 1000;
/** mm par m. */
const MM_PAR_M = 1000;

export interface RigiditeParoi {
  EI: number;
  EA: number;
}

/** Module secant du beton E_cm (MPa), EN 1992-1-1, tableau 3.1. */
export function moduleBeton(fck: number): number {
  return 22000 * ((fck + 8) / 10) ** 0.3;
}

/**
 * alpha : part de la rigidite brute du beton retenue (fissuration, fluage), 0 < alpha <= 1, 1 par defaut.
 * nPieux (pieux secants) : nombre de pieux comptes par entraxe arme, 1 = pieux armes seuls ; 2 = un pieu
 * non arme entre deux armes, de meme diametre, recouvrement ignore (borne haute).
 */
export function rigiditePanneau(epaisseur: number, fck: number, alpha = 1): RigiditeParoi {
  const E = alpha * moduleBeton(fck) * KPA_PAR_MPA;
  return { EI: (E * epaisseur ** 3) / 12, EA: E * epaisseur };
}

export function rigiditePieux(diametre: number, entraxe: number, fck: number, alpha = 1, nPieux = 1): RigiditeParoi {
  const E = alpha * moduleBeton(fck) * KPA_PAR_MPA;
  return {
    EI: (nPieux * E * Math.PI * diametre ** 4) / 64 / entraxe,
    EA: (nPieux * E * Math.PI * diametre ** 2) / 4 / entraxe,
  };
}

export function rigiditeProfil(profil: string, entraxe: number): RigiditeParoi {
  const p = proprietes(profilCatalogue(profil));
  const E = E_ACIER_MPA * KPA_PAR_MPA;
  return {
    EI: (E * p.Iy) / MM_PAR_M ** 4 / entraxe,
    EA: (E * p.A) / MM_PAR_M ** 2 / entraxe,
  };
}
