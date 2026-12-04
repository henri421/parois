/**
 * Textes des infobulles d'aide des champs (aedificium-ui v1.24.0, `brancherAides`). PUR.
 *
 * Cle : le `data-champ` d'un champ de la page, ou `liste.sous` pour les listes generees
 * (`couches.kDeltaA`, `appuis.z`). Le texte se lit au rendu, dans la langue courante. Une
 * clause n'est citee que si elle est sure ; sinon la source est nommee sans numero.
 */

import { T } from './textes';

type Aide = () => string;

const AIDES: Record<string, Aide> = {
  // --- Paroi et excavation ---
  H: () => T(
    'Hauteur de terrain retenue, de la tête de la paroi au fond de fouille final. Les niveaux (appuis, nappes, charges) se comptent depuis la tête, vers le bas.',
    'Retained height, from the head of the wall to the final excavation level. Levels (supports, water tables, loads) are measured downwards from the head.'),
  L: () => T(
    'Longueur totale de la paroi, fiche comprise. Si elle dépasse la fiche minimale, les efforts sont calculés à H + fiche minimale (butée pleinement mobilisée) et ceux à la longueur saisie donnés pour information.',
    'Total length of the wall, embedment included. If it exceeds the minimum embedment, action effects are computed at H + minimum embedment (passive resistance fully mobilised), those at the entered length being given for information.'),
  teteLibre: () => T(
    'Hauteur de la paroi au-dessus du terrain côté terre (batardeau, garde-corps). Aucune poussée n’y agit, seulement l’eau si la nappe y monte. 0 : la tête est au niveau du terrain.',
    'Height of the wall above the ground on the retained side (cofferdam, upstand). No earth pressure acts there, only water if the water table rises to it. 0: the head is at ground level.'),
  EI: () => T(
    'Rigidité en flexion par mètre de paroi. Vide : calculée depuis le type de paroi (panneau, pieux, profilé). Elle ne change pas l’équilibre limite d’une console ; elle compte pour une paroi à plusieurs appuis, pour les appuis à raideur et pour la déformée.',
    'Bending stiffness per metre of wall. Empty: computed from the wall type (panel, piles, section). It does not change the limit equilibrium of a cantilever; it matters for a wall with several supports, for supports with a stiffness, and for the deflection.'),
  EA: () => T(
    'Rigidité axiale par mètre de paroi. Vide : calculée depuis le type de paroi. Elle intervient peu dans les efforts de flexion.',
    'Axial stiffness per metre of wall. Empty: computed from the wall type. It has little influence on the bending effects.'),
  alphaRigidite: () => T(
    'Coefficient appliqué à la rigidité calculée d’un panneau ou de pieux en béton, pour tenir compte de la fissuration : 1 = section brute non fissurée. Une valeur de l’ordre de 0,5 à 0,7 est courante pour un béton fissuré ; c’est un choix de projet.',
    'Factor applied to the computed stiffness of a concrete panel or of piles, to allow for cracking: 1 = uncracked gross section. A value of about 0.5 to 0.7 is common for cracked concrete; it is a design choice.'),
  typeParoi: () => T(
    'Type de paroi : il fixe le calcul de la rigidité et les vérifications de résistance proposées (acier des profilés, béton du panneau ou des pieux, palplanches). La berlinoise a des actions arrêtées au fond de fouille et une butée spatiale sous le fond.',
    'Wall type: it sets how the stiffness is computed and which structural checks are offered (steel sections, concrete panel or piles, sheet piles). Soldier-pile walls have their actions stopped at the excavation level and a three-dimensional passive resistance below it.'),
  profilParoi: () => T(
    'Désignation du profilé de la berlinoise, par exemple HEB 300 ou 2 UPN 240. Vide : pas de vérification de l’acier, et rigidité EI à saisir.',
    'Designation of the soldier pile, for instance HEB 300 or 2 UPN 240. Empty: no steel check, and the stiffness EI must be entered.'),
  nuance: () => T(
    'Nuance d’acier des profilés, des butons et des liernes (EN 1993-1-1). Elle fixe f<sub>y</sub> pour les vérifications de résistance et de stabilité.',
    'Steel grade of the soldier piles, struts and walers (EN 1993-1-1). It sets f<sub>y</sub> for the resistance and stability checks.'),
  entraxeProfils: () => T(
    'Distance entre axes de deux profilés voisins. Les efforts par mètre sont multipliés par cet entraxe pour vérifier un profilé. Couramment de 1,5 à 3 m.',
    'Distance between the axes of two neighbouring soldier piles. Forces per metre are multiplied by this spacing to check one pile. Commonly 1.5 to 3 m.'),
  largeurAppui: () => T(
    'Largeur b du profilé (ou du forage bétonné) qui s’appuie sur le sol sous le fond de fouille. Saisie : butée spatiale des éléments isolés selon la DIN 4085. Vide : paroi traitée comme continue.',
    'Width b of the pile (or of the concreted borehole) bearing on the ground below the excavation level. Entered: three-dimensional passive resistance of isolated elements according to DIN 4085. Empty: the wall is treated as continuous.'),
  blindage: () => T(
    'Blindage entre profilés. En béton projeté armé, il est vérifié en flexion comme une dalle portant d’un profilé à l’autre.',
    'Lagging between soldier piles. In reinforced shotcrete, it is checked in bending as a slab spanning from one pile to the next.'),
  epaisseurBlindage: () => T('Épaisseur du béton projeté, souvent de 0,1 à 0,2 m.', 'Shotcrete thickness, often 0.1 to 0.2 m.'),
  fckBlindage: () => T('Résistance caractéristique en compression du béton projeté, sur cylindre (EN 1992-1-1).', 'Characteristic cylinder compressive strength of the shotcrete (EN 1992-1-1).'),
  fykBlindage: () => T('Limite d’élasticité caractéristique du treillis soudé, couramment 500 MPa.', 'Characteristic yield strength of the welded mesh, commonly 500 MPa.'),
  AsBlindage: () => T('Section d’acier du treillis par mètre, dans le sens de la portée entre profilés.', 'Mesh steel area per metre, in the direction of the span between piles.'),
  enrobageBlindage: () => T('Distance de la face côté fouille à l’axe des fils du treillis ; elle fixe la hauteur utile.', 'Distance from the excavation-side face to the axis of the mesh wires; it sets the effective depth.'),
  etaBlindage: () => T(
    'Part de la poussée reprise par le blindage : moins de 1 quand un effet de voûte entre profilés reporte une partie de la poussée sur eux. 1 : aucun effet de voûte, choix prudent. Une valeur réduite est à justifier.',
    'Share of the earth pressure carried by the lagging: less than 1 when arching between the piles transfers part of the pressure to them. 1: no arching, the cautious choice. A reduced value must be justified.'),
  epaisseurPanneau: () => T('Épaisseur du panneau de paroi moulée, couramment 0,5 à 1,2 m.', 'Diaphragm wall panel thickness, commonly 0.5 to 1.2 m.'),
  fckPanneau: () => T('Résistance caractéristique du béton du panneau, sur cylindre. Elle donne aussi le module du béton pour la rigidité calculée.', 'Characteristic cylinder strength of the panel concrete. It also gives the concrete modulus for the computed stiffness.'),
  fykPanneau: () => T('Limite d’élasticité caractéristique des armatures, couramment 500 MPa.', 'Characteristic yield strength of the reinforcement, commonly 500 MPa.'),
  aTerrePanneau: () => T('Distance de la face côté terre à l’axe des armatures de cette face. Le bétonnage sous boue impose un enrobage important.', 'Distance from the earth-side face to the axis of the bars on that face. Concreting under slurry calls for a generous cover.'),
  aFouillePanneau: () => T('Distance de la face côté fouille à l’axe des armatures de cette face.', 'Distance from the excavation-side face to the axis of the bars on that face.'),
  AsTerrePanneau: () => T('Section d’armatures par mètre sur la face côté terre, tendue sous un moment qui fait fléchir la paroi vers la fouille entre appuis.', 'Reinforcement area per metre on the earth face, in tension under a moment bending the wall towards the excavation between supports.'),
  AsFouillePanneau: () => T('Section d’armatures par mètre sur la face côté fouille, tendue au droit des appuis et dans une console.', 'Reinforcement area per metre on the excavation face, in tension at the supports and in a cantilever.'),
  diametrePieux: () => T('Diamètre des pieux forés de la paroi.', 'Diameter of the bored piles of the wall.'),
  pieuxParEntraxe: () => T(
    'Nombre de pieux comptés dans la rigidité sur un entraxe armé : 1 = pieux armés seuls ; 2 = un pieu non armé compté entre deux armés. Le recouvrement des pieux sécants est ignoré.',
    'Number of piles counted in the stiffness over one reinforced spacing: 1 = reinforced piles only; 2 = one unreinforced pile counted between two reinforced ones. The overlap of secant piles is ignored.'),
  entraxePieux: () => T('Distance entre axes de deux pieux armés voisins ; les efforts par mètre y sont rapportés pour vérifier un pieu.', 'Distance between the axes of two neighbouring reinforced piles; forces per metre are multiplied by it to check one pile.'),
  fckPieux: () => T('Résistance caractéristique du béton des pieux, sur cylindre.', 'Characteristic cylinder strength of the pile concrete.'),
  fykPieux: () => T('Limite d’élasticité caractéristique des armatures, couramment 500 MPa.', 'Characteristic yield strength of the reinforcement, commonly 500 MPa.'),
  nBarresPieux: () => T('Nombre de barres longitudinales de la cage, réparties sur un cercle.', 'Number of longitudinal bars of the cage, spread on a circle.'),
  phiBarresPieux: () => T('Diamètre des barres longitudinales.', 'Diameter of the longitudinal bars.'),
  enrobagePieux: () => T('Distance du bord du pieu à l’axe des barres longitudinales.', 'Distance from the pile edge to the axis of the longitudinal bars.'),
  phiCadresPieux: () => T('Diamètre des cadres ou de la spirale, pour la vérification à l’effort tranchant. Vide : tranchant sans armatures d’effort tranchant.', 'Diameter of the links or spiral, for the shear check. Empty: shear without shear reinforcement.'),
  pasCadresPieux: () => T('Espacement des cadres ou pas de la spirale.', 'Spacing of the links or pitch of the spiral.'),
  nomPalplanche: () => T('Désignation du profil de palplanche, reprise dans la note. Les caractéristiques se saisissent ci-dessous, depuis le catalogue du fabricant.', 'Designation of the sheet pile section, shown in the report. Properties are entered below, from the manufacturer’s catalogue.'),
  formePalplanche: () => T('Profil en Z ou en U. En U, les serrures sont sur l’axe neutre et leur glissement peut réduire les modules (β<sub>B</sub>).', 'Z or U profile. For U piles, the interlocks lie on the neutral axis and their slip may reduce the moduli (β<sub>B</sub>).'),
  WelPalplanche: () => T('Module de flexion élastique par mètre de rideau, donné par le catalogue.', 'Elastic section modulus per metre of wall, from the catalogue.'),
  WplPalplanche: () => T('Module de flexion plastique par mètre de rideau, donné par le catalogue ; utilisé pour les sections de classe 1 et 2.', 'Plastic section modulus per metre of wall, from the catalogue; used for class 1 and 2 sections.'),
  AvPalplanche: () => T('Aire résistant au cisaillement par mètre de rideau (âmes).', 'Shear area per metre of wall (webs).'),
  classePalplanche: () => T('Classe de la section selon l’EN 1993-5 : 1 ou 2, résistance plastique ; 3, élastique.', 'Section class according to EN 1993-5: 1 or 2, plastic resistance; 3, elastic.'),
  fyPalplanche: () => T('Limite d’élasticité de l’acier des palplanches, par exemple 355 ou 430 MPa.', 'Yield strength of the sheet pile steel, for instance 355 or 430 MPa.'),
  betaPalplanche: () => T('Réduction des modules d’un rideau en U dont les serrures ne sont pas solidarisées (EN 1993-5). Vide : 1, pas de réduction. Valeur fixée par l’annexe nationale ou le projet.', 'Reduction of the moduli of a U-pile wall whose interlocks are not connected (EN 1993-5). Empty: 1, no reduction. Value set by the National Annex or the project.'),
  degre: () => T(
    'Condition au pied : 0 % = pied libre (simplement appuyé dans la butée), 100 % = pied encastré (méthode de Blum), avec une fiche plus longue mais un moment en travée réduit. Entre les deux : interpolation. Une console sans appui exige 100 %.',
    'Toe condition: 0 % = free toe (simply supported in the passive zone), 100 % = fixed toe (Blum’s method), with a longer embedment but a smaller span moment. In between: interpolation. A cantilever without support requires 100 %.'),
  surlongueur: () => T(
    'Supplément de fiche sous le pied théorique d’un pied encastré, qui reprend la contre-butée. Forfait : 20 % de t<sub>1</sub> (EAB, seule option pour une berlinoise). Lackner : Δt<sub>1</sub> = max(0,1 t<sub>1</sub> ; C<sub>h</sub>/(2 e<sub>ph,C</sub>)), pour palplanches et parois moulées (EAB). Avec une pression d’eau notable, l’EAU écarte le forfait.',
    'Embedment added below the theoretical toe of a fixed toe, to carry the reverse passive force. Fixed allowance: 20 % of t<sub>1</sub> (EAB, the only option for a soldier-pile wall). Lackner: Δt<sub>1</sub> = max(0.1 t<sub>1</sub> ; C<sub>h</sub>/(2 e<sub>ph,C</sub>)), for sheet piles and diaphragm walls (EAB). With a significant water pressure, the EAU rules out the fixed allowance.'),
  methodeButee: () => T(
    'Calcul de K<sub>p</sub>. Surfaces de glissement courbes : calcul par défaut. Surfaces planes de Coulomb : elles surestiment la butée quand δ<sub>p</sub> est grand ; l’EAB ne les admet que pour φ′ ≤ 35° (R 19), avec δ<sub>p</sub> ramené à 2/3 φ′. Les couches au-delà de 35° gardent les surfaces courbes.',
    'Calculation of K<sub>p</sub>. Curved slip surfaces: default calculation. Coulomb plane slip surfaces: they overestimate passive resistance when δ<sub>p</sub> is large; the EAB only allows them for φ′ ≤ 35° (R 19), with δ<sub>p</sub> reduced to 2/3 φ′. Layers above 35° keep curved slip surfaces.'),
  largeurFouille: () => T('Largeur B de la fouille, pour le soulèvement du fond en sol fin non drainé (Bjerrum et Eide). Vide : vérification non faite.', 'Width B of the excavation, for basal heave in undrained fine soil (Bjerrum and Eide). Empty: check not made.'),
  longueurFouille: () => T('Longueur de la fouille, pour l’effet de forme du soulèvement du fond. Vide : fouille infiniment longue, cas le plus défavorable.', 'Length of the excavation, for the shape effect on basal heave. Empty: infinitely long excavation, the least favourable case.'),
  poidsParoi: () => T('Poids propre de la paroi par mètre, pour l’équilibre vertical (la composante verticale de la butée doit être reprise). Vide : 0, choix prudent.', 'Self-weight of the wall per metre, for vertical equilibrium (the vertical component of the passive force must be carried). Empty: 0, the cautious choice.'),
  phasage: () => T('Calcule chaque phase d’excavation avec les appuis alors en place, puis l’enveloppe. Sans phasage, seule la phase finale est calculée. Chaque phase est calculée seule, sans mémoire des déformations des précédentes.', 'Computes each excavation stage with the supports then in place, then the envelope. Without staging, only the final stage is computed. Each stage is computed on its own, without memory of earlier deformations.'),
  // --- Poussee et butee ---
  partK0: () => T(
    'Poussée côté terre entre la poussée active (0) et la poussée au repos K<sub>0</sub> (1). Une paroi raide et appuyée, ou des tirants précontraints, mobilisent une poussée plus forte que K<sub>a</sub> : les recommandations allemandes (EAB) majorent alors la poussée. 0 pour une paroi souple qui se déplace librement.',
    'Earth pressure on the retained side between active pressure (0) and pressure at rest K<sub>0</sub> (1). A stiff, supported wall or prestressed anchors mobilise more than K<sub>a</sub>: the German recommendations (EAB) then increase the earth pressure. 0 for a flexible wall free to move.'),
  phiEquiv: () => T(
    'Poussée minimale des couches cohérentes : la poussée active n’y descend pas sous celle d’un sol fictif sans cohésion d’angle φ<sub>equiv</sub>. L’EAB retient 40°, ou 45° si des mesures le justifient. Sans effet sur les couches sans cohésion. Vide : non appliquée.',
    'Minimum earth pressure of cohesive layers: the active pressure does not drop below that of a fictitious cohesionless soil with angle φ<sub>equiv</sub>. The EAB uses 40°, or 45° if measurements justify it. No effect on cohesionless layers. Empty: not applied.'),
  kahMin: () => T(
    'Poussée minimale donnée directement par son coefficient horizontal : e<sub>min</sub> = k<sub>ah</sub> · σ′<sub>v</sub>. k<sub>ah</sub> ≈ 0,18 correspond à peu près à φ<sub>equiv</sub> = 40°. Vide : non appliquée.',
    'Minimum earth pressure given directly by its horizontal coefficient: e<sub>min</sub> = k<sub>ah</sub> · σ′<sub>v</sub>. k<sub>ah</sub> ≈ 0.18 roughly corresponds to φ<sub>equiv</sub> = 40°. Empty: not applied.'),
  minimaleComparaison: () => T(
    'Résultantes (EAB R 4, 4 b) : pour chaque couche cohérente, la poussée calculée avec φ et c (tractions négligées) et celle de φ<sub>equiv</sub> sont intégrées sur la hauteur de la couche ; la plus grande gouverne toute la couche. La surcharge répartie garde K<sub>a</sub>(φ<sub>k</sub>) et ne se compense pas avec les tractions (R 6, 4). Point par point : plancher à chaque profondeur, surcharge comprise, comme GGU ; plus prudent, utile pour comparer.',
    'Resultants (EAB R 4, 4 b): for each cohesive layer, the pressure computed with φ and c (tension neglected) and that of φ<sub>equiv</sub> are integrated over the layer height; the larger governs the whole layer. The distributed surcharge keeps K<sub>a</sub>(φ<sub>k</sub>) and is not offset by tension (R 6, 4). Point by point: floor at each depth, surcharge included, as GGU; more cautious, useful for comparison.'),
  minimaleSiKaImpose: () => T(
    'Décochée : une couche à K<sub>a</sub> imposé garde exactement le coefficient saisi, sans plancher de poussée minimale.',
    'Unticked: a layer with an imposed K<sub>a</sub> keeps exactly the entered coefficient, without the minimum earth pressure floor.'),
  forme: () => T(
    'Redistribution de la poussée active d’une paroi appuyée : l’effet de voûte reporte la poussée vers les appuis. La résultante est conservée, seule la forme change. Le choix dépend du nombre et de la position des appuis (figures de l’EAB). Figure de l’EAB : l’outil retient la figure R 69 (berlinoise) ou R 70 (palplanches, paroi moulée) d’après les appuis saisis et la cite dans les alertes ; sans figure applicable, le diagramme classique est conservé. Aucune : diagramme classique, peu réaliste pour une paroi appuyée.',
    'Redistribution of the active earth pressure of a supported wall: arching shifts the pressure towards the supports. The resultant is kept, only the shape changes. The choice depends on the number and position of the supports (EAB figures). EAB figure: the tool selects figure R 69 (soldier pile wall) or R 70 (sheet piles, diaphragm wall) from the entered supports and quotes it in the warnings; when no figure applies, the classical diagram is kept. None: classical diagram, unrealistic for a supported wall.'),
  polygone: () => T('Forme personnalisée, points z/H:valeur séparés par « ; », de z/H = 0 à 1. Seule la forme compte : la résultante est conservée.', 'Custom shape, points z/H:value separated by “;”, from z/H = 0 to 1. Only the shape matters: the resultant is kept.'),
  // --- Eau ---
  zTerre: () => T('Niveau de la nappe côté terre, compté depuis la tête de la paroi. Au-delà de la longueur de la paroi : pas d’eau.', 'Water table level on the retained side, measured from the head of the wall. Beyond the wall length: no water.'),
  zFouille: () => T('Niveau de l’eau côté fouille, depuis la tête ; au moins égal à H. Un rabattement sous le fond se saisit ici.', 'Water level on the excavation side, measured from the head; at least H. A drawdown below the excavation level is entered here.'),
  ecoulement: () => T(
    'Écoulement permanent autour du pied, avec des pertes de charge uniformes le long du chemin d’écoulement : la pression d’eau diminue côté terre et augmente côté fouille. Décochée : pressions hydrostatiques de chaque côté.',
    'Steady seepage around the toe, with uniform head losses along the flow path: water pressure decreases on the retained side and increases on the excavation side. Unticked: hydrostatic pressures on each side.'),
  // --- Methode classique ---
  methodeClassique: () => T('Cherche le coefficient global F sur tan φ′ et la cohésion qui amène la paroi à l’équilibre limite. Hors Eurocode, pour comparaison.', 'Finds the global factor F on tan φ′ and cohesion that brings the wall to limit equilibrium. Outside the Eurocodes, for comparison.'),
  FminSol: () => T('Coefficient global requis, couramment 1,5 à 2 selon la pratique ; 1,6 est une valeur usuelle sur tan φ′.', 'Required global factor, commonly 1.5 to 2 depending on practice; 1.6 is a usual value on tan φ′.'),
  stabilite: () => T('Stabilité générale par des cercles passant sous le pied de la paroi. Les tirants comptent s’ils ont leurs longueurs libre et scellée ; les butons ne comptent pas.', 'Overall stability with circles passing below the toe of the wall. Anchors count if their free and bond lengths are given; struts do not count.'),
  // --- Generation d'Eurocode ---
  cc: () => T('Classe de conséquences de l’ouvrage (EN 1990:2023) : elle module les coefficients partiels par le facteur K<sub>F</sub>, plus faible en CC1 et plus fort en CC3.', 'Consequence class of the structure (EN 1990:2023): it scales the partial factors by the factor K<sub>F</sub>, lower in CC1 and higher in CC3.'),
  approche2: () => T(
    'Méthode de vérification de la 2<sup>e</sup> génération. Matériaux : coefficients sur les propriétés du sol, combinaisons (a) et (b). Résistances : propriétés caractéristiques et coefficient sur la butée, combinaison (d).',
    'Verification method of the 2nd generation. Materials: factors on the ground properties, combinations (a) and (b). Resistances: characteristic properties and a factor on the passive resistance, combination (d).'),
  profil: () => T('Jeu de coefficients de la 1<sup>re</sup> génération : valeurs recommandées de l’EN 1997-1:2004, ou annexe nationale.', 'Set of factors of the 1st generation: values recommended by EN 1997-1:2004, or a National Annex.'),
  approche1: () => T('Approche de calcul de l’EN 1997-1:2004. DA1 : deux combinaisons, l’une sur les actions, l’autre sur les matériaux. DA2 : actions et résistances. DA3 : actions structurales et matériaux.', 'Design approach of EN 1997-1:2004. DA1: two combinations, one on the actions, the other on the materials. DA2: actions and resistances. DA3: structural actions and materials.'),
  risque: () => T('Niveau de risque de l’annexe nationale belge : il fixe les coefficients partiels.', 'Risk level of the Belgian National Annex: it sets the partial factors.'),
  gG: () => T('Coefficient partiel sur les actions permanentes défavorables. Vide : valeur du profil choisi. Une valeur saisie vaut pour toutes les combinaisons et est signalée dans la note.', 'Partial factor on unfavourable permanent actions. Empty: value of the selected profile. An entered value applies to all combinations and is flagged in the report.'),
  gQ: () => T('Coefficient partiel sur les actions variables défavorables. Vide : valeur du profil choisi.', 'Partial factor on unfavourable variable actions. Empty: value of the selected profile.'),
  gPhi: () => T('Coefficient partiel sur tan φ′. Vide : valeur du profil choisi.', 'Partial factor on tan φ′. Empty: value of the selected profile.'),
  gC: () => T('Coefficient partiel sur la cohésion effective c′. Vide : valeur du profil choisi.', 'Partial factor on the effective cohesion c′. Empty: value of the selected profile.'),
  gCu: () => T('Coefficient partiel sur la cohésion non drainée c<sub>u</sub>. Vide : valeur du profil choisi.', 'Partial factor on the undrained shear strength c<sub>u</sub>. Empty: value of the selected profile.'),
  gRe: () => T('Coefficient partiel sur la résistance du terrain (butée). Vide : valeur du profil choisi.', 'Partial factor on the ground resistance (passive). Empty: value of the selected profile.'),

  // --- Couches (tableau, une ligne par parametre) ---
  'couches.h': () => T('Épaisseur de la couche, de haut en bas depuis le terrain. La dernière couche se prolonge sous la paroi.', 'Layer thickness, from the top down from the ground surface. The last layer extends below the wall.'),
  'couches.gamma': () => T('Poids volumique du sol au-dessus de la nappe, couramment 17 à 21 kN/m³.', 'Unit weight of the soil above the water table, commonly 17 to 21 kN/m³.'),
  'couches.gammaSat': () => T('Poids volumique saturé, sous la nappe, couramment 19 à 22 kN/m³. Le calcul retire la pression d’eau.', 'Saturated unit weight, below the water table, commonly 19 to 22 kN/m³. The calculation subtracts the water pressure.'),
  'couches.phi': () => T('Angle de frottement effectif caractéristique. 0 : couche non drainée, calculée en contraintes totales avec c = c<sub>u</sub>.', 'Characteristic effective friction angle. 0: undrained layer, computed in total stresses with c = c<sub>u</sub>.'),
  'couches.c': () => T('Cohésion effective c′ caractéristique ; c<sub>u</sub> si φ′ = 0. Une cohésion effective se retient avec prudence derrière une paroi.', 'Characteristic effective cohesion c′; c<sub>u</sub> if φ′ = 0. Effective cohesion should be used with caution behind a wall.'),
  'couches.kDeltaA': () => T(
    'Frottement sol-paroi côté poussée : tan δ = k · tan φ′. 0 = paroi lisse ; 2/3 est usuel pour une paroi rugueuse ; 1 au plus, pour un béton coulé contre le sol. Le noyau borne k entre 0 et 1 (7.5.2).',
    'Wall friction on the active side: tan δ = k · tan φ′. 0 = smooth wall; 2/3 is usual for a rough wall; 1 at most, for concrete cast against the soil. The core bounds k between 0 and 1 (7.5.2).'),
  'couches.kDeltaP': () => T(
    'Frottement sol-paroi côté butée : tan δ = k · tan φ′. Il augmente fortement K<sub>p</sub> : il n’est admissible que si la paroi peut reprendre la composante verticale correspondante (équilibre vertical, bouton « Trouver δ passif »).',
    'Wall friction on the passive side: tan δ = k · tan φ′. It strongly increases K<sub>p</sub>: it is only admissible if the wall can carry the corresponding vertical component (vertical equilibrium, button “Find passive δ”).'),
  'couches.Ka': () => T(
    'Coefficient de poussée horizontal imposé, à la place du calcul de l’annexe D. Appliqué tel quel dans toutes les combinaisons : il n’est pas réduit par γ<sub>tan φ</sub>. La cohésion reste comptée. Vide : calculé.',
    'Imposed horizontal active coefficient, instead of the Annex D calculation. Applied as is in all combinations: it is not reduced by γ<sub>tan φ</sub>. Cohesion is still taken into account. Empty: computed.'),
  'couches.Kp': () => T(
    'Coefficient de butée horizontal imposé, à la place du calcul de l’annexe D, par exemple tiré d’une méthode à surface de rupture courbe. Appliqué tel quel. Vide : calculé.',
    'Imposed horizontal passive coefficient, instead of the Annex D calculation, for instance from a curved failure surface method. Applied as is. Empty: computed.'),

  // --- Appuis ---
  'appuis.type': () => T('Tirant : incliné, scellé dans le terrain, vérifiable au Kranz. Buton ou dalle : appui horizontal en compression.', 'Anchor: inclined, bonded in the ground, can be checked with Kranz. Strut or slab: horizontal support in compression.'),
  'appuis.z': () => T('Profondeur de l’appui sous la tête de la paroi.', 'Depth of the support below the head of the wall.'),
  'appuis.inclinaison': () => T('Inclinaison sur l’horizontale, vers le bas. Un tirant est souvent incliné de 10 à 30° ; sa composante verticale charge la paroi.', 'Inclination below the horizontal. An anchor is often inclined at 10 to 30°; its vertical component loads the wall.'),
  'appuis.entraxe': () => T('Distance entre deux appuis voisins le long de la paroi. Effort par appui = réaction par mètre × entraxe.', 'Distance between two neighbouring supports along the wall. Force per support = reaction per metre × spacing.'),
  'appuis.effort': () => T('Effort axial fixé par appui, par exemple une précontrainte bloquée ; il remplace la raideur. Vide : réaction calculée.', 'Axial force fixed per support, for instance a locked-off prestress; it replaces the stiffness. Empty: computed reaction.'),
  'appuis.EA': () => T('Rigidité axiale d’un appui. Avec sa longueur, elle donne une raideur élastique. Vide : appui rigide.', 'Axial stiffness of one support. With its length, it gives an elastic spring stiffness. Empty: rigid support.'),
  'appuis.longueur': () => T('Longueur élastique de l’appui pour la raideur EA/L (longueur libre d’un tirant plus une part du scellement, ou longueur du buton). Vide : appui rigide.', 'Elastic length of the support for the stiffness EA/L (free length of an anchor plus part of the bond length, or strut length). Empty: rigid support.'),
  'appuis.libre': () => T('Longueur libre du tirant. Avec la longueur scellée, elle permet la vérification de Kranz (stabilité en profondeur du massif ancré) et la stabilité générale.', 'Free length of the anchor. With the bond length, it allows the Kranz check (deep-seated stability of the anchored block) and overall stability.'),
  'appuis.scellement': () => T('Longueur scellée du tirant ; le point d’ancrage de Kranz est pris au milieu du scellement.', 'Bond length of the anchor; the Kranz anchor point is taken at the middle of the bond length.'),
  'appuis.lierne': () => T('Lierne horizontale qui reporte la réaction de la paroi sur les appuis. Moment : T·a²/10 si continue, T·a²/8 sur deux appuis (a = entraxe).', 'Horizontal waler that transfers the wall reaction to the supports. Moment: T·a²/10 if continuous, T·a²/8 if simply supported (a = spacing).'),
  'appuis.profilButon': () => T('Profilé du buton, par exemple HEB 300 : vérification en compression et au flambement sur sa longueur libre. Vide : pas de vérification.', 'Strut section, for instance HEB 300: compression and buckling check over its free length. Empty: no check.'),
  'appuis.profilLierne': () => T('Profilé de la lierne, par exemple 2 UPN 300 : vérification en flexion et au tranchant. Vide : pas de vérification.', 'Waler section, for instance 2 UPN 300: bending and shear check. Empty: no check.'),

  // --- Charges ---
  'charges.type': () => T('Répartie infinie : sur tout le terrain. Bande : parallèle à la paroi, à distance. Force ou moment : appliqués à la paroi. Pression imposée : diagramme saisi directement sur la paroi.', 'Uniform, infinite: over the whole ground surface. Strip: parallel to the wall, at a distance. Force or moment: applied to the wall. Imposed pressure: diagram entered directly on the wall.'),
  'charges.nature': () => T('Permanente ou variable : elle fixe le coefficient partiel. Une action variable favorable n’est pas comptée.', 'Permanent or variable: it sets the partial factor. A favourable variable action is not taken into account.'),
  'charges.q': () => T('Intensité de la surcharge sur le terrain. 10 kPa est une valeur courante pour une circulation de chantier légère.', 'Intensity of the surcharge on the ground. 10 kPa is a common value for light site traffic.'),
  'charges.a': () => T('Distance du bord de la bande à la paroi.', 'Distance from the edge of the strip to the wall.'),
  'charges.b': () => T('Largeur de la bande, perpendiculairement à la paroi.', 'Width of the strip, perpendicular to the wall.'),
  'charges.modele': () => T('Diffusion de la bande sur la paroi. Boussinesq doublée : paroi rigide qui ne se déplace pas. Boussinesq simple : paroi souple. Coin de poussée : K<sub>ah</sub>·q·b réparti sous la bande, approche des recommandations allemandes.', 'Spreading of the strip onto the wall. Boussinesq doubled: rigid wall that does not move. Boussinesq: flexible wall. Earth-pressure wedge: K<sub>ah</sub>·q·b spread below the strip, the German recommendations’ approach.'),
  'charges.H': () => T('Force horizontale par mètre de paroi, positive vers la fouille.', 'Horizontal force per metre of wall, positive towards the excavation.'),
  'charges.M': () => T('Moment par mètre de paroi, appliqué au niveau saisi.', 'Moment per metre of wall, applied at the entered level.'),
  'charges.z': () => T('Niveau d’application sous la tête de la paroi.', 'Level of application below the head of the wall.'),
  'charges.z1': () => T('Niveau du haut du diagramme de pression, sous la tête.', 'Level of the top of the pressure diagram, below the head.'),
  'charges.z2': () => T('Niveau du bas du diagramme de pression, sous la tête ; il doit dépasser z<sub>1</sub>.', 'Level of the bottom of the pressure diagram, below the head; it must exceed z<sub>1</sub>.'),
  'charges.p1': () => T('Pression horizontale en z<sub>1</sub>, vers la fouille.', 'Horizontal pressure at z<sub>1</sub>, towards the excavation.'),
  'charges.p2': () => T('Pression horizontale en z<sub>2</sub> ; variation linéaire entre les deux.', 'Horizontal pressure at z<sub>2</sub>; linear variation in between.'),
};

/** Texte de l'aide d'une cle, dans la langue courante ; `undefined` si la cle n'a pas d'aide. */
export function aide(cle: string): string | undefined {
  return AIDES[cle]?.();
}

/** Toutes les cles qui ont une aide. */
export const CLES_AIDE: readonly string[] = Object.keys(AIDES);
