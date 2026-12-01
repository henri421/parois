/**
 * Description du calcul pour le classeur Excel commun (fiche 11.3, T5/T6, mode Valeurs) : la fiche,
 * les efforts et les coefficients du noyau sont ecrits en VALEURS FIGEES (resultats d'une methode
 * d'equilibre limite et de lignes elastiques que les formules ne refont pas) ; les verifications
 * sont des formules qui renvoient a des noms. Les calculs fermes en aval (efforts des profiles de
 * berlinoise, surpression hydraulique, resistance de fond de fouille, equilibre vertical,
 * enveloppe des mobilisations) sont ecrits en formules. La mise en page est celle d'aedificium-ui
 * (`classeurDeCalcul`) ; ce module ne fournit que des donnees. Les libelles sont en francais, l'app
 * les traduit. Contenu et ordre : ceux de la note de calcul de l'app (`noteDuCalcul`).
 *
 * Import de TYPES et de `jeuxParoi` : le noyau reste sans dependance a l'interface.
 * Unites : kN, m, kPa.
 */

import type { CartoucheXlsx, ClasseurCalcul, GroupeXlsx, LigneCalculXlsx, LigneDonneeXlsx, VerificationXlsx } from 'aedificium-ui';
import type { DonneesAcier, ElementAcier } from './acier';
import type { PanneauBeton, ResultatPanneau } from './beton';
import type { PieuArme, ResultatPieuArme } from './pieux-secants';
import type { DonneesPalplanche, ResultatPalplancheParoi } from './palplanches';
import type { BlindageBeton, ResultatBlindage } from './blindage';
import type { ResultatFond } from './fond';
import type { FacteurGlobal } from './global';
import type { GeometrieKranz, ResultatKranz } from './kranz';
import { jeuxParoi, type Charge, type DonneesParoi, type ResultatParoi } from './parois';
import type { ResultatPhases } from './phases';
import { combinaisonsParoi, type ResultatStabiliteParoi } from './stabilite';

/** Un calcul : la configuration finale, ou une phase de terrassement. */
export interface CasClasseur {
  /** Vide sans phasage ; « Phase k » avec. */
  nom: string;
  d: DonneesParoi;
  r: ResultatParoi;
  fond: ResultatFond;
  acier: ElementAcier[];
}

export interface EntreesClasseur {
  /** Un seul cas sans phasage ; un cas par phase avec, la phase finale en dernier. */
  cas: CasClasseur[];
  /** Acier saisi (entraxe des profiles de berlinoise). */
  donneesAcier: DonneesAcier;
  /** Calcul phase complet ; null sans phasage. */
  phasage: ResultatPhases | null;
  /** Coefficient global (methode classique) du calcul final ; null si desactive. */
  global: FacteurGlobal | null;
  /** Kranz du calcul final, et geometrie saisie de chaque appui (ordre de `d.appuis`, null : sans geometrie). */
  kranz: ResultatKranz[];
  geometriesKranz: (GeometrieKranz | null)[];
  /** Stabilite generale du calcul final ; null si non demandee. */
  stabilite: ResultatStabiliteParoi[] | null;
  /** Paroi moulee (etape 16) : donnees du panneau et resultat au calcul final ; null sinon. Absent : null. */
  panneau?: { donnees: PanneauBeton; resultat: ResultatPanneau } | null;
  /** Pieux secants armes (etape 16, T-P2) : donnees et resultat au calcul final ; null sinon. Absent : null. */
  pieu?: { donnees: PieuArme; resultat: ResultatPieuArme } | null;
  /** Palplanches (etape 16, T-P3b) : caracteristiques saisies et resultat au calcul final ; null sinon. Absent : null. */
  palplanche?: { donnees: DonneesPalplanche; resultat: ResultatPalplancheParoi } | null;
  /** Blindage en beton projete de la berlinoise (etape 16, T-P4) : donnees et resultat au calcul final ; null sinon. Absent : null. */
  blindage?: { donnees: BlindageBeton; resultat: ResultatBlindage } | null;
}

/** Plus petit nombre de decimales (0 a 3) qui ecrit la valeur sans la deformer. */
function decimalesDe(v: number): number {
  for (let d = 0; d < 3; d++) if (Math.abs(Number(v.toFixed(d)) - v) < 1e-9) return d;
  return 3;
}

const donnee = (grandeur: string, symbole: string, valeur: number, unite: string, nom?: string, source?: string, decimales?: number): LigneDonneeXlsx => ({
  grandeur, symbole, nom, valeur, unite, decimales: decimales ?? decimalesDe(valeur), source,
});
const texte = (grandeur: string, valeur: string, source?: string): LigneDonneeXlsx => ({ grandeur, symbole: '', valeur, unite: '', source });
const fige = (grandeur: string, symbole: string, nom: string, valeur: number, unite: string, clause?: string): LigneCalculXlsx => ({
  grandeur, symbole, nom, valeur, unite, clause,
});
const forme = (grandeur: string, symbole: string, nom: string, formule: string, valeur: number, unite: string, clause?: string): LigneCalculXlsx => ({
  grandeur, symbole, nom, formule, valeur, unite, clause,
});

/** Lignes de calcul dont la valeur est finie (une valeur non calculable n'a pas de cellule). */
const lignes = (...l: Array<LigneCalculXlsx | null>): LigneCalculXlsx[] => l.filter((x): x is LigneCalculXlsx => x !== null && Number.isFinite(x.valeur));
const sans = (v: number | null, f: (x: number) => LigneCalculXlsx): LigneCalculXlsx | null => (v === null || !Number.isFinite(v) ? null : f(v));

/** Nom de combinaison (« (a) », « DA1-1 ») en suffixe de nom Excel. */
const suffixe = (nom: string): string => nom.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

/** Nom francais d'une combinaison, comme `nomCombinaison` de l'app. */
function nomCombinaison(nom: string): string {
  if (nom === '(a)') return '(a) VC4 + M1, effets × γ_E';
  if (nom === '(b)') return '(b) VC3 + M2';
  if (nom === '(d)') return '(d) VC1, résistance γ_Re';
  return nom;
}

