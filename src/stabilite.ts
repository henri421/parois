/**
Stabilite generale du site autour de la paroi (lot G6b) : Bishop simplifie de sol-ec7, cercles
passant sous le pied. Noyau pur.

Modele (x horizontal, paroi en x = 0, terrain soutenu en x > 0 ; y altitude, surface cote terre en
y = 0) :
  - profil : fond de fouille a y = -H pour x < 0, surface a y = 0 pour x > 0 ;
  - couches horizontales de la saisie (phi = 0 : non drainee, c = c_u) ; la derniere se prolonge ;
  - ligne piezometrique a -zFouille cote fouille et -zTerre cote terre (hydrostatique) ;
  - la paroi est une zone tres resistante de -L a la surface, sur 0,6 m centree sur x = 0 : un
    cercle qui la coupe n'est pas critique, la recherche passe sous le pied ;
  - charges reparties et en bande cote terre, permanentes (G) ou variables (Q) ;
  - tirant : armature horizontale a la cote du milieu du scellement, de la paroi au bout du
    scellement, force T = min(Rt ; rpo (x1 - xCoupe)) avec rpo = Rt / longueur scellee projetee :
    force entiere si le cercle coupe la longueur libre, partielle s'il coupe le scellement, nulle au-
    dela. Rt = composante horizontale de la plus petite force de calcul du tirant dans les
    combinaisons de la paroi (force favorable), par metre de paroi ;
  - butons : internes a la fouille, non comptes.
Combinaisons : celles de stabilite generale de sol-ec7 pour la norme de la paroi (les coefficients
modifies a la main de la paroi ne s'appliquent pas ici).
*/
import {
  analyserCercle,
  combinaisonsStabilite1g,
  combinaisonsStabilite2g,
  profil1g,
  profil2g,
  profilAnb2022,
  rechercherCercleCritique,
  type Cercle,
  type CombinaisonStabilite,
  type CoucheTalus,
  type DonneesBishop,
  type ResultatCercle,
} from 'sol-ec7';
import { GAMMA_W, type DonneesParoi, type ResultatParoi } from './parois';
import type { GeometrieKranz } from './kranz';

const RAD = Math.PI / 180;
const DEMI_PAROI = 0.3;
const NB_TRANCHES = 100;

export interface ResultatStabiliteParoi {
  nom: string;
  cercle: Cercle;
  F: number;
  taux: number;
  conforme: boolean;
  /** Forces de tirant comptees (kN/m) et cote de leur armature. */
  tirants: { y: number; xCoupe: number; T: number }[];
  avertissements: string[];
}

/** Combinaisons de stabilite generale de la norme de la paroi. */
export function combinaisonsParoi(d: DonneesParoi): CombinaisonStabilite[] {
  const n = d.norme;
  if (n.generation === 2) return combinaisonsStabilite2g(n.cc, profil2g());
  if (n.profil === 'anb') return combinaisonsStabilite1g('DA1', profilAnb2022(n.risque));
  return combinaisonsStabilite1g(n.approche, n.profil1g ?? profil1g());
}

/** Rt de chaque tirant (kN/m, horizontal), dans l'ordre de d.appuis ; 0 pour un buton. */
export function forcesTirants(d: DonneesParoi, r: ResultatParoi): number[] {
  return d.appuis.map((a, i) => {
    if (a.type !== 'tirant') return 0;
    const forces = r.combinaisons.map((c) => Math.max(0, (c.appuis[i]?.axial ?? 0) / a.entraxe));
    return forces.length ? Math.min(...forces) * Math.cos(a.inclinaison * RAD) : 0;
  });
}

