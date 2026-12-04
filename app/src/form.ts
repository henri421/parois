/**
 * La saisie, en chaines, et sa conversion en donnees du noyau. PUR : aucun calcul ici, le noyau fait foi.
 * Les champs d'un choix inactif restent en memoire ; basculer ne change aucune valeur saisie.
 */

import { lireNombre, nombreAffiche } from 'aedificium-ui';
import { buteeReLu, profilLu1g } from './annexe';
import {
  verifierParoi,
  type Appui,
  type Charge,
  type Couche,
  type DonneesParoi,
  type FormeRedistribution,
  type Modifications,
  type NormeParoi,
  type ResultatParoi,
} from '../../src/parois';
import type { DonneesAcier } from '../../src/acier';
import { controlerPanneau, type PanneauBeton } from '../../src/beton';
import { controlerBlindage, porteeBlindage, verifierBlindage, type BlindageBeton, type ResultatBlindage } from '../../src/blindage';
import { controlerPieuArme, type PieuArme } from '../../src/pieux-secants';
import { moduleBeton, rigiditePanneau, rigiditePieux, rigiditeProfil, type RigiditeParoi } from '../../src/rigidite';
import { controlerPalplanche, type DonneesPalplanche } from '../../src/palplanches';
import { donneesDePhase, phasesAutomatiques, verifierPhases, type Phase, type ResultatPhases } from '../../src/phases';
import { verifierParoi as calculParoi } from '../../src/parois';
import { facteurGlobal, type FacteurGlobal } from '../../src/global';
import { verifierFond } from '../../src/fond';
import { verifierKranz, type GeometrieKranz, type ResultatKranz } from '../../src/kranz';
import { verifierStabiliteParoi, type ResultatStabiliteParoi } from '../../src/stabilite';
import { phrase, T } from './textes';

/** Nuances d'acier admises ; toute autre valeur retombe sur S235. */
const NUANCES = ['S235', 'S275', 'S355', 'S420', 'S460'] as const;

export interface SaisieCouche {
  nom: string; h: string; gamma: string; gammaSat: string; phi: string; c: string;
  kDeltaA: string; kDeltaP: string; Ka: string; Kp: string;
}

export interface SaisieAppui {
  nom: string; type: string; z: string; inclinaison: string; entraxe: string;
  effort: string; EA: string; longueur: string; lierne: string;
  profilButon: string; profilLierne: string;
  /** Longueur libre et longueur scellee du tirant (m), pour Kranz ; vides : pas de verification. */
  libre: string; scellement: string;
}

export interface SaisieCharge {
  type: string; nature: string; q: string; a: string; b: string; rigide: boolean;
  /** Bande : 'souple', 'rigide' (Boussinesq) ou 'coin' ; absent dans les fichiers anciens, rigide fait foi. */
  modele?: string;
  H: string; M: string; z: string; z1: string; z2: string; p1: string; p2: string;
}

/** Phase intermediaire du calcul phase ; la phase finale est la saisie elle-meme. */
export interface SaisiePhase { H: string; appuis: string[]; zEau: string }

export interface Saisie {
  H: string; L: string; EI: string; EA: string; degre: string;
  /** Tete de paroi au-dessus du terrain (m), T7 ; '0' pour les fichiers anciens. */
  teteLibre: string;
  partK0: string; forme: string; polygone: string;
  zTerre: string; zFouille: string; ecoulement: boolean;
  couches: SaisieCouche[]; appuis: SaisieAppui[]; charges: SaisieCharge[];
  generation: '1re' | '2e'; cc: string; approche2: string; profil: string; approche1: string; risque: string;
  gG: string; gQ: string; gPhi: string; gC: string; gCu: string; gRe: string;
  profilParoi: string; nuance: string; entraxeProfils: string;
  /** Largeur d'appui b des profilés de berlinoise (m), vide : paroi continue (T2) ; absente des fichiers anciens. */
  largeurAppui: string;
  /** Poussee minimale EAB R 4 (T4) : angle phi_equiv (°) ou k_ah, vides par defaut ; absents des fichiers anciens. */
  phiEquiv?: string;
  kahMin?: string;
  /** Poussee minimale aussi sur les couches a K_a impose (defaut true ; absent des fichiers anciens). */
  minimaleSiKaImpose?: boolean;
  /** Comparaison de la poussee minimale : 'couche' (defaut, EAB R 4, 4 b) ou 'point' (comme GGU) ; absente des fichiers anciens. */
  minimaleComparaison?: string;
  /** Surlongueur de fiche (T5) : 'forfait' (defaut, absent des fichiers anciens) ou 'lackner'. */
  surlongueur?: string;
  /** Butee (T8) : 'courbe' (defaut, absent des fichiers anciens) ou 'plane'. */
  methodeButee?: string;
  /** Type de paroi (etape 16) : absent des fichiers anciens, berlinoise par defaut. */
  typeParoi: string;
  /** Panneau de paroi moulee (etape 16), en chaines ; lu seulement pour ce type. */
  epaisseurPanneau: string; fckPanneau: string; fykPanneau: string;
  aTerrePanneau: string; aFouillePanneau: string; AsTerrePanneau: string; AsFouillePanneau: string;
  /** Pieux secants armes (etape 16, T-P2), en chaines ; lus seulement pour ce type. Cadres vides : sans cadres. */
  diametrePieux: string; entraxePieux: string; fckPieux: string; fykPieux: string;
  nBarresPieux: string; phiBarresPieux: string; enrobagePieux: string; phiCadresPieux: string; pasCadresPieux: string;
  /** Palplanches (etape 16, T-P3b), en chaines ; lues seulement pour ce type. Beta vide : absent (1). */
  nomPalplanche: string; formePalplanche: string; WelPalplanche: string; WplPalplanche: string; AvPalplanche: string;
  classePalplanche: string; fyPalplanche: string; betaPalplanche: string;
  /** Blindage en beton projete de la berlinoise (etape 16, T-P4), en chaines ; 'aucun' par defaut. eta vide : 1. */
  blindage: string; epaisseurBlindage: string; fckBlindage: string; fykBlindage: string;
  AsBlindage: string; enrobageBlindage: string; etaBlindage: string;
  largeurFouille: string; longueurFouille: string; poidsParoi: string;
  /** Rigidite calculee : part de la rigidite brute du beton (vide : 1) et pieux comptes par entraxe arme (vide : 1). Absents des fichiers anciens. */
  alphaRigidite?: string; pieuxParEntraxe?: string;
  /** Calcul phase (lot F) : absents des fichiers anciens, ils y prennent leurs valeurs par defaut. */
  phasage: boolean; surexcavation: string; phases: SaisiePhase[];
  /** Methode classique (lot G4) : absents des fichiers anciens, ils y prennent leurs valeurs par defaut. */
  methodeClassique: boolean; FminSol: string;
  /** Stabilite generale du site (lot G6b) : absente des fichiers anciens, false par defaut. */
  stabilite: boolean;
}