/** Clauses des verifications, comme `clauses` de l'app (un test les compare). */
function clauses(g: 1 | 2) {
  return g === 2
    ? { rotation: 'EN 1997-3:2025, 7.6.3 et D.8', hyd: 'EN 1997-1:2024, 8.1.4.2', fond: '7.6.6, D.24', vertical: '7.6.4, D.12' }
    : { rotation: 'EN 1997-1:2004, 9.7.4', hyd: 'EN 1997-1:2004, 2.4.7.5', fond: '7.6.6, D.24', vertical: 'EN 1997-1:2004, 9.7.5' };
}

const CLAUSE_ACIER = 'EN 1993-1-1, 6.2 ; 6.3';

/** Nom francais d'un element d'acier, comme `titreAcier` de l'app. */
const titreAcier = (e: ElementAcier): string => (e.type === 'paroi' ? 'Profilés de berlinoise' : e.type === 'buton' ? `Buton ${e.nom}` : `Lierne ${e.nom}`);

/** Source abregee a sa clause (derniere partie) : la colonne Source est etroite. */
const court = (s: string): string => {
  const p = s.split(', ');
  return p[p.length - 1];
};

const FORMES: Record<string, string> = {
  aucune: 'aucune', rectangle: 'rectangle', 'triangle-haut': 'triangle, maximum en haut', 'triangle-milieu': 'triangle, maximum à mi-hauteur',
  'triangle-bas': 'triangle, maximum en bas', trapeze: 'trapèze', polygone: 'polygone libre',
};

function groupeCharge(c: Charge, i: number): GroupeXlsx<LigneDonneeXlsx> {
  const nature = texte('Nature', c.nature);
  const titre = `Charge ${i + 1}`;
  if (c.type === 'repartie') return { titre, lignes: [texte('Type', 'Répartie'), nature, donnee('Intensité', 'q', c.q, 'kPa')] };
  if (c.type === 'bande') {
    const modele = c.modele === 'coin' ? 'coin de poussée' : c.rigide ? 'Boussinesq doublée' : 'Boussinesq';
    return { titre, lignes: [texte('Type', 'Bande'), nature, donnee('Intensité', 'q', c.q, 'kPa'), donnee('Distance au parement', 'a', c.a, 'm'),
      donnee('Largeur de la bande', 'b', c.b, 'm'), texte('Modèle', modele)] };
  }
  if (c.type === 'force') return { titre, lignes: [texte('Type', 'Force'), nature, donnee('Effort horizontal', 'H', c.H, 'kN/m'), donnee('Profondeur', 'z', c.z, 'm')] };
  if (c.type === 'moment') return { titre, lignes: [texte('Type', 'Moment'), nature, donnee('Moment', 'M', c.M, 'kN·m/m'), donnee('Profondeur', 'z', c.z, 'm')] };
  return { titre, lignes: [texte('Type', 'Pression imposée'), nature, donnee('Pression en haut', 'p_1', c.p1, 'kPa'), donnee('Pression en bas', 'p_2', c.p2, 'kPa'),
    donnee('Profondeur du haut', 'z_1', c.z1, 'm'), donnee('Profondeur du bas', 'z_2', c.z2, 'm')] };
}

