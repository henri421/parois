/**
Stabilite du massif d'ancrage : methode de Kranz (EAU 2012, R 10 ; EN 1997-1:2004 §9.7.5 renvoie
aux methodes reconnues). Lot G6a. Noyau pur.

Bloc de sol limite par la paroi (de la surface au pied theorique F), la ligne de glissement
profonde F -> B, ou B est le milieu du scellement du tirant, et l'ecran fictif vertical passant
par B jusqu'a la surface. Forces sur le bloc :
  - poids effectif W (gamma au-dessus de la nappe cote terre, gammaSat - gamma_w au-dessous ;
    la pression hydrostatique sur le contour ferme se reduit a la poussee d'Archimede), plus la
    surcharge uniforme sur la largeur du bloc ;
  - reaction de la poussee active sur la paroi, de 0 a F, inclinee de delta_a (k_delta,a) ;
  - poussee active sur l'ecran fictif, de 0 a B, horizontale (delta = 0) ;
  - reaction Q sur la ligne profonde, inclinee de phi' sur la normale, et cohesion c' l ;
  - force d'ancrage possible A_poss, dans l'axe du tirant.
Deux equations d'equilibre donnent Q et A_poss.

Coefficients : les parametres du sol sont ceux de la combinaison (phi'_d, c'_d) ; les charges
restent caracteristiques ; R_d = A_poss / gamma_R;e (butee) et E_d = effort de calcul du tirant
dans la combinaison, ramene au metre de paroi. La surcharge variable est comptee ou non, selon le
plus defavorable.

Repere : x horizontal depuis la paroi vers le terrain soutenu, z profondeur sous la surface cote
terre (positive vers le bas). Unites : m, kN/m, kPa, kN/m3, angles en degres a la saisie.
*/
import { GAMMA_W, coefficientKq, jeuxParoi, type Couche, type DonneesParoi, type ResultatParoi } from './parois';

const RAD = Math.PI / 180;
const PAS = 0.01;
const COLONNES = 400;

/** Geometrie de Kranz d'un tirant : longueur libre et longueur scellee (m). */
export interface GeometrieKranz {
  libre: number;
  scellement: number;
}

export interface EntreeKranz {
  couches: Couche[];
  /** Nappe cote terre (m sous la surface). */
  zTerre: number;
  /** Surcharges uniformes caracteristiques en surface (kPa). */
  qG: number;
  qQ: number;
  /** Pied theorique F sur la paroi (m). */
  zF: number;
  /** Tete du tirant (m) et inclinaison sous l'horizontale (degres). */
  zA: number;
  inclinaison: number;
  /** Distance de la tete au point B le long du tirant (m). */
  s: number;
  /** Diviseurs des parametres du sol. */
  gPhi: number;
  gC: number;
  gCu: number;
}

export interface ResultatKranzBrut {
  B: { x: number; z: number };
  /** Inclinaison de la ligne profonde sur l'horizontale (degres), positive si F est sous B. */
  theta: number;
  W: number;
  Eah: number;
  E1h: number;
  Q: number;
  /** Force d'ancrage possible (kN/m, dans l'axe du tirant) ; Infinity si le bloc tient seul. */
  Aposs: number;
  /** Vrai si la surcharge variable est comptee dans le cas retenu. */
  avecQ: boolean;
  alertes: string[];
}

/** Couche a la profondeur z ; la derniere se prolonge. */
function coucheA(couches: Couche[], z: number): Couche {
  let t = 0;
  for (const c of couches) {
    t += c.h;
    if (z < t) return c;
  }
  return couches[couches.length - 1];
}

/** Contrainte verticale effective a la profondeur z, sans surcharge. */
function sigmaV(couches: Couche[], zTerre: number, z: number): number {
  let s = 0;
  for (let y = 0; y < z - 1e-12; y += PAS) {
    const h = Math.min(PAS, z - y);
    const c = coucheA(couches, y + h / 2);
    s += h * (y + h / 2 < zTerre ? c.gamma : c.gammaSat - GAMMA_W);
  }
  return s;
}

/** Parametres de calcul d'une couche. */
function calcul(c: Couche, e: EntreeKranz): { phi: number; c: number } {
  if (c.phi > 0) return { phi: Math.atan(Math.tan(c.phi * RAD) / e.gPhi), c: c.c / e.gC };
  return { phi: 0, c: c.c / e.gCu };
}

