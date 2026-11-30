/** Contenu de la note de calcul commune (`noteDeCalculHtml` d'aedificium-ui). PUR : aucun calcul. */

import { avertissement2eGeneration, avertissementAnnexeLu, nombreAffiche, tauxAffiche, type ElementNote, type LigneResultat, type NoteDeCalcul } from 'aedificium-ui';
import { verifierAcier, type ElementAcier } from '../../src/acier';
import { verifierPanneau, type ResultatPanneau } from '../../src/beton';
import type { ResultatBlindage } from '../../src/blindage';
import { verifierPieuArme, type ResultatPieuArme } from '../../src/pieux-secants';
import { verifierPalplancheParoi, type ResultatPalplancheParoi } from '../../src/palplanches';
import { verifierFond } from '../../src/fond';
import type { ResultatPhases } from '../../src/phases';
import type { ResultatParoi } from '../../src/parois';
import { coupeEtDiagrammes, dessinPhasage } from './dessin';
import { calculDePhase, verifierBlindageDuCalcul, verifierPhasage, type Calcul, type Resultat } from './form';
import { phrase, T } from './textes';
import { aff, blocsResultat, faceTendue, verificationsDe, type Verif, sourceAffichee, entreesParSection, hypotheses, nature, nomCombinaison, titreAcier } from './vue';
import { VERSION_OUTIL } from './version';

const bloc = (titre: string, lignes: LigneResultat[]): ElementNote => ({ type: 'bloc', bloc: { titre, lignes, note: null } });

const combinaisons = (g: 1 | 2): string[] => (g === 2
  ? [
    T('EN 1997-3:2025, tableau 7.2. Approche (a)+(b) : VC4 avec M1, effets majorés, puis VC3 avec M2 sur les propriétés du sol.',
      'EN 1997-3:2025, Table 7.2. Approach (a)+(b): VC4 with M1, factored effects, then VC3 with M2 on the ground properties.'),
    T('Approche (d) : VC1, résistance de butée divisée par γ_Re.', 'Approach (d): VC1, passive resistance divided by γ_Re.'),
    T('Situations durables et transitoires.', 'Persistent and transient situations.'),
  ]
  : [
    T('EN 1997-1:2004, annexe A. La butée est traitée comme une résistance en DA2 (γ_Re) et comme une action géotechnique en DA1 et DA3.',
      'EN 1997-1:2004, Annex A. Passive pressure is treated as a resistance in DA2 (γ_Re) and as a geotechnical action in DA1 and DA3.'),
    T('Situations durables et transitoires.', 'Persistent and transient situations.'),
  ]);

function tableaux(c: Calcul, r: ResultatParoi, prefixe = '', valeurs = true): ElementNote[] {
  const pas = 0.5;
  const x = r.combinaisons.find((k) => k.nom === r.gouvernant.combinaison) ?? r.combinaisons[0];
  const lignes: string[][] = [];
  let suivant = 0;
  for (let i = 0; i < x.courbes.z.length; i += 1) {
    const z = x.courbes.z[i];
    if (z + 1e-6 < suivant) continue;
    lignes.push([aff(z, 2), aff(x.courbes.q[i], 1), aff(x.courbes.V[i], 1), aff(x.courbes.M[i], 1), aff(x.courbes.N[i], 1)]);
    suivant = Math.floor(z / pas + 1e-6) * pas + pas;
  }
  const comb = T('Combinaison', 'Combination');
  const synthese: ElementNote = {
    type: 'tableau',
    titre: prefixe + T('Efforts et mobilisation, par combinaison', 'Forces and mobilisation, per combination'),
    entetes: [comb, 'M_max (kN·m/m)', 'V_max (kN/m)', 'N_max (kN/m)', T('Butée mobilisée', 'Passive mobilised'), T('Fiche min. (m)', 'Min. embedment (m)')],
    lignes: r.combinaisons.map((k) => [nomCombinaison(k.nom), aff(k.Mmax, 1), aff(k.Vmax, 1), aff(k.Nmax, 1), tauxAffiche(k.mobilisation), k.ficheMinimale === null ? '—' : aff(k.ficheMinimale, 2)]),
  };
  const appuis: ElementNote[] = c.donnees.appuis.length === 0 ? [] : [{
    type: 'tableau',
    titre: prefixe + T('Appuis', 'Supports'),
    entetes: [comb, T('Appui', 'Support'), 'z (m)', 'R_h (kN/m)', T('Effort axial (kN)', 'Axial force (kN)'), T('M lierne (kN·m)', 'M waler (kN·m)')],
    lignes: r.combinaisons.flatMap((k) => k.appuis.map((a) => [nomCombinaison(k.nom), a.nom, aff(a.z, 2), aff(a.Rh, 1), aff(a.axial, 1), aff(a.Mlierne, 1)])),
  }];
  return [synthese, ...appuis, ...(!valeurs ? [] : [{
    type: 'tableau',
    titre: `${T('Valeurs le long de la paroi', 'Values along the wall')}, ${nomCombinaison(x.nom)}`,
    entetes: ['z (m)', 'q (kN/m)', 'V (kN/m)', 'M (kN·m/m)', 'N (kN/m)'],
    lignes,
  } satisfies ElementNote])];
}

