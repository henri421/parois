/**
 * Fond de fouille et equilibre vertical d'une paroi encastree.
 *
 * - Soulevement hydraulique (HYD) au pied, cote fouille, en presence d'ecoulement : colonne de sol
 *   entre le fond de fouille et le pied, surpression Δu = γw.h_r au pied. h_r par la formule approchee de
 *   l'EAU reprise dans le rapport JRC EUR 26227 EN (2013), A.6.2 : h_r = h / (1 + ∛(h′/t + 1)), h perte
 *   de charge totale, t = L − z_fouille, h′ = z_fouille − max(z_terre, 0) chemin dans le sol cote terre
 *   au-dessus du niveau d'eau cote fouille (sol homogene, fouille large). Le gradient uniforme du noyau,
 *   qui garde les pressions d'eau sur la paroi, sous-estime la perte de charge concentree au pied
 *   (exemple A.6.2 : 16,5 kPa au lieu de 21,3) ; il n'est plus employe pour le HYD. 2e generation : EN 1997-1:2024, 8.1.4.2, Δu ≤ γHYD.σ′v0 (γHYD = 0,67, note 2).
 *   1re generation : EN 1997-1:2004, 2.4.7.5, γG;dst = 1,35 sur la force d'ecoulement et γG;stb = 0,90
 *   sur le poids deja-jauge (ANB 2022, tableau A.17, sans ecart a la valeur recommandee).
 * - Soulevement du fond en sol fin non draine (EN 1997-3:2025, 7.6.6 et D.7, formules D.24 a D.26,
 *   Bjerrum et Eide) : γ.He + qa ≤ Nc.cu, avec les coefficients de chaque combinaison (actions, γcu,
 *   γR = γRe). En 1re generation, la meme methode est appliquee, choix de l'outil.
 * - Equilibre vertical (EN 1997-3:2025, 7.6.4 et D.12 ; EN 1997-1:2004, 9.7.5) : la composante
 *   verticale de la butee mobilisee, dirigee vers le haut, doit etre equilibree par les forces dirigees
 *   vers le bas : composantes verticales des appuis, composante verticale de la poussee, poids propre.
 *   Integration sur toute la hauteur, choix de l'outil.
 */

import {
  GAMMA_W, coucheEn, gradientHydraulique, jeuxParoi, poids, pressionsEn, verifierParoi,
  type DonneesParoi, type ResultatParoi,
} from './parois';

const rad = (d: number): number => (d * Math.PI) / 180;

export interface VerificationHyd {
  /** Gradient moyen dans la colonne, h_r / t. */
  gradient: number;
  /** Surpression au pied cote fouille (kPa). */
  du: number;
  /** Contrainte effective verticale au pied cote fouille, sans ecoulement (kPa). */
  sigma: number;
  Ed: number;
  Rd: number;
  taux: number;
}

export interface FondCombinaison {
  combinaison: string;
  Nc: number;
  /** cu de calcul (kPa). */
  cu: number;
  Ed: number;
  Rd: number;
  taux: number;
}

export type VerificationFondFouille =
  | { applicable: false; motif: 'draine' | 'largeur' }
  | { applicable: true; combinaisons: FondCombinaison[] };

export interface VerticalCombinaison {
  combinaison: string;
  /** Composantes verticales par metre de paroi (kN/m), positives dans le sens indique. */
  appuisBas: number;
  pousseeBas: number;
  poidsParoi: number;
  buteeHaut: number;
  taux: number;
  /** Force nette vers le bas a reprendre en pied (kN/m), nulle si negative. */
  netBas: number;
  /** EAB R 9, 4 : vrai si le calcul sans actions variables (favorables a Sigma V) gouverne. */
  variablesEcartees: boolean;
}

export interface ResultatFond {
  /** null sans ecoulement. */
  hyd: VerificationHyd | null;
  fond: VerificationFondFouille;
  vertical: VerticalCombinaison[];
}

/** Coefficient de Bjerrum et Eide, formules D.25 et D.26 ; longueur nulle = fouille infinie. */
export function facteurNc(He: number, B: number, longueur: number | null): number {
  const forme = 1 + 0.2 * (longueur === null ? 0 : B / longueur);
  return He / B <= 2.5 ? 5 * (1 + (0.2 * He) / B) * forme : 7.5 * forme;
}

/** Charge residuelle au pied, cote fouille (EAU, rapport JRC 2013, A.6.2) : h / (1 + ∛(h′/t + 1)). */
export function chargeAuPied(h: number, hPrime: number, t: number): number {
  return h / (1 + Math.cbrt(Math.max(0, hPrime) / t + 1));
}