function donneesDuClasseur(e: EntreesClasseur): GroupeXlsx<LigneDonneeXlsx>[] {
  const finale = e.cas[e.cas.length - 1];
  const d = finale.d;
  const f = d.redistribution.forme;
  const g: GroupeXlsx<LigneDonneeXlsx>[] = [
    {
      titre: 'Paroi',
      lignes: [
        donnee('Hauteur retenue', 'H', d.H, 'm'), donnee('Longueur de la paroi', 'L', d.L, 'm'),
        ...((d.teteLibre ?? 0) > 0 ? [donnee('Tête au-dessus du terrain', 'a_t', d.teteLibre as number, 'm')] : []),
        donnee('Rigidité en flexion', 'EI', d.EI, 'kN·m²/m'), donnee('Rigidité axiale', 'EA', d.EA, 'kN/m'),
      ],
    },
    ...d.couches.map((c, i): GroupeXlsx<LigneDonneeXlsx> => ({
      titre: `Couche ${i + 1} : ${c.nom}`,
      lignes: [
        donnee('Épaisseur', 'h', c.h, 'm'), donnee('Poids volumique', 'γ', c.gamma, 'kN/m³'), donnee('Poids volumique saturé', 'γ_sat', c.gammaSat, 'kN/m³'),
        donnee('Angle de frottement', 'φ', c.phi, '°'), donnee('Cohésion', 'c', c.c, 'kPa'),
        donnee('k_tan δ actif', 'k_δa', c.kDeltaA, '-', undefined, undefined, 3), donnee('k_tan δ passif', 'k_δp', c.kDeltaP, '-', undefined, undefined, 3),
        ...(c.KaImpose === null ? [] : [donnee('K_a imposé', 'K_a', c.KaImpose, '-', undefined, undefined, 3)]),
        ...(c.KpImpose === null ? [] : [donnee('K_p imposé', 'K_p', c.KpImpose, '-', undefined, undefined, 3)]),
      ],
    })),
    {
      titre: 'Choix de calcul',
      lignes: [
        donnee('Degré d’encastrement du pied', 'g', d.degreEncastrement * 100, '%'), donnee('Part de K_0 côté terre', 'm', d.partK0, '-', undefined, undefined, 2),
        texte('Redistribution', FORMES[f] ?? f),
      ],
    },
    {
      titre: 'Eau',
      lignes: [
        donnee('Nappe côté terre', 'z_w,a', d.eau.zTerre, 'm'), donnee('Nappe côté fouille', 'z_w,p', d.eau.zFouille, 'm'),
        texte('Écoulement autour du pied', d.eau.ecoulement ? 'oui' : 'non'),
      ],
    },
    ...d.charges.map(groupeCharge),
    ...d.appuis.map((a, i): GroupeXlsx<LigneDonneeXlsx> => ({
      titre: `Appui ${a.nom}`,
      lignes: [
        texte('Type', a.type === 'tirant' ? 'tirant' : 'buton'), donnee('Niveau', 'z', a.z, 'm'), donnee('Inclinaison sous l’horizontale', 'θ', a.inclinaison, '°'),
        donnee('Entraxe', 'a', a.entraxe, 'm', `e_app_${i + 1}`),
        ...(a.EA === null ? [texte('Raideur', 'rigide')] : [donnee('Raideur axiale', 'EA', a.EA, 'kN'), donnee('Longueur de l’appui', 'l', a.longueur ?? 0, 'm')]),
        ...(a.effortImpose === null ? [] : [donnee('Effort imposé', 'F', a.effortImpose, 'kN')]),
        ...(a.lierne === null ? [] : [texte('Lierne', a.lierne === 'continue' ? 'continue' : 'sur deux appuis')]),
      ],
    })),
  ];
  if (e.panneau) {
    const p = e.panneau.donnees;
    g.push({
      titre: 'Paroi moulée',
      lignes: [
        texte('Type de paroi', 'Paroi moulée'),
        donnee('Épaisseur du panneau', 'h', p.epaisseur, 'm'), donnee('Résistance du béton', 'f_ck', p.fck, 'MPa'),
        donnee('Limite d’élasticité de l’acier', 'f_yk', p.fyk, 'MPa'),
        donnee('Enrobage côté terre', 'a_terre', p.aTerre, 'm'), donnee('Enrobage côté fouille', 'a_fouille', p.aFouille, 'm'),
        donnee('Armatures côté terre', 'A_s,terre', p.AsTerre, 'mm²/m'), donnee('Armatures côté fouille', 'A_s,fouille', p.AsFouille, 'mm²/m'),
      ],
    });
  }
  if (e.blindage) {
    const b = e.blindage.donnees;
    g.push({
      titre: 'Blindage en béton projeté',
      lignes: [
        texte('Type de blindage', 'Béton projeté, une nappe côté fouille'),
        donnee('Épaisseur du blindage', 'h', b.epaisseur, 'm'), donnee('Résistance du béton projeté', 'f_ck', b.fck, 'MPa'),
        donnee('Limite d’élasticité du treillis', 'f_yk', b.fyk, 'MPa'), donnee('Armatures du treillis', 'A_s', b.As, 'mm²/m'),
        donnee('Enrobage à l’axe, côté fouille', 'a', b.enrobage, 'm'), donnee('Coefficient de voûte', 'η', b.eta, '-'),
      ],
    });
  }
  if (e.pieu) {
    const p = e.pieu.donnees;
    g.push({
      titre: 'Pieux sécants armés',
      lignes: [
        texte('Type de paroi', 'Pieux sécants armés'),
        donnee('Diamètre du pieu', 'D', p.diametre, 'm'), donnee('Entraxe des pieux armés', 'e_a', p.entraxe, 'm'),
        donnee('Résistance du béton', 'f_ck', p.fck, 'MPa'), donnee('Limite d’élasticité de l’acier', 'f_yk', p.fyk, 'MPa'),
        donnee('Nombre de barres', 'n', p.nBarres, '-', undefined, undefined, 0), donnee('Diamètre des barres', 'φ', p.phiBarre, 'mm'),
        donnee('Enrobage à l’axe des barres', 'c', p.enrobage, 'm'),
        ...(p.cadres === null ? [texte('Cadres', 'aucun')] : [donnee('Diamètre des cadres', 'φ_w', p.cadres.phi, 'mm'), donnee('Pas des cadres', 's', p.cadres.pas, 'm')]),
      ],
    });
  }
  if (e.palplanche) {
    const p = e.palplanche.donnees;
    g.push({
      titre: 'Palplanches',
      lignes: [
        texte('Type de paroi', 'Palplanches'),
        texte('Nom de la palplanche', p.nom), texte('Forme', p.forme),
        donnee('Module élastique', 'W_el', p.W_el, 'cm³/m'), donnee('Module plastique', 'W_pl', p.W_pl, 'cm³/m'),
        donnee('Aire de cisaillement', 'A_v', p.A_v, 'cm²/m'), donnee('Classe de la section', 'classe', p.classe, '-', undefined, undefined, 0),
        donnee('Limite d’élasticité', 'f_y', p.fy, 'MPa'),
        ...(p.beta_B === undefined ? [] : [donnee('Réduction des serrures', 'β_B', p.beta_B, '-')]),
      ],
    });
  }
  const fouille = d.fouille;
  const dimensions = [
    ...(fouille?.B != null ? [donnee('Largeur de la fouille', 'B', fouille.B, 'm')] : []),
    ...(fouille?.longueur != null ? [donnee('Longueur de la fouille', 'l_f', fouille.longueur, 'm')] : []),
    ...((d.poidsParoi ?? 0) > 0 ? [donnee('Poids de la paroi', 'G', d.poidsParoi ?? 0, 'kN/m')] : []),
  ];
  if (dimensions.length > 0) g.push({ titre: 'Fond de fouille et équilibre vertical', lignes: dimensions });
  e.geometriesKranz.forEach((k, i) => {
    if (k === null || d.appuis[i]?.type !== 'tirant') return;
    g.push({ titre: `Kranz, appui ${d.appuis[i].nom}`, lignes: [donnee('Longueur libre', 'l_libre', k.libre, 'm'), donnee('Longueur scellée', 'l_scel', k.scellement, 'm')] });
  });
  if (e.global !== null) g.push({ titre: 'Méthode classique', lignes: [donnee('Coefficient global requis', 'F_min', e.global.Fmin, '-', 'F_min', undefined, 2)] });
  if (e.donneesAcier.paroi !== null) {
    g.push({ titre: 'Acier', lignes: [donnee('Entraxe des profilés de berlinoise', 'a_p', e.donneesAcier.paroi.entraxe, 'm', 'e_prof')] });
  }
  if (e.phasage !== null) {
    for (const p of e.phasage.phases) {
      g.push({
        titre: p.phase.nom,
        lignes: [
          donnee('Fond de fouille', 'H', p.phase.H, 'm'),
          texte('Appuis en place', p.phase.appuis.length === 0 ? 'aucun (console)' : p.phase.appuis.join(', ')),
          donnee('Nappe côté fouille', 'z_w,p', p.phase.zEau, 'm'),
        ],
      });
    }
  }
  for (const x of finale.r.combinaisons) {
    g.push({
      titre: `Coefficients, ${nomCombinaison(x.nom)}`,
      lignes: x.coefficients.map((k) => donnee('Coefficient', k.nom, k.valeur, '-', undefined, court(k.source), 3)),
    });
  }
  return g;
}

