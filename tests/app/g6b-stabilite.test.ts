// Lot G6b : stabilite generale du site dans l'application parois. A ne pas modifier.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lireSaisie, relire, saisieParDefaut, serialiser, verifier, type Saisie } from '../../app/src/form';
import { verdictsHtml } from '../../app/src/vue';
import { noteDuCalcul } from '../../app/src/note';
import { stabiliteSvg } from '../../app/src/dessin';
import { verifierStabiliteParoi } from '../../src/stabilite';

const avec = (extra: Partial<Saisie> = {}): Saisie => ({ ...saisieParDefaut(), stabilite: true, ...extra });
const calculer = (s: Saisie) => {
  const l = lireSaisie(s);
  if (!l.ok) throw new Error(l.message);
  return { calcul: l.calcul, r: verifier(l.calcul) };
};
const CART = { projet: '', element: '', date: '2026-11-28' };

describe('G6b : saisie et resultat', () => {
  it('saisie : desactivee par defaut, relue ; ancien fichier sans le champ', () => {
    expect(saisieParDefaut().stabilite).toBe(false);
    const s = avec();
    expect(relire(serialiser(s))).toEqual(s);
    const ancien = JSON.parse(serialiser(saisieParDefaut()));
    delete ancien.stabilite;
    expect(relire(JSON.stringify(ancien))).toEqual(saisieParDefaut());
  });
  it('resultat : null sans la case ; sinon verifierStabiliteParoi du noyau, avec la geometrie des tirants', () => {
    expect(calculer(saisieParDefaut()).r.stabilite).toBe(null);
    const s = avec();
    s.appuis = s.appuis.map((a) => ({ ...a, libre: '10', scellement: '6' }));
    const { calcul, r } = calculer(s);
    const attendu = verifierStabiliteParoi(calcul.donnees, r, calcul.kranz);
    expect(r.stabilite!.map((x) => x.F)).toEqual(attendu.map((x) => x.F));
  });
});

describe('G6b : vue, dessin, note, pages', () => {
  it('vue : une carte data-verification="stabilite" par combinaison, aucune sans la case', () => {
    const { calcul, r } = calculer(avec());
    const h = verdictsHtml(calcul, r);
    expect(h.match(/data-verification="stabilite"/g)).toHaveLength(r.stabilite!.length);
    const sans = calculer(saisieParDefaut());
    expect(verdictsHtml(sans.calcul, sans.r)).not.toContain('data-verification="stabilite"');
  });
  it('dessin : cercle critique sous le pied, paroi, sans NaN ; vide sans la case', () => {
    const { calcul, r } = calculer(avec());
    const svg = stabiliteSvg(calcul, r);
    expect(svg).toContain('class="cercle-glissement"');
    expect(svg).toContain('class="paroi"');
    expect(svg).not.toMatch(/NaN|Infinity/);
    const sans = calculer(saisieParDefaut());
    expect(stabiliteSvg(sans.calcul, sans.r)).toBe('');
  });
  it('note : une verification par combinaison, nommee « Stabilité générale »', () => {
    const a = calculer(avec());
    const b = calculer(saisieParDefaut());
    const na = noteDuCalcul(a.calcul, a.r, CART);
    const nb = noteDuCalcul(b.calcul, b.r, CART);
    expect(na.verifications.length).toBe(nb.verifications.length + a.r.stabilite!.length);
    const v = na.verifications.filter((x) => x.nom.includes('Stabilité générale'));
    expect(v).toHaveLength(a.r.stabilite!.length);
    v.forEach((x, i) => {
      expect(x.taux).toBeCloseTo(a.r.stabilite![i].taux, 12);
      expect(x.ok).toBe(a.r.stabilite![i].conforme);
    });
  });
  it('pages : case data-champ="stabilite" en francais et en anglais', () => {
    for (const p of ['app/index.html', 'app/en/index.html']) expect(readFileSync(p, 'utf8')).toContain('data-champ="stabilite"');
  });
});
