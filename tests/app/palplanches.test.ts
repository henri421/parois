// Tests d'acceptation de l'interface des palplanches (etape 16, T-P3b). A ne pas modifier.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { constatsAffichage, definirLangue, noteDeCalculHtml, texteVisible } from 'aedificium-ui';
import { lireSaisie, relire, saisieParDefaut, serialiser, verifier, type Saisie } from '../../app/src/form';
import { noteDuCalcul } from '../../app/src/note';
import { classeurDuCalcul } from '../../app/src/excel';
import { verdictsHtml } from '../../app/src/vue';
import { verifierPalplancheParoi } from '../../src/palplanches';

afterEach(() => definirLangue('fr'));

const lire = (chemin: string): string => readFileSync(new URL(chemin, import.meta.url), 'utf8');
const FRANCAIS = /\b(palplanche|palplanches|flexion|tranchant|résistant|serrures|classe|entraxe|valeurs|recommandée|combinaison|paroi|mètre|cisaillement)\b/i;

/** Saisie en palplanches, cas de reference de tests/palplanches.test.ts (AZ fictif, classe 1). */
function palplanches(): Saisie {
  const s = saisieParDefaut();
  s.typeParoi = 'palplanches';
  s.nomPalplanche = 'AZ fictif';
  s.formePalplanche = 'Z';
  s.WelPalplanche = '1800';
  s.WplPalplanche = '2000';
  s.AvPalplanche = '60';
  s.classePalplanche = '1';
  s.fyPalplanche = '355';
  s.betaPalplanche = '';
  return s;
}

describe('palplanches : defaut et saisie', () => {
  it('defaut : berlinoise, aucune palplanche lue, aucune carte', () => {
    const s = saisieParDefaut();
    expect(s.typeParoi).toBe('berlinoise');
    const l = lireSaisie(s);
    if (!l.ok) throw new Error(l.message);
    expect(l.calcul.palplanche).toBeNull();
    expect(verdictsHtml(l.calcul, verifier(l.calcul))).not.toContain('Palplanche');
  });

  it('palplanches : caracteristiques lues, pas de profil de berlinoise ni de panneau', () => {
    const s = palplanches();
    s.profilParoi = 'HEB 300';
    const l = lireSaisie(s);
    if (!l.ok) throw new Error(l.message);
    expect(l.calcul.palplanche).toEqual({ nom: 'AZ fictif', forme: 'Z', W_el: 1800, W_pl: 2000, A_v: 60, classe: 1, fy: 355 });
    expect(l.calcul.acier.paroi).toBeNull();
    expect(l.calcul.panneau).toBeNull();
    expect(l.calcul.pieu).toBeNull();
  });

  it('β_B saisi : lu ; vide : absent', () => {
    const s = palplanches();
    s.betaPalplanche = '0,8';
    s.formePalplanche = 'U';
    const l = lireSaisie(s);
    if (!l.ok) throw new Error(l.message);
    expect(l.calcul.palplanche?.beta_B).toBe(0.8);
    expect(l.calcul.palplanche?.forme).toBe('U');
  });

  it('refus : nombre illisible, classe 4, β_B hors ]0 ; 1]', () => {
    const s = palplanches();
    s.WplPalplanche = 'x';
    const l = lireSaisie(s);
    expect(l.ok).toBe(false);
    if (!l.ok) expect(l.message).toMatch(/Module plastique/);
    const c = palplanches();
    c.classePalplanche = '4';
    expect(lireSaisie(c).ok).toBe(false);
    const b = palplanches();
    b.betaPalplanche = '1,2';
    expect(lireSaisie(b).ok).toBe(false);
  });
});