interface Calcule {
  groupes: GroupeXlsx<LigneCalculXlsx>[];
  verifications: VerificationXlsx[];
}

/** Calculs et verifications d'un cas (la configuration finale ou une phase). */
function calculDuCas(c: CasClasseur, k: number, phase: boolean): Calcule {
  const pre = phase ? `p${k + 1}_` : '';
  const lab = phase ? `${c.nom} · ` : '';
  const cl = clauses(c.r.generation);
  const groupes: GroupeXlsx<LigneCalculXlsx>[] = [];
  const verifications: VerificationXlsx[] = [];
  const combis = c.r.combinaisons.map((x) => ({ x, s: suffixe(x.nom) }));

  // Efforts et mobilisation, par combinaison (valeurs du noyau).
  for (const { x, s } of combis) {
    groupes.push({
      titre: `${lab}Efforts, ${nomCombinaison(x.nom)}`,
      lignes: lignes(
        fige('Part de butée mobilisée', 'taux', `${pre}mob_${s}`, x.mobilisation, '-', cl.rotation),
        sans(x.ficheMinimale, (v) => fige('Fiche minimale', 'd_min', `${pre}dmin_${s}`, v, 'm')),
        x.aLongueurSaisie === null ? null : fige('Longueur de calcul des efforts (H + fiche minimale)', 'L_c', `${pre}Lc_${s}`, x.longueurCalcul, 'm'),
        fige('Moment maximal', 'M_max', `${pre}Mmax_${s}`, x.Mmax, 'kN·m/m'),
        fige('Effort tranchant maximal', 'V_max', `${pre}Vmax_${s}`, x.Vmax, 'kN/m'),
        fige('Effort normal maximal', 'N_max', `${pre}Nmax_${s}`, x.Nmax, 'kN/m'),
        x.aLongueurSaisie === null ? null : fige('Moment maximal à la longueur saisie, pour information', 'M_max,L', `${pre}MmaxL_${s}`, x.aLongueurSaisie.Mmax, 'kN·m/m'),
        ...x.appuis.flatMap((a, i) => [
          fige(`Réaction horizontale ${a.nom}`, `R_h,${a.nom}`, `${pre}Rh_${i + 1}_${s}`, a.Rh, 'kN/m'),
          fige(`Effort axial par appui ${a.nom}`, `T_${a.nom}`, `${pre}Tax_${i + 1}_${s}`, a.axial, 'kN'),
          c.d.appuis[i].lierne === null ? null : fige(`Moment de la lierne ${a.nom}`, `M_${a.nom}`, `${pre}Ml_${i + 1}_${s}`, a.Mlierne, 'kN·m'),
        ]),
      ),
    });
  }
  const mobs = combis.map(({ s }) => `${pre}mob_${s}`);
  groupes.push({
    titre: `${lab}Synthèse`,
    lignes: lignes(
      forme('Part de butée mobilisée, combinaison gouvernante', 'taux', `${pre}mob_gouv`, mobs.length === 1 ? mobs[0] : `MAX(${mobs.join(',')})`, c.r.gouvernant.mobilisation, '-'),
      fige('Moment de calcul, enveloppe', 'M_d', `${pre}Md`, c.r.Md, 'kN·m/m'),
      fige('Effort tranchant de calcul, enveloppe', 'V_d', `${pre}Vd`, c.r.Vd, 'kN/m'),
      c.r.longueurSaisie === null ? null : fige('Moment à la longueur saisie, pour information', 'M_d,L', `${pre}MdL`, c.r.longueurSaisie.Md, 'kN·m/m'),
      fige('Déplacement maximal, indicatif', 'w_max', `${pre}wmax`, c.r.service.wMax, 'mm'),
    ),
  });

  // Acier : efforts du profile de berlinoise en formules (enveloppe x entraxe), le reste du noyau.
  const taux: Array<{ e: ElementAcier; nom: string }> = [];
  c.acier.forEach((e, j) => {
    const n = `${pre}ac${j + 1}`;
    const paroi = e.type === 'paroi';
    const nmax = combis.map(({ s }) => `${pre}Nmax_${s}`);
    groupes.push({
      titre: `${lab}${titreAcier(e)}, ${e.profil} ${e.nuance}`,
      lignes: lignes(
        paroi ? forme('Effort normal de calcul', 'N', `${n}_N`, `${nmax.length === 1 ? nmax[0] : `MAX(${nmax.join(',')})`}*e_prof`, e.N, 'kN') : fige('Effort normal de calcul', 'N', `${n}_N`, e.N, 'kN'),
        paroi ? forme('Moment de calcul', 'M', `${n}_M`, `${pre}Md*e_prof`, e.M, 'kN·m') : fige('Moment de calcul', 'M', `${n}_M`, e.M, 'kN·m'),
        paroi ? forme('Effort tranchant de calcul', 'V', `${n}_V`, `${pre}Vd*e_prof`, e.V, 'kN') : fige('Effort tranchant de calcul', 'V', `${n}_V`, e.V, 'kN'),
        fige('Longueur de flambement et de déversement', 'L', `${n}_L`, e.longueur, 'm'),
        sans(e.taux, (v) => fige('Taux de la vérification de l’élément', 'taux', `${n}_taux`, v, '-', CLAUSE_ACIER)),
      ),
    });
    if (e.taux !== null && Number.isFinite(e.taux)) taux.push({ e, nom: `${n}_taux` });
  });

  // Soulevement hydraulique (si ecoulement) : surpression et contrainte du noyau, resistance en formules.
  const hyd = c.fond.hyd;
  // Une resistance nulle ou negative est admise (taux infini, non conforme).
  const hydOk = hyd !== null && Number.isFinite(hyd.Rd) && Number.isFinite(hyd.Ed);
  if (hyd !== null) {
    const g2 = c.r.generation === 2;
    groupes.push({
      titre: `${lab}Soulèvement hydraulique`,
      lignes: lignes(
        fige('Gradient moyen dans la colonne', 'i', `${pre}i_hyd`, hyd.gradient, '-', cl.hyd),
        fige('Surpression au pied côté fouille', 'Δu', `${pre}du_hyd`, hyd.du, 'kPa'),
        fige('Contrainte effective verticale au pied', 'σ′_v0', `${pre}sig_hyd`, hyd.sigma, 'kPa'),
        forme('Action déstabilisatrice', 'E_d', `${pre}Ed_hyd`, g2 ? `${pre}du_hyd` : `1.35*${pre}du_hyd`, hyd.Ed, 'kPa', cl.hyd),
        forme('Résistance', 'R_d', `${pre}Rd_hyd`, g2 ? `0.67*${pre}sig_hyd` : `0.9*${pre}sig_hyd`, hyd.Rd, 'kPa', cl.hyd),
      ),
    });
  }

  // Soulevement du fond en sol fin non draine (par combinaison).
  const basal: Array<{ nom: string; s: string }> = [];
  if (c.fond.fond.applicable) {
    const jeux = jeuxParoi(c.d);
    for (const [i, x] of c.fond.fond.combinaisons.entries()) {
      const s = suffixe(x.combinaison);
      const j = jeux[i];
      if (j === undefined || j.nom !== x.combinaison || !Number.isFinite(x.Rd) || !Number.isFinite(x.Ed)) continue;
      groupes.push({
        titre: `${lab}Soulèvement du fond, ${nomCombinaison(x.combinaison)}`,
        lignes: lignes(
          fige('Coefficient de Bjerrum et Eide', 'N_c', `${pre}Nc_${s}`, x.Nc, '-', cl.fond),
          fige('Cohésion non drainée de calcul', 'c_u,d', `${pre}cu_${s}`, x.cu, 'kPa'),
          fige('Coefficient partiel de résistance', 'γ_Re', `${pre}gRe_${s}`, j.gRe, '-'),
          fige('Action', 'E_d', `${pre}Ed_fond_${s}`, x.Ed, 'kPa', cl.fond),
          forme('Résistance', 'R_d', `${pre}Rd_fond_${s}`, `${pre}Nc_${s}*${pre}cu_${s}/${pre}gRe_${s}`, x.Rd, 'kPa', cl.fond),
        ),
      });
      basal.push({ nom: x.combinaison, s });
    }
  }

  // Equilibre vertical (par combinaison) : composantes du noyau, somme et force nette en formules.
  const verticaux: Array<{ nom: string; s: string; bas: number }> = [];
  for (const v of c.fond.vertical) {
    const s = suffixe(v.combinaison);
    const bas = v.appuisBas + v.pousseeBas + v.poidsParoi;
    groupes.push({
      titre: `${lab}Équilibre vertical, ${nomCombinaison(v.combinaison)}`,
      lignes: lignes(
        fige('Composante verticale de la butée, vers le haut', 'F_haut', `${pre}Fup_${s}`, v.buteeHaut, 'kN/m', cl.vertical),
        fige('Composantes verticales des appuis', 'F_appuis', `${pre}Fapp_${s}`, v.appuisBas, 'kN/m'),
        fige('Composante verticale de la poussée', 'F_poussée', `${pre}Fpou_${s}`, v.pousseeBas, 'kN/m'),
        fige('Poids de la paroi', 'F_paroi', `${pre}Fpar_${s}`, v.poidsParoi, 'kN/m'),
        forme('Forces vers le bas', 'F_bas', `${pre}Fbas_${s}`, `${pre}Fapp_${s}+${pre}Fpou_${s}+${pre}Fpar_${s}`, bas, 'kN/m'),
        forme('Force nette à reprendre en pied', 'F_net', `${pre}Fnet_${s}`, `MAX(0,${pre}Fbas_${s}-${pre}Fup_${s})`, v.netBas, 'kN/m'),
      ),
    });
    if (Number.isFinite(bas) && Number.isFinite(v.buteeHaut)) verticaux.push({ nom: v.combinaison, s, bas });
  }

  // Verifications, dans l'ordre de la note de calcul.
  for (const { x, s } of combis) {
    if (!Number.isFinite(x.mobilisation)) continue;
    verifications.push({
      nom: `${lab}Rotation, ${nomCombinaison(x.nom)}`, sollicitation: `${pre}mob_${s}`, resistance: '1', unite: '-',
      valeurSollicitation: x.mobilisation, valeurResistance: 1, clause: cl.rotation,
    });
  }
  for (const { e, nom } of taux) {
    verifications.push({
      nom: `${lab}${titreAcier(e)}, ${e.profil} ${e.nuance}`, sollicitation: nom, resistance: '1', unite: '-',
      valeurSollicitation: e.taux as number, valeurResistance: 1, clause: CLAUSE_ACIER,
    });
  }
  if (hyd !== null && hydOk) {
    verifications.push({
      nom: `${lab}Soulèvement hydraulique`, sollicitation: `${pre}Ed_hyd`, resistance: `${pre}Rd_hyd`, unite: 'kPa',
      valeurSollicitation: hyd.Ed, valeurResistance: hyd.Rd, clause: cl.hyd,
    });
  }
  if (c.fond.fond.applicable) {
    for (const b of basal) {
      const x = c.fond.fond.combinaisons.find((y) => y.combinaison === b.nom);
      if (x === undefined) continue;
      verifications.push({
        nom: `${lab}Soulèvement du fond · ${nomCombinaison(b.nom)}`, sollicitation: `${pre}Ed_fond_${b.s}`, resistance: `${pre}Rd_fond_${b.s}`, unite: 'kPa',
        valeurSollicitation: x.Ed, valeurResistance: x.Rd, clause: cl.fond,
      });
    }
  }
  for (const b of verticaux) {
    const v = c.fond.vertical.find((y) => y.combinaison === b.nom);
    if (v === undefined) continue;
    verifications.push({
      nom: `${lab}Équilibre vertical · ${nomCombinaison(b.nom)}`, sollicitation: `${pre}Fup_${b.s}`, resistance: `${pre}Fbas_${b.s}`, unite: 'kN/m',
      valeurSollicitation: v.buteeHaut, valeurResistance: b.bas, clause: cl.vertical,
    });
  }
  return { groupes, verifications };
}

