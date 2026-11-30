// Classeur Excel de parois (fiche 11.3, T5/T6, mode Valeurs). Purs (aucun jsdom).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { classeurDeCalcul, definirLangue, ecartsDeConcordance, verifierGabaritXlsx, type ClasseurCalcul, type LigneCalculXlsx } from 'aedificium-ui';
import { classeurDuCalcul, fichierExcel } from '../app/src/excel';
import { lireSaisie, phasesGenerees, saisieParDefaut, verifier, verifierPhasage, type Saisie } from '../app/src/form';
import { nomCombinaison } from '../app/src/vue';

vi.setConfig({ testTimeout: 60000 });
afterEach(() => definirLangue('fr'));

/** Mots et lettres francais qui ne doivent pas sortir en anglais. */
const FRANCAIS = /\b(tableau|valeur|recommandée|gouvernant|paroi|butée|appui|combinaison|nappe|charge|couche|effort|lierne|fiche|modifié|bibliothèque|jeu|de|du|des|par|sur|vers|pied|fouille|poids|rigidité|côté|hauteur|longueur)\b/i;
const ACCENTS = /[àâçéèêëîïôûùü]/i;

function calculer(s: Saisie) {
  const l = lireSaisie(s);
  if (!l.ok) throw new Error(l.message);
  const calcul = l.calcul;
  return { calcul, r: verifier(calcul), phases: verifierPhasage(calcul) };
}

function classeur(s: Saisie) {
  const k = calculer(s);
  return { ...k, c: classeurDuCalcul(k.calcul, k.r, k.phases, { titre: 'Parois', projet: 'P', element: 'E', date: '2026-11-29' }) };
}

const suffixe = (nom: string): string => nom.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

// --- Cas ---------------------------------------------------------------------------------------

const defaut = (): Saisie => saisieParDefaut();

const anb = (): Saisie => ({ ...saisieParDefaut(), generation: '1re', profil: 'anb' });

/** 1re generation DA2 avec la methode classique, Kranz, stabilite generale et geometrie de fouille. */
function completeDA2(): Saisie {
  const s = saisieParDefaut();
  return {
    ...s, generation: '1re', approche1: 'DA2', methodeClassique: true, FminSol: '1,6', stabilite: true,
    appuis: s.appuis.map((a) => ({ ...a, libre: '8', scellement: '6' })),
  };
}

/** Console : pas d'appui, pied encastre ; berlinoise en acier. */
function console1(): Saisie {
  const s = saisieParDefaut();
  return { ...s, appuis: [], degre: '100', H: '3', profilParoi: 'HEB 300', nuance: 'S355' };
}

/** Argile molle sous un remblai : soulevement du fond et poids de paroi. */
function argile(): Saisie {
  const s = saisieParDefaut();
  return {
    ...s,
    couches: [{ ...s.couches[0], h: '2' }, { ...s.couches[1], nom: 'Argile', h: '30', phi: '0', c: '40' }],
    zTerre: '40', zFouille: '40', ecoulement: false, L: '14', largeurFouille: '10', longueurFouille: '25', poidsParoi: '30',
  };
}

/** Plusieurs appuis : tirant, buton avec lierne, effort impose, acier des appuis, charges de chaque type. */
function appuisMultiples(): Saisie {
  const s = saisieParDefaut();
  const t = s.charges[0];
  return {
    ...s,
    gQ: '1,6',
    forme: 'trapeze',
    profilParoi: 'HEB 300', nuance: 'S355',
    appuis: [
      { ...s.appuis[0], libre: '8', scellement: '6' },
      { ...s.appuis[0], nom: 'B1', type: 'buton', z: '3,5', inclinaison: '0', EA: '400000', longueur: '9', lierne: 'deux-appuis', profilButon: 'HEB 200', profilLierne: 'HEB 160' },
      { ...s.appuis[0], nom: 'A3', z: '4,5', effort: '250', lierne: 'continue', profilLierne: 'HEB 160' },
    ],
    charges: [
      t,
      { ...t, type: 'bande', nature: 'permanente', rigide: false, modele: 'coin' },
      { ...t, type: 'force', z: '0,5' },
      { ...t, type: 'moment' },
      { ...t, type: 'pression', z1: '1', z2: '2' },
    ],
  };
}

