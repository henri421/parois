/** Coupe de la paroi et diagrammes q, V, M, w sur une meme echelle verticale. PUR ; attributs en ligne : le SVG tient seul. */

import { echapper, nombreAffiche } from 'aedificium-ui';
import { calculDePhase, type Calcul, type Resultat } from './form';
import type { ResultatPhases } from '../../src/phases';
import type { ResultatParoi } from '../../src/parois';
import { T } from './textes';
import { aff, nature, nomCombinaison } from './vue';

export interface OptionsDessin {
  q: boolean; V: boolean; M: boolean; w: boolean; cotes: boolean;
  /** Nom de la combinaison tracee. */
  combinaison: string;
}

const HAUT = 60;
const TRACE = 420;
const MUR = 220;
const GAUCHE = 30;
const DROITE = 340;
const COLONNE = 140;
const COULEURS_SOL = ['#efe9dc', '#e3e0d6', '#f3ecd0', '#ece6d8'];
const f = (v: number): string => v.toFixed(1);

const ligne = (x1: number, y1: number, x2: number, y2: number, c: string, l = 1.4, extra = ''): string =>
  `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${c}" stroke-width="${l}"${extra}/>`;
const texte = (x: number, y: number, t: string, c = '#4a4842', taille = 11, ancre = 'start', extra = ''): string =>
  `<text x="${f(x)}" y="${f(y)}" font-size="${taille}" fill="${c}" text-anchor="${ancre}"${extra}>${echapper(t)}</text>`;

