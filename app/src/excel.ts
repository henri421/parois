/**
 * Classeur Excel du calcul courant (fiche 11.3). Module PUR : la description vient du noyau
 * (`classeurParois`), la mise en page d'aedificium-ui ; ici, seulement les entrees du classeur,
 * le cartouche et la traduction des libelles du noyau.
 */

import { classeurDeCalcul, nomDeFichierXlsx, traduireSource, type CartoucheXlsx, type ClasseurCalcul } from 'aedificium-ui';
import { verifierAcier } from '../../src/acier';
import { verifierPanneau } from '../../src/beton';
import { verifierFond } from '../../src/fond';
import { verifierPieuArme } from '../../src/pieux-secants';
import { verifierPalplancheParoi } from '../../src/palplanches';
import { verifierBlindageDuCalcul } from './form';
import { classeurParois, type EntreesClasseur } from '../../src/formules';
import type { ResultatPhases } from '../../src/phases';
import { calculDePhase, type Calcul, type Resultat } from './form';
import { normeDuCalcul } from './note';
import { phraseClasseur, T } from './textes';
import { VERSION_OUTIL } from './version';

export const TYPE_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Entrees du noyau : un cas sans phasage, un cas par phase avec (la finale en dernier). */
export function entreesClasseur(calcul: Calcul, r: Resultat, phases: ResultatPhases | null): EntreesClasseur {
  const n = phases?.phases.length ?? 0;
  const cas = phases === null
    ? [{ nom: '', d: calcul.donnees, r, fond: verifierFond(calcul.donnees, r), acier: verifierAcier(calcul.donnees, r, calcul.acier) }]
    : phases.phases.map((x, i) => {
      const c = calculDePhase(calcul, x.phase, i === n - 1);
      return { nom: x.phase.nom, d: c.donnees, r: x.resultat, fond: x.fond, acier: verifierAcier(c.donnees, x.resultat, c.acier) };
    });
  const bli = verifierBlindageDuCalcul(calcul, r);
  return {
    cas, donneesAcier: calcul.acier, phasage: phases, global: r.global, kranz: r.kranz, geometriesKranz: calcul.kranz, stabilite: r.stabilite,
    panneau: calcul.panneau === null ? null : { donnees: calcul.panneau, resultat: verifierPanneau(r, calcul.panneau) },
    pieu: calcul.pieu === null ? null : { donnees: calcul.pieu, resultat: verifierPieuArme(r, calcul.pieu) },
    palplanche: calcul.palplanche === null ? null : { donnees: calcul.palplanche, resultat: verifierPalplancheParoi(r, calcul.palplanche) },
    blindage: calcul.blindage === null || bli === null ? null : { donnees: calcul.blindage, resultat: bli },
  };
}

const source = (s: string | undefined): string | undefined => (s === undefined ? s : s.startsWith('ILNAS') ? traduireSource(s) : phraseClasseur(s));

/** Classeur traduit dans la langue courante (les libelles du noyau sont en francais). */
export function classeurDuCalcul(
  calcul: Calcul,
  r: Resultat,
  phases: ResultatPhases | null,
  infos: { titre: string; projet: string; element: string; date: string }
): ClasseurCalcul {
  const cartouche: CartoucheXlsx = {
    titre: infos.titre,
    projet: infos.projet,
    element: infos.element.trim() === '' ? T('Paroi', 'Wall') : infos.element,
    outil: 'parois',
    version: VERSION_OUTIL,
    norme: normeDuCalcul(calcul.donnees),
    date: infos.date,
  };
  const c = classeurParois(entreesClasseur(calcul, r, phases), cartouche);
  const p = phraseClasseur;
  const p_ = (t: string | undefined): string | undefined => (t === undefined ? t : p(t));
  return {
    ...c,
    donnees: c.donnees.map((g) => ({
      titre: p(g.titre),
      lignes: g.lignes.map((l) => ({ ...l, grandeur: p(l.grandeur), source: source(l.source), valeur: typeof l.valeur === 'string' ? p(l.valeur) : l.valeur })),
    })),
    calcul: c.calcul.map((g) => ({ titre: p(g.titre), lignes: g.lignes.map((l) => ({ ...l, grandeur: p(l.grandeur), clause: p_(l.clause) })) })),
    verifications: c.verifications.map((v) => ({ ...v, nom: p(v.nom), clause: p_(v.clause) })),
  };
}

/** Octets et nom du fichier. */
export function fichierExcel(c: ClasseurCalcul, generation: 1 | 2): { nom: string; octets: Uint8Array } {
  return {
    nom: nomDeFichierXlsx('parois', c.cartouche.element, generation === 2 ? '2e-generation' : '1re-generation', c.cartouche.date),
    octets: classeurDeCalcul(c),
  };
}
