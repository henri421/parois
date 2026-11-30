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

import { createConcrete, createSteel, ec2Recommended, rectangularSection, shearWithoutLinks, verifyUniaxial, type NormProfile, type Section } from 'beton-ec2';import type { ResultatParoi } from './parois';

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

/** Une nappe d'armatures d'une bande : parement de reference, enrobage a l'axe (m), aire (mm²/m). */
export interface BarreBande {
  face: 'terre' | 'fouille';
  enrobage: number;
  As: number;
}

/** Bande de beton arme de 1 m de large, une ou plusieurs nappes, acier commun. */
export interface BandeBeton {
  /** Epaisseur (m). */
  epaisseur: number;
  fck: number;
  fyk: number;
  barres: BarreBande[];
}

/** Bande du panneau de paroi moulee : nappe terre puis nappe fouille, dans cet ordre. */
export function bandeDuPanneau(p: PanneauBeton): BandeBeton {
  return {
    epaisseur: p.epaisseur,
    fck: p.fck,
    fyk: p.fyk,
    barres: [
      { face: 'terre', enrobage: p.aTerre, As: p.AsTerre },
      { face: 'fouille', enrobage: p.aFouille, As: p.AsFouille },
    ],
  };
}

/**
 * Section rectangulaire de la bande (beton-ec2, rectangularSection). `fibreHauteFouille` : la fibre
 * superieure est le parement fouille ; sinon c'est le parement terre. Une barre est comptee depuis
 * son parement de reference : depuis la fibre superieure si c'en est le parement, sinon depuis le bas.
 */
export function sectionBande(b: BandeBeton, profil: NormProfile, fibreHauteFouille: boolean): Section {
  const h = b.epaisseur * MM_PAR_M;
  const acier = createSteel(b.fyk, MODULE_ACIER_MPA, profil);
  const haut: BarreBande['face'] = fibreHauteFouille ? 'fouille' : 'terre';
  return rectangularSection({
    width: LARGEUR_MM,
    height: h,
    concrete: createConcrete(b.fck, profil),
    rebars: b.barres.map((x) => ({
      depthFromTop: x.face === haut ? x.enrobage * MM_PAR_M : h - x.enrobage * MM_PAR_M,
      area: x.As,
      steel: acier,
    })),
  });
}

/**
 * Moment resistant de la face tendue donnee, sous N = 0 (beton-ec2, verifyUniaxial, 6.1). Le
 * moment d'action passe a verifyUniaxial n'intervient pas dans son calcul : seul N est resolu.
 */
export function momentResistantBande(b: BandeBeton, profil: NormProfile, faceTendue: 'terre' | 'fouille'): number {
  // Face terre tendue : compression cote fouille, donc fibre superieure = fouille.
  const section = sectionBande(b, profil, faceTendue === 'terre');
  const u = verifyUniaxial(section, { N: 0, M: 0 }, profil);
  return u.converged ? u.M_Rd : NaN;
}

/**
 * Resistance sans armatures d'effort tranchant (6.2.2) de la bande, dans le sens de moment donne
 * (shearGeometry : +1 = fibre superieure comprimee, traction en bas). Section a fibre superieure terre.
 */
export function vRdcBande(b: BandeBeton, profil: NormProfile, sensDuMoment: 1 | -1): number {
  return shearWithoutLinks(sectionBande(b, profil, false), 0, profil, { sensDuMoment }).VRdc;
}

/** Taux MEd / MRd : 0 sans moment, infini si la resistance n'est pas calculable. */
export const taux = (effort: number, resistance: number): number => {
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

  const bande = bandeDuPanneau(p);
  const MRdTerre = momentResistantBande(bande, profil, 'terre');
  const MRdFouille = momentResistantBande(bande, profil, 'fouille');
  const flexion: VerifPanneau[] = [
    { face: 'terre', MEd: mPositif, MRd: MRdTerre, tauxM: taux(mPositif, MRdTerre) },
    { face: 'fouille', MEd: mNegatif, MRd: MRdFouille, tauxM: taux(mNegatif, MRdFouille) },
  ];

  // Tranchant : le plus petit V_Rd,c des deux sens de moment (shearGeometry : sens +1 = fibre
  // superieure comprimee, traction en bas). Section a fibre superieure terre.
  const VRdc = Math.min(vRdcBande(bande, profil, 1), vRdcBande(bande, profil, -1));
  const VEd = vMax;
  const tauxV = taux(VEd, VRdc);

  const tauxMax = Math.max(flexion[0].tauxM, flexion[1].tauxM, tauxV);
  return { flexion, VEd, VRdc, tauxV, tauxMax, conforme: tauxMax <= 1 };
}
