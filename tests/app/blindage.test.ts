// Tests d'acceptation de l'interface du blindage en beton projete (etape 16, T-P4). A ne pas modifier.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { constatsAffichage, definirLangue, noteDeCalculHtml, texteVisible } from 'aedificium-ui';
import { lireSaisie, relire, saisieParDefaut, serialiser, verifier, type Saisie } from '../../app/src/form';
import { noteDuCalcul } from '../../app/src/note';
import { verdictsHtml } from '../../app/src/vue';

afterEach(() => definirLangue('fr'));

const lire = (chemin: string): string => readFileSync(new URL(chemin, import.meta.url), 'utf8');
const FRANCAIS = /\b(blindage|béton|projeté|projetée|profilé|profil|fouille|treillis|armature|tendue|valeurs|recommandée|combinaison|flexion|tranchant|voûte)\b/i;

/** Berlinoise avec profil HEB 300 a 2,10 m d'entraxe (portee 1,80 m) et blindage en beton projete. */
function projete(): Saisie {
  const s = saisieParDefaut();
  s.profilParoi = 'HEB 300';
  s.entraxeProfils = '2,1';
  s.blindage = 'beton-projete';
  s.epaisseurBlindage = '0,15';
  s.fckBlindage = '30';
  s.fykBlindage = '500';
  s.AsBlindage = '500';
  s.enrobageBlindage = '0,03';
  s.etaBlindage = '1';
  return s;
}

describe('blindage : defaut et saisie', () => {
  it('defaut : aucun blindage, rien lu, aucune carte', () => {
    const s = saisieParDefaut();
    expect(s.blindage).toBe('aucun');
    const l = lireSaisie(s);
    if (!l.ok) throw new Error(l.message);
    expect(l.calcul.blindage).toBeNull();
    expect(verdictsHtml(l.calcul, verifier(l.calcul))).not.toContain('Blindage en béton projeté');
  });

  it('beton projete : blindage lu avec eta, portee lue du profil', () => {
    const l = lireSaisie(projete());
    if (!l.ok) throw new Error(l.message);
    expect(l.calcul.blindage).toEqual({ epaisseur: 0.15, fck: 30, fyk: 500, As: 500, enrobage: 0.03, eta: 1 });
  });

  it('eta vide : defaut 1', () => {
    const s = projete();
    s.etaBlindage = '';
    const l = lireSaisie(s);
    if (!l.ok) throw new Error(l.message);
    expect(l.calcul.blindage?.eta).toBe(1);
  });

  it('refus : blindage sans profil de berlinoise', () => {
    const s = projete();
    s.profilParoi = '';
    const l = lireSaisie(s);
    expect(l.ok).toBe(false);
    if (!l.ok) expect(l.message).toMatch(/profil/);
  });

  it('refus : armature nulle, eta hors de ]0 ; 1]', () => {
    const s = projete();
    s.AsBlindage = '0';
    expect(lireSaisie(s).ok).toBe(false);
    const t = projete();
    t.etaBlindage = '1,5';
    expect(lireSaisie(t).ok).toBe(false);
  });
});

describe('blindage : ecran, note, format', () => {
  it('carte « Blindage en béton projeté » avec flexion et tranchant', () => {
    const l = lireSaisie(projete());
    if (!l.ok) throw new Error(l.message);
    const h = verdictsHtml(l.calcul, verifier(l.calcul));
    expect(h).toContain('Blindage en béton projeté');
    expect(h).toContain('M<sub>Ed</sub>');
    expect(h).toContain('V<sub>Ed</sub>');
  });

  it('note : tableau du blindage', () => {
    const l = lireSaisie(projete());
    if (!l.ok) throw new Error(l.message);
    const html = noteDeCalculHtml(noteDuCalcul(l.calcul, verifier(l.calcul), { projet: 'P', element: '', date: '2026-11-30' }));
    expect(html).toContain('Blindage en béton projeté');
  });

  it('format aller-retour, et ancien fichier sans blindage : aucun', () => {
    const s = projete();
    expect(relire(serialiser(s))).toEqual(s);
    const brut = JSON.parse(serialiser(saisieParDefaut())) as Record<string, unknown>;
    for (const k of ['blindage', 'epaisseurBlindage', 'fckBlindage', 'fykBlindage', 'AsBlindage', 'enrobageBlindage', 'etaBlindage']) delete brut[k];
    expect(relire(JSON.stringify(brut)).blindage).toBe('aucun');
  });
});

describe('blindage : pages', () => {
  it('pages : liste « Blindage » et ses champs, en francais et en anglais', () => {
    for (const p of ['app/index.html', 'app/en/index.html']) {
      const h = readFileSync(p, 'utf8');
      for (const c of ['blindage', 'epaisseurBlindage', 'fckBlindage', 'fykBlindage', 'AsBlindage', 'enrobageBlindage', 'etaBlindage']) {
        expect(h).toContain(`data-champ="${c}"`);
      }
      expect(h).toContain('data-si-blindage="beton-projete"');
    }
  });

  it('page anglaise : rien de francais dans la carte et la note du blindage', () => {
    definirLangue('en');
    expect(lire('../../app/en/index.html')).toContain('lang="en"');
    const l = lireSaisie(projete());
    if (!l.ok) throw new Error(l.message);
    const r = verifier(l.calcul);
    const ecran = texteVisible(verdictsHtml(l.calcul, r));
    expect(ecran).toContain('Shotcrete lining');
    expect(ecran.match(new RegExp(FRANCAIS.source, 'gi')) ?? []).toEqual([]);
    expect(constatsAffichage(ecran, { langue: 'en' })).toEqual([]);
    const note = texteVisible(noteDeCalculHtml(noteDuCalcul(l.calcul, r, { projet: 'P', element: '', date: '2026-11-30' })));
    expect(note.match(new RegExp(FRANCAIS.source, 'gi')) ?? []).toEqual([]);
  });
});