function coupe(c: Calcul, y: (z: number) => number, cotes: boolean): string {
  const d = c.donnees;
  const bas = y(d.L) + 18;
  const zBas = d.L + 18 / ((y(1) - y(0)));
  let s = '';
  let t = 0;
  d.couches.forEach((k, i) => {
    const haut = t;
    const fin = i === d.couches.length - 1 ? zBas : Math.min(t + k.h, zBas);
    t += k.h;
    if (haut >= zBas) return;
    const fill = COULEURS_SOL[i % COULEURS_SOL.length];
    s += `<rect x="${GAUCHE}" y="${f(y(haut))}" width="${MUR - GAUCHE}" height="${f(y(fin) - y(haut))}" fill="${fill}" stroke="#c8c6c0"/>`;
    if (fin > d.H) {
      const h0 = Math.max(haut, d.H);
      s += `<rect x="${MUR}" y="${f(y(h0))}" width="${DROITE - MUR}" height="${f(y(fin) - y(h0))}" fill="${fill}" stroke="#c8c6c0"/>`;
    }
    s += texte(GAUCHE + 6, y(haut) + 15, k.nom, '#4a4842', 12);
    if (y(fin) - y(haut) > 30) {
      s += texte(GAUCHE + 6, y(haut) + 29, `φ = ${nombreAffiche(k.phi, 0)}° · c = ${nombreAffiche(k.c, 0)} kPa`, '#6a6862', 10.5);
    }
  });
  s += ligne(GAUCHE, y(0), MUR, y(0), '#1a1a1a', 1.5) + ligne(MUR, y(d.H), DROITE, y(d.H), '#1a1a1a', 1.5);

  let niveauCharge = 0;
  const trait = '#a8442a';
  for (const ch of d.charges) {
    if (ch.type === 'repartie' || ch.type === 'bande') {
      const echelleX = (MUR - GAUCHE) / 8;
      const x1 = ch.type === 'bande' ? Math.max(GAUCHE, MUR - (ch.a + ch.b) * echelleX) : GAUCHE + 10;
      const x2 = ch.type === 'bande' ? Math.max(GAUCHE, MUR - ch.a * echelleX) : MUR - 12;
      const y1 = HAUT - 18 - niveauCharge * 12;
      for (let x = x1; x <= x2 + 0.1; x += Math.max(8, (x2 - x1) / 8)) s += ligne(x, y1, x, HAUT - 3, trait, 1);
      s += ligne(x1, y1, x2, y1, trait);
      s += texte(x1, y1 - 3, `q = ${nombreAffiche(ch.q, 1)} kPa (${nature(ch.nature)})`, trait);
      niveauCharge += 1;
    }
    if (ch.type === 'force') {
      s += ligne(MUR - 42, y(ch.z), MUR - 6, y(ch.z), trait, 2) + `<polygon points="${MUR - 2},${f(y(ch.z))} ${MUR - 10},${f(y(ch.z) - 4)} ${MUR - 10},${f(y(ch.z) + 4)}" fill="${trait}"/>`;
      s += texte(MUR - 44, y(ch.z) - 4, `${nombreAffiche(ch.H, 1)} kN/m`, trait, 10.5);
    }
    if (ch.type === 'moment') s += texte(MUR - 44, y(ch.z) - 4, `M = ${nombreAffiche(ch.M, 1)} kN·m/m`, trait, 10.5);
    if (ch.type === 'pression') {
      const p = Math.max(Math.abs(ch.p1), Math.abs(ch.p2), 1);
      const lar = (v: number) => (24 * v) / p;
      s += `<polygon points="${MUR},${f(y(ch.z1))} ${f(MUR - lar(ch.p1))},${f(y(ch.z1))} ${f(MUR - lar(ch.p2))},${f(y(ch.z2))} ${MUR},${f(y(ch.z2))}" fill="${trait}" fill-opacity=".22" stroke="${trait}"/>`;
    }
  }

  const eau = '#3a7ca5';
  const pointille = ' stroke-dasharray="6 3"';
  if (d.eau.zTerre < zBas) {
    s += ligne(GAUCHE, y(d.eau.zTerre), MUR, y(d.eau.zTerre), eau, 1.4, pointille);
    s += texte(130, y(d.eau.zTerre) - 4, `${T('nappe', 'water')} ${nombreAffiche(d.eau.zTerre, 2)} m`, eau, 10.5);
  }
  if (d.eau.zFouille < zBas) {
    s += ligne(MUR, y(d.eau.zFouille), DROITE, y(d.eau.zFouille), eau, 1.4, pointille);
    s += texte(280, y(d.eau.zFouille) + 12, `${T('nappe', 'water')} ${nombreAffiche(d.eau.zFouille, 2)} m`, eau, 10.5);
  }

  s += `<rect x="${MUR - 4}" y="${f(y(0))}" width="8" height="${f(y(d.L) - y(0))}" fill="#e7eaee" stroke="#1a1a1a" stroke-width="1.4"/>`;
  for (const a of d.appuis) {
    const i = (a.inclinaison * Math.PI) / 180;
    const sens = a.type === 'tirant' ? -1 : 1;
    const l = 72;
    const bleu = '#2f5d8a';
    s += ligne(MUR, y(a.z), MUR + sens * l * Math.cos(i), y(a.z) + l * Math.sin(i), bleu, 2);
    s += `<circle cx="${MUR}" cy="${f(y(a.z))}" r="4" fill="${bleu}"/>`;
    s += texte(MUR + (a.type === 'tirant' ? 8 : -8), y(a.z) - 6, a.nom, bleu, 10.5, a.type === 'tirant' ? 'start' : 'end');
  }
  if (cotes) {
    s += texte(MUR + 8, y(d.H) - 5, `H = ${nombreAffiche(d.H, 2)} m`, '#1a1a1a');
    s += texte(MUR + 8, y(d.L) + 13, `L = ${nombreAffiche(d.L, 2)} m`, '#1a1a1a');
  }
  return s + `<!-- bas ${f(bas)} -->`;
}

interface Diagramme { titre: string; unite: string; z: number[]; v: number[]; couleur: string; decimales: number }

