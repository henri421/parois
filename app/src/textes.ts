/**
 * Langue de l'interface. PUR. Aucun texte ne se fige au chargement : `T()` et `phrase()` se lisent au rendu.
 * `phrase` traduit les phrases francaises du noyau et de sol-ec7 (refus, alertes, sources des coefficients).
 */

import { langueCourante, pointDecimal, traducteur, type RegleDePhrase } from 'aedificium-ui';

/** Texte selon la langue courante. */
export const T = (fr: string, en: string): string => (langueCourante() === 'en' ? en : fr);

const EXACTES: Record<string, string> = {
  'Polygone de redistribution : il doit aller de z/H = 0 à z/H = 1.': 'Redistribution polygon: it must run from z/H = 0 to z/H = 1.',
  'Système instable : vérifier les appuis et le pied de la paroi.': 'Unstable system: check the supports and the toe of the wall.',
  'La longueur de la paroi doit dépasser la hauteur retenue.': 'The wall length must exceed the retained height.',
  'Au moins une couche est requise.': 'At least one layer is required.',
  'Part de K0 : entre 0 et 1.': 'Share of K0: between 0 and 1.',
  'Degré d’encastrement : entre 0 et 1.': 'Degree of toe fixity: between 0 and 1.',
  'Surlongueur de fiche : forfait ou Lackner.': 'Embedment extension: fixed allowance or Lackner.',
  'Surlongueur de Lackner : non applicable à la berlinoise (EAB R 25, 7) ; retenir le forfait.': 'Lackner embedment extension: not applicable to soldier-pile walls (EAB R 25, 7); keep the fixed allowance.',
  'Sans appui porteur, le pied doit être encastré à 100 % (console).': 'Without a load-bearing support, the toe must be 100 % fixed (cantilever).',
  'Charge en bande : distance positive et largeur strictement positive.': 'Strip load: positive distance and strictly positive width.',
  'Pression imposée : z2 doit dépasser z1.': 'Imposed pressure: z2 must exceed z1.',
  'Tête au-dessus du terrain : entre 0 et la hauteur retenue (m).': 'Wall head above ground: between 0 and the retained height (m).',
  'Poussée minimale : angle de frottement équivalent dans ]0 ; 60°].': 'Minimum earth pressure: equivalent friction angle within ]0 ; 60°].',
  'Poussée minimale : coefficient k_ah dans ]0 ; 1[.': 'Minimum earth pressure: coefficient k_ah within ]0 ; 1[.',
  'Tête au-dessus du terrain : Kranz et stabilité générale non calculés.': 'Wall head above ground: Kranz and overall stability not computed.',
  'Butée insuffisante : augmenter la fiche.': 'Insufficient passive resistance: increase the embedment.',
  'φ supérieur à 40° : coefficients de butée à apprécier avec prudence (7.5.3.3).': 'φ above 40°: passive coefficients to be used with caution (7.5.3.3).',
  'Surlongueur forfaitaire t1/5 avec pression d’eau : l’EAU 8.2.9 ne l’admet que sans part notable de pression d’eau ; préférer Lackner.':
    'Fixed embedment extension t1/5 with water pressure: EAU 8.2.9 only allows it without a significant water pressure share; prefer Lackner.',
  'Butée plane : φ supérieur à 35° sous le fond, surfaces courbes gardées pour ces couches (EAB R 19, 1 b).':
    'Plane passive resistance: φ above 35° below excavation level, curved slip surfaces kept for these layers (EAB R 19, 1 b).',
  'Butée plane : δ_p ramené à 2/3 φ (EAB R 89, 5 b).': 'Plane passive resistance: δ_p reduced to 2/3 φ (EAB R 89, 5 b).',
  'Butée : surfaces courbes ou planes.': 'Passive resistance: curved or plane slip surfaces.',
  'Le 7.4.1 demande une situation accidentelle avec nappe en surface, sauf drainage ou impossibilité : à vérifier.':
    '7.4.1 requires an accidental situation with the water table at the surface, unless drained or impossible: to be checked.',
  'Redistribution EAB : paroi en console, diagramme classique conservé.': 'EAB redistribution: cantilever wall, classical diagram kept.',
  'Redistribution EAB : cas sans figure, diagramme classique conservé.': 'EAB redistribution: no figure for this case, classical diagram kept.',
  'EAB R 5, 1 : écran en console ou appui souple, distribution classique.': 'EAB R 5, 1: cantilever wall or flexible support, classical distribution.',
  'Forme relevée sur la figure de l’EAB, non chiffrée dans le texte : à vérifier, le polygone est modifiable.':
    'Shape read from the EAB figure, not quantified in the text: to be checked; a custom polygon can be entered instead.',
  'Choix entre les figures à deux appuis : seuils de l’outil (haut ≤ 0,1 H : au niveau du terrain ; bas ≤ 0,5 H : moitié haute ; bas entre 0,4 H et 0,6 H : vers mi-hauteur), l’EAB étant qualitatif. La figure peut être imposée.':
    'Choice between the two-support figures: thresholds of the tool (top ≤ 0.1 H: at ground level; bottom ≤ 0.5 H: upper half; bottom between 0.4 H and 0.6 H: near mid-height), the EAB being qualitative. The figure can be imposed.',
  'Paroi appuyée sans redistribution : la pression réelle se reporte vers les appuis (D.8, 7.5.3.1).':
    'Supported wall without redistribution: the actual pressure shifts towards the supports (D.8, 7.5.3.1).',
  'Paroi plus longue que la fiche minimale : efforts calculés à H + fiche minimale (butée pleinement mobilisée) ; ceux à la longueur saisie sont donnés pour information.':
    'Wall longer than the minimum embedment: action effects computed at H + minimum embedment (passive resistance fully mobilised); those at the entered length are given for information.',
  'Déplacements : ligne élastique de la paroi, indicative ; l’équilibre limite ignore le phasage et la rigidité du sol (D.8).':
    'Displacements: elastic line of the wall, indicative; limit equilibrium ignores staging and ground stiffness (D.8).',
  // Blindage en beton projete (src/blindage.ts).
  'L’épaisseur du blindage doit être strictement positive (m).': 'The lining thickness must be strictly positive (m).',
  'Le fck du béton projeté doit être strictement positif (MPa).': 'The shotcrete fck must be strictly positive (MPa).',
  'Le fyk du treillis doit être strictement positif (MPa).': 'The mesh fyk must be strictly positive (MPa).',
  'L’armature du blindage, As, doit être strictement positive (mm²/m).': 'The lining reinforcement, As, must be strictly positive (mm²/m).',
  'L’enrobage à l’axe du treillis doit être strictement positif (m).': 'The mesh cover to axis must be strictly positive (m).',
  'L’enrobage à l’axe du treillis doit rester inférieur à l’épaisseur du blindage (m).': 'The mesh cover to axis must remain below the lining thickness (m).',
  'Le coefficient de voûte η doit être dans ]0 ; 1].': 'The arching factor η must be in ]0 ; 1].',
  'La portée du blindage, entraxe moins largeur d’aile, doit être strictement positive (m).': 'The lining span, spacing minus flange width, must be strictly positive (m).',
  'La portée du blindage doit être strictement positive (m).': 'The lining span must be strictly positive (m).',
  // Panneau de paroi moulee (src/beton.ts).
  'L’épaisseur du panneau doit être strictement positive (m).': 'The panel thickness must be strictly positive (m).',
  'Le fck du béton doit être strictement positif (MPa).': 'The concrete fck must be strictly positive (MPa).',
  'Le fyk de l’acier doit être strictement positif (MPa).': 'The steel fyk must be strictly positive (MPa).',
  'L’enrobage côté terre, aTerre, doit être strictement positif (m).': 'The cover on the earth side, aTerre, must be strictly positive (m).',
  'L’enrobage côté fouille, aFouille, doit être strictement positif (m).': 'The cover on the excavation side, aFouille, must be strictly positive (m).',
  'L’armature de la face terre, AsTerre, doit être strictement positive (mm²/m).': 'The reinforcement on the earth face, AsTerre, must be strictly positive (mm²/m).',
  'L’armature de la face fouille, AsFouille, doit être strictement positive (mm²/m).': 'The reinforcement on the excavation face, AsFouille, must be strictly positive (mm²/m).',
  'aTerre + aFouille doit rester inférieur à l’épaisseur du panneau (m).': 'aTerre + aFouille must remain below the panel thickness (m).',
  // Pieux secants armes (src/pieux-secants.ts).
  'Le diamètre du pieu doit être strictement positif (m).': 'The pile diameter must be strictly positive (m).',
  'L’entraxe des pieux armés doit être strictement positif (m).': 'The spacing of the reinforced piles must be strictly positive (m).',
  'La cage doit comporter au moins 4 barres (nombre entier).': 'The cage must have at least 4 bars (whole number).',
  'Le diamètre des barres doit être strictement positif (mm).': 'The bar diameter must be strictly positive (mm).',
  'L’enrobage à l’axe des barres doit être strictement positif (m).': 'The cover to the bar axis must be strictly positive (m).',
  'L’enrobage à l’axe des barres doit rester inférieur au rayon du pieu : la cage sortirait du pieu (m).':
    'The cover to the bar axis must stay below the pile radius: the cage would fall outside the pile (m).',
  'Le diamètre des cadres doit être strictement positif (mm).': 'The link diameter must be strictly positive (mm).',
  'Le pas des cadres doit être strictement positif (m).': 'The link spacing must be strictly positive (m).',
  // Palplanches (src/palplanches.ts).
  'La classe de la palplanche doit être 1, 2 ou 3 : la classe 4 n’est pas traitée (hors périmètre).':
    'The sheet pile class must be 1, 2 or 3: class 4 is not covered (out of scope).',
  'Le coefficient β_B de réduction des serrures doit être dans ]0 ; 1].': 'The interlock reduction coefficient β_B must be in ]0 ; 1].',
  'Le module élastique W_el doit être strictement positif (cm³/m).': 'The elastic modulus W_el must be strictly positive (cm³/m).',
  'Le module plastique W_pl doit être strictement positif (cm³/m).': 'The plastic modulus W_pl must be strictly positive (cm³/m).',
  'L’aire de cisaillement A_v doit être strictement positive (cm²/m).': 'The shear area A_v must be strictly positive (cm²/m).',
  'La limite d’élasticité f_y doit être strictement positive (MPa).': 'The yield strength f_y must be strictly positive (MPa).',
};

