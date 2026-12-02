/**
 * Infobulles d'aide des champs (aedificium-ui v1.24.0, `brancherAides`) : chaque cle posee
 * sur un libelle a son texte dans les deux langues, et le texte anglais ne contient pas de
 * francais. Test du banc local : sans DOM, sur les pages et le HTML des listes.
 */

import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { clesDAide, constatsAffichage, definirLangue, texteVisible } from 'aedificium-ui';
import { aide, CLES_AIDE } from '../../app/src/aides';
import { saisieParDefaut, type Saisie } from '../../app/src/form';
import { appuisHtml, chargesHtml, couchesHtml } from '../../app/src/vue';

afterEach(() => definirLangue('fr'));

const lire = (chemin: string): string => readFileSync(new URL(chemin, import.meta.url), 'utf8');
const FR = lire('../../app/index.html');
const EN = lire('../../app/en/index.html');

/** Mots francais qui ne doivent jamais sortir en anglais (repris de anglais.test.ts). */
const FRANCAIS = /\b(tableau|valeur|recommandée|gouvernant|paroi|butée|appui|combinaison|nappe|charge|couche|effort|lierne|fiche|modifié|bibliothèque|jeu)\b/gi;

/** Saisie qui fait paraitre tous les libelles des listes : charges de chaque type, buton et tirant. */
function saisieComplete(): Saisie {
  const s = saisieParDefaut();
  s.charges = ['repartie', 'bande', 'force', 'moment', 'pression'].map((type) => ({ ...s.charges[0], type }));
  s.appuis.push({ ...s.appuis[0], nom: 'A2', type: 'buton' });
  s.couches.push({ ...s.couches[0], nom: 'C2' });
  return s;
}

const listes = (): string => {
  const s = saisieComplete();
  return couchesHtml(s) + appuisHtml(s) + chargesHtml(s);
};

describe('infobulles des champs', () => {
  it('les deux pages portent les memes cles, et toutes ont un texte', () => {
    const fr = clesDAide(FR);
    expect(fr.length).toBeGreaterThanOrEqual(60);
    expect(clesDAide(EN)).toEqual(fr);
    for (const cle of fr) expect(aide(cle), cle).toBeTruthy();
  });

  it('les champs de reference ont leur aide (k tan δ, K_a impose, poussee minimale, surlongueur, encastrement)', () => {
    definirLangue('fr');
    const html = listes();
    for (const cle of ['couches.kDeltaA', 'couches.kDeltaP', 'couches.Ka', 'couches.Kp']) expect(clesDAide(html)).toContain(cle);
    for (const cle of ['phiEquiv', 'kahMin', 'surlongueur', 'degre', 'partK0']) expect(clesDAide(FR)).toContain(cle);
    expect(aide('surlongueur')).toContain('Lackner');
    expect(aide('phiEquiv')).toContain('40°');
  });

  it('chaque cle du dictionnaire est posee quelque part (aucune aide orpheline)', () => {
    definirLangue('fr');
    const posees = new Set([...clesDAide(FR), ...clesDAide(listes())]);
    expect(CLES_AIDE.filter((c) => !posees.has(c))).toEqual([]);
  });

  it('listes generees : cles posees aussi en anglais, rien sans texte', () => {
    definirLangue('en');
    const cles = clesDAide(listes());
    expect(cles.length).toBeGreaterThanOrEqual(25);
    for (const cle of cles) expect(aide(cle), cle).toBeTruthy();
  });

  it('textes anglais sans francais, textes francais sans defaut d affichage', () => {
    definirLangue('en');
    const en = CLES_AIDE.map((c) => texteVisible(aide(c) ?? '')).join(' | ');
    expect(en.match(FRANCAIS) ?? []).toEqual([]);
    expect(constatsAffichage(en, { langue: 'en' })).toEqual([]);
    definirLangue('fr');
    const fr = CLES_AIDE.map((c) => texteVisible(aide(c) ?? '')).join(' | ');
    expect(constatsAffichage(fr)).toEqual([]);
  });

  it('les textes different selon la langue', () => {
    definirLangue('fr');
    const fr = CLES_AIDE.map((c) => aide(c));
    definirLangue('en');
    const en = CLES_AIDE.map((c) => aide(c));
    const identiques = CLES_AIDE.filter((_, i) => fr[i] === en[i]);
    expect(identiques).toEqual([]);
  });
});