export interface Calcul {
  saisie: Saisie; donnees: DonneesParoi; acier: DonneesAcier;
  /** Phases du calcul phase, la finale en dernier ; null sans phasage. */
  phases: Phase[] | null;
  /** Panneau de paroi moulee (etape 16), null pour la berlinoise. */
  panneau: PanneauBeton | null;
  /** Pieu secant arme (etape 16, T-P2), null sinon. */
  pieu: PieuArme | null;
  /** Palplanche (etape 16, T-P3b), null sinon. */
  palplanche: DonneesPalplanche | null;
  /** Blindage en beton projete de la berlinoise (etape 16, T-P4), null sinon. */
  blindage: BlindageBeton | null;
  /** Seuil global lu (methode classique), null si desactivee. */
  global: number | null;
  /** Geometrie de Kranz de chaque appui, dans l'ordre de `donnees.appuis` ; null : pas de verification. */
  kranz: (GeometrieKranz | null)[];
  /** Stabilite generale du site demandee (lot G6b). */
  stabilite: boolean;
  /** Origine de EI et EA quand l'une d'elles est calculee (champ vide) ; null ou absent : saisies. */
  rigidite?: string | null;
}
export type Resultat = ResultatParoi & { global: FacteurGlobal | null; kranz: ResultatKranz[]; stabilite: ResultatStabiliteParoi[] | null };
export type Lecture = { ok: true; calcul: Calcul } | { ok: false; message: string };

const FORMAT = 'parois/1';

const couche = (nom: string, h: string, gamma: string, gammaSat: string, phi: string, c: string): SaisieCouche =>
  ({ nom, h, gamma, gammaSat, phi, c, kDeltaA: '2/3', kDeltaP: '2/3', Ka: '', Kp: '' });

export const nouvelAppui = (n: number): SaisieAppui =>
  ({ nom: `A${n}`, type: 'tirant', z: '1,2', inclinaison: '20', entraxe: '2,5', effort: '', EA: '', longueur: '', lierne: 'continue',
    profilButon: '', profilLierne: '', libre: '', scellement: '' });

export const nouvelleCharge = (): SaisieCharge =>
  ({ type: 'repartie', nature: 'variable', q: '10', a: '1', b: '2', rigide: true, modele: '', H: '10', M: '10', z: '0', z1: '0', z2: '1', p1: '5', p2: '5' });

/** Le cas de la maquette, nombres ecrits a la francaise. */
export function saisieParDefaut(): Saisie {
  return {
    H: '6', L: '10', EI: '125000', EA: '5000000', degre: '0', teteLibre: '0',
    partK0: '0', forme: 'aucune', polygone: '0:1; 1:1',
    zTerre: '2,5', zFouille: '6,5', ecoulement: true,
    couches: [
      couche(T('Remblai', 'Fill'), '3', '18', '20', '30', '0'),
      couche(T('Limon argileux', 'Silty clay'), '4', '19', '20', '26', '5'),
      couche(T('Sable dense', 'Dense sand'), '30', '19', '21', '35', '0'),
    ],
    appuis: [nouvelAppui(1)],
    charges: [nouvelleCharge()],
    generation: '2e', cc: 'CC2', approche2: 'a+b', profil: 'recommande', approche1: 'DA1', risque: 'normal',
    gG: '', gQ: '', gPhi: '', gC: '', gCu: '', gRe: '',
    profilParoi: '', nuance: 'S235', entraxeProfils: '2,5', largeurAppui: '', phiEquiv: '', kahMin: '', minimaleSiKaImpose: true, minimaleComparaison: 'couche', surlongueur: 'forfait', methodeButee: 'courbe',
    typeParoi: 'berlinoise', epaisseurPanneau: '0,6', fckPanneau: '30', fykPanneau: '500',
    aTerrePanneau: '0,06', aFouillePanneau: '0,06', AsTerrePanneau: '1500', AsFouillePanneau: '1500',
    diametrePieux: '0,8', entraxePieux: '1,2', fckPieux: '30', fykPieux: '500',
    nBarresPieux: '12', phiBarresPieux: '25', enrobagePieux: '0,075', phiCadresPieux: '', pasCadresPieux: '',
    nomPalplanche: 'AZ 26', formePalplanche: 'Z', WelPalplanche: '', WplPalplanche: '', AvPalplanche: '', classePalplanche: '1', fyPalplanche: '355', betaPalplanche: '',
    blindage: 'aucun', epaisseurBlindage: '0,15', fckBlindage: '30', fykBlindage: '500', AsBlindage: '500', enrobageBlindage: '0,03', etaBlindage: '1',
    largeurFouille: '', longueurFouille: '', poidsParoi: '', alphaRigidite: '', pieuxParEntraxe: '',
    phasage: false, surexcavation: '0,5', phases: [],
    methodeClassique: false, FminSol: '1,6',
    stabilite: false,
  };
}

class Refus extends Error {}

function nb(brut: string, champ: string): number {
  const v = lireNombre(brut);
  if (v === null) throw new Refus(T(`Le champ « ${champ} » n’est pas un nombre lisible (« ${brut} »).`, `Field “${champ}” is not a readable number (“${brut}”).`));
  return v;
}

const vide = (brut: string): boolean => brut.trim() === '';
const option = (brut: string, champ: string): number | null => (vide(brut) ? null : nb(brut, champ));

/** Rapport saisi en decimal ou en fraction (2/3). */
function rapport(brut: string, champ: string): number {
  const f = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(brut);
  return f !== null ? Number(f[1]) / Number(f[2]) : nb(brut, champ);
}

