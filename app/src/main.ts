/** Cablage de l'interface des parois. Ne calcule rien : tient la saisie, appelle le noyau par `form`. */

import { avertissement2eGeneration, avertissementAnnexeLu, blocsEnTexte, brancherAides, definirLangue, langueDuDocument, noteDeCalculHtml, telechargerNotePdf, notationHtml, ouvrirOuTelecharger, resultatsEnCsv, svgAutonome, telecharger } from 'aedificium-ui';
import { coupeEtDiagrammes, dessinPhasage, kranzSvg, stabiliteSvg, type OptionsDessin } from './dessin';
import { deltaPassifPropose, lireSaisie, longueurProposee, nouvelAppui, nouvelleCharge, phasesGenerees, relire, saisieParDefaut, serialiser, verifier, verifierPhasage, type Calcul, type Resultat, type Saisie } from './form';
import type { ResultatPhases } from '../../src/phases';
import { classeurDuCalcul, fichierExcel, TYPE_XLSX } from './excel';
import { noteDuCalcul } from './note';
import { appuisHtml, blocEntrees, blocsResultat, chargesHtml, couchesHtml, messageDErreur, nomCombinaison, phasesHtml, tableauPhasesHtml, verdictsHtml, verdictsPhasesHtml, voletsHtml } from './vue';
import { aide } from './aides';
import { T } from './textes';
import './style.css';
import { brancherColonnes, langueCourante } from 'aedificium-ui';

definirLangue(langueDuDocument(document));

const CLE_SAISIE = 'parois/saisie';
const CLE_CARTOUCHE = 'parois:cartouche';

function exige<E extends Element>(selecteur: string): E {
  const e = document.querySelector<E>(selecteur);
  if (e === null) throw new Error(`Élément de page absent : ${selecteur}.`);
  return e;
}

const formulaire = exige<HTMLFormElement>('#formulaire');
const zones = {
  erreur: exige<HTMLElement>('[data-role="erreur"]'),
  couches: exige<HTMLElement>('[data-role="couches"]'),
  appuis: exige<HTMLElement>('[data-role="appuis"]'),
  charges: exige<HTMLElement>('[data-role="charges"]'),
  phases: exige<HTMLElement>('[data-role="phases"]'),
  vuesPhases: exige<HTMLElement>('[data-role="vues-phases"]'),
  coupe: exige<HTMLElement>('[data-role="coupe"]'),
  kranz: exige<HTMLElement>('[data-role="kranz"]'),
  stabilite: exige<HTMLElement>('[data-role="stabilite"]'),
  verdicts: exige<HTMLElement>('[data-role="verdicts"]'),
  volets: exige<HTMLElement>('[data-role="volets"]'),
};
// Infobulles d'aide des champs (aedificium-ui v1.24.0) : survol du libelle, focus au clavier, toucher.
// Delegation sur le formulaire : les tableaux regeneres (couches, appuis, charges) gardent leur aide.
brancherAides(formulaire, aide);

const selectCombinaison = exige<HTMLSelectElement>('[data-role="combinaison"]');
const champProjet = exige<HTMLInputElement>('[data-role="projet"]');
const champElement = exige<HTMLInputElement>('[data-role="element"]');

type Racine = Record<string, unknown>;

function charger(): Saisie | null {
  try {
    const t = window.localStorage.getItem(CLE_SAISIE);
    return t === null ? null : relire(t);
  } catch {
    return null;
  }
}

let saisie: Saisie = charger() ?? saisieParDefaut();
let dernier: { calcul: Calcul; resultat: Resultat; phases: ResultatPhases | null } | null = null;
/** Vue du dessin phase : l'enveloppe ou l'indice d'une phase. */
let vuePhase: 'enveloppe' | number = 'enveloppe';

function memoriser(): void {
  try {
    window.localStorage.setItem(CLE_SAISIE, serialiser(saisie));
  } catch {
    // Stockage indisponible : la page fonctionne sans.
  }
}