function diagramme(x0: number, g: Diagramme, y: (z: number) => number): string {
  const demi = COLONNE / 2 - 16;
  const m = Math.max(1e-9, ...g.v.map(Math.abs));
  const px = (v: number): number => x0 + (v / m) * demi;
  const points = g.z.map((z, i) => `${f(px(g.v[i]))},${f(y(z))}`);
  const zFin = g.z[g.z.length - 1];
  const poly = `${f(x0)},${f(y(g.z[0]))} ${points.join(' ')} ${f(x0)},${f(y(zFin))}`;
  let iMax = 0;
  let iMin = 0;
  g.v.forEach((v, i) => {
    if (v > g.v[iMax]) iMax = i;
    if (v < g.v[iMin]) iMin = i;
  });
  const etiquette = (i: number): string => {
    if (Math.abs(g.v[i]) < m * 0.02) return '';
    const droite = g.v[i] > 0;
    const yt = Math.min(y(g.z[i]) + 4, y(zFin) + 12);
    return texte(px(g.v[i]) + (droite ? -2 : 2), yt, nombreAffiche(g.v[i], g.decimales), g.couleur, 10.5, droite ? 'end' : 'start', ' stroke="#fff" stroke-width="3" paint-order="stroke"');
  };
  return texte(x0, 32, g.titre, '#4a4842', 12.5, 'middle', ' font-weight="600"') +
    texte(x0, 46, g.unite, '#6a6862', 10.5, 'middle') +
    ligne(x0, y(g.z[0]), x0, y(zFin), '#1a1a1a', 1) +
    `<polygon points="${poly}" fill="${g.couleur}" fill-opacity=".22" stroke="${g.couleur}" stroke-width="1.2"/>` +
    etiquette(iMax) + (iMin === iMax ? '' : etiquette(iMin));
}

/** Enveloppe d'un effort : zone entre les courbes min et max de toutes les phases et combinaisons. */
function diagrammeEnveloppe(x0: number, titre: string, unite: string, z: number[], vmin: number[], vmax: number[], couleur: string, y: (z: number) => number): string {
  const demi = COLONNE / 2 - 16;
  const m = Math.max(1e-9, ...vmin.map(Math.abs), ...vmax.map(Math.abs));
  const px = (v: number): number => x0 + (v / m) * demi;
  const haut = z.map((zi, i) => `${f(px(vmax[i]))},${f(y(zi))}`);
  const bas = z.map((zi, i) => `${f(px(vmin[i]))},${f(y(zi))}`).reverse();
  let iMax = 0;
  let iMin = 0;
  vmax.forEach((v, i) => { if (v > vmax[iMax]) iMax = i; });
  vmin.forEach((v, i) => { if (v < vmin[iMin]) iMin = i; });
  const etiquette = (v: number, zi: number): string => {
    if (Math.abs(v) < m * 0.02) return '';
    const droite = v > 0;
    return texte(px(v) + (droite ? -2 : 2), Math.min(y(zi) + 4, y(z[z.length - 1]) + 12), nombreAffiche(v, 0), couleur, 10.5, droite ? 'end' : 'start', ' stroke="#fff" stroke-width="3" paint-order="stroke"');
  };
  return texte(x0, 32, titre, '#4a4842', 12.5, 'middle', ' font-weight="600"') +
    texte(x0, 46, unite, '#6a6862', 10.5, 'middle') +
    ligne(x0, y(z[0]), x0, y(z[z.length - 1]), '#1a1a1a', 1) +
    `<polygon data-role="enveloppe" points="${haut.join(' ')} ${bas.join(' ')}" fill="${couleur}" fill-opacity=".22" stroke="${couleur}" stroke-width="1.2"/>` +
    etiquette(vmax[iMax], z[iMax]) + etiquette(vmin[iMin], z[iMin]);
}

/**
 * Dessin du calcul phase. `vue` = indice de phase (0 = premiere) : le dessin ordinaire de cette phase ;
 * 'enveloppe' : coupe finale, un trait par fond de fouille, enveloppes de M (et de V si o.V).
 */