/** Enveloppe des phases : longueur requise, reactions maximales, M_d et V_d. */
function enveloppeDesPhases(p: ResultatPhases, nPhases: number): GroupeXlsx<LigneCalculXlsx> {
  const mobs = Array.from({ length: nPhases }, (_, k) => `p${k + 1}_mob_gouv`);
  return {
    titre: 'Enveloppe des phases',
    lignes: lignes(
      sans(p.longueurRequise.valeur, (v) => fige('Longueur requise (fond + fiche minimale)', 'L_req', 'env_Lreq', v, 'm')),
      ...p.appuis.flatMap((a, i) => [
        fige(`Réaction maximale ${a.nom}`, `R_h,max ${a.nom}`, `env_Rh_${i + 1}`, a.Rh, 'kN/m'),
        fige(`Effort axial par appui, réaction maximale ${a.nom}`, `T_${a.nom}`, `env_Tax_${i + 1}`, a.axial, 'kN'),
      ]),
      fige('Moment maximal des phases', 'M_d', 'env_Md', p.Md, 'kN·m/m'),
      fige('Effort tranchant maximal des phases', 'V_d', 'env_Vd', p.Vd, 'kN/m'),
      forme('Part de butée mobilisée, phase déterminante', 'taux', 'env_mob', mobs.length === 1 ? mobs[0] : `MAX(${mobs.join(',')})`, p.determinante.mobilisation, '-'),
    ),
  };
}