function montrerErreur(m: string | null): void {
  zones.erreur.hidden = m === null;
  zones.erreur.innerHTML = m === null ? '' : notationHtml(m);
}

function ajusterAffichage(): void {
  for (const b of formulaire.querySelectorAll<HTMLButtonElement>('[data-generation]')) {
    b.setAttribute('aria-pressed', String(b.dataset.generation === saisie.generation));
  }
  const bandeau = document.querySelector<HTMLElement>('[data-role="bandeau-2e-gen"]');
  if (bandeau !== null) {
    bandeau.hidden = saisie.generation !== '2e';
    bandeau.textContent = avertissement2eGeneration();
  }
  const bandeauLu = document.querySelector<HTMLElement>('[data-role="bandeau-annexe"]');
  if (bandeauLu !== null) {
    bandeauLu.textContent = avertissementAnnexeLu();
    bandeauLu.hidden = saisie.generation !== '1re' || saisie.profil !== 'lu' || bandeauLu.textContent === '';
  }
  const conditions: [string, string][] = [['data-si-generation', saisie.generation], ['data-si-profil', saisie.profil], ['data-si-forme', saisie.forme], ['data-si-type', saisie.typeParoi], ['data-si-blindage', saisie.blindage]];
  for (const [attribut, valeur] of conditions) {
    for (const z of formulaire.querySelectorAll<HTMLElement>(`[${attribut}]`)) z.hidden = !(z.getAttribute(attribut) ?? '').split(' ').includes(valeur);
  }
}

function ecrireSaisie(): void {
  for (const e of formulaire.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-champ]')) {
    const v = (saisie as unknown as Racine)[e.dataset.champ ?? ''];
    if (e instanceof HTMLInputElement && e.type === 'checkbox') e.checked = v === true;
    else e.value = String(v ?? '');
  }
}

function rendreListes(): void {
  zones.couches.innerHTML = couchesHtml(saisie);
  zones.appuis.innerHTML = appuisHtml(saisie);
  zones.charges.innerHTML = chargesHtml(saisie);
  zones.phases.innerHTML = phasesHtml(saisie);
}

const option = (n: 'q' | 'V' | 'M' | 'w' | 'cotes'): boolean => exige<HTMLInputElement>(`[data-option="${n}"]`).checked;

function optionsDessin(r: Resultat): OptionsDessin {
  return { q: option('q'), V: option('V'), M: option('M'), w: option('w'), cotes: option('cotes'), combinaison: selectCombinaison.value || r.gouvernant.combinaison };
}

function dessinCourant(e: NonNullable<typeof dernier>): string {
  return e.phases === null ? coupeEtDiagrammes(e.calcul, e.resultat, optionsDessin(e.resultat)) : dessinPhasage(e.calcul, e.phases, vuePhase, optionsDessin(e.resultat));
}

function rendreVuesPhases(rp: ResultatPhases | null): void {
  zones.vuesPhases.hidden = rp === null;
  if (rp === null) return void (zones.vuesPhases.innerHTML = '');
  if (typeof vuePhase === 'number' && vuePhase >= rp.phases.length) vuePhase = 'enveloppe';
  const bouton = (v: 'enveloppe' | number, t: string): string => `<button type="button" data-vue-phase="${v}" aria-pressed="${v === vuePhase}">${t}</button>`;
  zones.vuesPhases.innerHTML = bouton('enveloppe', T('Enveloppe', 'Envelope')) + rp.phases.map((x, i) => bouton(i, x.phase.nom)).join('');
}

function renduDessin(): void {
  zones.coupe.innerHTML = dernier === null ? '' : dessinCourant(dernier);
  zones.kranz.innerHTML = dernier === null ? '' : kranzSvg(dernier.calcul, dernier.resultat);
  zones.stabilite.innerHTML = dernier === null ? '' : stabiliteSvg(dernier.calcul, dernier.resultat);
}