export function dessinPhasage(c: Calcul, rp: ResultatPhases, vue: 'enveloppe' | number, o: OptionsDessin): string {
  const n = rp.phases.length;
  if (vue !== 'enveloppe') {
    const x = rp.phases[Math.min(Math.max(0, vue), n - 1)];
    const finale = x === rp.phases[n - 1];
    return coupeEtDiagrammes(calculDePhase(c, x.phase, finale), x.resultat, o);
  }
  const echelle = TRACE / c.donnees.L;
  const y = (z: number): number => HAUT + z * echelle;
  let fonds = '';
  rp.phases.forEach((x, i) => {
    const yy = y(x.phase.H);
    fonds += `<g data-phase="${i + 1}">${ligne(MUR, yy, DROITE, yy, '#6a6862', 1, ' stroke-dasharray="3 3"')}${texte(DROITE - 2, yy - 3, `${'Ph.'} ${i + 1}`, '#6a6862', 10, 'end')}</g>`;
  });
  const e = rp.enveloppe;
  const colonnes = [
    diagrammeEnveloppe(0, T('Enveloppe de M', 'Envelope of M'), 'kN·m/m', e.z, e.Mmin, e.Mmax, '#a8442a', y),
    ...(o.V ? [diagrammeEnveloppe(0, T('Enveloppe de V', 'Envelope of V'), 'kN/m', e.z, e.Vmin, e.Vmax, '#1f6f3f', y)] : []),
  ];
  const largeur = DROITE + 15 + COLONNE * colonnes.length;
  const corps = coupe(c, y, o.cotes) + fonds + colonnes.map((s, i) =>
    `<g transform="translate(${f(DROITE + 15 + COLONNE * (i + 0.5))} 0)">${s}</g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largeur} ${HAUT + TRACE + 26}" role="img" font-family="system-ui, 'Segoe UI', Roboto, sans-serif" aria-label="${T('Coupe de la paroi et enveloppes des phases', 'Wall section and envelopes of the phases')}">${corps}</svg>`;
}

/**
 * Bloc de Kranz a l'echelle (x horizontal depuis la paroi vers le terrain, z vers le bas) : surface,
 * paroi, fond de fouille, tirant, ligne profonde et ecran fictif. Dessine l'entree de plus fort taux ;
 * '' sans geometrie.
 */
export function kranzSvg(c: Calcul, r: Resultat): string {
  const entrees = r.kranz ?? [];
  if (entrees.length === 0) return '';
  let k = entrees[0];
  for (const e of entrees) if (e.taux > k.taux) k = e;
  const appui = c.donnees.appuis.find((a) => a.nom === k.appui);
  if (appui === undefined) return '';
  const d = c.donnees;
  const B = k.B;
  const xMax = Math.max(B.x, 1);
  const zMax = Math.max(d.L, d.H, k.zF, B.z, 1);
  const echelle = Math.min(TRACE / zMax, 380 / xMax);
  const MARGE = 44;
  const px = (x: number): number => MARGE + x * echelle;
  const py = (z: number): number => HAUT + z * echelle;
  const largeur = px(xMax) + 42;
  const hauteur = py(zMax) + 36;
  let s = '';
  // Surface, paroi de 0 a L, fond de fouille H.
  s += ligne(px(0) - 14, py(0), px(xMax) + 18, py(0), '#1a1a1a', 1.5);
  s += `<rect x="${f(px(0) - 4)}" y="${f(py(0))}" width="8" height="${f(py(d.L) - py(0))}" fill="#e7eaee" stroke="#1a1a1a" stroke-width="1.4"/>`;
  s += ligne(px(0), py(d.H), px(xMax) + 18, py(d.H), '#1a1a1a', 1.5);
  // Tirant de la tete au milieu du scellement B, ligne profonde F -> B, ecran fictif B -> surface.
  s += ligne(px(0), py(appui.z), px(B.x), py(B.z), '#2f5d8a', 2, ' class="kranz-tirant"');
  s += ligne(px(0), py(k.zF), px(B.x), py(B.z), '#a8442a', 2, ' class="kranz-ligne"');
  s += ligne(px(B.x), py(B.z), px(B.x), py(0), '#6a6862', 1.4, ' class="kranz-ecran" stroke-dasharray="6 3"');
  s += `<circle cx="${f(px(B.x))}" cy="${f(py(B.z))}" r="3.5" fill="#1a1a1a"/>`;
  // Etiquettes.
  s += texte(px(0) + 6, py(appui.z) - 6, `E_d = ${aff(k.Ed, 1)} kN/m`, '#2f5d8a', 10.5);
  s += texte(px(B.x / 2), py((appui.z + B.z) / 2) - 6, `A_poss = ${aff(k.Aposs, 1)} kN/m`, '#2f5d8a', 10.5, 'middle');
  s += texte(px(B.x / 2) + 4, py((k.zF + B.z) / 2) + 14, `θ = ${aff(k.theta, 1)}°`, '#a8442a', 10.5, 'middle');
  s += texte(px(B.x) + 6, py(0) + 14, 'B', '#1a1a1a', 10.5);
  s += texte(px(6), py(0) - 5, `${T('surface', 'surface')}`, '#1a1a1a', 10.5);
  s += texte(px(6), py(d.H) - 4, `H = ${aff(d.H, 2)} m`, '#1a1a1a', 10.5);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(largeur)} ${f(hauteur)}" role="img" font-family="system-ui, 'Segoe UI', Roboto, sans-serif" aria-label="${T('Stabilité du massif d’ancrage (Kranz)', 'Anchor block stability (Kranz)')}">${s}</svg>`;
}