/** Donnees de Bishop du site pour une combinaison. */
export function donneesBishopParoi(
  d: DonneesParoi,
  cb: CombinaisonStabilite,
  geometries: readonly (GeometrieKranz | null)[],
  Rt: readonly number[],
): DonneesBishop {
  const X = 3 * d.L;
  const profil = [
    { x: -X, y: -d.H },
    { x: 0, y: -d.H },
    { x: 0.01, y: 0 },
    { x: X, y: 0 },
  ];
  let t = 0;
  const couches: CoucheTalus[] = d.couches.map((c, i) => {
    t += c.h;
    const base = i === d.couches.length - 1 ? -(d.L + 4 * X) : -t;
    const commun = { nom: c.nom, base, gamma: c.gamma, gammaSat: c.gammaSat };
    return c.phi > 0
      ? { ...commun, drainage: 'draine' as const, phi: c.phi * RAD, c: c.c }
      : { ...commun, drainage: 'non_draine' as const, cu: c.c };
  });
  const piezo = [
    { x: -X, y: -d.eau.zFouille },
    { x: 0, y: -d.eau.zFouille },
    { x: 0.01, y: -d.eau.zTerre },
    { x: X, y: -d.eau.zTerre },
  ];
  const bandes = d.charges.flatMap((c) => {
    const nature = c.nature === 'permanente' ? ('G' as const) : ('Q' as const);
    if (c.type === 'repartie') return [{ x0: 0.01, x1: X, q: c.q, nature }];
    if (c.type === 'bande') return [{ x0: c.a, x1: c.a + c.b, q: c.q, nature }];
    return [];
  });
  const beton: CoucheTalus = { nom: 'paroi', base: -d.L, gamma: d.couches[0].gamma, gammaSat: d.couches[0].gammaSat, drainage: 'draine', phi: 45 * RAD, c: 10000 };
  const renforts = d.appuis.flatMap((a, i) => {
    const g = geometries[i];
    if (a.type !== 'tirant' || !g || !(Rt[i] > 0)) return [];
    const inc = a.inclinaison * RAD;
    const sMilieu = g.libre + g.scellement / 2;
    const x1 = (g.libre + g.scellement) * Math.cos(inc);
    const lb = g.scellement * Math.cos(inc);
    return [{ y: -(a.z + sMilieu * Math.sin(inc)), x0: 0, x1, Rt: Rt[i], rpo: Rt[i] / Math.max(lb, 1e-6) }];
  });
  return {
    profil,
    couches,
    zones: [{ xMin: -DEMI_PAROI, xMax: DEMI_PAROI, yMin: -d.L, couche: beton }],
    piezo,
    gammaW: GAMMA_W,
    bandes,
    combinaison: cb,
    nbTranches: NB_TRANCHES,
    renforts,
  };
}

function resultat(nom: string, cercle: Cercle, r: Extract<ResultatCercle, { valide: true }>): ResultatStabiliteParoi {
  return { nom, cercle, F: r.F, taux: r.taux, conforme: r.taux <= 1, tirants: r.renforts, avertissements: r.avertissements };
}

/**
 * Stabilite generale, une entree par combinaison : cercle critique sous le pied (ou cercle impose).
 * Leve si aucun cercle valide n'est trouve, ou si le cercle impose est invalide.
 */
export function verifierStabiliteParoi(
  d: DonneesParoi,
  r: ResultatParoi,
  geometries: readonly (GeometrieKranz | null)[],
  cercle: Cercle | null = null,
): ResultatStabiliteParoi[] {
  const Rt = forcesTirants(d, r);
  return combinaisonsParoi(d).map((cb) => {
    const donnees = donneesBishopParoi(d, cb, geometries, Rt);
    if (cercle) {
      const a = analyserCercle(donnees, cercle);
      if (!a.valide) throw new Error(`Stabilité générale : cercle imposé invalide (${cb.nom}) : ${a.motif}.`);
      return resultat(cb.nom, cercle, a);
    }
    const t = rechercherCercleCritique(donnees, { xGaucheMax: -DEMI_PAROI });
    if (!t) throw new Error(`Stabilité générale : aucun cercle valide sous le pied (${cb.nom}).`);
    return resultat(cb.nom, t.cercle, t.resultat);
  });
}