const REGLES: RegleDePhrase[] = [
  [/^Poussée minimale (EAB R 4, 4 b) : la résultante de (.+) gouverne (la couche|les couches) (.+).$/,
    (_m, v, n, c) => `Minimum earth pressure (EAB R 4, 4 b): the resultant of ${v} governs ${n === 'la couche' ? 'layer' : 'layers'} ${c.replace(/« /g, '“').replace(/ »/g, '”')}.`],
  [/^Redistribution EAB : figure (.+) ((.+)).$/, (_m, fig, src) => `EAB redistribution: figure ${fig} (${src.replace(/3e éd./, '3rd ed.').replace(/ et /g, ' and ')}).`],
  [/^(Phase d+) : fond de fouille entre 0 et (.+) m (fond final).$/, (_m, p, h) => `${p}: excavation level between 0 and ${h} m (final level).`],
  [/^(Phase d+) : l’eau côté fouille ne peut pas être au-dessus du fond de fouille.$/, (_m, p) => `${p}: the water on the excavation side cannot be above the excavation level.`],
  [/^(Phase d+) : appui inconnu « (.+) ».$/, (_m, p, a) => `${p}: unknown support “${a}”.`],
  [/^(Phase d+) : (.+) est posé sous le fond de fouille de la phase.$/, (_m, p, a) => `${p}: ${a} is installed below the excavation level of the phase.`],
  [/^(Phase d+) : (.+)$/, (_m, p, reste) => `${p}: ${phrase(reste)}`],
  [/^(.+) : valeur strictement positive attendue\.$/, (_m, n) => `${n}: strictly positive value expected.`],
  [/^(.+) : angle de frottement entre 0 et 60°\.$/, (_m, n) => `${n}: friction angle between 0 and 60°.`],
  [/^(.+) : cohésion négative ou invalide\.$/, (_m, n) => `${n}: negative or invalid cohesion.`],
  [/^(.+) : un sol sans frottement exige une cohésion\.$/, (_m, n) => `${n}: a soil without friction requires a cohesion.`],
  [/^(.+) : k_tan δ entre 0 et 1 \(7\.5\.2\)\.$/, (_m, n) => `${n}: k_tan δ between 0 and 1 (7.5.2).`],
  [/^(.+) : niveau entre la tête et le fond de fouille\.$/, (_m, n) => `${n}: level between the head and the excavation base.`],
  [/^(.+) : effort imposé strictement positif\.$/, (_m, n) => `${n}: strictly positive imposed force.`],
  [/^(.+) : EA et longueur vont ensemble\.$/, (_m, n) => `${n}: EA and length go together.`],
  [/^(.+) : EA et longueur strictement positifs\.$/, (_m, n) => `${n}: EA and length strictly positive.`],
  [/^Gradient ascendant (.+) supérieur au gradient critique : vérifier le renard hydraulique\.$/,
    (_m, i) => `Upward gradient ${i} above the critical gradient: check piping.`],
];