const CLAUSE_GLOBAL = 'F ≥ Fmin';
const CLAUSE_KRANZ = 'EAU R 10';
const CLAUSE_STABILITE = 'Bishop, cercle sous le pied';

/** Indices des points gardes : le premier de chaque pas de profondeur (0,5 m), comme le tableau de la note. */
function stations(z: readonly number[], pas = 0.5): number[] {
  const idx: number[] = [];
  let suivant = 0;
  for (let i = 0; i < z.length; i += 1) {
    if (z[i] + 1e-6 < suivant) continue;
    idx.push(i);
    suivant = Math.floor(z[i] / pas + 1e-6) * pas + pas;
  }
  return idx;
}

/** Profondeur ecrite dans le libelle d'une ligne de diagramme (virgule francaise, point en anglais par `phrase`). */
const libelleZ = (z: number): string => `z = ${z.toFixed(2).replace('.', ',')} m`;

/** Diagrammes q, V, M, N de la combinaison gouvernante et deplacement w, en valeurs figees tous les 0,5 m. */
function diagrammes(r: ResultatParoi): GroupeXlsx<LigneCalculXlsx>[] {
  const x = r.combinaisons.find((k) => k.nom === r.gouvernant.combinaison) ?? r.combinaisons[0];
  const idx = stations(x.courbes.z);
  const comb = nomCombinaison(x.nom);
  const serie = (titre: string, symbole: string, prefixe: string, unite: string, z: readonly number[], v: readonly number[], index: number[]): GroupeXlsx<LigneCalculXlsx> => ({
    titre,
    lignes: lignes(...index.map((i, k) => fige(libelleZ(z[i]), symbole, `${prefixe}_${k + 1}`, v[i], unite))),
  });
  const w = r.service;
  return [
    serie(`Diagramme q, ${comb}`, 'q', 'dg_q', 'kN/m', x.courbes.z, x.courbes.q, idx),
    serie(`Diagramme V, ${comb}`, 'V', 'dg_V', 'kN/m', x.courbes.z, x.courbes.V, idx),
    serie(`Diagramme M, ${comb}`, 'M', 'dg_M', 'kN·m/m', x.courbes.z, x.courbes.M, idx),
    serie(`Diagramme N, ${comb}`, 'N', 'dg_N', 'kN/m', x.courbes.z, x.courbes.N, idx),
    serie('Déplacement w, caractéristique', 'w', 'dg_w', 'mm', w.z, w.w, stations(w.z)),
  ];
}

/**
 * Kranz de chaque tirant et de chaque combinaison : resultats de la recherche du bloc en valeurs
 * figees, effort de calcul et resistance en formules. Sans verification quand la force d'ancrage
 * possible n'est pas un nombre fini (bloc qui tient sans tirant, ou sans solution).
 */
