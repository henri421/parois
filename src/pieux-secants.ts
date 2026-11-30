/**
 * Verification d'un pieu secant arme (EN 1992-1-1, 6.1 flexion et 6.2 tranchant), par le moteur
 * beton-ec2. Aucune resistance n'est recodee ici : M_Rd, V_Rd,c et V_Rd viennent de beton-ec2.
 *
 * Efforts : enveloppe des combinaisons ELU de la paroi (ResultatParoi), par metre de paroi, ramenes
 * a un pieu arme par le produit par l'entraxe des pieux armés (e_a). N = 0 (prudent, documente).
 * La section est symetrique : un seul M_Rd, valable dans les deux sens de moment.
 *
 * Choix de modelisation (a relire) :
 * - la cage est tournee d'un demi-pas (rotation pi/n) : aucune barre ne tombe sur l'axe horizontal,
 *   donc la moitie des barres est tendue sans barre douteuse sur l'axe neutre ;
 * - beton-ec2 ne traite le tranchant que sur section rectangulaire (shearGeometry) et l'EC2 ne
 *   definit ni b_w ni d pour un cercle : le tranchant est verifie sur un carre equivalent de cote D
 *   (b_w = D), dont la cage est reportee avec la meme position ; hypothese a relire ;
 * - cadres : un cadre ferme donne deux brins traversant l'ame, A_sw = 2 · pi φ² / 4, s = pas, et
 *   f_ywk = f_yk du beton arme (meme nuance que les barres, faute de saisie separee) ;
 * - les pieux non armes n'ont aucun role dans ce calcul (la flexion est reprise par les pieux armes) ;
 *   le controle de la voute entre pieux armes est hors perimetre.
 *
 * Unites : saisie en m (diametre, entraxe, enrobage a l'axe des barres, pas) et en mm (barres, cadres,
 * aires) ; beton-ec2 travaille en mm ; moments en kN·m par pieu, efforts tranchants en kN par pieu.
 */

import { circularRebarCage, circularSection, createConcrete, createSteel, ec2Recommended, rectangularSection, shearWithLinks, shearWithoutLinks, verifyUniaxial, type NormProfile } from 'beton-ec2';
import type { ResultatParoi } from './parois';

/** Cadres d'effort tranchant : diametre (mm) et pas (m). */
export interface CadresPieu {
  phi: number;
  pas: number;
}

export interface PieuArme {
  /** Diametre du pieu arme (m). */
  diametre: number;
  /** Entraxe des pieux armes le long de la paroi (m). */
  entraxe: number;
  /** Resistance caracteristique du beton (MPa). */
  fck: number;
  /** Limite d'elasticite caracteristique de l'acier (MPa). */
  fyk: number;
  /** Nombre de barres longitudinales de la cage. */
  nBarres: number;
  /** Diametre des barres longitudinales (mm). */
  phiBarre: number;
  /** Distance de la surface du pieu a l'axe des barres (m). */
  enrobage: number;
  /** Cadres ou spirale ; null : sans armatures d'effort tranchant. */
  cadres: CadresPieu | null;
}

/** Verification d'un pieu arme. Valeurs : kN·m et kN par pieu. */
export interface ResultatPieuArme {
  /** Moment de calcul par pieu (kN·m) : max |M| de l'enveloppe × entraxe. */
  MEd: number;
  /** Moment resistant du pieu, sous N = 0 (kN·m) ; NaN si non converge. */
  MRd: number;
  /** Section d'armature longitudinale du pieu (mm²). */
  As: number;
  tauxM: number;
  /** Effort tranchant de calcul par pieu (kN) : max |V| de l'enveloppe × entraxe. */
  VEd: number;
  /** Resistance au tranchant du pieu (kN) : V_Rd,s avec cadres, V_Rd,c sans. */
  VRd: number;
  /** Resistance sans armatures d'effort tranchant (kN), pour la note. */
  VRdc: number;
  /** true quand VRd vient des cadres (6.2.3). */
  avecCadres: boolean;
  tauxV: number;
  tauxMax: number;
  conforme: boolean;
}

/** Facteur d'unite : beton-ec2 travaille en mm, la saisie en m. */
const MM_PAR_M = 1000;
/** Module d'elasticite de l'acier d'armature (MPa), EN 1992-1-1, 3.2.7(6) : 200 GPa. */
const MODULE_ACIER_MPA = 200000;

