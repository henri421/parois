// Tests d'acceptation de l'interface des pieux secants armes (etape 16, T-P2). A ne pas modifier.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { constatsAffichage, definirLangue, noteDeCalculHtml, texteVisible } from 'aedificium-ui';
import { lireSaisie, relire, saisieParDefaut, serialiser, verifier, type Saisie } from '../../app/src/form';
import { noteDuCalcul } from '../../app/src/note';
import { verdictsHtml } from '../../app/src/vue';

afterEach(() => definirLangue('fr'));

const lire = (chemin: string): string => readFileSync(new URL(chemin, import.meta.url), 'utf8');
const FRANCAIS = /\b(pieu|pieux|armé|armée|cadres|cage|barres|enrobage|tranchant|flexion|entraxe|tendue|valeurs|recommandée|combinaison)\b/i;

/** Saisie en pieux armes, cas de reference de tests/pieux-secants.test.ts. */
function pieux(): Saisie {
  const s = saisieParDefaut();
  s.typeParoi = 'pieux-secants';
  s.diametrePieux = '0,8';
  s.entraxePieux = '1,2';
  s.fckPieux = '30';
  s.fykPieux = '500';
  s.nBarresPieux = '12';
  s.phiBarresPieux = '25';
  s.enrobagePieux = '0,075';
  s.phiCadresPieux = '';
  s.pasCadresPieux = '';
  return s;
}

describe('pieux secants : defaut et saisie', () => {
  it('paroi moulee et pieux : aucun profil de berlinoise, pieu lu', () => {
    const s = pieux();
    s.profilParoi = 'HEB 300';
    const l = lireSaisie(s);
    if (!l.ok) throw new Error(l.message);
    expect(l.calcul.pieu).toEqual({ diametre: 0.8, entraxe: 1.2, fck: 30, fyk: 500, nBarres: 12, phiBarre: 25, enrobage: 0.075, cadres: null });
    expect(l.calcul.acier.paroi).toBeNull();
    expect(l.calcul.panneau).toBeNull();
  });

  it('cadres saisis : lus ; vides : sans cadres', () => {
    const s = pieux();
    s.phiCadresPieux = '12';
    s.pasCadresPieux = '0,15';
    const l = lireSaisie(s);
    if (!l.ok) throw new Error(l.message);
    expect(l.calcul.pieu?.cadres).toEqual({ phi: 12, pas: 0.15 });
  });

  it('refus : nombre de barres illisible, et enrobage refuse par le noyau', () => {
    const s = pieux();
    s.nBarresPieux = 'x';
    const l = lireSaisie(s);
    expect(l.ok).toBe(false);
    if (!l.ok) expect(l.message).toMatch(/barres/);
    const t = pieux();
    t.enrobagePieux = '0,5';
    expect(lireSaisie(t).ok).toBe(false);
  });
});

describe('pieux secants : ecran, note, format', () => {
  it('carte « Pieu armé » avec flexion et tranchant', () => {
    const l = lireSaisie(pieux());
    if (!l.ok) throw new Error(l.message);
    const h = verdictsHtml(l.calcul, verifier(l.calcul));
    expect(h).toContain('Pieu armé');
    expect(h).toContain('Flexion');
    expect(h).toContain('Effort tranchant');
  });

  it('note : tableau du pieu', () => {
    const l = lireSaisie(pieux());
    if (!l.ok) throw new Error(l.message);
    const html = noteDeCalculHtml(noteDuCalcul(l.calcul, verifier(l.calcul), { projet: 'P', element: '', date: '2026-11-30' }));
    expect(html).toContain('Pieu armé');
  });

  it('format aller-retour', () => {
    const s = pieux();
    s.phiCadresPieux = '12';
    s.pasCadresPieux = '0,15';
    expect(relire(serialiser(s))).toEqual(s);
  });

  it('ancien fichier sans champs de pieux : pas de pieu', () => {
    const brut = JSON.parse(serialiser(saisieParDefaut())) as Record<string, unknown>;
    for (const k of ['diametrePieux', 'entraxePieux', 'fckPieux', 'fykPieux', 'nBarresPieux', 'phiBarresPieux', 'enrobagePieux', 'phiCadresPieux', 'pasCadresPieux']) delete brut[k];
    const l = lireSaisie(relire(JSON.stringify(brut)));
    expect(l.ok).toBe(true);
  });
});

describe('pieux secants : pages', () => {
  it('pages : option « pieux-secants » et champs, en francais et en anglais', () => {
    for (const p of ['app/index.html', 'app/en/index.html']) {
      const h = readFileSync(p, 'utf8');
      for (const c of ['diametrePieux', 'entraxePieux', 'fckPieux', 'fykPieux', 'nBarresPieux', 'phiBarresPieux', 'enrobagePieux', 'phiCadresPieux', 'pasCadresPieux']) {
        expect(h).toContain(`data-champ="${c}"`);
      }
      expect(h).toContain('value="pieux-secants"');
      expect(h).toContain('data-si-type="pieux-secants"');
    }
  });

  it('page anglaise : rien de francais dans la carte et la note du pieu', () => {
    definirLangue('en');
    expect(lire('../../app/en/index.html')).toContain('lang="en"');
    const l = lireSaisie(pieux());
    if (!l.ok) throw new Error(l.message);
    const r = verifier(l.calcul);
    const ecran = texteVisible(verdictsHtml(l.calcul, r));
    expect(ecran).toContain('Reinforced secant pile');
    expect(ecran.match(new RegExp(FRANCAIS.source, 'gi')) ?? []).toEqual([]);
    expect(constatsAffichage(ecran, { langue: 'en' })).toEqual([]);
    const note = texteVisible(noteDeCalculHtml(noteDuCalcul(l.calcul, r, { projet: 'P', element: '', date: '2026-11-30' })));
    expect(note.match(new RegExp(FRANCAIS.source, 'gi')) ?? []).toEqual([]);
  });
});