function descriptionCharge(c: Calcul['donnees']['charges'][number]): string[] {
  const n = nature(c.nature);
  if (c.type === 'repartie') return [T('Répartie', 'Uniform'), n, `q = ${aff(c.q, 1)} kPa`];
  if (c.type === 'bande') {
    const modele = c.modele === 'coin' ? T('coin de poussée', 'earth-pressure wedge')
      : c.rigide ? T('Boussinesq doublée', 'Boussinesq doubled') : 'Boussinesq';
    return [T('Bande', 'Strip'), n, T(`q = ${aff(c.q, 1)} kPa, à ${aff(c.a, 2)} m, largeur ${aff(c.b, 2)} m, ${modele}`,
      `q = ${aff(c.q, 1)} kPa, at ${aff(c.a, 2)} m, width ${aff(c.b, 2)} m, ${modele}`)];
  }
  if (c.type === 'force') return [T('Force', 'Force'), n, T(`H = ${aff(c.H, 1)} kN/m à z = ${aff(c.z, 2)} m`, `H = ${aff(c.H, 1)} kN/m at z = ${aff(c.z, 2)} m`)];
  if (c.type === 'moment') return ['Moment', n, T(`M = ${aff(c.M, 1)} kN·m/m à z = ${aff(c.z, 2)} m`, `M = ${aff(c.M, 1)} kN·m/m at z = ${aff(c.z, 2)} m`)];
  return [T('Pression imposée', 'Imposed pressure'), n, T(`${aff(c.p1, 1)} à ${aff(c.p2, 1)} kPa, de z = ${aff(c.z1, 2)} à ${aff(c.z2, 2)} m`,
    `${aff(c.p1, 1)} to ${aff(c.p2, 1)} kPa, from z = ${aff(c.z1, 2)} to ${aff(c.z2, 2)} m`)];
}

const tableauAcier = (elements: ElementAcier[]): ElementNote[] => (elements.length === 0 ? [] : [{
  type: 'tableau',
  titre: T('Acier', 'Steel'),
  entetes: [T('Élément', 'Element'), T('Profilé', 'Section'), 'N (kN)', 'M (kN·m)', 'V (kN)', 'L (m)', T('Taux', 'Ratio')],
  lignes: elements.map((e) => [titreAcier(e), `${e.profil} ${e.nuance}`, aff(e.N, 1), aff(e.M, 1), aff(e.V, 1), aff(e.longueur, 2),
    e.taux === null ? '—' : tauxAffiche(e.taux)]),
}]);

/** Blindage en beton projete : portee et pression, flexion sur la face fouille tendue, tranchant sans armatures. */
const tableauBlindage = (p: ResultatBlindage): ElementNote => ({
  type: 'tableau',
  titre: T('Blindage en béton projeté', 'Shotcrete lining'),
  entetes: [T('Vérification', 'Check'), T('Sollicitation', 'Action'), T('Résistance', 'Resistance'), T('Taux', 'Ratio')],
  lignes: [
    [T('Portée entre ailes et pression', 'Span between flanges and pressure'), `l = ${aff(p.portee, 2)} m ; p = ${aff(p.pression, 1)} kPa`, '—', '—'],
    [`${T('Flexion', 'Bending')}, ${faceTendue('fouille')}`, `${aff(p.MEd, 1)} kN·m/m`, `${aff(p.MRd, 1)} kN·m/m`, tauxAffiche(p.tauxM)],
    [T('Effort tranchant sans armatures', 'Shear without shear reinforcement'), `${aff(p.VEd, 1)} kN/m`, `${aff(p.VRd, 1)} kN/m`, tauxAffiche(p.tauxV)],
  ],
});