/** Verifie les donnees du pieu ; leve une Error nommant la grandeur et son unite. */
export function controlerPieuArme(p: PieuArme): void {
  const strictPositif = (v: number, message: string): void => {
    if (!Number.isFinite(v) || !(v > 0)) throw new Error(message);
  };
  strictPositif(p.diametre, 'Le diamètre du pieu doit être strictement positif (m).');
  strictPositif(p.entraxe, 'L’entraxe des pieux armés doit être strictement positif (m).');
  strictPositif(p.fck, 'Le fck du béton doit être strictement positif (MPa).');
  strictPositif(p.fyk, 'Le fyk de l’acier doit être strictement positif (MPa).');
  if (!Number.isInteger(p.nBarres) || p.nBarres < 4) throw new Error('La cage doit comporter au moins 4 barres (nombre entier).');
  strictPositif(p.phiBarre, 'Le diamètre des barres doit être strictement positif (mm).');
  strictPositif(p.enrobage, 'L’enrobage à l’axe des barres doit être strictement positif (m).');
  if (p.enrobage >= p.diametre / 2) throw new Error('L’enrobage à l’axe des barres doit rester inférieur au rayon du pieu : la cage sortirait du pieu (m).');
  if (p.cadres !== null) {
    strictPositif(p.cadres.phi, 'Le diamètre des cadres doit être strictement positif (mm).');
    strictPositif(p.cadres.pas, 'Le pas des cadres doit être strictement positif (m).');
  }
}

/** Cage de barres du pieu (beton-ec2, circularRebarCage), en mm ; rotation d'un demi-pas. */
function cagePieu(p: PieuArme, profil: NormProfile) {
  return circularRebarCage({
    diameter: p.diametre * MM_PAR_M,
    // Le parametre cover de beton-ec2 va jusqu'au bord de la barre : on retire son demi-diametre.
    cover: p.enrobage * MM_PAR_M - p.phiBarre / 2,
    barDiameter: p.phiBarre,
    count: p.nBarres,
    steel: createSteel(p.fyk, MODULE_ACIER_MPA, profil),
    rotationOffset: Math.PI / p.nBarres,
  });
}

/** Moment resistant du pieu sous N = 0 (beton-ec2, verifyUniaxial, 6.1). NaN si non converge. */
function momentResistant(p: PieuArme, profil: NormProfile): number {
  const section = circularSection({ diameter: p.diametre * MM_PAR_M, concrete: createConcrete(p.fck, profil), rebars: cagePieu(p, profil) });
  const u = verifyUniaxial(section, { N: 0, M: 0 }, profil);
  return u.converged ? u.M_Rd : NaN;
}

/** Taux E/R : 0 sans effort, infini si la resistance n'est pas calculable. */
const taux = (effort: number, resistance: number): number => {
  if (effort === 0) return 0;
  return resistance > 0 ? effort / resistance : Infinity;
};

/**
 * Verification du pieu secant arme sous l'enveloppe ELU de la paroi. Le noyau constate, il ne
 * dimensionne pas.
 */
export function verifierPieuArme(r: ResultatParoi, p: PieuArme): ResultatPieuArme {
  controlerPieuArme(p);
  const profil = ec2Recommended();

  let mMax = 0;
  let vMax = 0;
  for (const c of r.combinaisons) {
    for (const m of c.courbes.M) mMax = Math.max(mMax, Math.abs(m));
    for (const v of c.courbes.V) vMax = Math.max(vMax, Math.abs(v));
  }
  const MEd = mMax * p.entraxe;
  const VEd = vMax * p.entraxe;

  const MRd = momentResistant(p, profil);
  const As = p.nBarres * Math.PI * (p.phiBarre / 2) ** 2;

  // Tranchant : section equivalente carree de cote D (b_w = D), cage reportee (voir l'en-tete).
  const D = p.diametre * MM_PAR_M;
  const rect = rectangularSection({
    width: D,
    height: D,
    concrete: createConcrete(p.fck, profil),
    rebars: cagePieu(p, profil).map((b) => ({ depthFromTop: D / 2 + b.z, area: b.area, steel: b.steel })),
  });
  const VRdc = shearWithoutLinks(rect, 0, profil).VRdc;
  // Cadres : un cadre ferme donne deux brins traversant l'ame ; pas en m, A_sw en mm².
  const VRd = p.cadres === null
    ? VRdc
    : shearWithLinks(rect, { Asw: 2 * Math.PI * (p.cadres.phi ** 2) / 4, s: p.cadres.pas * MM_PAR_M, fywk: p.fyk }, profil).VRd;

  const tauxM = taux(MEd, MRd);
  const tauxV = taux(VEd, VRd);
  const tauxMax = Math.max(tauxM, tauxV);
  return { MEd, MRd, As, tauxM, VEd, VRd, VRdc, avecCadres: p.cadres !== null, tauxV, tauxMax, conforme: tauxMax <= 1 };
}