function kranzDuClasseur(e: EntreesClasseur, finale: CasClasseur, pre: string): Calcule {
  const groupes: GroupeXlsx<LigneCalculXlsx>[] = [];
  const verifications: VerificationXlsx[] = [];
  for (const k of e.kranz) {
    const ia = finale.d.appuis.findIndex((a) => a.nom === k.appui);
    if (ia < 0) continue;
    const s = suffixe(k.combinaison);
    const n = `kr_${ia + 1}_${s}`;
    const fini = Number.isFinite(k.Aposs) && Number.isFinite(k.Ed) && Number.isFinite(k.gRe);
    groupes.push({
      titre: `Kranz, ${k.appui}, ${nomCombinaison(k.combinaison)}`,
      lignes: lignes(
        fige('Pied théorique de la paroi', 'z_F', `${n}_zF`, k.zF, 'm', CLAUSE_KRANZ),
        fige('Inclinaison de la ligne profonde', 'θ', `${n}_theta`, k.theta, '°'),
        fige('Poids du bloc d’ancrage', 'W', `${n}_W`, k.W, 'kN/m'),
        fige('Poussée active sur la paroi', 'E_ah', `${n}_Eah`, k.Eah, 'kN/m'),
        fige('Poussée active sur l’écran fictif', 'E_1h', `${n}_E1h`, k.E1h, 'kN/m'),
        fige('Réaction sur la ligne profonde', 'Q', `${n}_Q`, k.Q, 'kN/m'),
        fige('Force d’ancrage possible', 'A_poss', `${n}_Aposs`, k.Aposs, 'kN/m'),
        fini ? fige('Coefficient partiel de résistance', 'γ_Re', `${n}_gRe`, k.gRe, '-') : null,
        fini ? forme('Effort de calcul du tirant', 'E_d', `${n}_Ed`, `MAX(0,${pre}Tax_${ia + 1}_${s}/e_app_${ia + 1})`, k.Ed, 'kN/m', CLAUSE_KRANZ) : null,
        fini ? forme('Résistance de calcul', 'R_d', `${n}_Rd`, `${n}_Aposs/${n}_gRe`, k.Rd, 'kN/m', CLAUSE_KRANZ) : null,
      ),
    });
    if (fini) {
      verifications.push({
        nom: `Kranz · ${k.appui} · ${nomCombinaison(k.combinaison)}`, sollicitation: `${n}_Ed`, resistance: `${n}_Rd`, unite: 'kN/m',
        valeurSollicitation: k.Ed, valeurResistance: k.Rd, clause: CLAUSE_KRANZ,
      });
    }
  }
  return { groupes, verifications };
}

/** Stabilite generale : cercle et coefficient F de la recherche en valeurs figees, rapport en verification. */
function stabiliteDuClasseur(e: EntreesClasseur, finale: CasClasseur): Calcule {
  const groupes: GroupeXlsx<LigneCalculXlsx>[] = [];
  const verifications: VerificationXlsx[] = [];
  const combis = combinaisonsParoi(finale.d);
  for (const x of e.stabilite ?? []) {
    const s = suffixe(x.nom);
    const n = `st_${s}`;
    const gRe = combis.find((c) => c.nom === x.nom)?.gRe.valeur ?? x.taux * x.F;
    groupes.push({
      titre: `Stabilité générale, ${nomCombinaison(x.nom)}`,
      lignes: lignes(
        fige('Abscisse du centre du cercle', 'x_c', `${n}_xc`, x.cercle.xc, 'm'),
        fige('Ordonnée du centre du cercle', 'y_c', `${n}_yc`, x.cercle.yc, 'm'),
        fige('Rayon du cercle', 'R', `${n}_R`, x.cercle.R, 'm'),
        fige('Coefficient de sécurité du cercle', 'F', `${n}_F`, x.F, '-', CLAUSE_STABILITE),
        fige('Coefficient partiel de résistance', 'γ_Re', `${n}_gRe`, gRe, '-'),
      ),
    });
    verifications.push({
      nom: `Stabilité générale · ${nomCombinaison(x.nom)}`, sollicitation: `${n}_gRe`, resistance: `${n}_F`, unite: '-',
      valeurSollicitation: gRe, valeurResistance: x.F, clause: CLAUSE_STABILITE,
    });
  }
  return { groupes, verifications };
}

/**
 * Le classeur du calcul : donnees (fiche, couches, charges, appuis, coefficients), calcul (efforts du
 * noyau en valeurs figees, calculs fermes en formules) et verifications (formules).
 */
export function classeurParois(e: EntreesClasseur, cartouche: CartoucheXlsx): ClasseurCalcul {
  if (e.cas.length === 0) throw new Error('Classeur : aucun calcul à décrire.');
  const phase = e.phasage !== null;
  const calcules = e.cas.map((c, k) => calculDuCas(c, k, phase));
  const finale = e.cas[e.cas.length - 1];
  const pre = phase ? `p${e.cas.length}_` : '';
  const calcul = calcules.flatMap((x) => x.groupes);
  if (e.phasage !== null) calcul.push(enveloppeDesPhases(e.phasage, e.cas.length));
  calcul.push(...diagrammes(finale.r));
  const verifications = calcules.flatMap((x) => x.verifications);

  if (e.global !== null) {
    calcul.push({
      titre: 'Coefficient global (méthode classique)',
      lignes: [fige('Coefficient global de sécurité', 'F', 'F_glob', e.global.F, '-', CLAUSE_GLOBAL)],
    });
    verifications.push({
      nom: 'Coefficient global (méthode classique)', sollicitation: 'F_min', resistance: 'F_glob', unite: '-',
      valeurSollicitation: e.global.Fmin, valeurResistance: e.global.F, clause: CLAUSE_GLOBAL,
    });
  }
  const kr = kranzDuClasseur(e, finale, pre);
  calcul.push(...kr.groupes);
  verifications.push(...kr.verifications);
  const st = stabiliteDuClasseur(e, finale);
  calcul.push(...st.groupes);
  verifications.push(...st.verifications);
  const structure = structureDuClasseur(e);
  calcul.push(...structure.groupes);
  verifications.push(...structure.verifications);
  return { cartouche, donnees: donneesDuClasseur(e), calcul, verifications };
}

/**
 * Paroi moulee et pieux secants armes (etape 16) : efforts et resistances du noyau en valeurs figees,
 * verifications comparant sollicitation et resistance par leurs noms. Calcul final seulement.
 */
