# parois

Vérification d'une **paroi de soutènement encastrée** (palplanches, berlinoise, paroi moulée) par **équilibre
limite** selon l'**EN 1997**, dans ses **deux générations**. Paroi et appuis sont résolus comme un portique plan.
Un bouton bascule d'une génération à l'autre sans rien ressaisir.

Fait partie de la suite [Aedificium web](https://henri421.github.io/WebAedificium/).
Page publiée : <https://henri421.github.io/parois/>.

> **Aide au calcul. L'outil constate, il ne prescrit pas.** Valeurs recommandées des normes. La 2ᵉ génération
> n'est applicable qu'une fois son annexe nationale publiée. **Validé sur : exemples A.7 (palplanche ancrée) et A.6.2 (soulèvement hydraulique) du rapport JRC EUR 26227 EN (2013),
> et sur deux cas d'école de palplanches (butonnée en tête, ancrée selon Blum) (voir `docs/validation/`). Pas encore comparé à un logiciel du commerce.** La vérification finale incombe à l'ingénieur du projet.

## Ce que l'outil rend

- **Butée mobilisée** par combinaison et **fiche minimale**.
- **Diagrammes** q, V, M, et déplacement w indicatif, le long de la paroi.
- **Efforts** dans la paroi, les appuis (tirants, butons, inclinés, efforts imposés) et les liernes.
- **Redistributions** de la poussée : figure de l’EAB retenue d’après le type de paroi et les appuis (R 69, R 70, moteur commun `sol-ec7`), ou forme imposée (rectangle, triangles, trapèze, polygone saisi) ; charges en bande élastiques ou par coin de poussée.
- **Phasage** : fouille par phases, appuis posés au fil des phases, enveloppe des efforts.
- **Fond de fouille** : soulèvement hydraulique, soulèvement du fond en argile ; **équilibre vertical** de la paroi.
- **Résistance de l’acier** : profilés de berlinoise, butons et liernes (EN 1993-1-1, 6.2 et 6.3).
- **Massif d'ancrage (Kranz)** : force d'ancrage possible par tirant et par combinaison, avec le bloc dessiné à l'échelle.
- **Stabilité générale du site** en option : Bishop, cercles passant sous le pied, tirants comptés selon leur scellement.
- **Méthode classique** en option : coefficient global sur tan φ′, c′ et c_u (1,6 par défaut).
- **Sorties** : note de calcul HTML et PDF, coupe (SVG), résultats (CSV), saisie enregistrée (JSON).
- **Aide sur chaque champ** : au survol du libellé, au focus clavier ou d'un toucher, une infobulle dit ce que vaut la donnée, l'ordre de grandeur usuel et sa source (k tan δ, K imposés, poussée minimale de l'EAB, surlongueur forfait ou Lackner, encastrement du pied…), en français et en anglais.

## Hors périmètre de cette version

Interaction sol-structure par ressorts (modèle de réaction), Kranz et stabilité générale dans les phases intermédiaires, résistance des palplanches et de la paroi moulée, résistance structurale et arrachement des tirants, Kranz à plusieurs lits combinés, répartitions EAB et EAU
normatives.

## Développement

```bash
npm ci
npm test
npm run typecheck
npm run dev
```

Les attendus des tests viennent de `tests/attendus.py`, calcul indépendant sans éléments finis.

Licence : voir `LICENSE`. Les textes des normes ne figurent pas dans ce dépôt.