function lireCouche(c: SaisieCouche): Couche {
  const n = (brut: string, champ: string) => nb(brut, `${c.nom}${T(' : ', ': ')}${champ}`);
  return {
    nom: c.nom,
    h: n(c.h, T('épaisseur', 'thickness')),
    gamma: n(c.gamma, 'γ'),
    gammaSat: n(c.gammaSat, 'γ_sat'),
    phi: n(c.phi, 'φ'),
    c: n(c.c, 'c'),
    kDeltaA: rapport(c.kDeltaA, `${c.nom}${T(' : k_tan δ actif', ': active k_tan δ')}`),
    kDeltaP: rapport(c.kDeltaP, `${c.nom}${T(' : k_tan δ passif', ': passive k_tan δ')}`),
    KaImpose: option(c.Ka, `${c.nom}${T(' : K_a imposé', ': imposed K_a')}`),
    KpImpose: option(c.Kp, `${c.nom}${T(' : K_p imposé', ': imposed K_p')}`),
  };
}

function lireAppui(a: SaisieAppui): Appui {
  const n = (brut: string, champ: string) => nb(brut, `${a.nom}${T(' : ', ': ')}${champ}`);
  return {
    nom: a.nom,
    type: a.type === 'buton' ? 'buton' : 'tirant',
    z: n(a.z, T('niveau', 'level')),
    inclinaison: n(a.inclinaison, T('inclinaison', 'inclination')),
    entraxe: n(a.entraxe, T('entraxe', 'spacing')),
    EA: option(a.EA, `${a.nom}${T(' : ', ': ')}EA`),
    longueur: option(a.longueur, `${a.nom}${T(' : longueur', ': length')}`),
    effortImpose: option(a.effort, `${a.nom}${T(' : effort imposé', ': imposed force')}`),
    lierne: a.lierne === 'continue' || a.lierne === 'deux-appuis' ? a.lierne : null,
  };
}

/**
 * Geometrie de Kranz d'un appui : les deux longueurs vont ensemble, strictement positives. Un buton
 * ou deux champs vides : pas de verification (null).
 */
function lireKranz(a: SaisieAppui): GeometrieKranz | null {
  if (a.type === 'buton') return null;
  const libreVide = vide(a.libre);
  const scellementVide = vide(a.scellement);
  if (libreVide && scellementVide) return null;
  const nom = `${a.nom}${T(' : ', ': ')}`;
  if (libreVide || scellementVide) {
    throw new Refus(T(
      `${nom}les longueurs libre et scellée doivent être saisies ensemble, ou laissées toutes deux vides.`,
      `${nom}the free and bond lengths must be entered together, or both left empty.`,
    ));
  }
  const libre = nb(a.libre, `${nom}${T('longueur libre', 'free length')}`);
  const scellement = nb(a.scellement, `${nom}${T('longueur scellée', 'bond length')}`);
  if (!(libre > 0)) throw new Refus(T(`${nom}la longueur libre doit être strictement positive (m).`, `${nom}the free length must be strictly positive (m).`));
  if (!(scellement > 0)) throw new Refus(T(`${nom}la longueur scellée doit être strictement positive (m).`, `${nom}the bond length must be strictly positive (m).`));
  return { libre, scellement };
}

/** Modele d'une bande saisie : 'souple', 'rigide' ou 'coin'. */
export const modeleBande = (c: SaisieCharge): 'souple' | 'rigide' | 'coin' =>
  (c.modele === 'coin' || c.modele === 'rigide' || c.modele === 'souple' ? c.modele : c.rigide ? 'rigide' : 'souple');

function lireCharge(c: SaisieCharge, i: number): Charge {
  const n = (brut: string, champ: string) => nb(brut, `${T('Charge', 'Load')} ${i + 1}${T(' : ', ': ')}${champ}`);
  const nature = c.nature === 'permanente' ? 'permanente' as const : 'variable' as const;
  if (c.type === 'bande') {
    const m = modeleBande(c);
    return { type: 'bande', nature, q: n(c.q, 'q'), a: n(c.a, 'distance'), b: n(c.b, T('largeur', 'width')),
      rigide: m === 'rigide', modele: m === 'coin' ? 'coin' : 'boussinesq' };
  }
  if (c.type === 'force') return { type: 'force', nature, z: n(c.z, T('niveau', 'level')), H: n(c.H, 'H') };
  if (c.type === 'moment') return { type: 'moment', nature, z: n(c.z, T('niveau', 'level')), M: n(c.M, 'M') };
  if (c.type === 'pression') return { type: 'pression', nature, z1: n(c.z1, 'z₁'), z2: n(c.z2, 'z₂'), p1: n(c.p1, 'p₁'), p2: n(c.p2, 'p₂') };
  return { type: 'repartie', nature, q: n(c.q, 'q') };
}

/** Texte « 0:1; 0,5:2; 1:0 » en points (z/H, valeur). */
function lirePolygone(brut: string): [number, number][] {
  return brut.split(';').filter((p) => p.trim() !== '').map((p) => {
    const [x, y] = p.split(':');
    if (y === undefined) throw new Refus(T(`Polygone : point « ${p.trim()} » illisible, attendu z/H:valeur.`, `Polygon: point “${p.trim()}” unreadable, z/H:value expected.`));
    return [nb(x, T('polygone, z/H', 'polygon, z/H')), nb(y, T('polygone, valeur', 'polygon, value'))];
  });
}

const FORMES: readonly FormeRedistribution[] = ['aucune', 'eab', 'rectangle', 'triangle-haut', 'triangle-milieu', 'triangle-bas', 'trapeze', 'polygone'];

function lireNorme(s: Saisie): NormeParoi {
  if (s.generation === '2e') {
    const cc = s.cc === 'CC1' || s.cc === 'CC3' ? s.cc : 'CC2';
    return { generation: 2, cc, approche: s.approche2 === 'd' ? 'd' : 'a+b' };
  }
  if (s.profil === 'anb') return { generation: 1, profil: 'anb', risque: s.risque === 'faible' || s.risque === 'eleve' ? s.risque : 'normal' };
  const approche = s.approche1 === 'DA2' || s.approche1 === 'DA3' ? s.approche1 : 'DA1';
  // Luxembourg (lot E) : profil recommande reetiquete AN-LU, valeurs presumees.
  if (s.profil === 'lu') return { generation: 1, profil: 'recommande', approche, profil1g: profilLu1g(), buteeRe: buteeReLu() };
  return { generation: 1, profil: 'recommande', approche };
}