function remplirCombinaisons(r: Resultat): void {
  const avant = selectCombinaison.value;
  const noms = r.combinaisons.map((c) => c.nom);
  selectCombinaison.innerHTML = r.combinaisons.map((c) => `<option value="${c.nom}">${nomCombinaison(c.nom).replace('γ_E', 'γE').replace('γ_Re', 'γRe')}</option>`).join('');
  selectCombinaison.value = noms.includes(avant) ? avant : r.gouvernant.combinaison;
}

function viderResultats(): void {
  dernier = null;
  rendreVuesPhases(null);
  zones.verdicts.innerHTML = '';
  zones.volets.innerHTML = '';
  renduDessin();
}

function recalculer(): void {
  memoriser();
  ajusterAffichage();
  const lecture = lireSaisie(saisie);
  if (!lecture.ok) {
    montrerErreur(lecture.message);
    return viderResultats();
  }
  let resultat: Resultat;
  let phases: ResultatPhases | null;
  try {
    resultat = verifier(lecture.calcul);
    phases = verifierPhasage(lecture.calcul);
  } catch (e) {
    montrerErreur(messageDErreur(e));
    return viderResultats();
  }
  montrerErreur(null);
  dernier = { calcul: lecture.calcul, resultat, phases };
  remplirCombinaisons(resultat);
  rendreVuesPhases(phases);
  zones.verdicts.innerHTML = phases === null ? verdictsHtml(lecture.calcul, resultat) : verdictsPhasesHtml(lecture.calcul, phases);
  zones.volets.innerHTML = (phases === null ? '' : tableauPhasesHtml(lecture.calcul, phases)) + voletsHtml(resultat);
  renduDessin();
}

function lireEdition(cible: EventTarget | null): void {
  if (!(cible instanceof HTMLInputElement || cible instanceof HTMLSelectElement)) return;
  const d = cible.dataset;
  const coche = cible instanceof HTMLInputElement && cible.type === 'checkbox';
  const valeur = coche ? (cible as HTMLInputElement).checked : cible.value;
  if (d.champ !== undefined) {
    (saisie as unknown as Racine)[d.champ] = valeur;
    if (d.champ === 'phasage' && saisie.phasage && saisie.phases.length === 0) saisie.phases = phasesGenerees(saisie);
  } else if (d.liste === 'phases') {
    const p = saisie.phases[Number(d.i)];
    if (p === undefined) return;
    if (d.appui !== undefined) {
      const coches = new Set(p.appuis.filter((n) => n !== d.appui));
      if (valeur === true) coches.add(d.appui);
      p.appuis = saisie.appuis.map((a) => a.nom).filter((n) => coches.has(n));
    } else if (d.sous === 'H' || d.sous === 'zEau') {
      p[d.sous] = String(valeur);
    }
  } else if (d.liste === 'couches' || d.liste === 'appuis' || d.liste === 'charges') {
    const element = saisie[d.liste][Number(d.i)] as unknown as Racine | undefined;
    if (element === undefined || d.sous === undefined) return;
    // Un appui renomme le reste dans les phases.
    if (d.liste === 'appuis' && d.sous === 'nom') {
      const ancien = String(element.nom);
      for (const p of saisie.phases) p.appuis = p.appuis.map((n) => (n === ancien ? String(valeur) : n));
    }
    element[d.sous] = valeur;
    if (d.liste === 'charges' && d.sous === 'type') zones.charges.innerHTML = chargesHtml(saisie);
  } else {
    return;
  }
  // Le tableau des phases reflete les appuis, H et l'eau : redessine sauf pendant sa propre saisie.
  if (!zones.phases.contains(cible)) zones.phases.innerHTML = phasesHtml(saisie);
  recalculer();
}

formulaire.addEventListener('input', (e) => lireEdition(e.target));
for (const o of document.querySelectorAll<HTMLInputElement>('[data-option]')) o.addEventListener('input', renduDessin);
selectCombinaison.addEventListener('input', renduDessin);

const cartouche = () => ({ projet: champProjet.value, element: champElement.value, date: new Date().toISOString().slice(0, 10) });