function hyd(d: DonneesParoi): VerificationHyd | null {
  if (gradientHydraulique(d, d.L) <= 0) return null;
  const { zTerre, zFouille } = d.eau;
  const t = d.L - zFouille;
  if (!(t > 0)) return null;
  const hr = chargeAuPied(zFouille - zTerre, zFouille - Math.max(zTerre, 0), t);
  const i = hr / t;
  const du = GAMMA_W * hr;
  const sigma = poids(d, d.H, d.L, zFouille) + GAMMA_W * Math.max(0, d.H - zFouille) - GAMMA_W * (d.L - zFouille);
  const [Ed, Rd] = d.norme.generation === 2 ? [du, 0.67 * sigma] : [1.35 * du, 0.9 * sigma];
  return { gradient: i, du, sigma, Ed, Rd, taux: Rd > 0 ? Ed / Rd : Infinity };
}

function surcharges(d: DonneesParoi): { qG: number; qQ: number } {
  let qG = 0;
  let qQ = 0;
  for (const c of d.charges) {
    if (c.type !== 'repartie') continue;
    if (c.nature === 'permanente') qG += c.q;
    else qQ += c.q;
  }
  return { qG, qQ };
}

function fondFouille(d: DonneesParoi): VerificationFondFouille {
  const c = coucheEn(d, d.H + 1e-6);
  if (c.phi > 0) return { applicable: false, motif: 'draine' };
  const B = d.fouille?.B ?? null;
  if (B === null || !(B > 0)) return { applicable: false, motif: 'largeur' };
  const Nc = facteurNc(d.H, B, d.fouille?.longueur ?? null);
  const { qG, qQ } = surcharges(d);
  const poidsTerres = poids(d, 0, d.H, d.eau.zTerre);
  return {
    applicable: true,
    combinaisons: jeuxParoi(d).map((j) => {
      const Ed = j.gE * (j.gG * (poidsTerres + qG) + j.gQ * qQ);
      const cu = c.c / j.gCu;
      const Rd = (Nc * cu) / j.gRe;
      return { combinaison: j.nom, Nc, cu, Ed, Rd, taux: Ed / Rd };
    }),
  };
}

const PAS = 2000;

/** Integrale par points milieux d'une fonction de la profondeur sur [a, b]. */
function integrale(a: number, b: number, f: (z: number) => number): number {
  const h = (b - a) / PAS;
  let s = 0;
  for (let k = 0; k < PAS; k += 1) s += f(a + (k + 0.5) * h);
  return s * h;
}

/**
 * EAB R 9, 4 (2014, section 4.7) et principe de l'Eurocode : une action variable favorable a Sigma V n'est pas
 * comptee. Le calcul est refait sans actions variables et le plus defavorable des deux est retenu.
 */
function vertical(d: DonneesParoi, r: ResultatParoi): VerticalCombinaison[] {
  const avec = verticalSimple(d, r);
  const variables = d.charges.some((c) => c.nature === 'variable');
  if (!variables) return avec;
  const dSans: DonneesParoi = { ...d, charges: d.charges.filter((c) => c.nature !== 'variable') };
  const sans = verticalSimple(dSans, verifierParoi(dSans));
  return avec.map((v, k) => (sans[k].taux > v.taux ? { ...sans[k], variablesEcartees: true } : v));
}

function verticalSimple(d: DonneesParoi, r: ResultatParoi): VerticalCombinaison[] {
  const G = d.poidsParoi ?? 0;
  return jeuxParoi(d).map((j, k) => {
    const res = r.combinaisons[k];
    const appuisBas = d.appuis.reduce((s, a, i) => s + (res.appuis[i].axial / a.entraxe) * Math.sin(rad(a.inclinaison)), 0);
    const tan = (phi: number, kDelta: number): number => kDelta * Math.tan(Math.atan(Math.tan(rad(phi)) / j.gPhi));
    const pousseeBas = j.gE * integrale(0, d.L, (z) => {
      const c = coucheEn(d, z);
      // Berlinoise : pas de poussee sous le fond de fouille (T2), donc pas d'adherence active non plus.
      if (d.berlinoise && z >= d.H) return 0;
      if (c.phi <= 0) return c.kDeltaA * (c.c / j.gCu);
      const p = pressionsEn(d, j, z, 0, d.L);
      return (j.gG * p.eG + j.gQ * p.eQ) * tan(c.phi, c.kDeltaA);
    });
    const buteeHaut = j.gE * (res.mobilisation / j.gRe) * integrale(d.H, d.L, (z) => {
      const c = coucheEn(d, z);
      if (c.phi <= 0) return c.kDeltaP * (c.c / j.gCu);
      return pressionsEn(d, j, z, 0, d.L).butee * tan(c.phi, c.kDeltaP);
    });
    const bas = appuisBas + pousseeBas + G;
    return {
      combinaison: j.nom, appuisBas, pousseeBas, poidsParoi: G, buteeHaut,
      taux: bas > 0 ? buteeHaut / bas : Infinity,
      netBas: Math.max(0, bas - buteeHaut),
      variablesEcartees: false,
    };
  });
}

export function verifierFond(d: DonneesParoi, r: ResultatParoi): ResultatFond {
  return { hyd: hyd(d), fond: fondFouille(d), vertical: vertical(d, r) };
}
