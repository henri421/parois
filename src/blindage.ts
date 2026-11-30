/**
 * Blindage en beton projete de la berlinoise (etape 16, T-P4) : une bande de 1 m de hauteur, posee
 * entre les ailes des profils, verifiee en beton arme (EN 1992-1-1, 6.1 et 6.2.2) par le moteur
 * beton-ec2 via src/beton.ts. Aucune resistance n'est recodee ici.
 *
 * Modele :
 * - pression de calcul p = η · max de courbes.q sur z ∈ [0 ; H] (au-dessus du fond de fouille),
 *   enveloppe des combinaisons ELU de la paroi ; η ∈ ]0 ; 1] est le coefficient de voûte (1 : aucune
 *   reduction) ;
 * - portee l = entraxe des profils − largeur d'aile du profil (catalogue sections-ec3) ;
 * - appuis simples sur les ailes : M_Ed = p l² / 8, V_Ed = p l / 2 (statique, par metre de hauteur) ;
 * - une seule nappe, cote fouille, a l'enrobage saisi : la poussee des terres pousse le blindage vers la
 *   fouille, la face fouille est donc tendue en travee. Le moment est verifie sur cette face seule ;
 * - V_Rd,c sans armatures d'effort tranchant (6.2.2), dans le sens de ce moment (beton-ec2 ne definit
 *   pas d'effort tranchant sans barre tendue dans le sens oppose, ni sans barre sur le centre de
 *   gravite : d'ou une seule nappe, cote fouille).
 *
 * Unites : saisie en m, kPa, mm²/m pour l'aire ; moments en kN·m/m, efforts tranchants en kN/m.
 */

import { ec2Recommended } from 'beton-ec2';
import { profilCatalogue } from 'sections-ec3';
import { momentResistantBande, taux, vRdcBande, type BandeBeton } from './beton';
import type { ResultatParoi } from './parois';

export interface BlindageBeton {
  /** Epaisseur du blindage (m). */
  epaisseur: number;
  /** Resistance caracteristique du beton projete (MPa). */
  fck: number;
  /** Limite d'elasticite caracteristique du treillis (MPa). */
  fyk: number;
  /** Aire du treillis, par metre de hauteur de blindage (mm²/m). */
  As: number;
  /** Enrobage a l'axe du treillis, mesure depuis le parement fouille (m). */
  enrobage: number;
  /** Coefficient de voûte η ∈ ]0 ; 1] : 1 = aucune reduction de la pression. */
  eta: number;
}

export interface ResultatBlindage {
  /** Portee entre ailes (m). */
  portee: number;
  /** Pression de calcul apres η (kPa). */
  pression: number;
  MEd: number;
  MRd: number;
  tauxM: number;
  VEd: number;
  VRd: number;
  tauxV: number;
  tauxMax: number;
  conforme: boolean;
}

/** Verifie les donnees du blindage ; leve une Error nommant la grandeur et son unite. */
export function controlerBlindage(b: BlindageBeton): void {
  const strictPositif = (v: number, message: string): void => {
    if (!Number.isFinite(v) || !(v > 0)) throw new Error(message);
  };
  strictPositif(b.epaisseur, 'L’épaisseur du blindage doit être strictement positive (m).');
  strictPositif(b.fck, 'Le fck du béton projeté doit être strictement positif (MPa).');
  strictPositif(b.fyk, 'Le fyk du treillis doit être strictement positif (MPa).');
  strictPositif(b.As, 'L’armature du blindage, As, doit être strictement positive (mm²/m).');
  strictPositif(b.enrobage, 'L’enrobage à l’axe du treillis doit être strictement positif (m).');
  if (b.enrobage >= b.epaisseur) throw new Error('L’enrobage à l’axe du treillis doit rester inférieur à l’épaisseur du blindage (m).');
  if (!Number.isFinite(b.eta) || !(b.eta > 0 && b.eta <= 1)) throw new Error('Le coefficient de voûte η doit être dans ]0 ; 1].');
}

/**
 * Portee entre ailes : entraxe des profils moins largeur d'aile du profil du catalogue (mm -> m).
 * Leve une Error si le profil n'est pas un profil en I du catalogue, ou si la portee n'est pas positive.
 */
export function porteeBlindage(profil: string, entraxe: number): number {
  const portee = entraxe - profilCatalogue(profil).b / 1000;
  if (!(portee > 0)) throw new Error('La portée du blindage, entraxe moins largeur d’aile, doit être strictement positive (m).');
  return portee;
}

/** Bande de beton : une seule nappe, cote fouille. */
const bandeBlindage = (b: BlindageBeton): BandeBeton => ({
  epaisseur: b.epaisseur,
  fck: b.fck,
  fyk: b.fyk,
  barres: [{ face: 'fouille', enrobage: b.enrobage, As: b.As }],
});

/**
 * Verification du blindage sous l'enveloppe ELU de la paroi. `H` : hauteur retenue de la paroi (m),
 * `portee` : portee entre ailes (m). Le noyau constate, il ne dimensionne pas.
 */
export function verifierBlindage(r: ResultatParoi, H: number, portee: number, b: BlindageBeton): ResultatBlindage {
  controlerBlindage(b);
  if (!(portee > 0)) throw new Error('La portée du blindage doit être strictement positive (m).');
  const profil = ec2Recommended();

  let qMax = 0;
  for (const c of r.combinaisons) {
    const { z, q } = c.courbes;
    for (let i = 0; i < z.length; i++) {
      if (z[i] >= 0 && z[i] <= H + 1e-9 && q[i] > qMax) qMax = q[i];
    }
  }
  const pression = b.eta * qMax;
  const MEd = (pression * portee * portee) / 8;
  const VEd = (pression * portee) / 2;

  const bande = bandeBlindage(b);
  const MRd = momentResistantBande(bande, profil, 'fouille');
  const VRd = vRdcBande(bande, profil, 1);
  const tauxM = taux(MEd, MRd);
  const tauxV = taux(VEd, VRd);
  const tauxMax = Math.max(tauxM, tauxV);
  return { portee, pression, MEd, MRd, tauxM, VEd, VRd, tauxV, tauxMax, conforme: tauxMax <= 1 };
}
