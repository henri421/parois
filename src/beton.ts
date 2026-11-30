/**
 * Verification d'un panneau de paroi moulee en beton arme (EN 1992-1-1, 6.1 et 6.2), par le moteur
 * beton-ec2. Aucune resistance n'est recodee ici : M_Rd et V_Rd,c viennent de beton-ec2.
 *
 * Panneau de 1 m de large, deux nappes d'armatures (face terre et face fouille).
 * Efforts : enveloppe des combinaisons ELU de la paroi (ResultatParoi), par metre de paroi.
 *
 * Convention de signe (celle de parois.ts : EI w'' = M, x positif vers la fouille) :
 * un moment positif tend la face TERRE (x negatif), un moment negatif tend la face FOUILLE.
 * Pour M_Rd, verifyUniaxial ne resout que la compression en fibre superieure : la face terre
 * tendue se lit donc sur la section dont la fibre superieure est la fouille (compression cote
 * fouille), et inversement.
 *
 * Choix de modelisation :
 * - N = 0 pour la flexion (prudent, l'effort normal du panneau n'est pas modelise) ;
 * - V_Rd,c sans armatures d'effort tranchant (6.2.2), pris au plus petit des deux sens de moment,
 *   faute de savoir quelle face est tendue au moment de l'effort tranchant maximal ;
 * - les deux nappes sont exigees (aire strictement positive) : sans armature tendue, la hauteur
 *   utile du 6.2 n'est pas definie.
 *
 * Unites : saisie en m, beton-ec2 travaille en mm (MM_PAR_M) ; moments en kN·m par metre, efforts
 * tranchants en kN par metre, aires en mm²/m (= mm² pour une largeur de 1000 mm), resistances en MPa.
 */

import { createConcrete, createSteel, ec2Recommended, rectangularSection, shearWithoutLinks, verifyUniaxial, type NormProfile, type Section } from 'beton-ec2';
import type { ResultatParoi } from './parois';

export type TypeParoi = 'berlinoise' | 'paroi-moulee' | 'pieux-secants' | 'palplanches';

export interface PanneauBeton {
  /** Epaisseur du panneau (m). */
  epaisseur: number;
  /** Resistance caracteristique du beton (MPa). */
  fck: number;
  /** Limite d'elasticite caracteristique de l'acier d'armature (MPa). */
  fyk: number;
  /** Distance de l'axe des barres de la face terre au parement terre (m). */
  aTerre: number;
  /** Distance de l'axe des barres de la face fouille au parement fouille (m). */
  aFouille: number;
  /** Aire des armatures de la face terre, par metre de panneau (mm²/m). */
  AsTerre: number;
  /** Aire des armatures de la face fouille, par metre de panneau (mm²/m). */
  AsFouille: number;
}

/** Verification de flexion pour une face tendue. Valeurs absolues, kN·m par metre. */
export interface VerifPanneau {
  /** Face tendue sous le moment considere. */
  face: 'terre' | 'fouille';
  /** Moment de calcul maximal de l'enveloppe qui tend cette face. */
  MEd: number;
  /** Moment resistant de la section pour cette face tendue, sous N = 0 ; NaN si non converge. */
  MRd: number;
  /** MEd / MRd ; 0 sans moment, infini si MRd n'est pas calculable. */
  tauxM: number;
}

export interface ResultatPanneau {
  /** Deux entrees : [face terre tendue, face fouille tendue]. */
  flexion: VerifPanneau[];
  /** Effort tranchant de calcul, enveloppe des valeurs absolues (kN/m). */
  VEd: number;
  /** Resistance sans armatures d'effort tranchant (kN/m). */
  VRdc: number;
  tauxV: number;
  /** Plus grand taux de la flexion et du tranchant. */
  tauxMax: number;
  conforme: boolean;
}

/** Facteur d'unite : beton-ec2 travaille en mm, la saisie en m. */
const MM_PAR_M = 1000;
/** Largeur du panneau etudie (mm) : un metre de paroi. */
const LARGEUR_MM = 1000;
/** Module d'elasticite de l'acier d'armature (MPa), EN 1992-1-1, 3.2.7(6) : 200 GPa. */
const MODULE_ACIER_MPA = 200000;