describe('palplanches : ecran, note, classeur, format', () => {
  it('carte « Palplanche » avec flexion et effort tranchant', () => {
    const l = lireSaisie(palplanches());
    if (!l.ok) throw new Error(l.message);
    const h = verdictsHtml(l.calcul, verifier(l.calcul));
    expect(h).toContain('Palplanche');
    expect(h).toContain('Flexion');
    expect(h).toContain('Effort tranchant');
  });

  it('note : tableau de la palplanche', () => {
    const l = lireSaisie(palplanches());
    if (!l.ok) throw new Error(l.message);
    const html = noteDeCalculHtml(noteDuCalcul(l.calcul, verifier(l.calcul), { projet: 'P', element: '', date: '2026-11-30' }));
    expect(html).toContain('Palplanche');
  });

  it('classeur : verifications egales au noyau appele directement (sans ecart)', () => {
    const l = lireSaisie(palplanches());
    if (!l.ok) throw new Error(l.message);
    const r = verifier(l.calcul);
    const direct = verifierPalplancheParoi(r, l.calcul.palplanche!);
    const c = classeurDuCalcul(l.calcul, r, null, { titre: 'T', projet: 'P', element: '', date: '2026-11-30' });
    const flexion = c.verifications.find((v) => v.nom === 'Palplanche, flexion');
    const tranchant = c.verifications.find((v) => v.nom === 'Palplanche, tranchant');
    expect(flexion?.valeurSollicitation).toBeCloseTo(direct.MEd, 9);
    expect(flexion?.valeurResistance).toBeCloseTo(direct.MvRd, 9);
    expect(tranchant?.valeurSollicitation).toBeCloseTo(direct.VEd, 9);
    expect(tranchant?.valeurResistance).toBeCloseTo(direct.VplRd, 9);
  });

  it('format aller-retour', () => {
    const s = palplanches();
    s.betaPalplanche = '0,8';
    expect(relire(serialiser(s))).toEqual(s);
  });

  it('ancien fichier sans champs de palplanche : berlinoise', () => {
    const brut = JSON.parse(serialiser(saisieParDefaut())) as Record<string, unknown>;
    for (const k of ['nomPalplanche', 'formePalplanche', 'WelPalplanche', 'WplPalplanche', 'AvPalplanche', 'classePalplanche', 'fyPalplanche', 'betaPalplanche']) delete brut[k];
    const relu = relire(JSON.stringify(brut));
    expect(relu.typeParoi).toBe('berlinoise');
    expect(lireSaisie(relu).ok).toBe(true);
  });
});

describe('palplanches : pages', () => {
  it('pages : option « palplanches » et champs, en francais et en anglais', () => {
    for (const p of ['app/index.html', 'app/en/index.html']) {
      const h = readFileSync(p, 'utf8');
      for (const c of ['nomPalplanche', 'formePalplanche', 'WelPalplanche', 'WplPalplanche', 'AvPalplanche', 'classePalplanche', 'fyPalplanche', 'betaPalplanche']) {
        expect(h).toContain(`data-champ="${c}"`);
      }
      expect(h).toContain('value="palplanches"');
      expect(h).toContain('data-si-type="palplanches"');
    }
  });

  it('page anglaise : rien de francais dans la carte, la note et le classeur', () => {
    definirLangue('en');
    expect(lire('../../app/en/index.html')).toContain('lang="en"');
    const l = lireSaisie(palplanches());
    if (!l.ok) throw new Error(l.message);
    const r = verifier(l.calcul);
    const ecran = texteVisible(verdictsHtml(l.calcul, r));
    expect(ecran).toContain('Sheet pile');
    expect(ecran.match(new RegExp(FRANCAIS.source, 'gi')) ?? []).toEqual([]);
    expect(constatsAffichage(ecran, { langue: 'en' })).toEqual([]);
    const note = texteVisible(noteDeCalculHtml(noteDuCalcul(l.calcul, r, { projet: 'P', element: '', date: '2026-11-30' })));
    expect(note.match(new RegExp(FRANCAIS.source, 'gi')) ?? []).toEqual([]);
    const c = classeurDuCalcul(l.calcul, r, null, { titre: 'T', projet: 'P', element: '', date: '2026-11-30' });
    const noms = c.verifications.map((v) => v.nom).filter((n) => /Sheet pile/.test(n));
    expect(noms.length).toBe(2);
    expect(c.verifications.map((v) => v.nom).join(' ')).not.toMatch(/Palplanche/);
  });
});