function ajouter(liste: string): void {
  if (liste === 'couches') {
    const n = saisie.couches.length + 1;
    saisie.couches.push({ ...saisie.couches[saisie.couches.length - 1], nom: `${T('Couche', 'Layer')} ${n}`, h: '1' });
  }
  if (liste === 'appuis') saisie.appuis.push(nouvelAppui(saisie.appuis.length + 1));
  if (liste === 'charges') saisie.charges.push(nouvelleCharge());
  if (liste === 'phases') {
    const p = saisie.phases[saisie.phases.length - 1];
    saisie.phases.push(p === undefined ? { H: '', appuis: [], zEau: '' } : { ...p, appuis: [...p.appuis] });
  }
}

function retirer(liste: string, i: number): void {
  if (liste === 'couches' && saisie.couches.length > 1) saisie.couches.splice(i, 1);
  if (liste === 'appuis') {
    const nom = saisie.appuis[i]?.nom;
    saisie.appuis.splice(i, 1);
    for (const p of saisie.phases) p.appuis = p.appuis.filter((n) => n !== nom);
  }
  if (liste === 'charges') saisie.charges.splice(i, 1);
  if (liste === 'phases') saisie.phases.splice(i, 1);
}

function trouverDelta(): void {
  const p = deltaPassifPropose(saisie);
  if (p === 'deja') return montrerErreur(T('L’équilibre vertical est déjà satisfait dans toutes les phases : δ passif inchangé.', 'Vertical equilibrium is already satisfied in every phase: passive δ unchanged.'));
  if (p === null) return montrerErreur(T('Aucun δ passif ne satisfait l’équilibre vertical avec cette saisie (ou saisie à corriger).', 'No passive δ satisfies vertical equilibrium with this input (or the input needs correcting).'));
  saisie.couches.forEach((c, i) => { c.kDeltaP = p.couches[i]; });
  rendreListes();
  recalculer();
}

document.addEventListener('click', (evenement) => {
  if (!(evenement.target instanceof HTMLElement)) return;
  const bouton = evenement.target.closest('button');
  if (bouton === null) return;
  const d = bouton.dataset;
  if (d.generation === '1re' || d.generation === '2e') {
    saisie.generation = d.generation;
    return recalculer();
  }
  if (d.vuePhase !== undefined) {
    vuePhase = d.vuePhase === 'enveloppe' ? 'enveloppe' : Number(d.vuePhase);
    rendreVuesPhases(dernier?.phases ?? null);
    return renduDessin();
  }
  const action = d.action;
  if (action === undefined) return;
  if (action === 'generer-phases') {
    saisie.phases = phasesGenerees(saisie);
    rendreListes();
    return recalculer();
  }
  if ((action === 'ajouter' || action === 'retirer') && d.liste !== undefined) {
    if (action === 'ajouter') ajouter(d.liste);
    else retirer(d.liste, Number(d.i));
    rendreListes();
    return recalculer();
  }
  if (action === 'trouver-fiche') {
    if (dernier === null) return montrerErreur(T('Aucun calcul valide : corriger la saisie.', 'No valid calculation: correct the input.'));
    const L = longueurProposee(dernier.calcul, dernier.resultat);
    if (L === null) return montrerErreur(T('Aucune longueur n’équilibre la paroi avec cette saisie.', 'No length balances the wall with this input.'));
    saisie.L = L;
    ecrireSaisie();
    return recalculer();
  }
  if (action === 'trouver-delta') {
    // Recherche de quelques secondes : le bouton l'annonce, le calcul part apres l'affichage.
    if (bouton.disabled) return;
    const libelle = bouton.textContent;
    bouton.disabled = true;
    bouton.textContent = T('Recherche…', 'Searching…');
    window.setTimeout(() => {
      try {
        trouverDelta();
      } finally {
        bouton.disabled = false;
        bouton.textContent = libelle;
      }
    }, 30);
    return;
  }
  if (action === 'enregistrer') return telecharger('parois.json', serialiser(saisie), 'application/json;charset=utf-8');
  if (action === 'reinitialiser') {
    saisie = saisieParDefaut();
    ecrireSaisie();
    rendreListes();
    return recalculer();
  }
  if (!action.startsWith('exporter-')) return;
  if (dernier === null) return montrerErreur(T('Aucun calcul valide à exporter : corriger la saisie.', 'No valid calculation to export: correct the input.'));
  const e = dernier;
  if (action === 'exporter-note' || action === 'exporter-note-pdf') {
    const noteCalc = noteDuCalcul(e.calcul, e.resultat, cartouche());
    // PDF construit au clic ; en cas d'echec, la note HTML prend le relais.
    if (action === 'exporter-note-pdf') void telechargerNotePdf('parois-note.pdf', noteCalc, '').catch(() => ouvrirOuTelecharger('parois-note.html', noteDeCalculHtml(noteCalc, '')));
    else ouvrirOuTelecharger('parois-note.html', noteDeCalculHtml(noteCalc, ''));
  } else if (action === 'exporter-coupe') {
    telecharger('parois-coupe.svg', svgAutonome(dessinCourant(e), ''), 'image/svg+xml;charset=utf-8');
  } else if (action === 'exporter-excel') {
    const classeur = classeurDuCalcul(e.calcul, e.resultat, e.phases, { ...cartouche(), titre: exige<HTMLElement>('header h1').textContent ?? 'parois' });
    const f = fichierExcel(classeur, e.calcul.donnees.norme.generation);
    telecharger(f.nom, f.octets, TYPE_XLSX);
  } else if (action === 'exporter-resultats') {
    const blocs = [{ titre: T('Données', 'Input'), lignes: blocEntrees(e.calcul), note: null }, ...blocsResultat(e.resultat)];
    telecharger('parois-resultats.csv', resultatsEnCsv(blocsEnTexte(blocs)), 'text/csv;charset=utf-8');
  }
});