/**
 * Stabilite generale du site : le cercle critique (plus fort taux), a l'echelle du noyau (x
 * horizontal, paroi en x = 0, terrain soutenu en x > 0, y altitude, surface a 0, fond de fouille a
 * -H). L'arc est limite au terrain par un clipPath sur le contour du sol. '' sans resultat.
 */
export function stabiliteSvg(c: Calcul, r: Resultat): string {
  const entrees = r.stabilite ?? [];
  if (entrees.length === 0) return '';
  let e = entrees[0];
  for (const x of entrees) if (x.taux > e.taux) e = x;
  const d = c.donnees;
  const { xc, yc, R } = e.cercle;
  if (![xc, yc, R, d.L, d.H].every((v) => Number.isFinite(v)) || !(R > 0)) return '';
  const MARGE = 46;
  // Cadre : le cercle, la paroi (0 a -L), le fond de fouille (-H), et le bout des tirants comptes.
  const xs: number[] = [0, xc - R, xc + R];
  const ys: number[] = [0, -d.L, -d.H, yc - R, yc + R];
  const tirants: { y0: number; x1: number; y1: number; T: number }[] = [];
  d.appuis.forEach((a, i) => {
    const g = c.kranz[i];
    if (a.type !== 'tirant' || !g) return;
    const inc = (a.inclinaison * Math.PI) / 180;
    const sMilieu = g.libre + g.scellement / 2;
    const yArm = -(a.z + sMilieu * Math.sin(inc));
    const force = e.tirants.find((t) => Math.abs(t.y - yArm) <= 1e-9);
    if (force === undefined) return;
    const x1 = (g.libre + g.scellement) * Math.cos(inc);
    const y1 = -(a.z + (g.libre + g.scellement) * Math.sin(inc));
    tirants.push({ y0: -a.z, x1, y1, T: force.T });
    xs.push(x1);
    ys.push(y1);
  });
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const yMin = Math.min(...ys);
  const yMax = Math.max(...ys);
  const marge = 0.5 + 0.08 * Math.max(xMax - xMin, yMax - yMin);
  const bxMin = xMin - marge;
  const bxMax = xMax + marge;
  const byMin = yMin - marge;
  const byMax = yMax + marge;
  const echelle = Math.min(440 / Math.max(bxMax - bxMin, 1e-6), 400 / Math.max(byMax - byMin, 1e-6));
  const px = (x: number): number => MARGE + (x - bxMin) * echelle;
  const py = (y: number): number => HAUT + (byMax - y) * echelle;
  const largeur = px(bxMax) + MARGE;
  const hauteur = py(byMin) + 40;
  const contour = [
    `${f(px(bxMin))},${f(py(byMin))}`,
    `${f(px(bxMin))},${f(py(-d.H))}`,
    `${f(px(0))},${f(py(-d.H))}`,
    `${f(px(0))},${f(py(0))}`,
    `${f(px(bxMax))},${f(py(0))}`,
    `${f(px(bxMax))},${f(py(byMin))}`,
  ].join(' ');
  let s = `<defs><clipPath id="stabilite-sol"><polygon points="${contour}"/></clipPath></defs>`;
  // Surface cote terre, fond de fouille cote fouille, paroi de 0 a -L.
  s += ligne(px(0), py(0), px(bxMax), py(0), '#1a1a1a', 1.5);
  s += ligne(px(bxMin), py(-d.H), px(0), py(-d.H), '#1a1a1a', 1.5);
  s += ligne(px(0), py(0), px(0), py(-d.L), '#1a1a1a', 4, ' class="paroi"');
  // Tirants comptes, de la tete au bout du scellement.
  for (const t of tirants) {
    s += ligne(px(0), py(t.y0), px(t.x1), py(t.y1), '#2f5d8a', 2, ' class="tirant-stabilite"');
    s += `<circle cx="${f(px(0))}" cy="${f(py(t.y0))}" r="3" fill="#2f5d8a"/>`;
    s += texte(px(t.x1 / 2), py((t.y0 + t.y1) / 2) - 5, `T = ${aff(t.T, 1)} kN/m`, '#2f5d8a', 10.5, 'middle');
  }
  // Arc du cercle limite au terrain, centre et etiquette.
  s += `<circle class="cercle-glissement" cx="${f(px(xc))}" cy="${f(py(yc))}" r="${f(R * echelle)}" fill="none" clip-path="url(#stabilite-sol)"/>`;
  s += `<circle cx="${f(px(xc))}" cy="${f(py(yc))}" r="2.5" fill="#1a1a1a"/>`;
  s += texte(px(xc) + 7, py(yc) - 6, `F = ${aff(e.F, 2)} (${nomCombinaison(e.nom)})`, '#1a1a1a', 11);
  s += texte(px(0) + 6, py(0) - 5, T('surface', 'surface'), '#1a1a1a', 10.5);
  s += texte(px(0) + 6, py(-d.H) + 12, `H = ${aff(d.H, 2)} m`, '#1a1a1a', 10.5);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(largeur)} ${f(hauteur)}" role="img" font-family="system-ui, 'Segoe UI', Roboto, sans-serif" aria-label="${T('Stabilité générale du site (Bishop)', 'Overall stability (Bishop)')}">${s}</svg>`;
}