/** Panneau de paroi moulee : flexion par face tendue (M_Ed, M_Rd) et tranchant sans armatures. */
const tableauPanneau = (p: ResultatPanneau): ElementNote => ({
  type: 'tableau',
  titre: T('Panneau de paroi moulée', 'Cast-in-place wall panel'),
  entetes: [T('Vérification', 'Check'), T('Sollicitation', 'Action'), T('Résistance', 'Resistance'), T('Taux', 'Ratio')],
  lignes: [
    ...p.flexion.map((f) => [`${T('Flexion', 'Bending')}, ${faceTendue(f.face)}`, `${aff(f.MEd, 1)} kN·m/m`, `${aff(f.MRd, 1)} kN·m/m`, tauxAffiche(f.tauxM)]),
    [T('Effort tranchant sans armatures', 'Shear without shear reinforcement'), `${aff(p.VEd, 1)} kN/m`, `${aff(p.VRdc, 1)} kN/m`, tauxAffiche(p.tauxV)],
  ],
});

/** Palplanche, par metre de mur : flexion (M_Ed contre M_c,Rd ou M_v,Rd) et tranchant (V_Ed contre V_pl,Rd). */
const tableauPalplanche = (p: ResultatPalplancheParoi): ElementNote => ({
  type: 'tableau',
  titre: T('Palplanche, par mètre de mur', 'Sheet pile, per metre of wall'),
  entetes: [T('Vérification', 'Check'), T('Sollicitation', 'Action'), T('Résistance', 'Resistance'), T('Taux', 'Ratio')],
  lignes: [
    [p.interaction ? T('Flexion, moment réduit', 'Bending, reduced moment') : T('Flexion', 'Bending'),
      `${aff(p.MEd, 1)} kN·m/m`, `${aff(p.interaction ? p.MvRd : p.McRd, 1)} kN·m/m`, tauxAffiche(p.tauxM)],
    [T('Effort tranchant', 'Shear'), `${aff(p.VEd, 1)} kN/m`, `${aff(p.VplRd, 1)} kN/m`, tauxAffiche(p.tauxV)],
  ],
});

/** Pieu secant arme : flexion et tranchant par pieu (M_Ed, M_Rd ; V_Ed, V_Rd). */
const tableauPieu = (p: ResultatPieuArme): ElementNote => ({
  type: 'tableau',
  titre: T('Pieu armé, par pieu', 'Reinforced secant pile, per pile'),
  entetes: [T('Vérification', 'Check'), T('Sollicitation', 'Action'), T('Résistance', 'Resistance'), T('Taux', 'Ratio')],
  lignes: [
    [T('Flexion', 'Bending'), `${aff(p.MEd, 1)} kN·m`, `${aff(p.MRd, 1)} kN·m`, tauxAffiche(p.tauxM)],
    [p.avecCadres ? T('Effort tranchant, avec cadres', 'Shear, with links') : T('Effort tranchant sans armatures', 'Shear without shear reinforcement'),
      `${aff(p.VEd, 1)} kN`, `${aff(p.VRd, 1)} kN`, tauxAffiche(p.tauxV)],
  ],
});

const nomsAppuis = (l: string[]): string => (l.length === 0 ? T('aucun (console)', 'none (cantilever)') : l.join(', '));