/** Resultante horizontale de la poussee active de 0 a zBas ; deltaSurPhi : k_delta (0 : ecran fictif). */
function pousseeActive(e: EntreeKranz, q: number, zBas: number, paroi: boolean): number {
  let E = 0;
  let sv = 0;
  for (let z = 0; z < zBas - 1e-12; z += PAS) {
    const h = Math.min(PAS, zBas - z);
    const zm = z + h / 2;
    const c = coucheA(e.couches, zm);
    sv += (h / 2) * (zm < e.zTerre ? c.gamma : c.gammaSat - GAMMA_W);
    const { phi, c: coh } = calcul(c, e);
    let p: number;
    if (phi > 0) {
      // Meme expression que la paroi : composante horizontale, terme de cohesion, minimum 0,1 sigma.
      const da = paroi ? Math.atan(c.kDeltaA * Math.tan(phi)) : 0;
      const Ka = paroi && c.KaImpose !== null ? c.KaImpose / Math.cos(da) : coefficientKq(phi, da, true);
      const Kac = (1 / Math.cos(da) - Ka) / Math.tan(phi);
      p = Math.max((Ka * (sv + q) - Kac * coh) * Math.cos(da), 0.1 * (sv + q));
    } else {
      p = sv + q - 2 * coh;
    }
    E += Math.max(0, p) * h;
    sv += (h / 2) * (zm < e.zTerre ? c.gamma : c.gammaSat - GAMMA_W);
  }
  return E;
}

function resoudre(e: EntreeKranz, q: number): Omit<ResultatKranzBrut, 'avecQ'> {
  const alertes: string[] = [];
  const i = e.inclinaison * RAD;
  const B = { x: e.s * Math.cos(i), z: e.zA + e.s * Math.sin(i) };
  const dx = B.x;
  const dz = e.zF - B.z;
  const len = Math.hypot(dx, dz);
  const theta = Math.atan2(dz, dx);

  // Poids effectif du bloc, par colonnes entre la surface et la ligne profonde.
  let W = q * dx;
  const largeur = dx / COLONNES;
  for (let k = 0; k < COLONNES; k++) {
    const x = (k + 0.5) * largeur;
    const zl = e.zF - (dz * x) / dx;
    W += sigmaV(e.couches, e.zTerre, zl) * largeur;
  }

  // Frottement et cohesion moyens le long de la ligne profonde.
  let tanMoy = 0;
  let cohesion = 0;
  const noms = new Set<string>();
  for (let k = 0; k < 100; k++) {
    const t = (k + 0.5) / 100;
    const c = coucheA(e.couches, e.zF - dz * t);
    noms.add(c.nom);
    const p = calcul(c, e);
    tanMoy += Math.tan(p.phi) / 100;
    cohesion += (p.c * len) / 100;
  }
  if (noms.size > 1) alertes.push('ligne de glissement profonde dans plusieurs couches : frottement moyen le long de la ligne');
  const phiL = Math.atan(tanMoy);

  // Poussees : sur la paroi (reaction sur le bloc) et sur l'ecran fictif.
  const Eah = pousseeActive(e, q, e.zF, true);
  const E1h = pousseeActive(e, q, Math.max(0, B.z), false);
  const cF = coucheA(e.couches, Math.max(0, e.zF - 1e-6));
  const pF = calcul(cF, e);
  const tanDa = pF.phi > 0 ? cF.kDeltaA * Math.tan(pF.phi) : 0;

  // Directions (x, z vers le bas). t : de F vers B ; n : normale vers le bloc.
  const t = { x: dx / len, z: -dz / len };
  const n = { x: -dz / len, z: -dx / len };
  const qd = { x: n.x * Math.cos(phiL) + t.x * Math.sin(phiL), z: n.z * Math.cos(phiL) + t.z * Math.sin(phiL) };
  const ad = { x: -Math.cos(i), z: -Math.sin(i) };
  // Forces connues.
  const K = {
    x: Eah - E1h + cohesion * t.x,
    z: W - Eah * tanDa + cohesion * t.z,
  };
  const det = qd.x * ad.z - qd.z * ad.x;
  if (Math.abs(det) < 1e-9) {
    alertes.push('ligne profonde parallèle au tirant : Kranz sans solution');
    return { B, theta: theta / RAD, W, Eah, E1h, Q: Number.NaN, Aposs: Number.NaN, alertes };
  }
  const Q = (-K.x * ad.z + K.z * ad.x) / det;
  let A = (-qd.x * K.z + qd.z * K.x) / det;
  if (!(A > 0)) {
    alertes.push('le bloc d’ancrage tient sans tirant : pas de rupture profonde');
    A = Infinity;
  }
  return { B, theta: theta / RAD, W, Eah, E1h, Q, Aposs: A, alertes };
}