const nuanceLue = (brut: string): (typeof NUANCES)[number] =>
  ((NUANCES as readonly string[]).includes(brut) ? brut : 'S235') as (typeof NUANCES)[number];

/** Entraxe des profils de berlinoise, strictement positif. */
function entraxeProfils(brut: string): number {
  const v = nb(brut, T('Entraxe des profilés', 'Pile spacing'));
  if (!(v > 0)) throw new Refus(T('L’entraxe des profilés doit être strictement positif.', 'The pile spacing must be strictly positive.'));
  return v;
}

/** Berlinoise : largeur d'appui des profilés et entraxe ; null hors berlinoise ou champ vide (T2). */
function berlinoiseLue(s: Saisie): { largeur: number; entraxe: number } | null {
  if (s.typeParoi !== 'berlinoise' || vide(s.largeurAppui ?? '')) return null;
  const largeur = nb(s.largeurAppui, T('Largeur d’appui des profilés', 'Pile bearing width'));
  const entraxe = entraxeProfils(s.entraxeProfils);
  if (!(largeur > 0 && largeur <= entraxe)) {
    throw new Refus(T('La largeur d’appui des profilés doit être strictement positive et ne pas dépasser leur entraxe.', 'The pile bearing width must be strictly positive and not exceed the pile spacing.'));
  }
  return { largeur, entraxe };
}

/** Poussee minimale (T4) : un seul des deux champs ; null si les deux sont vides (anciens fichiers compris). */
function lirePousseeMinimale(s: Saisie): DonneesParoi['pousseeMinimale'] {
  const phi = s.phiEquiv ?? '';
  const kah = s.kahMin ?? '';
  if (vide(phi) && vide(kah)) return null;
  if (!vide(phi) && !vide(kah)) {
    throw new Refus(T('Poussée minimale : renseigner l’angle φ équivalent ou le coefficient k_ah, pas les deux.', 'Minimum earth pressure: enter the equivalent friction angle or the coefficient k_ah, not both.'));
  }
  // Case decochee seulement : le champ n'apparait pas sinon (fichiers et donnees inchanges).
  const option = {
    ...(s.minimaleSiKaImpose === false ? { siKaImpose: false } : {}),
    // 'point' seulement : la comparaison par couche (EAB R 4, 4 b) est le defaut du moteur.
    ...(s.minimaleComparaison === 'point' ? { comparaison: 'point' as const } : {}),
  };
  if (!vide(phi)) return { mode: 'phi', phiEquiv: nb(phi, T('Poussée minimale : angle φ équivalent', 'Minimum earth pressure: equivalent friction angle')), ...option };
  return { mode: 'kah', kah: nb(kah, T('Poussée minimale : k_ah', 'Minimum earth pressure: k_ah')), ...option };
}

/** Surlongueur de fiche (T5) : 'forfait' par defaut ; 'lackner' seulement si choisie (le refus berlinoise suit). */
function lireSurlongueur(s: Saisie): 'forfait' | 'lackner' {
  const v = s.surlongueur ?? 'forfait';
  if (v === 'forfait' || v === 'lackner') return v;
  throw new Refus(T('Surlongueur de fiche : forfait ou Lackner.', 'Embedment extension: fixed allowance or Lackner.'));
}

/**
 * Panneau de paroi moulee, null pour la berlinoise. Les nombres sont lus ici ; les refus de donnees
 * (epaisseur, enrobages, armatures) viennent du noyau (controlerPanneau), traduits par phrase().
 */
function lirePanneau(s: Saisie): PanneauBeton | null {
  if (s.typeParoi !== 'paroi-moulee') return null;
  const p: PanneauBeton = {
    epaisseur: nb(s.epaisseurPanneau, T('Épaisseur du panneau', 'Panel thickness')),
    fck: nb(s.fckPanneau, T('fck du béton', 'Concrete fck')),
    fyk: nb(s.fykPanneau, T('fyk de l’acier', 'Steel fyk')),
    aTerre: nb(s.aTerrePanneau, T('Enrobage côté terre', 'Cover, earth side')),
    aFouille: nb(s.aFouillePanneau, T('Enrobage côté fouille', 'Cover, excavation side')),
    AsTerre: nb(s.AsTerrePanneau, T('Armatures côté terre', 'Reinforcement, earth side')),
    AsFouille: nb(s.AsFouillePanneau, T('Armatures côté fouille', 'Reinforcement, excavation side')),
  };
  try {
    controlerPanneau(p);
  } catch (e) {
    throw new Refus(phrase(e instanceof Error ? e.message : String(e)));
  }
  return p;
}

/**
 * Pieu secant arme, null pour les autres types. Nombres lus ici ; les refus de donnees viennent du
 * noyau (controlerPieuArme), traduits par phrase(). Cadres : deux champs vides, ou les deux renseignes.
 */
function lirePieu(s: Saisie): PieuArme | null {
  if (s.typeParoi !== 'pieux-secants') return null;
  const n = (brut: string, champ: string) => nb(brut, champ);
  const cadresVides = vide(s.phiCadresPieux) && vide(s.pasCadresPieux);
  if (!cadresVides && (vide(s.phiCadresPieux) || vide(s.pasCadresPieux))) {
    throw new Refus(T('Les cadres : le diamètre et le pas doivent être saisis ensemble, ou laissés tous deux vides.', 'Links: the diameter and the spacing must be entered together, or both left empty.'));
  }
  const p: PieuArme = {
    diametre: n(s.diametrePieux, T('Diamètre du pieu', 'Pile diameter')),
    entraxe: n(s.entraxePieux, T('Entraxe des pieux armés', 'Spacing of reinforced piles')),
    fck: n(s.fckPieux, T('fck du béton', 'Concrete fck')),
    fyk: n(s.fykPieux, T('fyk de l’acier', 'Steel fyk')),
    nBarres: n(s.nBarresPieux, T('Nombre de barres', 'Number of bars')),
    phiBarre: n(s.phiBarresPieux, T('Diamètre des barres', 'Bar diameter')),
    enrobage: n(s.enrobagePieux, T('Enrobage à l’axe des barres', 'Cover to bar axis')),
    cadres: cadresVides ? null : { phi: n(s.phiCadresPieux, T('Diamètre des cadres', 'Link diameter')), pas: n(s.pasCadresPieux, T('Pas des cadres', 'Link spacing')) },
  };
  try {
    controlerPieuArme(p);
  } catch (e) {
    throw new Refus(phrase(e instanceof Error ? e.message : String(e)));
  }
  return p;
}

