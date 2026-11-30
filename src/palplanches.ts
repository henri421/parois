/**
 * Palplanches en acier (etape 16, T-P3b) : pont entre la paroi (ResultatParoi) et `verifierPalplanche`
 * de sections-ec3 (EN 1993-5), qui fait toute la resistance. Aucune resistance n'est recodee ici.
 *
 * Efforts : enveloppe des combinaisons ELU de la paroi, par metre de mur : M_Ed = max |M| et
 * V_Ed = max |V| (kN·m/m et kN/m, valeurs absolues). Pas de facteur d'entraxe : la palplanche est
 * deja rapportee au metre.
 *
 * Saisie : caracteristiques par metre (W_el, W_pl en cm³/m ; A_v en cm²/m) saisies, sans catalogue.
 * Classe 1 a 3 seulement (la classe 4 est hors perimetre), β_B dans ]0 ; 1] (forme U, facultatif).
 *
 * Unites : cm³/m, cm²/m, MPa, kN·m/m, kN/m.
 */

import { verifierPalplanche, type DonneesPalplanche, type EffortsPalplanche, type ResultatPalplanche } from 'sections-ec3';
import type { ResultatParoi } from './parois';

export type { DonneesPalplanche, EffortsPalplanche, ResultatPalplanche } from 'sections-ec3';

/** Resultat du moteur, avec les efforts retenus (kN·m/m et kN/m). */
export interface ResultatPalplancheParoi extends ResultatPalplanche {
  MEd: number;
  VEd: number;
}

/** Verifie les donnees de la palplanche ; leve une Error en francais, nommant la grandeur et son unite. */
export function controlerPalplanche(p: DonneesPalplanche): void {
  const strictPositif = (v: number, message: string): void => {
    if (!Number.isFinite(v) || !(v > 0)) throw new Error(message);
  };
  if (p.classe !== 1 && p.classe !== 2 && p.classe !== 3) {
    throw new Error('La classe de la palplanche doit être 1, 2 ou 3 : la classe 4 n’est pas traitée (hors périmètre).');
  }
  if (p.beta_B !== undefined && (!Number.isFinite(p.beta_B) || p.beta_B <= 0 || p.beta_B > 1)) {
    throw new Error('Le coefficient β_B de réduction des serrures doit être dans ]0 ; 1].');
  }
  strictPositif(p.W_el, 'Le module élastique W_el doit être strictement positif (cm³/m).');
  strictPositif(p.W_pl, 'Le module plastique W_pl doit être strictement positif (cm³/m).');
  strictPositif(p.A_v, 'L’aire de cisaillement A_v doit être strictement positive (cm²/m).');
  strictPositif(p.fy, 'La limite d’élasticité f_y doit être strictement positive (MPa).');
}

/** Enveloppe des combinaisons : M_Ed = max |M| et V_Ed = max |V|, par metre de mur. */
export function effortsPalplanche(r: ResultatParoi): EffortsPalplanche {
  let M = 0;
  let V = 0;
  for (const c of r.combinaisons) {
    for (const m of c.courbes.M) M = Math.max(M, Math.abs(m));
    for (const v of c.courbes.V) V = Math.max(V, Math.abs(v));
  }
  return { M, V };
}

/** Verification de la palplanche sous l'enveloppe ELU de la paroi (moteur sections-ec3, γ_M0 du profil par defaut). */
export function verifierPalplancheParoi(r: ResultatParoi, p: DonneesPalplanche): ResultatPalplancheParoi {
  controlerPalplanche(p);
  const e = effortsPalplanche(r);
  return { ...verifierPalplanche(p, e), MEd: e.M, VEd: e.V };
}