/** Mots des sources et libelles, apres les phrases connues. */
const MOTS: [RegExp, string][] = [
  [/modifié par l’utilisateur \(bibliothèque : ([^)]*)\)/g, 'modified by the user (library: $1)'],
  [/valeurs recommandées/g, 'recommended values'],
  [/valeur recommandée/g, 'recommended value'],
  [/tableau/g, 'Table'],
  [/\bjeu\b/g, 'set'],
  [/\bet\b/g, 'and'],
  [/approche par les matériaux, sans facteur de résistance/g, 'material factor approach, no resistance factor'],
  [/sans coefficient/g, 'no factor'],
  [/action variable favorable : 0/g, 'favourable variable action: 0'],
  [/× facteur de conséquence/g, '× consequence factor'],
  [/risque (faible|normal|élevé)/g, (_m: string, r: string) => `${r === 'faible' ? 'low' : r === 'normal' ? 'normal' : 'high'} risk`] as unknown as [RegExp, string],
  [/épaisseur/g, 'thickness'], [/niveau/g, 'level'], [/inclinaison/g, 'inclination'], [/entraxe/g, 'spacing'],
  [/effort imposé/g, 'imposed force'], [/longueur/g, 'length'], [/Hauteur retenue/g, 'Retained height'],
  [/Longueur de la paroi/g, 'Wall length'], [/Rigidité/g, 'Stiffness'], [/Charge (\d+)/g, 'Load $1'],
];