/** Phasage : deux tirants, les phases generees. */
function phasee(): Saisie {
  const s = saisieParDefaut();
  s.appuis.push({ ...s.appuis[0], nom: 'A2', z: '3,5' });
  s.phasage = true;
  s.phases = phasesGenerees(s);
  return s;
}

/** Non conforme : coefficient global exige trop haut. */
function nonConforme(): Saisie {
  return { ...saisieParDefaut(), methodeClassique: true, FminSol: '8', L: '9', generation: '1re' };
}

const CAS: [string, () => Saisie][] = [
  ['2e generation par defaut (ecoulement)', defaut],
  ['1re generation ANB', anb],
  ['1re generation DA2 : global, Kranz, stabilite', completeDA2],
  ['console', console1],
  ['argile : soulevement du fond', argile],
  ['appuis multiples, charges, acier', appuisMultiples],
  ['calcul phase', phasee],
  ['non conforme', nonConforme],
];

const taux = (c: ClasseurCalcul) => c.verifications.map((v) => (v.valeurResistance > 0 ? v.valeurSollicitation / v.valeurResistance : Infinity));

// --- Gabarit et concordance --------------------------------------------------------------------

describe('classeur de parois : formules et gabarit', () => {
  it.each(CAS)('%s : les formules concordent avec le noyau, le gabarit est respecte', (_n, f) => {
    const { c } = classeur(f());
    expect(ecartsDeConcordance(c)).toEqual([]);
    expect(verifierGabaritXlsx(classeurDeCalcul(c))).toEqual([]);
    expect(c.verifications.length).toBeGreaterThan(0);
  });

  it('le cas non conforme a au moins une verification refusee', () => {
    const { c } = classeur(nonConforme());
    expect(taux(c).some((t) => t > 1)).toBe(true);
    expect(taux(classeur(defaut()).c).some((t) => t > 1)).toBe(false);
  });

  it('chaque branche du noyau est couverte', () => {
    const noms = (s: Saisie): string[] => classeur(s).c.verifications.map((v) => v.nom);
    expect(noms(defaut()).some((n) => n.startsWith('Soulèvement hydraulique'))).toBe(true);
    expect(noms(defaut()).some((n) => n.startsWith('Équilibre vertical'))).toBe(true);
    expect(noms(argile()).some((n) => n.startsWith('Soulèvement du fond'))).toBe(true);
    expect(noms(console1()).some((n) => n.startsWith('Profilés de berlinoise'))).toBe(true);
    const m = noms(appuisMultiples());
    expect(m.some((n) => n.startsWith('Buton B1'))).toBe(true);
    expect(m.some((n) => n.startsWith('Lierne'))).toBe(true);
    expect(m.some((n) => n.startsWith('Kranz'))).toBe(true);
    const g = noms(completeDA2());
    expect(g).toContain('Coefficient global (méthode classique)');
    expect(g.some((n) => n.startsWith('Kranz'))).toBe(true);
    expect(g.some((n) => n.startsWith('Stabilité générale'))).toBe(true);
    expect(noms(phasee()).filter((n) => n.startsWith('Phase 1 · Rotation')).length).toBeGreaterThan(0);
  });

  it('une verification de resistance nulle ou negative reste dans le classeur (taux infini)', () => {
    const { c } = classeur(argile());
    const v = c.verifications.find((x) => x.nom.startsWith('Soulèvement du fond'));
    expect(v).toBeDefined();
    // Resistance fictive nulle : le classeur reste valide et la verification est refusee.
    const zero = { ...c, verifications: [...c.verifications, { ...(v as NonNullable<typeof v>), nom: 'Resistance nulle', valeurResistance: 0 }] };
    expect(() => classeurDeCalcul(zero)).not.toThrow();
  });
});

// --- Valeurs figees = noyau --------------------------------------------------------------------