/**
 * Force d'ancrage possible par la methode de Kranz, avec et sans la surcharge variable : le plus
 * petit des deux. Leve si la geometrie est incoherente.
 */
export function kranz(e: EntreeKranz): ResultatKranzBrut {
  if (!(e.s > 0)) throw new Error('Kranz : la distance au milieu du scellement doit être strictement positive (m).');
  if (!(e.zF > 0)) throw new Error('Kranz : le pied théorique doit être sous la surface (m).');
  if (!(e.inclinaison >= 0 && e.inclinaison < 90)) throw new Error('Kranz : inclinaison du tirant dans [0 ; 90[ (degrés).');
  const sans = { ...resoudre(e, e.qG), avecQ: false };
  if (!(e.qQ > 0)) return sans;
  const avec = { ...resoudre(e, e.qG + e.qQ), avecQ: true };
  return avec.Aposs < sans.Aposs ? avec : sans;
}

export interface ResultatKranz extends ResultatKranzBrut {
  appui: string;
  combinaison: string;
  zF: number;
  /** Effort de calcul du tirant et resistance de calcul (kN/m de paroi, dans l'axe du tirant). */
  Ed: number;
  Rd: number;
  gRe: number;
  taux: number;
  conforme: boolean;
}

/**
 * Pied theorique : le pied de la paroi en butee simple ; en fiche encastree, le dernier point
 * d'effort tranchant nul sous le fond de fouille (avant le pied).
 */
export function piedTheorique(d: DonneesParoi, z: readonly number[], V: readonly number[]): number {
  if (!(d.degreEncastrement > 0)) return d.L;
  let zF = d.L;
  for (let k = 1; k < z.length; k++) {
    if (z[k] <= d.H || z[k] >= d.L - 1e-6) continue;
    if (V[k - 1] === 0 || V[k - 1] * V[k] < 0) {
      const a = V[k - 1];
      const b = V[k];
      zF = Math.abs(b - a) < 1e-12 ? z[k] : z[k - 1] + ((z[k] - z[k - 1]) * a) / (a - b);
    }
  }
  return zF;
}

/**
 * Kranz pour chaque tirant qui porte une geometrie, dans chaque combinaison. `geometries` suit
 * l'ordre de d.appuis (null : pas de verification pour cet appui).
 */
export function verifierKranz(
  d: DonneesParoi,
  r: ResultatParoi,
  geometries: readonly (GeometrieKranz | null)[],
): ResultatKranz[] {
  const jeux = jeuxParoi(d);
  const qG = d.charges.reduce((s, c) => s + (c.type === 'repartie' && c.nature === 'permanente' ? c.q : 0), 0);
  const qQ = d.charges.reduce((s, c) => s + (c.type === 'repartie' && c.nature === 'variable' ? c.q : 0), 0);
  const out: ResultatKranz[] = [];
  d.appuis.forEach((a, ia) => {
    const g = geometries[ia];
    if (!g || a.type !== 'tirant') return;
    r.combinaisons.forEach((comb, ic) => {
      const j = jeux[ic];
      const zF = piedTheorique(d, comb.courbes.z, comb.courbes.V);
      const brut = kranz({
        couches: d.couches, zTerre: d.eau.zTerre, qG, qQ, zF,
        zA: a.z, inclinaison: a.inclinaison, s: g.libre + g.scellement / 2,
        gPhi: j.gPhi, gC: j.gC, gCu: j.gCu,
      });
      const res = comb.appuis[ia];
      const Ed = Math.max(0, res ? res.axial / a.entraxe : 0);
      const Rd = brut.Aposs / j.gRe;
      const taux = Rd > 0 ? Ed / Rd : Infinity;
      if (d.appuis.filter((x) => x.type === 'tirant').length > 1 && ic === 0 && ia === d.appuis.findIndex((x) => x.type === 'tirant')) {
        brut.alertes.push('plusieurs lits de tirants : Kranz vérifié lit par lit, sans les blocs combinés');
      }
      out.push({ ...brut, appui: a.nom, combinaison: comb.nom, zF, Ed, Rd, gRe: j.gRe, taux, conforme: taux <= 1 });
    });
  });
  return out;
}