const exactes = traducteur(EXACTES, REGLES);

export function phrase(s: string): string {
  if (langueCourante() === 'fr') return s;
  let t = exactes(s);
  if (t === pointDecimal(s)) for (const [m, r] of MOTS) t = t.replace(m, r as string);
  return t;
}

// --- Classeur Excel (`src/formules.ts`) : groupes, grandeurs, donnees de texte, verifications ---

const EXACTES_CLASSEUR: Record<string, string> = {
  // Groupes.
  'Paroi': 'Wall', 'Choix de calcul': 'Calculation choices', 'Eau': 'Water', 'Acier': 'Steel',
  'Fond de fouille et équilibre vertical': 'Excavation base and vertical equilibrium', 'Méthode classique': 'Classical method',
  'Synthèse': 'Summary', 'Soulèvement hydraulique': 'Hydraulic heave', 'Enveloppe des phases': 'Envelope of the phases',
  'Coefficient global (méthode classique)': 'Global factor (classical method)',
  'Déplacement w, caractéristique': 'Displacement w, characteristic',
  // Donnees.
  'Hauteur retenue': 'Retained height', 'Longueur de la paroi': 'Wall length', 'Tête au-dessus du terrain': 'Wall head above ground', 'Rigidité en flexion': 'Bending stiffness', 'Rigidité axiale': 'Axial stiffness',
  'Épaisseur': 'Thickness', 'Poids volumique': 'Unit weight', 'Poids volumique saturé': 'Saturated unit weight', 'Angle de frottement': 'Friction angle',
  'Cohésion': 'Cohesion', 'k_tan δ actif': 'k_tan δ active', 'k_tan δ passif': 'k_tan δ passive', 'K_a imposé': 'Imposed K_a', 'K_p imposé': 'Imposed K_p',
  'Degré d’encastrement du pied': 'Degree of toe fixity', 'Part de K_0 côté terre': 'Share of K_0 on the retained side', 'Redistribution': 'Redistribution',
  'Nappe côté terre': 'Water table, retained side', 'Nappe côté fouille': 'Water table, excavation side', 'Écoulement autour du pied': 'Flow around the toe',
  'Type': 'Type', 'Nature': 'Nature', 'Intensité': 'Intensity', 'Distance au parement': 'Distance to the wall face', 'Largeur de la bande': 'Strip width',
  'Modèle': 'Model', 'Effort horizontal': 'Horizontal force', 'Profondeur': 'Depth', 'Moment': 'Moment', 'Pression en haut': 'Pressure at the top',
  'Pression en bas': 'Pressure at the bottom', 'Profondeur du haut': 'Depth of the top', 'Profondeur du bas': 'Depth of the bottom', 'Niveau': 'Level',
  'Inclinaison sous l’horizontale': 'Inclination below the horizontal', 'Entraxe': 'Spacing', 'Raideur': 'Stiffness', 'Raideur axiale': 'Axial stiffness',
  'Longueur de l’appui': 'Support length', 'Effort imposé': 'Imposed force', 'Lierne': 'Waler',
  'Entraxe des profilés de berlinoise': 'Spacing of the soldier piles', 'Fond de fouille': 'Excavation level', 'Appuis en place': 'Supports in place',
  'Coefficient': 'Factor', 'Largeur de la fouille': 'Excavation width', 'Longueur de la fouille': 'Excavation length', 'Poids de la paroi': 'Wall weight',
  'Longueur libre': 'Free length', 'Longueur scellée': 'Bonded length', 'Coefficient global requis': 'Required global factor',
  // Valeurs de texte.
  'Répartie': 'Uniform', 'Bande': 'Strip', 'Force': 'Force', 'Pression imposée': 'Imposed pressure', 'permanente': 'permanent', 'variable': 'variable',
  'coin de poussée': 'earth-pressure wedge', 'Boussinesq doublée': 'Boussinesq doubled', 'Boussinesq': 'Boussinesq', 'tirant': 'anchor', 'buton': 'strut',
  'rigide': 'rigid', 'continue': 'continuous', 'sur deux appuis': 'over two supports', 'oui': 'yes', 'non': 'no', 'aucun (console)': 'none (cantilever)',
  'aucune': 'none', 'rectangle': 'rectangle', 'triangle, maximum en haut': 'triangle, maximum at the top', 'triangle, maximum à mi-hauteur': 'triangle, maximum at mid-height',
  'triangle, maximum en bas': 'triangle, maximum at the bottom', 'trapèze': 'trapezium', 'polygone libre': 'custom',
  // Calcul.
  'Part de butée mobilisée': 'Share of passive resistance mobilised', 'Fiche minimale': 'Minimum embedment', 'Moment maximal': 'Maximum moment',
  'Effort tranchant maximal': 'Maximum shear force', 'Effort normal maximal': 'Maximum axial force',
  'Part de butée mobilisée, combinaison gouvernante': 'Share of passive resistance mobilised, governing combination',
  'Moment de calcul, enveloppe': 'Design moment, envelope', 'Effort tranchant de calcul, enveloppe': 'Design shear force, envelope',
  'Longueur de calcul des efforts (H + fiche minimale)': 'Length used for action effects (H + minimum embedment)',
  'Moment maximal à la longueur saisie, pour information': 'Maximum moment at the entered length, for information',
  'Moment à la longueur saisie, pour information': 'Moment at the entered length, for information',
  'Déplacement maximal, indicatif': 'Maximum displacement, indicative', 'Effort normal de calcul': 'Design axial force', 'Moment de calcul': 'Design moment',
  'Effort tranchant de calcul': 'Design shear force', 'Longueur de flambement et de déversement': 'Buckling and lateral-torsional buckling length',
  'Taux de la vérification de l’élément': 'Ratio of the member check', 'Gradient moyen dans la colonne': 'Mean gradient in the column',
  'Surpression au pied côté fouille': 'Excess pressure at the toe, excavation side', 'Contrainte effective verticale au pied': 'Vertical effective stress at the toe',
  'Action déstabilisatrice': 'Destabilising action', 'Résistance': 'Resistance', 'Coefficient de Bjerrum et Eide': 'Bjerrum and Eide coefficient',
  'Cohésion non drainée de calcul': 'Design undrained cohesion', 'Coefficient partiel de résistance': 'Partial resistance factor', 'Action': 'Action',
  'Composante verticale de la butée, vers le haut': 'Vertical component of passive resistance, upwards', 'Composantes verticales des appuis': 'Vertical components of the supports',
  'Composante verticale de la poussée': 'Vertical component of active pressure', 'Forces vers le bas': 'Downward forces', 'Force nette à reprendre en pied': 'Net force to be taken at the toe',
  'Longueur requise (fond + fiche minimale)': 'Required length (level + minimum embedment)', 'Moment maximal des phases': 'Maximum moment of the phases',
  'Effort tranchant maximal des phases': 'Maximum shear of the phases', 'Part de butée mobilisée, phase déterminante': 'Share of passive resistance mobilised, governing phase',
  'Coefficient global de sécurité': 'Global safety factor',
  'Pied théorique de la paroi': 'Theoretical toe of the wall', 'Inclinaison de la ligne profonde': 'Inclination of the deep slip line',
  'Poids du bloc d’ancrage': 'Weight of the anchor block', 'Poussée active sur la paroi': 'Active pressure on the wall', 'Poussée active sur l’écran fictif': 'Active pressure on the fictitious screen',
  'Réaction sur la ligne profonde': 'Reaction on the deep slip line', 'Force d’ancrage possible': 'Possible anchor force', 'Effort de calcul du tirant': 'Design force of the anchor',
  'Résistance de calcul': 'Design resistance',
  'Abscisse du centre du cercle': 'Abscissa of the circle centre', 'Ordonnée du centre du cercle': 'Ordinate of the circle centre', 'Rayon du cercle': 'Circle radius',
  'Coefficient de sécurité du cercle': 'Safety factor of the circle',
  // Paroi moulee et pieux secants armes (src/formules.ts, structureDuClasseur et donnees).
  'Paroi moulée': 'Cast-in-place wall', 'Type de paroi': 'Wall type', 'Pieux sécants armés': 'Reinforced secant piles',
  'Paroi moulée, panneau de 1 m': 'Cast-in-place wall, 1 m panel', 'Épaisseur du panneau': 'Panel thickness', 'Résistance du béton': 'Concrete strength',
  'Limite d’élasticité de l’acier': 'Steel yield strength', 'Enrobage côté terre': 'Cover, earth side', 'Enrobage côté fouille': 'Cover, excavation side',
  'Armatures côté terre': 'Reinforcement, earth side', 'Armatures côté fouille': 'Reinforcement, excavation side',
  'Moment de calcul, face terre tendue': 'Design moment, earth face in tension', 'Moment de calcul, face fouille tendue': 'Design moment, excavation face in tension',
  'Moment résistant, face terre tendue': 'Resistance moment, earth face in tension', 'Moment résistant, face fouille tendue': 'Resistance moment, excavation face in tension',
  'Résistance sans armatures d’effort tranchant': 'Shear resistance without shear reinforcement',
  'Paroi moulée, flexion, face terre tendue': 'Cast-in-place wall, bending, earth face in tension',
  'Paroi moulée, flexion, face fouille tendue': 'Cast-in-place wall, bending, excavation face in tension',
  'Paroi moulée, tranchant sans armatures': 'Cast-in-place wall, shear without links',
  'Pieu armé, par pieu': 'Reinforced pile, per pile', 'Diamètre du pieu': 'Pile diameter', 'Entraxe des pieux armés': 'Spacing of reinforced piles',
  'Nombre de barres': 'Number of bars', 'Diamètre des barres': 'Bar diameter', 'Enrobage à l’axe des barres': 'Cover to bar axis',
  'Cadres': 'Links', 'aucun': 'none', 'Diamètre des cadres': 'Link diameter', 'Pas des cadres': 'Link spacing',
  'Moment de calcul par pieu': 'Design moment per pile', 'Moment résistant du pieu': 'Resistance moment of the pile',
  'Aire d’armatures longitudinales du pieu': 'Longitudinal reinforcement area of the pile', 'Effort tranchant de calcul par pieu': 'Design shear force per pile',
  'Résistance au tranchant du pieu, avec cadres': 'Shear resistance of the pile, with links',
  'Résistance au tranchant du pieu, sans armatures': 'Shear resistance of the pile, without shear reinforcement',
  'Pieu armé, flexion': 'Reinforced pile, bending', 'Pieu armé, tranchant': 'Reinforced pile, shear',
  // Palplanches (src/formules.ts, structureDuClasseur et donneesDuClasseur).
  'Palplanches': 'Sheet piles', 'Palplanche, par mètre de mur': 'Sheet pile, per metre of wall', 'Nom de la palplanche': 'Sheet pile name',
  'Forme': 'Shape', 'Module élastique': 'Elastic modulus', 'Module plastique': 'Plastic modulus', 'Aire de cisaillement': 'Shear area',
  'Classe de la section': 'Section class', 'Limite d’élasticité': 'Yield strength', 'Réduction des serrures': 'Interlock reduction',
  'Moment résistant plastique ou élastique': 'Resistance moment, plastic or elastic', 'Moment résistant retenu, avec effort tranchant': 'Resistance moment retained, with shear force',
  'Résistance plastique au tranchant': 'Plastic shear resistance', 'Palplanche, flexion': 'Sheet pile, bending', 'Palplanche, tranchant': 'Sheet pile, shear',
  // Clauses.
  'EN 1997-3:2025, 7.6.3 et D.8': 'EN 1997-3:2025, 7.6.3 and D.8', 'Bishop, cercle sous le pied': 'Bishop, circle below the toe',
};