export function coupeEtDiagrammes(c: Calcul, r: ResultatParoi, o: OptionsDessin): string {
  const combi = r.combinaisons.find((x) => x.nom === o.combinaison) ?? r.combinaisons[0];
  const echelle = TRACE / c.donnees.L;
  const y = (z: number): number => HAUT + z * echelle;
  const k = combi.courbes;
  const toutes: (Diagramme & { actif: boolean })[] = [
    { actif: o.q, titre: T('Charge équivalente q', 'Equivalent load q'), unite: 'kN/m', z: k.z, v: k.q, couleur: '#2f5d8a', decimales: 0 },
    { actif: o.V, titre: T('Effort tranchant V', 'Shear force V'), unite: 'kN/m', z: k.z, v: k.V, couleur: '#1f6f3f', decimales: 0 },
    { actif: o.M, titre: 'Moment M', unite: 'kN·m/m', z: k.z, v: k.M, couleur: '#a8442a', decimales: 0 },
    { actif: o.w, titre: T('Déplacement w', 'Displacement w'), unite: 'mm', z: r.service.z, v: r.service.w, couleur: '#8a6d00', decimales: 1 },
  ];
  const actifs = toutes.filter((t) => t.actif);
  const largeur = DROITE + 15 + COLONNE * actifs.length;
  const corps = coupe(c, y, o.cotes) +
    actifs.map((t, i) => diagramme(DROITE + 15 + COLONNE * (i + 0.5), t, y)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largeur} ${HAUT + TRACE + 26}" role="img" font-family="system-ui, 'Segoe UI', Roboto, sans-serif" aria-label="${T('Coupe de la paroi et diagrammes q, V, M et w', 'Wall section and q, V, M and w diagrams')}">${corps}</svg>`;
}