/** Elements propres au calcul phase : tableau des phases, calculs par phase et enveloppe. */
function notePhasee(calcul: Calcul, rp: ResultatPhases) {
  const n = rp.phases.length;
  const tableauPhases: ElementNote = {
    type: 'tableau',
    titre: T('Phases de construction', 'Phases of construction'),
    entetes: ['Phase', T('Fond de fouille (m)', 'Excavation level (m)'), T('Appuis en place', 'Supports in place'), T('Eau côté fouille (m)', 'Water, excavation side (m)')],
    lignes: rp.phases.map((x) => [x.phase.nom, aff(x.phase.H, 2), nomsAppuis(x.phase.appuis), aff(x.phase.zEau, 2)]),
  };
  const calculs: ElementNote[] = rp.phases.flatMap((x, i) =>
    tableaux(calculDePhase(calcul, x.phase, i === n - 1), x.resultat, `${x.phase.nom} · `, false));
  const comb = (phase: string, nom: string): string => `${phase}, ${nomCombinaison(nom)}`;
  const lr = rp.longueurRequise;
  const enveloppe: ElementNote = bloc(T('Enveloppe des phases', 'Envelope of the phases'), [
    { symbole: 'L_req', libelle: lr.valeur === null ? T('Longueur requise : une fiche n’existe pas', 'Required length: no embedment exists')
      : `${T('Longueur requise (fond + fiche minimale)', 'Required length (level + minimum embedment)')}, ${lr.phase}`,
      valeur: lr.valeur === null ? '—' : `${aff(lr.valeur, 2)} m` },
    ...rp.appuis.map((a) => ({ symbole: `R_h,max ${a.nom}`, libelle: `${T('Réaction maximale', 'Maximum reaction')} ${a.nom}, ${comb(a.phase, a.combinaison)}`,
      valeur: `${aff(a.Rh, 1)} kN/m (${T('axial', 'axial')} ${aff(a.axial, 1)} kN)` })),
    { symbole: 'M_d', libelle: T('Moment maximal des phases', 'Maximum moment of the phases'), valeur: `${aff(rp.Md, 1)} kN·m/m` },
    { symbole: 'V_d', libelle: T('Effort tranchant maximal des phases', 'Maximum shear of the phases'), valeur: `${aff(rp.Vd, 1)} kN/m` },
    { symbole: T('Déterminante', 'Governing'), libelle: comb(rp.determinante.phase, rp.determinante.combinaison), valeur: tauxAffiche(rp.determinante.mobilisation) },
  ]);
  const verifications = rp.phases.flatMap((x, i) =>
    verificationsDe(calculDePhase(calcul, x.phase, i === n - 1), x.resultat, x.fond, `${x.phase.nom} · `));
  const figure: ElementNote = {
    type: 'figure',
    svg: dessinPhasage(calcul, rp, 'enveloppe', { q: false, V: true, M: true, w: false, cotes: true, combinaison: rp.determinante.combinaison }),
    legende: T('Enveloppes de M et de V sur toutes les phases et combinaisons ; fonds de fouille successifs en tireté.',
      'Envelopes of M and V over all phases and combinations; successive excavation levels dashed.'),
  };
  return { tableauPhases, calculs: [...calculs, enveloppe], verifications, figure };
}

/** Normes du calcul, pour le cartouche de la note et du classeur. */
export function normeDuCalcul(d: Calcul['donnees']): string {
  return d.norme.generation === 2
    ? 'EN 1997-3:2025, EN 1990:2023'
    : d.norme.profil === 'anb' ? 'EN 1997-1:2004, NBN EN 1997-1 ANB:2022'
      : d.norme.profil1g !== undefined ? 'EN 1997-1:2004, ILNAS-EN 1997-1/AN-LU:2020' : 'EN 1997-1:2004';
}

