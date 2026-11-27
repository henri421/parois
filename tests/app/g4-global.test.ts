// Lot G4 : coefficient global sur la resistance du sol, affichage facultatif. A ne pas modifier.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lireSaisie, relire, saisieParDefaut, serialiser, verifier, type Saisie } from '../../app/src/form';
import { verdictsHtml } from '../../app/src/vue';
import { noteDuCalcul } from '../../app/src/note';
import { facteurGlobal } from '../../src/global';

const avec = (extra: Partial<Saisie> = {}): Saisie => ({ ...saisieParDefaut(), methodeClassique: true, ...extra });
const calculer = (s: Saisie) => {
  const l = lireSaisie(s);
  if (!l.ok) throw new Error(l.message);
  return { calcul: l.calcul, r: verifier(l.calcul) };
};
const CART = { projet: '', element: '', date: '2026-11-27' };
const carte = (h: string): string => h.match(/<div class="verdict [a-z]+" data-verification="global">[\s\S]*?<\/p><\/div>/)![0];

describe('G4 : methode classique dans parois', () => {
  it('saisie : desactivee par defaut, seuil 1,6, relue ; ancien fichier sans les champs', () => {
    const d = saisieParDefaut();
    expect(d.methodeClassique).toBe(false);
    expect(d.FminSol).toBe('1,6');
    const s = avec({ FminSol: '2' });
    expect(relire(serialiser(s))).toEqual(s);
    const ancien = JSON.parse(serialiser(saisieParDefaut()));
    delete ancien.methodeClassique;
    delete ancien.FminSol;
    expect(relire(JSON.stringify(ancien))).toEqual(saisieParDefaut());
  });
  it('lecture : seuil lu seulement si active ; refus d un seuil illisible ou <= 0', () => {
    expect(calculer(saisieParDefaut()).calcul.global).toBe(null);
    expect(calculer(avec({ FminSol: '1,8' })).calcul.global).toBe(1.8);
    for (const v of ['x', '0', '-2']) expect(lireSaisie(avec({ FminSol: v })).ok).toBe(false);
    expect(lireSaisie({ ...saisieParDefaut(), FminSol: 'x' }).ok).toBe(true);
  });
  it('resultat : global = facteurGlobal(donnees, seuil), null si desactive', () => {
    expect(calculer(saisieParDefaut()).r.global).toBe(null);
    const { calcul, r } = calculer(avec());
    expect(r.global).toEqual(facteurGlobal(calcul.donnees, 1.6));
  });
  it('vue : carte data-verification="global" avec jauge, refus au-dela de 1, absente si desactive', () => {
    const sans = calculer(saisieParDefaut());
    expect(verdictsHtml(sans.calcul, sans.r)).not.toContain('data-verification="global"');
    const ok = calculer(avec({ FminSol: '1' }));
    expect(carte(verdictsHtml(ok.calcul, ok.r))).toContain('class="jauge"');
    const ko = calculer(avec({ FminSol: '50' }));
    expect(carte(verdictsHtml(ko.calcul, ko.r))).toMatch(/class="verdict refus"/);
  });
  it('note : une verification de plus, en dernier', () => {
    const sans = calculer(saisieParDefaut());
    const { calcul, r } = calculer(avec());
    const n0 = noteDuCalcul(sans.calcul, sans.r, CART).verifications;
    const n1 = noteDuCalcul(calcul, r, CART).verifications;
    expect(n1.length).toBe(n0.length + 1);
    const g = n1[n1.length - 1];
    expect(g.nom.toLowerCase()).toContain('global');
    expect(g.taux).toBeCloseTo(r.global!.taux, 12);
  });
  it('pages : case et seuil en francais et en anglais', () => {
    for (const p of ['app/index.html', 'app/en/index.html']) {
      const h = readFileSync(p, 'utf8');
      for (const c of ['methodeClassique', 'FminSol']) expect(h).toContain(`data-champ="${c}"`);
    }
  });
});