/**
 * Palplanche, null pour les autres types. Nombres lus ici ; les refus de donnees (classe, β_B,
 * modules, aire, f_y) viennent du noyau (controlerPalplanche), traduits par phrase(). β_B vide : absent.
 */
function lirePalplanche(s: Saisie): DonneesPalplanche | null {
  if (s.typeParoi !== 'palplanches') return null;
  const n = (brut: string, champ: string) => nb(brut, champ);
  const p: DonneesPalplanche = {
    nom: s.nomPalplanche.trim() === '' ? T('Palplanche', 'Sheet pile') : s.nomPalplanche.trim(),
    forme: s.formePalplanche === 'U' ? 'U' : 'Z',
    W_el: n(s.WelPalplanche, T('Module élastique W_el', 'Elastic modulus W_el')),
    W_pl: n(s.WplPalplanche, T('Module plastique W_pl', 'Plastic modulus W_pl')),
    A_v: n(s.AvPalplanche, T('Aire de cisaillement A_v', 'Shear area A_v')),
    classe: n(s.classePalplanche, T('Classe de la section', 'Section class')) as 1 | 2 | 3,
    fy: n(s.fyPalplanche, T('Limite d’élasticité f_y', 'Yield strength f_y')),
  };
  if (!vide(s.betaPalplanche)) p.beta_B = n(s.betaPalplanche, T('Réduction des serrures β_B', 'Interlock reduction β_B'));
  try {
    controlerPalplanche(p);
  } catch (e) {
    throw new Refus(phrase(e instanceof Error ? e.message : String(e)));
  }
  return p;
}

/**
 * Blindage en beton projete de la berlinoise, null sinon. Il exige le profil de berlinoise (la portee
 * entre ailes en depend). eta vide : 1. Les refus de donnees viennent du noyau, traduits par phrase().
 */
function lireBlindage(s: Saisie): BlindageBeton | null {
  if (s.typeParoi !== 'berlinoise' || s.blindage !== 'beton-projete') return null;
  if (vide(s.profilParoi)) throw new Refus(T('Le blindage en béton projeté demande le profilé de berlinoise.', 'The shotcrete lining requires the sheet-pile section.'));
  const entraxe = entraxeProfils(s.entraxeProfils);
  const b: BlindageBeton = {
    epaisseur: nb(s.epaisseurBlindage, T('Épaisseur du blindage', 'Lining thickness')),
    fck: nb(s.fckBlindage, T('fck du béton projeté', 'Shotcrete fck')),
    fyk: nb(s.fykBlindage, T('fyk du treillis', 'Mesh fyk')),
    As: nb(s.AsBlindage, T('Armatures du treillis, As', 'Mesh reinforcement, As')),
    enrobage: nb(s.enrobageBlindage, T('Enrobage à l’axe du treillis', 'Mesh cover to axis')),
    eta: vide(s.etaBlindage) ? 1 : nb(s.etaBlindage, T('Coefficient de voûte η', 'Arching factor η')),
  };
  try {
    controlerBlindage(b);
    porteeBlindage(s.profilParoi.trim(), entraxe);
  } catch (e) {
    throw new Refus(phrase(e instanceof Error ? e.message : String(e)));
  }
  return b;
}

/** Verification du blindage du calcul, null sans blindage. La portee vient du profil et de son entraxe. */
export function verifierBlindageDuCalcul(c: Calcul, r: ResultatParoi): ResultatBlindage | null {
  if (c.blindage === null || c.acier.paroi === null) return null;
  return verifierBlindage(r, c.donnees.H, porteeBlindage(c.acier.paroi.profil, c.acier.paroi.entraxe), c.blindage);
}

function lireAcier(s: Saisie): DonneesAcier {
  const nuance = nuanceLue(s.nuance);
  const profil = (brut: string): { profil: string; nuance: typeof nuance } | null =>
    (vide(brut) ? null : { profil: brut.trim(), nuance });
  // Le panneau ou le pieu de beton remplace le profil de berlinoise ; les butons et liernes restent en acier.
  return {
    paroi: vide(s.profilParoi) || s.typeParoi !== 'berlinoise' ? null : { profil: s.profilParoi.trim(), nuance, entraxe: entraxeProfils(s.entraxeProfils) },
    butons: s.appuis.map((a) => profil(a.profilButon)),
    liernes: s.appuis.map((a) => profil(a.profilLierne)),
  };
}

/** Fouille : largeur et longueur facultatives (vides = non saisies), strictement positives si renseignees. */
function lireFouille(s: Saisie): { B: number | null; longueur: number | null } {
  const B = option(s.largeurFouille, T('Largeur de fouille', 'Excavation width'));
  if (B !== null && !(B > 0)) throw new Refus(T('La largeur de fouille doit être strictement positive.', 'The excavation width must be strictly positive.'));
  const longueur = option(s.longueurFouille, T('Longueur de fouille', 'Excavation length'));
  if (longueur !== null && !(longueur > 0)) throw new Refus(T('La longueur de fouille doit être strictement positive.', 'The excavation length must be strictly positive.'));
  return { B, longueur };
}

/** Poids propre de la paroi (kN/m), zero si vide, positif ou nul. */
function lirePoids(s: Saisie): number {
  const p = option(s.poidsParoi, T('Poids de la paroi', 'Wall weight')) ?? 0;
  if (p < 0) throw new Refus(T('Le poids de la paroi ne peut pas être négatif.', 'The wall weight cannot be negative.'));
  return p;
}

function lireModifications(s: Saisie): Modifications | undefined {
  const m: Modifications = {};
  const champs: [keyof Modifications, string, string][] = [
    ['gG', s.gG, 'γ_G'], ['gQ', s.gQ, 'γ_Q'], ['gPhi', s.gPhi, 'γ_tan φ'],
    ['gC', s.gC, 'γ_c'], ['gCu', s.gCu, 'γ_cu'], ['gRe', s.gRe, 'γ_Re'],
  ];
  for (const [cle, brut, nom] of champs) {
    const v = option(brut, nom);
    if (v !== null) {
      if (!(v > 0)) throw new Refus(T(`${nom} : valeur strictement positive attendue.`, `${nom}: strictly positive value expected.`));
      m[cle] = v;
    }
  }
  return Object.keys(m).length === 0 ? undefined : m;
}