describe('classeur de parois : valeurs figees egales au noyau', () => {
  it.each(CAS.filter(([n]) => n !== 'calcul phase'))('%s : efforts, appuis, synthese, diagrammes', (_n, f) => {
    const { c, r, calcul } = classeur(f());
    const l = new Map<string, LigneCalculXlsx>();
    for (const g of c.calcul) for (const x of g.lignes) l.set(x.nom, x);
    const v = (nom: string): number => {
      const x = l.get(nom);
      if (x === undefined) throw new Error(`ligne ${nom} absente`);
      return x.valeur;
    };
    for (const k of r.combinaisons) {
      const s = suffixe(k.nom);
      if (Number.isFinite(k.mobilisation)) expect(v(`mob_${s}`)).toBe(k.mobilisation);
      expect(v(`Mmax_${s}`)).toBe(k.Mmax);
      expect(v(`Vmax_${s}`)).toBe(k.Vmax);
      expect(v(`Nmax_${s}`)).toBe(k.Nmax);
      if (k.ficheMinimale !== null) expect(v(`dmin_${s}`)).toBe(k.ficheMinimale);
      k.appuis.forEach((a, i) => {
        expect(v(`Rh_${i + 1}_${s}`)).toBe(a.Rh);
        expect(v(`Tax_${i + 1}_${s}`)).toBe(a.axial);
        if (calcul.donnees.appuis[i].lierne !== null) expect(v(`Ml_${i + 1}_${s}`)).toBe(a.Mlierne);
      });
    }
    expect(v('Md')).toBe(r.Md);
    expect(v('Vd')).toBe(r.Vd);
    expect(v('wmax')).toBe(r.service.wMax);
    expect(v('mob_gouv')).toBe(r.gouvernant.mobilisation);
    // Diagrammes : le premier point (z = 0) et l'enveloppe des valeurs.
    const g = r.combinaisons.find((k) => k.nom === r.gouvernant.combinaison) ?? r.combinaisons[0];
    expect(v('dg_q_1')).toBe(g.courbes.q[0]);
    expect(v('dg_V_1')).toBe(g.courbes.V[0]);
    expect(v('dg_M_1')).toBe(g.courbes.M[0]);
    expect(v('dg_N_1')).toBe(g.courbes.N[0]);
    expect(v('dg_w_1')).toBe(r.service.w[0]);
  });

  it('calcul phase : chaque phase et l enveloppe', () => {
    const { c, phases } = classeur(phasee());
    if (phases === null) throw new Error('phasage attendu');
    const l = new Map<string, LigneCalculXlsx>();
    for (const g of c.calcul) for (const x of g.lignes) l.set(x.nom, x);
    phases.phases.forEach((p, i) => {
      for (const k of p.resultat.combinaisons) {
        expect(l.get(`p${i + 1}_Mmax_${suffixe(k.nom)}`)?.valeur).toBe(k.Mmax);
        expect(l.get(`p${i + 1}_mob_${suffixe(k.nom)}`)?.valeur).toBe(k.mobilisation);
      }
      expect(l.get(`p${i + 1}_Md`)?.valeur).toBe(p.resultat.Md);
    });
    expect(l.get('env_Md')?.valeur).toBe(phases.Md);
    expect(l.get('env_Vd')?.valeur).toBe(phases.Vd);
    expect(l.get('env_mob')?.valeur).toBe(phases.determinante.mobilisation);
    phases.appuis.forEach((a, i) => expect(l.get(`env_Rh_${i + 1}`)?.valeur).toBe(a.Rh));
    if (phases.longueurRequise.valeur !== null) expect(l.get('env_Lreq')?.valeur).toBe(phases.longueurRequise.valeur);
  });

  it('global, Kranz et stabilite : resultats de la recherche', () => {
    const { c, r } = classeur(completeDA2());
    const l = new Map<string, LigneCalculXlsx>();
    for (const g of c.calcul) for (const x of g.lignes) l.set(x.nom, x);
    expect(r.global).not.toBeNull();
    expect(l.get('F_glob')?.valeur).toBe(r.global?.F);
    expect(r.kranz.length).toBeGreaterThan(0);
    for (const k of r.kranz) {
      const n = `kr_1_${suffixe(k.combinaison)}`;
      expect(l.get(`${n}_zF`)?.valeur).toBe(k.zF);
      if (Number.isFinite(k.Aposs)) {
        expect(l.get(`${n}_Aposs`)?.valeur).toBe(k.Aposs);
        expect(l.get(`${n}_Ed`)?.valeur).toBeCloseTo(k.Ed, 9);
        expect(l.get(`${n}_Rd`)?.valeur).toBeCloseTo(k.Rd, 9);
      }
    }
    expect(r.stabilite?.length).toBeGreaterThan(0);
    for (const s of r.stabilite ?? []) {
      expect(l.get(`st_${suffixe(s.nom)}_F`)?.valeur).toBe(s.F);
      expect(l.get(`st_${suffixe(s.nom)}_R`)?.valeur).toBe(s.cercle.R);
      const v = c.verifications.find((x) => x.nom === `Stabilité générale · ${nomCombinaison(s.nom)}`);
      expect(v?.valeurResistance).toBe(s.F);
      expect((v?.valeurSollicitation ?? NaN) / s.F).toBeCloseTo(s.taux, 12);
    }
  });

  it('les taux des verifications egalent ceux du noyau (rotation, global)', () => {
    const { c, r } = classeur(completeDA2());
    for (const k of r.combinaisons) {
      const v = c.verifications.find((x) => x.nom === `Rotation, ${nomCombinaison(k.nom)}`);
      expect(v?.valeurSollicitation).toBe(k.mobilisation);
    }
    const g = c.verifications.find((x) => x.nom === 'Coefficient global (méthode classique)');
    expect((g?.valeurSollicitation ?? NaN) / (g?.valeurResistance ?? NaN)).toBeCloseTo(r.global?.taux ?? NaN, 12);
  });
});