/** Verifie les donnees du panneau ; leve une Error nommant la grandeur et son unite. */
export function controlerPanneau(p: PanneauBeton): void {
  const strictPositif = (v: number, message: string): void => {
    if (!Number.isFinite(v) || !(v > 0)) throw new Error(message);
  };
  strictPositif(p.epaisseur, 'L’épaisseur du panneau doit être strictement positive (m).');
  strictPositif(p.fck, 'Le fck du béton doit être strictement positif (MPa).');
  strictPositif(p.fyk, 'Le fyk de l’acier doit être strictement positif (MPa).');
  strictPositif(p.aTerre, 'L’enrobage côté terre, aTerre, doit être strictement positif (m).');
  strictPositif(p.aFouille, 'L’enrobage côté fouille, aFouille, doit être strictement positif (m).');
  strictPositif(p.AsTerre, 'L’armature de la face terre, AsTerre, doit être strictement positive (mm²/m).');
  strictPositif(p.AsFouille, 'L’armature de la face fouille, AsFouille, doit être strictement positive (mm²/m).');
  if (p.aTerre + p.aFouille >= p.epaisseur) {
    throw new Error('aTerre + aFouille doit rester inférieur à l’épaisseur du panneau (m).');
  }
}

/**
 * Section rectangulaire du panneau (beton-ec2, rectangularSection). `fibreHauteFouille` : la fibre
 * superieure est le parement fouille ; sinon c'est le parement terre.
 */
function sectionPanneau(p: PanneauBeton, profil: NormProfile, fibreHauteFouille: boolean): Section {
  const h = p.epaisseur * MM_PAR_M;
  const acier = createSteel(p.fyk, MODULE_ACIER_MPA, profil);
  const barreTerre = { depthFromTop: fibreHauteFouille ? h - p.aTerre * MM_PAR_M : p.aTerre * MM_PAR_M, area: p.AsTerre, steel: acier };
  const barreFouille = { depthFromTop: fibreHauteFouille ? p.aFouille * MM_PAR_M : h - p.aFouille * MM_PAR_M, area: p.AsFouille, steel: acier };
  return rectangularSection({
    width: LARGEUR_MM,
    height: h,
    concrete: createConcrete(p.fck, profil),
    rebars: [barreTerre, barreFouille],
  });
}

/**
 * Moment resistant de la face tendue donnee, sous N = 0 (beton-ec2, verifyUniaxial, 6.1). Le
 * moment d'action passe a verifyUniaxial n'intervient pas dans son calcul : seul N est resolu.
 */
function momentResistant(p: PanneauBeton, profil: NormProfile, faceTendue: 'terre' | 'fouille'): number {
  // Face terre tendue : compression cote fouille, donc fibre superieure = fouille.
  const section = sectionPanneau(p, profil, faceTendue === 'terre');
  const u = verifyUniaxial(section, { N: 0, M: 0 }, profil);
  return u.converged ? u.M_Rd : NaN;
}

/** Taux MEd / MRd : 0 sans moment, infini si la resistance n'est pas calculable. */
const taux = (effort: number, resistance: number): number => {
  if (effort === 0) return 0;
  return resistance > 0 ? effort / resistance : Infinity;
};

/**
 * Verification du panneau de paroi moulee (EN 1992-1-1, 6.1 flexion, 6.2.2 tranchant sans armatures
 * d'effort tranchant) sous l'enveloppe ELU de la paroi. Le noyau constate, il ne dimensionne pas.
 */
export function verifierPanneau(r: ResultatParoi, p: PanneauBeton): ResultatPanneau {
  controlerPanneau(p);
  const profil = ec2Recommended();

  let mPositif = 0;
  let mNegatif = 0;
  let vMax = 0;
  for (const c of r.combinaisons) {
    for (const m of c.courbes.M) {
      if (m > mPositif) mPositif = m;
      if (-m > mNegatif) mNegatif = -m;
    }
    for (const v of c.courbes.V) vMax = Math.max(vMax, Math.abs(v));
  }

  const MRdTerre = momentResistant(p, profil, 'terre');
  const MRdFouille = momentResistant(p, profil, 'fouille');
  const flexion: VerifPanneau[] = [
    { face: 'terre', MEd: mPositif, MRd: MRdTerre, tauxM: taux(mPositif, MRdTerre) },
    { face: 'fouille', MEd: mNegatif, MRd: MRdFouille, tauxM: taux(mNegatif, MRdFouille) },
  ];

  // Tranchant : le plus petit V_Rd,c des deux sens de moment (shearGeometry : sens +1 = fibre
  // superieure comprimee, traction en bas). Section a fibre superieure terre.
  const sectionTranchant = sectionPanneau(p, profil, false);
  const VRdc = Math.min(
    shearWithoutLinks(sectionTranchant, 0, profil, { sensDuMoment: 1 }).VRdc,
    shearWithoutLinks(sectionTranchant, 0, profil, { sensDuMoment: -1 }).VRdc,
  );
  const VEd = vMax;
  const tauxV = taux(VEd, VRdc);

  const tauxMax = Math.max(flexion[0].tauxM, flexion[1].tauxM, tauxV);
  return { flexion, VEd, VRdc, tauxV, tauxMax, conforme: tauxMax <= 1 };
}