/** Seuil global de la methode classique : non lu si la methode est desactivee, strictement positif sinon. */
function lireSeuilGlobal(s: Saisie): number | null {
  if (!s.methodeClassique) return null;
  const F = nb(s.FminSol, T('F requis', 'Required F'));
  if (!(F > 0)) throw new Refus(T('Le seuil global F requis doit être strictement positif.', 'The required global factor F must be strictly positive.'));
  return F;
}

/**
 * Rigidites de la paroi calculees depuis le type (champs EI ou EA vides) : paroi moulee, pieux secants,
 * berlinoise avec profile. null : pas de calcul possible (palplanches, berlinoise sans profile).
 */
function rigiditeAuto(s: Saisie): { r: RigiditeParoi; texte: string } | null {
  const ecm = (fck: number): string => nombreAffiche(Math.round(moduleBeton(fck)), 0);
  const brutAlpha = s.alphaRigidite ?? '';
  const alpha = vide(brutAlpha) ? 1 : nb(brutAlpha, T('Part de la rigidité du béton', 'Share of concrete stiffness'));
  if (!(alpha > 0 && alpha <= 1)) throw new Refus(T('La part de la rigidité du béton doit être comprise entre 0 (exclu) et 1.', 'The share of concrete stiffness must lie between 0 (excluded) and 1.'));
  const reduite = alpha < 1 ? T(`, réduite à ${nombreAffiche(alpha * 100, 0)} %`, `, reduced to ${nombreAffiche(alpha * 100, 0)} %`) : '';
  if (s.typeParoi === 'paroi-moulee') {
    const e = nb(s.epaisseurPanneau, T('Épaisseur du panneau', 'Panel thickness'));
    const fck = nb(s.fckPanneau, T('fck du béton', 'Concrete fck'));
    return { r: rigiditePanneau(e, fck, alpha), texte: T(`panneau de ${nombreAffiche(e, 2)} m, E béton = ${ecm(fck)} MPa${reduite}`, `${nombreAffiche(e, 2)} m panel, concrete E = ${ecm(fck)} MPa${reduite}`) };
  }
  if (s.typeParoi === 'pieux-secants') {
    const D = nb(s.diametrePieux, T('Diamètre du pieu', 'Pile diameter'));
    const e = nb(s.entraxePieux, T('Entraxe des pieux armés', 'Spacing of reinforced piles'));
    const fck = nb(s.fckPieux, T('fck du béton', 'Concrete fck'));
    if (!(D > 0 && e > 0)) return null;
    const brutN = s.pieuxParEntraxe ?? '';
    const n = vide(brutN) ? 1 : nb(brutN, T('Pieux comptés par entraxe armé', 'Piles counted per reinforced spacing'));
    if (!(Number.isInteger(n) && n >= 1)) throw new Refus(T('Les pieux comptés par entraxe armé : un entier au moins égal à 1.', 'Piles counted per reinforced spacing: an integer of at least 1.'));
    const qui = n === 1 ? T('pieux armés seuls', 'reinforced piles only') : T(`${n} pieux par entraxe armé, recouvrement ignoré`, `${n} piles per reinforced spacing, overlap ignored`);
    return {
      r: rigiditePieux(D, e, fck, alpha, n),
      texte: T(`${qui}, D = ${nombreAffiche(D, 2)} m, entraxe armé ${nombreAffiche(e, 2)} m, E béton = ${ecm(fck)} MPa${reduite}`, `${qui}, D = ${nombreAffiche(D, 2)} m, reinforced spacing ${nombreAffiche(e, 2)} m, concrete E = ${ecm(fck)} MPa${reduite}`),
    };
  }
  if (s.typeParoi === 'berlinoise' && !vide(s.profilParoi)) {
    const e = entraxeProfils(s.entraxeProfils);
    const nom = s.profilParoi.trim();
    try {
      return { r: rigiditeProfil(nom, e), texte: T(`${nom} tous les ${nombreAffiche(e, 2)} m, E = 210 GPa, blindage non compté`, `${nom} every ${nombreAffiche(e, 2)} m, E = 210 GPa, lagging ignored`) };
    } catch (err) {
      throw new Refus(phrase(err instanceof Error ? err.message : String(err)));
    }
  }
  return null;
}

/** EI et EA : saisies, ou calculees depuis le type de paroi quand le champ est vide. */
function lireRigidite(s: Saisie): { EI: number; EA: number; origine: string | null } {
  const EIvide = vide(s.EI);
  const EAvide = vide(s.EA);
  if (!EIvide && !EAvide) return { EI: nb(s.EI, T('Rigidité EI', 'Stiffness EI')), EA: nb(s.EA, T('Rigidité EA', 'Stiffness EA')), origine: null };
  const auto = rigiditeAuto(s);
  if (auto === null) {
    throw new Refus(T(
      'Rigidités EI et EA : à saisir pour ce type de paroi (calcul automatique pour la paroi moulée, les pieux sécants et la berlinoise avec profilé).',
      'Stiffnesses EI and EA: enter them for this wall type (computed automatically for diaphragm walls, secant piles and soldier piles with a section).',
    ));
  }
  return {
    EI: EIvide ? auto.r.EI : nb(s.EI, T('Rigidité EI', 'Stiffness EI')),
    EA: EAvide ? auto.r.EA : nb(s.EA, T('Rigidité EA', 'Stiffness EA')),
    origine: auto.texte,
  };
}

