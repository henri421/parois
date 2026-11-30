// Tests d'acceptation de l'interface du type de paroi (etape 16, T-P1). A ne pas modifier.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { constatsAffichage, definirLangue, noteDeCalculHtml, texteVisible } from 'aedificium-ui';
import { lireSaisie, relire, saisieParDefaut, serialiser, verifier, type Saisie } from '../../app/src/form';
import { noteDuCalcul } from '../../app/src/note';
import { verdictsHtml } from '../../app/src/vue';

afterEach(() => definirLangue('fr'));

const lire = (chemin: string): string => readFileSync(new URL(chemin, import.meta.url), 'utf8');
const FRANCAIS = /\b(tableau|valeur|recommandée|paroi|moulée|butée|appui|combinaison|flexion|tranchant|armatures|panneau|enrobage|tendue|valeurs)\b/i;

/** Saisie en paroi moulee, cas de reference de tests/beton.test.ts. */
function moulee(): Saisie {
  const s = saisieParDefaut();
  s.typeParoi = 'paroi-moulee';
  s.epaisseurPanneau = '0,6';
  s.fckPanneau = '30';
  s.fykPanneau = '500';
  s.aTerrePanneau = '0,06';
  s.aFouillePanneau = '0,06';
  s.AsTerrePanneau = '1500';
  s.AsFouillePanneau = '1500';
  return s;
}

describe('type de paroi : defaut et saisie', () => {
  it('defaut : berlinoise, aucun panneau lu, aucune carte beton', () => {
    const s = saisieParDefaut();
    expect(s.typeParoi).toBe('berlinoise');
    const l = lireSaisie(s);
    if (!l.ok) throw new Error(l.message);
    expect(l.calcul.panneau).toBeNull();
    expect(verdictsHtml(l.calcul, verifier(l.calcul))).not.toContain('Panneau de paroi moulée');
  });

  it('paroi moulee : panneau lu, pas de profil de berlinoise', () => {
    const s = moulee();
    s.profilParoi = 'HEB 300';
    const l = lireSaisie(s);
    if (!l.ok) throw new Error(l.message);
    expect(l.calcul.panneau).toEqual({ epaisseur: 0.6, fck: 30, fyk: 500, aTerre: 0.06, aFouille: 0.06, AsTerre: 1500, AsFouille: 1500 });
    expect(l.calcul.acier.paroi).toBeNull();
  });

  it('refus : nombre illisible dans le panneau', () => {
    const s = moulee();
    s.epaisseurPanneau = 'x';
    const l = lireSaisie(s);
    expect(l.ok).toBe(false);
    if (!l.ok) expect(l.message).toMatch(/Épaisseur du panneau/);
  });

  it('refus : armature nulle et enrobage nul (verifies a la lecture)', () => {
    const s = moulee();
    s.AsFouillePanneau = '0';
    expect(lireSaisie(s).ok).toBe(false);
    const t = moulee();
    t.aTerrePanneau = '0';
    expect(lireSaisie(t).ok).toBe(false);
  });
});

describe('type de paroi : ecran, note, format', () => {
  it('carte « Panneau de paroi moulée » avec flexion par face et tranchant', () => {
    const l = lireSaisie(moulee());
    if (!l.ok) throw new Error(l.message);
    const h = verdictsHtml(l.calcul, verifier(l.calcul));
    expect(h).toContain('Panneau de paroi moulée');
    expect(h).toContain('face terre tendue');
    expect(h).toContain('face fouille tendue');
  });

  it('note : tableau du panneau', () => {
    const l = lireSaisie(moulee());
    if (!l.ok) throw new Error(l.message);
    const html = noteDeCalculHtml(noteDuCalcul(l.calcul, verifier(l.calcul), { projet: 'P', element: '', date: '2026-11-30' }));
    expect(html).toContain('Panneau de paroi moulée');
  });

  it('format aller-retour', () => {
    const s = moulee();
    expect(relire(serialiser(s))).toEqual(s);
  });

  it('ancien fichier sans type de paroi : berlinoise', () => {
    const brut = JSON.parse(serialiser(saisieParDefaut())) as Record<string, unknown>;
    for (const k of ['typeParoi', 'epaisseurPanneau', 'fckPanneau', 'fykPanneau', 'aTerrePanneau', 'aFouillePanneau', 'AsTerrePanneau', 'AsFouillePanneau']) delete brut[k];
    expect(relire(JSON.stringify(brut)).typeParoi).toBe('berlinoise');
  });
});

describe('type de paroi : pages', () => {
  it('pages : liste « Type de paroi » et champs du panneau, en francais et en anglais', () => {
    for (const p of ['app/index.html', 'app/en/index.html']) {
      const h = readFileSync(p, 'utf8');
      for (const c of ['typeParoi', 'epaisseurPanneau', 'fckPanneau', 'fykPanneau', 'aTerrePanneau', 'aFouillePanneau', 'AsTerrePanneau', 'AsFouillePanneau']) {
        expect(h).toContain(`data-champ="${c}"`);
      }
      expect(h).toContain('data-si-type="paroi-moulee"');
    }
  });

  it('page anglaise : rien de francais dans la carte et la note du panneau', () => {
    definirLangue('en');
    expect(lire('../../app/en/index.html')).toContain('lang="en"');
    const l = lireSaisie(moulee());
    if (!l.ok) throw new Error(l.message);
    const r = verifier(l.calcul);
    const ecran = texteVisible(verdictsHtml(l.calcul, r));
    expect(ecran).toContain('Cast-in-place wall panel');
    expect(ecran.match(new RegExp(FRANCAIS.source, 'gi')) ?? []).toEqual([]);
    expect(constatsAffichage(ecran, { langue: 'en' })).toEqual([]);
    const note = texteVisible(noteDeCalculHtml(noteDuCalcul(l.calcul, r, { projet: 'P', element: '', date: '2026-11-30' })));
    expect(note.match(new RegExp(FRANCAIS.source, 'gi')) ?? []).toEqual([]);
  });
});