export function noteDuCalcul(calcul: Calcul, r: Resultat, cartouche: { projet: string; element: string; date: string }) {
  const d = calcul.donnees;
  const e = entreesParSection(calcul);
  const figure = coupeEtDiagrammes(calcul, r, { q: true, V: true, M: true, w: true, cotes: true, combinaison: r.gouvernant.combinaison });
  const acier = verifierAcier(calcul.donnees, r, calcul.acier);
  const panneau = calcul.panneau === null ? null : verifierPanneau(r, calcul.panneau);
  const blindage = verifierBlindageDuCalcul(calcul, r);
  const pieu = calcul.pieu === null ? null : verifierPieuArme(r, calcul.pieu);
  const palplanche = calcul.palplanche ? verifierPalplancheParoi(r, calcul.palplanche) : null;
  const fond = verifierFond(calcul.donnees, r);
  const rp = verifierPhasage(calcul);
  const ph = rp === null ? null : notePhasee(calcul, rp);
  const verifications: Verif[] = ph !== null ? ph.verifications : verificationsDe(calcul, r, fond, '');
  if (r.global !== null) {
    verifications.push({
      nom: T('Coefficient global (méthode classique)', 'Global factor (classical method)'),
      clause: 'F ≥ Fmin',
      taux: r.global.taux,
      ok: r.global.conforme,
    });
  }
  for (const k of r.kranz) {
    verifications.push({
      nom: `Kranz · ${k.appui} · ${nomCombinaison(k.combinaison)}`,
      clause: 'EAU R 10',
      taux: k.taux,
      ok: k.conforme,
    });
  }
  for (const s of r.stabilite ?? []) {
    verifications.push({
      nom: `Stabilité générale · ${nomCombinaison(s.nom)}`,
      clause: T('Bishop, cercle sous le pied', 'Bishop, circle below the toe'),
      taux: s.taux,
      ok: s.conforme,
    });
  }
  const nf = (v: number | null): string => (v === null ? 'auto' : nombreAffiche(v, 3));
  const norme = normeDuCalcul(d);
  const lu = d.norme.generation === 1 && d.norme.profil === 'recommande' && d.norme.profil1g !== undefined;
  const rigide = T('rigide', 'rigid');
  return {
    cartouche: {
      version: VERSION_OUTIL,
      projet: cartouche.projet,
      element: cartouche.element.trim() === '' ? T('Paroi', 'Wall') : cartouche.element,
      date: cartouche.date,
      norme,
      outil: 'parois',
    },
    sections: {
      geometrie: [
        bloc(T('Paroi', 'Wall'), e.geometrie),
        {
          type: 'figure', svg: figure,
          legende: T(`Coupe et diagrammes q, V, M (${nomCombinaison(r.gouvernant.combinaison)}) ; w caractéristique, positif vers la fouille.`,
            `Section and q, V, M diagrams (${nomCombinaison(r.gouvernant.combinaison)}); characteristic w, positive towards the excavation.`),
        },
        ...(ph === null ? [] : [ph.figure]),
      ],
      materiaux: [{
        type: 'tableau',
        titre: T('Couches', 'Layers'),
        entetes: [T('Couche', 'Layer'), 'h (m)', 'γ / γ_sat (kN/m³)', 'φ (°)', 'c (kPa)', T('kδ actif', 'kδ active'), T('kδ passif', 'kδ passive'), 'K_a', 'K_p'],
        lignes: d.couches.map((c) => [c.nom, aff(c.h, 2), `${aff(c.gamma, 1)} / ${aff(c.gammaSat, 1)}`, aff(c.phi, 1), aff(c.c, 1), aff(c.kDeltaA, 3), aff(c.kDeltaP, 3), nf(c.KaImpose), nf(c.KpImpose)]),
      }],
      hypotheses: [bloc(T('Choix de calcul', 'Calculation choices'), e.hypotheses), { type: 'liste', items: [...hypotheses(), ...(ph === null ? [] : [T(
        'Calcul phasé : chaque phase de terrassement est un état d’équilibre limite indépendant, sans historique des déplacements ; seuls le fond, les appuis en place et l’eau côté fouille changent d’une phase à l’autre.',
        'Phased calculation: each excavation phase is an independent limit-equilibrium state, sans historique (no displacement history); only the excavation level, the supports in place and the water on the excavation side change between phases.')])] }],
      charges: [
        bloc(T('Eau', 'Water'), e.eau),
        { type: 'tableau', titre: T('Charges', 'Loads'), entetes: ['Type', 'Nature', T('Définition', 'Definition')], lignes: d.charges.map(descriptionCharge) },
        ...(d.appuis.length === 0 ? [] : [{
          type: 'tableau' as const,
          titre: T('Appuis, définition', 'Supports, definition'),
          entetes: [T('Appui', 'Support'), 'Type', 'z (m)', T('Incl. (°)', 'Incl. (°)'), T('Entraxe (m)', 'Spacing (m)'), T('Raideur', 'Stiffness'), T('Effort imposé (kN)', 'Imposed force (kN)')],
          lignes: d.appuis.map((a) => [a.nom, a.type === 'tirant' ? T('tirant', 'anchor') : T('buton', 'strut'), aff(a.z, 2), aff(a.inclinaison, 1), aff(a.entraxe, 2),
            a.EA === null ? rigide : `EA ${aff(a.EA, 0)} kN, L ${aff(a.longueur ?? 0, 2)} m`, a.effortImpose === null ? '—' : aff(a.effortImpose, 1)]),
        }]),
        ...(ph === null ? [] : [ph.tableauPhases]),
      ],
      combinaisons: [
        { type: 'liste', items: combinaisons(r.generation) },
        ...r.combinaisons.map((x) => bloc(`${T('Coefficients', 'Factors')}, ${nomCombinaison(x.nom)}`,
          x.coefficients.map((k) => ({ symbole: k.nom, libelle: sourceAffichee(k.source), valeur: nombreAffiche(k.valeur, 3) })))),
      ],
      calculs: [...(ph === null ? tableaux(calcul, r) : [...ph.calculs, ...tableaux(calcul, r).slice(-1)]), ...tableauAcier(acier), ...(panneau === null ? [] : [tableauPanneau(panneau)]), ...(blindage === null ? [] : [tableauBlindage(blindage)]),...(pieu === null ? [] : [tableauPieu(pieu)]), ...(palplanche === null ? [] : [tableauPalplanche(palplanche)]), ...blocsResultat(r).map((b): ElementNote => ({ type: 'bloc', bloc: b }))],
    },
    verifications,
    avertissements: [...(lu ? [avertissementAnnexeLu()].filter((a) => a !== '') : []), ...(r.generation === 2 ? [avertissement2eGeneration()] : []), ...[...new Set([...r.alertes, ...(r.kranz ?? []).flatMap((k) => k.alertes), ...(r.stabilite ?? []).flatMap((s) => s.avertissements)])].map(phrase)],
  } satisfies NoteDeCalcul;
}