export function lireSaisie(s: Saisie): Lecture {
  try {
    const forme = FORMES.includes(s.forme as FormeRedistribution) ? (s.forme as FormeRedistribution) : 'aucune';
    const rig = lireRigidite(s);
    const sl = lireSurlongueur(s);
    const donnees: DonneesParoi = {
      H: nb(s.H, T('Hauteur retenue H', 'Retained height H')),
      L: nb(s.L, T('Longueur de la paroi', 'Wall length')),
      teteLibre: nb(s.teteLibre, T('Tête au-dessus du terrain', 'Wall head above ground')),
      // Efforts a H + fiche minimale si la paroi est plus longue ; ceux a L restent affiches (01/12/2026).
      efforts: 'fiche-minimale',
      EI: rig.EI,
      EA: rig.EA,
      degreEncastrement: nb(s.degre, T('Degré d’encastrement', 'Degree of toe fixity')) / 100,
      partK0: nb(s.partK0, T('Part de K_0', 'Share of K_0')),
      redistribution: forme === 'polygone' ? { forme, polygone: lirePolygone(s.polygone) } : { forme },
      eau: { zTerre: nb(s.zTerre, T('Nappe côté terre', 'Water table, retained side')), zFouille: nb(s.zFouille, T('Nappe côté fouille', 'Water table, excavation side')), ecoulement: s.ecoulement },
      couches: s.couches.map(lireCouche),
      appuis: s.appuis.map(lireAppui),
      charges: s.charges.map(lireCharge),
      norme: lireNorme(s),
      modifications: lireModifications(s),
      fouille: lireFouille(s),
      poidsParoi: lirePoids(s),
      berlinoise: berlinoiseLue(s),
      pousseeMinimale: lirePousseeMinimale(s),
      // Absent = forfait : les donnees au forfait restent identiques aux anciennes.
      ...(sl === 'lackner' ? { surlongueur: sl } : {}),
      ...(s.methodeButee === 'plane' ? { methodeButee: 'plane' as const } : {}),
    };
    if (donnees.surlongueur === 'lackner' && s.typeParoi === 'berlinoise') {
      throw new Refus(T('Surlongueur de Lackner : non applicable à la berlinoise (EAB R 25, 7) ; retenir le forfait.', 'Lackner embedment extension: not applicable to soldier-pile walls (EAB R 25, 7); keep the fixed allowance.'));
    }
    return { ok: true, calcul: { saisie: s, donnees, acier: lireAcier(s), panneau: lirePanneau(s), pieu: lirePieu(s), palplanche: lirePalplanche(s), blindage: lireBlindage(s), phases: s.phasage ? lirePhases(s, donnees) : null, global: lireSeuilGlobal(s), kranz: s.appuis.map(lireKranz), stabilite: s.stabilite === true, rigidite: rig.origine } };
  } catch (e) {
    if (e instanceof Refus) return { ok: false, message: e.message };
    throw e;
  }
}

/**
 * Calcul du cas final : le resultat de la paroi, augmente du coefficient global quand la methode
 * classique est active et de la stabilite generale quand elle est demandee. Butee insuffisante : le
 * coefficient n'est pas calculable, son message passe en alerte et le resultat sort sans coefficient.
 * Stabilite generale impossible (aucun cercle valide) : meme traitement, liste vide.
 */
export function verifier(c: Calcul): Resultat {
  const r = verifierParoi(c.donnees);
  if (c.donnees.pousseeMinimale) {
    r.alertes.push(T(
      'Poussée minimale (EAB R 4) : classeur Excel sans poussée minimale ; ce calcul l’applique, pas le classeur.',
      'Minimum earth pressure (EAB R 4): Excel workbook without minimum earth pressure; this calculation applies it, the workbook does not.',
    ));
  }
  if (c.donnees.berlinoise) {
    r.alertes.push(T(
      'Berlinoise : butée selon la DIN 4085:2017 (profilés sans chevauchement, plus petite de la valeur spatiale et de la valeur continue) ; le classeur Excel calcule une paroi continue.',
      'Soldier-pile wall: passive resistance per DIN 4085:2017 (piles without overlap, lower of the spatial and continuous values); the Excel workbook computes a continuous wall.',
    ));
  }
  let kranz: ResultatKranz[] = [];
  // Kranz et stabilite generale supposent le terrain a la tete : non calcules avec une tete libre (T7).
  const teteLibre = (c.donnees.teteLibre ?? 0) > 0;
  if (teteLibre && (c.kranz.some((g) => g !== null) || c.stabilite)) {
    r.alertes.push('Tête au-dessus du terrain : Kranz et stabilité générale non calculés.');
  }
  if (!teteLibre && c.kranz.some((g) => g !== null)) {
    try {
      kranz = verifierKranz(c.donnees, r, c.kranz);
    } catch (e) {
      r.alertes.push(e instanceof Error ? e.message : String(e));
    }
  }
  let stabilite: ResultatStabiliteParoi[] | null = null;
  if (!teteLibre && c.stabilite) {
    try {
      stabilite = verifierStabiliteParoi(c.donnees, r, c.kranz);
    } catch (e) {
      r.alertes.push(e instanceof Error ? e.message : String(e));
      stabilite = [];
    }
  }
  if (c.global === null) return { ...r, global: null, kranz, stabilite };
  try {
    return { ...r, global: facteurGlobal(c.donnees, c.global), kranz, stabilite };
  } catch (e) {
    r.alertes.push(e instanceof Error ? e.message : String(e));
    return { ...r, global: null, kranz, stabilite };
  }
}

/** Phases lues : les lignes saisies (« Phase k »), puis la finale (H, tous les appuis, eau saisie). */
function lirePhases(s: Saisie, d: DonneesParoi): Phase[] {
  const lues = s.phases.map((p, i): Phase => {
    const nom = `Phase ${i + 1}`;
    const n = (brut: string, champ: string) => nb(brut, `${nom}${T(' : ', ': ')}${champ}`);
    return { nom, H: n(p.H, T('fond de fouille', 'excavation level')), appuis: [...p.appuis], zEau: n(p.zEau, T('eau côté fouille', 'water, excavation side')) };
  });
  return [...lues, { nom: `Phase ${lues.length + 1}`, H: d.H, appuis: d.appuis.map((a) => a.nom), zEau: d.eau.zFouille }];
}

const nombreSaisi = (v: number): string => String(Math.round(v * 1e6) / 1e6).replace('.', ',');

/** Phases intermediaires generees (la finale est implicite) ; saisie illisible : aucune phase. */
export function phasesGenerees(s: Saisie): SaisiePhase[] {
  const l = lireSaisie({ ...s, phasage: false });
  if (!l.ok) return [];
  const sur = lireNombre(s.surexcavation);
  const p = phasesAutomatiques(l.calcul.donnees, sur !== null && sur >= 0 ? sur : 0.5);
  return p.slice(0, -1).map((x) => ({ H: nombreSaisi(x.H), appuis: [...x.appuis], zEau: nombreSaisi(x.zEau) }));
}