function structureDuClasseur(e: EntreesClasseur): Calcule {
  const groupes: GroupeXlsx<LigneCalculXlsx>[] = [];
  const verifications: VerificationXlsx[] = [];
  if (e.panneau) {
    const v = e.panneau.resultat;
    groupes.push({
      titre: 'Paroi moulée, panneau de 1 m',
      lignes: lignes(
        ...v.flexion.flatMap((f) => [
          fige(`Moment de calcul, face ${f.face} tendue`, 'M_Ed', `pan_MEd_${f.face}`, f.MEd, 'kN·m/m', '6.1'),
          fige(`Moment résistant, face ${f.face} tendue`, 'M_Rd', `pan_MRd_${f.face}`, f.MRd, 'kN·m/m', '6.1'),
        ]),
        fige('Effort tranchant de calcul', 'V_Ed', 'pan_VEd', v.VEd, 'kN/m'),
        fige('Résistance sans armatures d’effort tranchant', 'V_Rd,c', 'pan_VRdc', v.VRdc, 'kN/m', '6.2.2'),
      ),
    });
    for (const f of v.flexion) {
      if (!Number.isFinite(f.MRd)) continue;
      verifications.push({
        nom: `Paroi moulée, flexion, face ${f.face} tendue`, sollicitation: `pan_MEd_${f.face}`, resistance: `pan_MRd_${f.face}`, unite: 'kN·m/m',
        valeurSollicitation: f.MEd, valeurResistance: f.MRd, clause: '6.1',
      });
    }
    verifications.push({
      nom: 'Paroi moulée, tranchant sans armatures', sollicitation: 'pan_VEd', resistance: 'pan_VRdc', unite: 'kN/m',
      valeurSollicitation: v.VEd, valeurResistance: v.VRdc, clause: '6.2.2',
    });
  }
  if (e.blindage) {
    const v = e.blindage.resultat;
    groupes.push({
      titre: 'Blindage en béton projeté, panneau de 1 m',
      lignes: lignes(
        fige('Pression de calcul', 'p_d', 'bli_p', v.pression, 'kPa'),
        fige('Moment de calcul, face fouille tendue', 'M_Ed', 'bli_MEd', v.MEd, 'kN·m/m', '6.1'),
        fige('Moment résistant, face fouille tendue', 'M_Rd', 'bli_MRd', v.MRd, 'kN·m/m', '6.1'),
        fige('Effort tranchant de calcul', 'V_Ed', 'bli_VEd', v.VEd, 'kN/m'),
        fige('Résistance sans armatures d’effort tranchant', 'V_Rd,c', 'bli_VRd', v.VRd, 'kN/m', '6.2.2'),
      ),
    });
    if (Number.isFinite(v.MRd)) {
      verifications.push({
        nom: 'Blindage en béton projeté, flexion, face fouille tendue', sollicitation: 'bli_MEd', resistance: 'bli_MRd', unite: 'kN·m/m',
        valeurSollicitation: v.MEd, valeurResistance: v.MRd, clause: '6.1',
      });
    }
    verifications.push({
      nom: 'Blindage en béton projeté, tranchant sans armatures', sollicitation: 'bli_VEd', resistance: 'bli_VRd', unite: 'kN/m',
      valeurSollicitation: v.VEd, valeurResistance: v.VRd, clause: '6.2.2',
    });
  }
  if (e.pieu) {
    const v = e.pieu.resultat;
    const clauseV = v.avecCadres ? '6.2.3' : '6.2.2';
    groupes.push({
      titre: 'Pieu armé, par pieu',
      lignes: lignes(
        fige('Moment de calcul par pieu', 'M_Ed', 'pie_MEd', v.MEd, 'kN·m', '6.1'),
        fige('Moment résistant du pieu', 'M_Rd', 'pie_MRd', v.MRd, 'kN·m', '6.1'),
        fige('Aire d’armatures longitudinales du pieu', 'A_s', 'pie_As', v.As, 'mm²'),
        fige('Effort tranchant de calcul par pieu', 'V_Ed', 'pie_VEd', v.VEd, 'kN'),
        fige(v.avecCadres ? 'Résistance au tranchant du pieu, avec cadres' : 'Résistance au tranchant du pieu, sans armatures', 'V_Rd', 'pie_VRd', v.VRd, 'kN', clauseV),
      ),
    });
    if (Number.isFinite(v.MRd)) {
      verifications.push({
        nom: 'Pieu armé, flexion', sollicitation: 'pie_MEd', resistance: 'pie_MRd', unite: 'kN·m',
        valeurSollicitation: v.MEd, valeurResistance: v.MRd, clause: '6.1',
      });
    }
    verifications.push({
      nom: 'Pieu armé, tranchant', sollicitation: 'pie_VEd', resistance: 'pie_VRd', unite: 'kN',
      valeurSollicitation: v.VEd, valeurResistance: v.VRd, clause: clauseV,
    });
  }
  if (e.palplanche) {
    const v = e.palplanche.resultat;
    groupes.push({
      titre: 'Palplanche, par mètre de mur',
      lignes: lignes(
        fige('Moment de calcul', 'M_Ed', 'pal_MEd', v.MEd, 'kN·m/m', 'EN 1993-5'),
        fige('Moment résistant plastique ou élastique', 'M_c,Rd', 'pal_McRd', v.McRd, 'kN·m/m', 'EN 1993-5'),
        fige('Moment résistant retenu, avec effort tranchant', 'M_v,Rd', 'pal_MvRd', v.MvRd, 'kN·m/m', 'EN 1993-5'),
        fige('Effort tranchant de calcul', 'V_Ed', 'pal_VEd', v.VEd, 'kN/m', 'EN 1993-5'),
        fige('Résistance plastique au tranchant', 'V_pl,Rd', 'pal_VplRd', v.VplRd, 'kN/m', 'EN 1993-5'),
      ),
    });
    verifications.push({
      nom: 'Palplanche, flexion', sollicitation: 'pal_MEd', resistance: 'pal_MvRd', unite: 'kN·m/m',
      valeurSollicitation: v.MEd, valeurResistance: v.MvRd, clause: 'EN 1993-5',
    });
    verifications.push({
      nom: 'Palplanche, tranchant', sollicitation: 'pal_VEd', resistance: 'pal_VplRd', unite: 'kN/m',
      valeurSollicitation: v.VEd, valeurResistance: v.VplRd, clause: 'EN 1993-5',
    });
  }
  return { groupes, verifications };
}