/** Nom de combinaison francais (celui de `nomCombinaison`) en anglais. */
const combinaisonEn = (c: string): string => c.replace('effets × γ_E', 'effects × γ_E').replace('résistance γ_Re', 'resistance γ_Re');
/** « Profilés de berlinoise », « Buton B1 », « Lierne L1 » en anglais. */
const acierEn = (t: string): string => t.replace(/^Profilés de berlinoise/, 'Soldier piles').replace(/^Buton /, 'Strut ').replace(/^Lierne /, 'Waler ');

const REGLES_CLASSEUR: RegleDePhrase[] = [
  [/^(Phase \d+ · )(.+)$/, (_m, p, reste) => p + phraseClasseur(reste)],
  [/^Couche (\d+) : (.+)$/, 'Layer $1: $2'],
  [/^Charge (\d+)$/, 'Load $1'],
  [/^Appui (.+)$/, 'Support $1'],
  [/^Kranz, appui (.+)$/, 'Kranz, support $1'],
  [/^Kranz(, | · )(.+)$/, (_m, s, reste) => `Kranz${s}${combinaisonEn(reste)}`],
  [/^Coefficients, (.+)$/, (_m, c) => `Factors, ${combinaisonEn(c)}`],
  [/^Efforts, (.+)$/, (_m, c) => `Forces, ${combinaisonEn(c)}`],
  [/^(Profilés de berlinoise|Buton .+|Lierne .+), (.+)$/, (_m, t, p) => `${acierEn(t)}, ${p}`],
  [/^Soulèvement du fond(, | · )(.+)$/, (_m, s, c) => `Basal heave${s}${combinaisonEn(c)}`],
  [/^Équilibre vertical(, | · )(.+)$/, (_m, s, c) => `Vertical equilibrium${s}${combinaisonEn(c)}`],
  [/^Rotation, (.+)$/, (_m, c) => `Rotation, ${combinaisonEn(c)}`],
  [/^Stabilité générale(, | · )(.+)$/, (_m, s, c) => `Overall stability${s}${combinaisonEn(c)}`],
  [/^Diagramme ([qVMN]), (.+)$/, (_m, g, c) => `Diagram ${g}, ${combinaisonEn(c)}`],
  [/^Réaction horizontale (.+)$/, 'Horizontal reaction $1'],
  [/^Effort axial par appui, réaction maximale (.+)$/, 'Axial force per support, maximum reaction $1'],
  [/^Effort axial par appui (.+)$/, 'Axial force per support $1'],
  [/^Moment de la lierne (.+)$/, 'Waler moment $1'],
  [/^Réaction maximale (.+)$/, 'Maximum reaction $1'],
];

const traduireClasseur = traducteur(EXACTES_CLASSEUR, REGLES_CLASSEUR);

/** Libelle du classeur Excel dans la langue courante ; le reste passe par `phrase` (sources des coefficients). */
export function phraseClasseur(s: string): string {
  const t = traduireClasseur(s);
  return t === pointDecimal(s) ? phrase(s) : t;
}
