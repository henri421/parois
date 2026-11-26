# Validation — deux cas d'école de palplanches (méthode classique)

Deux exercices classiques d'enseignement, résolus à la main par la méthode classique : coefficient
global Fs appliqué sur tan φ, poussée et butée de Rankine (δ = 0). Les réponses citées sont celles de
l'énoncé. Cas figés par `tests/validation-cas-ecole-palplanches.test.ts`.

## Saisie commune

EN 1997-1:2004, DA2, avec les coefficients modifiés γG = γQ = γc = γR;e = 1 et γφ = Fs. Une couche de
sable sec, c = 0, δ = 0, sans eau ni surcharge. Fiche minimale lue dans `ficheMinimale`, puis calcul
à cette fiche pour l'effort dans l'appui.

## Cas 1 — butonnée en tête, appui simple

H = 5 m, γ = 20 kN/m³, φ = 30°, Fs = 1,6 (φs = 19,8°) ; buton en tête, pied libre.

| Grandeur | Énoncé | Main, Ka et Kp exacts | Outil |
| --- | --- | --- | --- |
| Fiche d | ≈ 4 m | 3,858 m | 3,858 m |
| Effort P | 85 kN/m | 85,18 kN/m | 85,18 kN/m |

L'énoncé arrondit Ka = 0,5 et Kp = 2 (valeurs exactes 0,496 et 2,018) ; avec ces arrondis le calcul à
la main donne 3,96 m et 87,6 kN/m. L'outil est égal au calcul exact.

## Cas 2 — ancrée à 1,5 m, pied encastré

H = 7,3 m, γ = 18 kN/m³, φ = 27°, sans coefficient (Fs = 1) ; tirant à 1,5 m, pied encastré.

| Grandeur | Énoncé (Blum, f = b + 1,2 z0) | Outil (encastrement 1) | Écart |
| --- | --- | --- | --- |
| Fiche f | 6,1 m | 6,18 m | +1,3 % |
| Effort T | 95,95 kN/m | 98,96 kN/m | +3,1 % |

L'énoncé suit la poutre équivalente de Blum (point de moment nul pris au point de pression nulle,
contre-butée concentrée, 20 % de fiche ajoutée). L'outil résout la paroi avec un pied réellement
encastré ; l'écart de quelques pour cent est celui de l'hypothèse de Blum.