// --- Anglais -----------------------------------------------------------------------------------

describe('classeur de parois : anglais', () => {
  const textes = (c: ClasseurCalcul): string[] => [
    ...c.donnees.flatMap((g) => [g.titre, ...g.lignes.flatMap((x) => [x.grandeur, x.source ?? '', typeof x.valeur === 'string' ? x.valeur : ''])]),
    ...c.calcul.flatMap((g) => [g.titre, ...g.lignes.flatMap((x) => [x.grandeur, x.clause ?? ''])]),
    ...c.verifications.flatMap((x) => [x.nom, x.clause ?? '']),
    c.cartouche.element,
  ].filter((t) => t !== '');

  it.each(CAS)('%s : concordance, gabarit, aucun libelle francais', (_n, f) => {
    const fr = classeur(f());
    definirLangue('en');
    const en = classeur(f());
    expect(ecartsDeConcordance(en.c)).toEqual([]);
    expect(verifierGabaritXlsx(classeurDeCalcul(en.c))).toEqual([]);
    // Meme structure : memes noms, memes formules, memes valeurs ; seuls les libelles changent.
    const noms = (c: ClasseurCalcul) => c.calcul.flatMap((g) => g.lignes.map((x) => [x.nom, x.formule ?? null, x.valeur]));
    expect(noms(en.c)).toEqual(noms(fr.c));
    expect(en.c.verifications.map((v) => [v.sollicitation, v.resistance])).toEqual(fr.c.verifications.map((v) => [v.sollicitation, v.resistance]));
    const t = textes(en.c);
    expect(t.filter((x) => ACCENTS.test(x) || FRANCAIS.test(x))).toEqual([]);
    // Au moins les titres de groupe et de verification ont change de langue.
    expect(textes(fr.c).filter((x, i) => x !== t[i]).length).toBeGreaterThan(5);
    expect(en.c.donnees[0].titre).toBe('Wall');
    expect(fr.c.donnees[0].titre).toBe('Paroi');
  });

  it('fichier : nom et octets', () => {
    const { c, calcul } = classeur(defaut());
    const f = fichierExcel(c, calcul.donnees.norme.generation);
    expect(f.nom).toBe('parois_E_2e-generation_2026-11-29.xlsx');
    expect(f.octets.length).toBeGreaterThan(1000);
  });
});
