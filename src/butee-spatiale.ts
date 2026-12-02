/**
 * Butee devant les profiles d'une berlinoise (T2 et T3, PLAN-berlinoise-ggu.md). Pur.
 *
 * DIN 4085:2017 (Hettler, Bautechnik 94 (2017), eq. 11 a 13 ; manuel DC-Baugrube p. 46 a 48) : facteurs de
 * forme du cas spatial, sans chevauchement des coins de rupture. EAB R 14, 1 : on retient la plus petite
 * des valeurs spatiale et continue (paroi continue, la part entre profiles etant calculee a delta_p = 0 pour
 * un sol sans cohesion).
 */

export interface FacteursForme {
  /** mu_pgh : facteur du poids propre et de la surcharge. */
  g: number;
  /** mu_pch : facteur de la cohesion. */
  c: number;
}

/**
 * Facteurs de forme DIN 4085:2017 pour un profile de largeur b et une hauteur h de butee (m). Branche etroite
 * si b/h < 0,3, branche large sinon (elles se raccordent en b/h = 0,3). h <= 0 : facteurs 1.
 */
export function facteursFormeDin4085(tanPhi: number, b: number, h: number): FacteursForme {
  if (!(Number.isFinite(b) && b > 0)) throw new Error('Largeur du profilé : valeur strictement positive attendue.');
  if (!(Number.isFinite(tanPhi) && tanPhi >= 0)) throw new Error('tan φ : valeur positive ou nulle attendue.');
  if (!(h > 0)) return { g: 1, c: 1 };
  if (b / h < 0.3) {
    const racine = Math.sqrt(h / b);
    return { g: 0.55 * (1 + 2 * tanPhi) * racine, c: 1.1 * (1 + 0.75 * tanPhi) * racine };
  }
  return { g: 1 + 0.6 * (h / b) * tanPhi, c: 1 + 0.3 * (h / b) * (1 + 1.5 * tanPhi) };
}

export interface ButeeBerlinoise {
  /** Largeur d'appui du profile b (m). */
  b: number;
  /** Entraxe des profiles a (m). */
  a: number;
  /** Hauteur de butee h = L - H (m). */
  h: number;
  /** tan phi de calcul de la couche (0 pour l'argile non drainee). */
  tanPhi: number;
  /** Part du poids et de la surcharge de la butee plane (kPa). */
  eG: number;
  /** Part de la cohesion de la butee plane (kPa). */
  eC: number;
  /** Sol coherent (c > 0 ou phi = 0) : la valeur continue est eG + eC. */
  coherente: boolean;
  /** Butee plane avec delta_p = 0 (kPa), pour la valeur continue d'un sol sans cohesion. */
  e0: number;
}

/**
 * Butee par metre de paroi devant une berlinoise : min(valeur spatiale, valeur continue), point par point.
 * Spatiale : [min(b mu_pgh, a) e_G + min(b mu_pch, a) e_C] / a. Continue : e_G + e_C si coherent, sinon
 * [b (e_G + e_C) + (a - b) e_0] / a.
 */
export function buteeBerlinoise(x: ButeeBerlinoise): number {
  const m = facteursFormeDin4085(x.tanPhi, x.b, x.h);
  const spatiale = (Math.min(x.b * m.g, x.a) * x.eG + Math.min(x.b * m.c, x.a) * x.eC) / x.a;
  const continue_ = x.coherente ? x.eG + x.eC : (x.b * (x.eG + x.eC) + (x.a - x.b) * x.e0) / x.a;
  return Math.min(spatiale, continue_);
}