exige<HTMLInputElement>('[data-role="ouvrir"]').addEventListener('change', async (e) => {
  const entree = e.target as HTMLInputElement;
  const f = entree.files?.[0];
  entree.value = '';
  if (f === undefined) return;
  try {
    saisie = relire(await f.text());
  } catch (err) {
    return montrerErreur(messageDErreur(err));
  }
  ecrireSaisie();
  rendreListes();
  recalculer();
});

try {
  const c = JSON.parse(window.localStorage.getItem(CLE_CARTOUCHE) ?? '{}') as { projet?: unknown; element?: unknown };
  champProjet.value = typeof c.projet === 'string' ? c.projet : '';
  champElement.value = typeof c.element === 'string' ? c.element : '';
} catch {
  // Cartouche illisible : champs vides.
}
for (const champ of [champProjet, champElement]) {
  champ.addEventListener('input', () => {
    try {
      window.localStorage.setItem(CLE_CARTOUCHE, JSON.stringify({ projet: champProjet.value, element: champElement.value }));
    } catch {
      // Stockage indisponible : la page fonctionne sans.
    }
  });
}

ecrireSaisie();
rendreListes();
recalculer();

/**
 * Colonnes redimensionnables (aedificium-ui) : la saisie, la coupe et les resultats se partagent la largeur au
 * gre de l'utilisateur, largeurs gardees dans ce navigateur, double-clic pour revenir
 * aux largeurs par defaut. Seulement au-dessus de 78rem ; en dessous, la feuille de
 * style empile les colonnes et rien n'est applique.
 */
const grille = document.querySelector('main');
if (grille instanceof HTMLElement) {
  brancherColonnes(grille, {
    cle: 'parois',
    minimums: [288, 320, 256],
    actifSi: '(min-width: 78.01rem)',
    libelle:
      langueCourante() === 'en'
        ? 'Drag to resize the columns; double-click: default widths'
        : 'Tirer pour redimensionner les colonnes ; double-clic : largeurs par défaut',
  });
}

// Hors navigateur (tests), pas de service worker.
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  void import('./pwa').then((m) => m.enregistrerServiceWorker());
}