/**
 * Calcul d'une phase : donnees de la phase, acier des appuis en place (les listes de butons et de
 * liernes suivent l'ordre des appuis, elles sont donc reindexees). Phase finale : le calcul lui-meme.
 */
export function calculDePhase(c: Calcul, p: Phase, finale: boolean): Calcul {
  if (finale) return c;
  const donnees = donneesDePhase(c.donnees, p);
  const indice = (nom: string): number => c.donnees.appuis.findIndex((a) => a.nom === nom);
  return {
    saisie: c.saisie, donnees, phases: null, global: null, panneau: c.panneau, pieu: c.pieu, palplanche: c.palplanche, blindage: c.blindage,
    // Kranz et stabilite generale ne se verifient que sur le cas final : rien dans les phases
    // intermediaires.
    kranz: [],
    stabilite: false,
    acier: {
      paroi: c.acier.paroi,
      butons: donnees.appuis.map((a) => c.acier.butons[indice(a.nom)] ?? null),
      liernes: donnees.appuis.map((a) => c.acier.liernes[indice(a.nom)] ?? null),
    },
  };
}

/** Calcul phase complet ; null sans phasage. */
export function verifierPhasage(c: Calcul): ResultatPhases | null {
  if (c.phases === null) return null;
  try {
    return verifierPhases(c.donnees, c.phases);
  } catch (e) {
    // Un refus du noyau ne dit pas de quelle phase il vient : on la retrouve pour le message.
    const m = e instanceof Error ? e.message : String(e);
    if (m.startsWith('Phase ')) throw e;
    for (const p of c.phases) {
      try {
        calculParoi(donneesDePhase(c.donnees, p));
      } catch (f) {
        throw new Error(`${p.nom} : ${f instanceof Error ? f.message : String(f)}`);
      }
    }
    throw e;
  }
}

/** Longueur qui donne la plus grande fiche minimale des combinaisons, arrondie aux 5 cm superieurs. */
export function longueurProposee(calcul: Calcul, r: Resultat): string | null {
  const fiches = r.combinaisons.map((c) => c.ficheMinimale);
  if (fiches.some((f) => f === null)) return null;
  const f = Math.max(...(fiches as number[]));
  return nombreAffiche(Math.ceil((calcul.donnees.H + f) * 20 - 1e-6) / 20, 2);
}

/**
 * « Trouver δ passif » (EN 1997-3, 7.6.4 ; EN 1997-1, 9.7.5) : plus grand facteur commun λ (0 a 1) sur
 * les k_tan δ passifs saisis tel que l'equilibre vertical soit satisfait dans toutes les phases (la
 * configuration finale seule sans phasage). Les rapports entre couches sont gardes ; valeurs arrondies
 * par defaut au millieme. 'deja' : rien a changer ; null : saisie illisible ou aucun δ ne convient.
 */
export function deltaPassifPropose(s: Saisie): { couches: string[]; facteur: number } | 'deja' | null {
  const l = lireSaisie(s);
  if (!l.ok) return null;
  const c = l.calcul;
  const d = c.donnees;
  const phases: Phase[] = c.phases ?? [{ nom: 'Phase 1', H: d.H, appuis: d.appuis.map((a) => a.nom), zEau: d.eau.zFouille }];
  const base = d.couches.map((k) => k.kDeltaP);
  const valeurs = (lambda: number): number[] => base.map((k) => Math.floor(k * lambda * 1000 + 1e-9) / 1000);
  let ordre = phases.map((_p, i) => i);
  const satisfait = (k: number[]): boolean => {
    try {
      const dk = { ...d, couches: d.couches.map((x, i) => ({ ...x, kDeltaP: k[i] })) };
      // Phase par phase, sans enveloppe ; la derniere phase refusee est essayee en premier.
      for (const i of [ordre[0], ...ordre.slice(1)]) {
        const dp = donneesDePhase(dk, phases[i]);
        if (!verifierFond(dp, calculParoi(dp)).vertical.every((v) => v.taux <= 1)) {
          ordre = [i, ...ordre.filter((j) => j !== i)];
          return false;
        }
      }
      return true;
    } catch {
      return false;
    }
  };
  if (satisfait(base)) return 'deja';
  if (!satisfait(valeurs(0))) return null;
  let bas = 0;
  let haut = 1;
  for (let i = 0; i < 14; i += 1) {
    const m = (bas + haut) / 2;
    if (satisfait(valeurs(m))) bas = m;
    else haut = m;
  }
  return { couches: valeurs(bas).map(nombreSaisi), facteur: bas };
}

export const serialiser = (s: Saisie): string => JSON.stringify({ format: FORMAT, ...s }, null, 2);

function fusion<T extends object>(defaut: T, brut: unknown): T {
  const o = (typeof brut === 'object' && brut !== null ? brut : {}) as Record<string, unknown>;
  const r = { ...defaut } as Record<string, unknown>;
  for (const k of Object.keys(r)) if (typeof o[k] === typeof r[k]) r[k] = o[k];
  return r as T;
}

/** Relit un document enregistre ; les champs absents prennent la valeur par defaut. */
export function relire(contenu: string): Saisie {
  const brut = JSON.parse(contenu) as Record<string, unknown>;
  if (brut.format !== FORMAT) throw new Error(T(`Format de fichier inconnu (« ${String(brut.format)} ») : attendu « ${FORMAT} ».`, `Unknown file format (“${String(brut.format)}”): “${FORMAT}” expected.`));
  const d = saisieParDefaut();
  const liste = <T extends object>(v: unknown, modele: T, defaut: T[]): T[] =>
    (Array.isArray(v) ? v.map((x) => fusion(modele, x)) : defaut);
  const { couches: _c, appuis: _a, charges: _h, phases: _p, ...simples } = d;
  return {
    ...fusion(simples, brut),
    generation: brut.generation === '1re' ? '1re' : '2e',
    couches: (() => { const l = liste(brut.couches, d.couches[0], d.couches); return l.length > 0 ? l : d.couches; })(),
    appuis: liste(brut.appuis, d.appuis[0], d.appuis),
    charges: liste(brut.charges, d.charges[0], d.charges),
    phases: liste(brut.phases, { H: '', appuis: [] as string[], zEau: '' }, [])
      .map((p) => ({ ...p, appuis: Array.isArray(p.appuis) ? p.appuis.filter((x): x is string => typeof x === 'string') : [] })),
  };
}
