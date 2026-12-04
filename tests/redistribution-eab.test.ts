// Tests d'acceptation : redistribution par la figure de l'EAB (R 69, R 70), moteur commun sol-ec7 (eab.ts).
// L'outil choisit la figure d'apres le type de paroi et les appuis saisis ; les polygones eux-memes
// sont testes dans sol-ec7. Ici : le cablage (meme resultat qu'avec le polygone impose), les cas
// sans figure et l'alerte qui cite la figure. Ecrits par Claude le 04/12/2026. A ne pas modifier.
import { describe, expect, it } from 'vitest';
import { figureEab } from 'sol-ec7';
import { verifierParoi, type DonneesParoi } from '../src/parois';

function cas(): DonneesParoi {
  return {
    H: 5, L: 7.5, EI: 2.1e8 * 25170e-8 / 2.2, EA: 2.1e8 * 149e-4 / 2.2,
    couches: [{ nom: 'Sable', h: 30, gamma: 18, gammaSat: 21, phi: 35, c: 0, kDeltaA: 2 / 3, kDeltaP: 0.5, KaImpose: null, KpImpose: null }],
    eau: { zTerre: 5, zFouille: 5, ecoulement: false },
    charges: [{ type: 'repartie', nature: 'variable', q: 10 }],
    appuis: [
      { nom: 'B1', type: 'buton', z: 0.5, inclinaison: 0, entraxe: 4, EA: 4e5, longueur: 9, effortImpose: null, lierne: 'continue' },
      { nom: 'T2', type: 'tirant', z: 2.5, inclinaison: 15, entraxe: 2.2, EA: 2.1e5, longueur: 10, effortImpose: null, lierne: 'deux-appuis' },
    ],
    degreEncastrement: 0, partK0: 0, redistribution: { forme: 'eab' },
    norme: { generation: 1, profil: 'recommande', approche: 'DA2' },
  };
}

const memes = (a: ReturnType<typeof verifierParoi>, b: ReturnType<typeof verifierParoi>): void => {
  expect(a.Md).toBeCloseTo(b.Md, 9);
  expect(a.Vd).toBeCloseTo(b.Vd, 9);
  a.combinaisons.forEach((c, i) => c.appuis.forEach((x, k) => expect(x.Rh).toBeCloseTo(b.combinaisons[i].appuis[k].Rh, 9)));
};

describe('redistribution « figure de l EAB »', () => {
  it('palplanches, deux appuis : meme resultat que le polygone R 70 impose', () => {
    const f = figureEab({ paroi: 'palplanches', H: 5, appuis: [0.5, 2.5] });
    expect(f.polygone).not.toBeNull();
    const impose = verifierParoi({ ...cas(), redistribution: { forme: 'polygone', polygone: f.polygone! } });
    memes(verifierParoi(cas()), impose);
  });

  it('berlinoise : la figure vient de R 69', () => {
    const d = { ...cas(), berlinoise: { largeur: 0.3, entraxe: 2.2 } } as DonneesParoi;
    const r = verifierParoi(d);
    expect(r.alertes.some((a) => /R 69/.test(a))).toBe(true);
    const f = figureEab({ paroi: 'berlinoise', H: 5, appuis: [0.5, 2.5] });
    const impose = verifierParoi({ ...d, redistribution: { forme: 'polygone', polygone: f.polygone! } });
    memes(r, impose);
  });

  it('cite la figure retenue et sa source dans les alertes', () => {
    const r = verifierParoi(cas());
    expect(r.alertes.some((a) => /EAB/.test(a) && /R 70/.test(a))).toBe(true);
  });

  it('console (aucun appui) : pas de figure, diagramme classique conserve', () => {
    const sans = { ...cas(), appuis: [], degreEncastrement: 1 };
    memes(verifierParoi(sans), verifierParoi({ ...sans, redistribution: { forme: 'aucune' } }));
  });

  it('un appui en tete (h_k <= 0,1 H) : rectangle', () => {
    const un = { ...cas(), appuis: [cas().appuis[0]] };
    memes(verifierParoi(un), verifierParoi({ ...un, redistribution: { forme: 'rectangle' } }));
  });

  it('pas d alerte « sans redistribution » quand la figure EAB est retenue', () => {
    expect(verifierParoi(cas()).alertes.some((a) => /sans redistribution/.test(a))).toBe(false);
  });
});
