// Lot G6a : Kranz dans l'application parois. A ne pas modifier.
import { describe, expect, it } from 'vitest';
import { lireSaisie, relire, saisieParDefaut, serialiser, verifier, type Saisie } from '../../app/src/form';
import { verdictsHtml } from '../../app/src/vue';
import { noteDuCalcul } from '../../app/src/note';
import { kranzSvg } from '../../app/src/dessin';
import { verifierKranz } from '../../src/kranz';

const avecKranz = (libre = '8', scellement = '6'): Saisie => {
  const s = saisieParDefaut();
  return { ...s, appuis: s.appuis.map((a) => ({ ...a, libre, scellement })) };
};
const calculer = (s: Saisie) => {
  const l = lireSaisie(s);
  if (!l.ok) throw new Error(l.message);
  return { calcul: l.calcul, r: verifier(l.calcul) };
};
const CART = { projet: '', element: '', date: '2026-11-28' };

describe('G6a : saisie', () => {
  it('nouvel appui : longueurs libre et scellee vides ; ancien fichier relu sans elles', () => {
    const d = saisieParDefaut();
    expect(d.appuis[0].libre).toBe('');
    expect(d.appuis[0].scellement).toBe('');
    const s = avecKranz();
    expect(relire(serialiser(s))).toEqual(s);
    const ancien = JSON.parse(serialiser(saisieParDefaut()));
    for (const a of ancien.appuis) { delete a.libre; delete a.scellement; }
    expect(relire(JSON.stringify(ancien))).toEqual(saisieParDefaut());
  });
  it('lecture : geometrie lue si les deux longueurs sont saisies, null sinon ; refus si une seule ou <= 0', () => {
    expect(calculer(saisieParDefaut()).calcul.kranz).toEqual([null]);
    expect(calculer(avecKranz('8', '6,5')).calcul.kranz).toEqual([{ libre: 8, scellement: 6.5 }]);
    for (const [l, sc] of [['8', ''], ['', '6'], ['0', '6'], ['8', '-1'], ['x', '6']]) {
      expect(lireSaisie(avecKranz(l, sc)).ok).toBe(false);
    }
  });
  it('buton : geometrie ignoree', () => {
    const s = avecKranz();
    s.appuis = s.appuis.map((a) => ({ ...a, type: 'buton' }));
    expect(calculer(s).calcul.kranz).toEqual([null]);
  });
});

describe('G6a : resultat, vue, dessin, note', () => {
  it('resultat : kranz = verifierKranz du noyau ; vide sans geometrie', () => {
    const { calcul, r } = calculer(avecKranz());
    const attendu = verifierKranz(calcul.donnees, r, calcul.kranz);
    expect(r.kranz.map((k) => k.taux)).toEqual(attendu.map((k) => k.taux));
    expect(r.kranz).toHaveLength(r.combinaisons.length);
    expect(calculer(saisieParDefaut()).r.kranz).toEqual([]);
  });
  it('vue : une carte data-verification="kranz" par verification, aucune sans geometrie', () => {
    const { calcul, r } = calculer(avecKranz());
    const h = verdictsHtml(calcul, r);
    expect(h.match(/data-verification="kranz"/g)).toHaveLength(r.kranz.length);
    expect(h).toContain('Kranz');
    const sans = calculer(saisieParDefaut());
    expect(verdictsHtml(sans.calcul, sans.r)).not.toContain('data-verification="kranz"');
  });
  it('dessin : bloc de Kranz a l echelle (ligne profonde, ecran fictif, tirant), sans NaN ; vide sans geometrie', () => {
    const { calcul, r } = calculer(avecKranz());
    const svg = kranzSvg(calcul, r);
    expect(svg).toContain('class="kranz-ligne"');
    expect(svg).toContain('class="kranz-ecran"');
    expect(svg).toContain('class="kranz-tirant"');
    expect(svg).not.toMatch(/NaN|Infinity/);
    const sans = calculer(saisieParDefaut());
    expect(kranzSvg(sans.calcul, sans.r)).toBe('');
  });
  it('note : une verification par entree de Kranz, nommee « Kranz »', () => {
    const a = calculer(avecKranz());
    const b = calculer(saisieParDefaut());
    const na = noteDuCalcul(a.calcul, a.r, CART);
    const nb = noteDuCalcul(b.calcul, b.r, CART);
    expect(na.verifications.length).toBe(nb.verifications.length + a.r.kranz.length);
    const k = na.verifications.filter((v) => v.nom.includes('Kranz'));
    expect(k).toHaveLength(a.r.kranz.length);
    k.forEach((v, i) => {
      expect(v.taux).toBeCloseTo(a.r.kranz[i].taux, 12);
      expect(v.ok).toBe(a.r.kranz[i].conforme);
    });
  });
});
