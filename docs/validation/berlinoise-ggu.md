# Validation : deux berlinoises comparées à GGU-Retain

Deux notes de calcul GGU-Retain d'une berlinoise en HEB 240 (S355, entraxe 1,50 m, largeur 0,30 m),
calculées selon la DIN EN 1997-1 en BS-P. Les valeurs de GGU sont relevées dans ses notes. Les cas sont
figés par `tests/validation-ggu-berlinoise.test.ts`. État au 01/12/2026.

## Saisie commune

- Coefficients : γ_G = 1,35, γ_Q = 1,50, γ_Ep = 1,40. Dans l'outil : EN 1997-1:2004, DA2, γ_R;e = 1,4.
- Nappe à 5,00 m sous le terrain côté terres, 5,10 m côté fouille, sans écoulement.
- Surcharge de 10 kPa en bande de 0,5 à 6,5 m. GGU la traduit en 2,68 kPa rectangulaires à partir de
  0,29 m de profondeur. L'outil reçoit cette pression imposée, arrêtée au fond de fouille.
- Pied encastré (degré 1). Efforts calculés à la fiche minimale.

| Couche | Épaisseur | γ / γ' (kN/m³) | φ' | c' (kPa) |
|---|---|---|---|---|
| Remblais | 1,40 m | 20 / 10 | 30° | 1 |
| Argiles | 4,60 m | 18 / 8 | 20° | 7 |
| Schistes | — | 21 / 11 | 40° | 25 |

δ_a/φ = 0,667.

## Cas 1 : console, fouille de 2,50 m (δ_p/φ = −0,667)

| Grandeur | GGU | Outil | Écart |
|---|---|---|---|
| Fiche totale | 2,75 m | 2,89 m | +5 % |
| M_d max | 44,1 kN·m/m | 36,8 kN·m/m | −16 % |
| V_d max | 73,9 kN/m | 62,9 kN/m | −15 % |

## Cas 2 : un buton, fouille de 4,60 m (δ_p/φ = −0,35)

La tête de la paroi est 1,50 m au-dessus du terrain, et le buton à 1,00 m au-dessus. La poussée est
redistribuée en rectangle (EAB, figure R 69-2.b).

En attendant la tâche T7, la partie hors sol est saisie comme une couche fictive sans poids. L'utilisateur a
choisi δ_p/φ = −0,35 pour satisfaire l'équilibre vertical.

| Grandeur | GGU | Outil | Écart |
|---|---|---|---|
| Fiche totale | 2,15 m | 2,78 m | +29 % |
| M_d max | 18,2 kN·m/m | 18,5 kN·m/m | +2 % |
| V_d max | 38,0 kN/m | 32,7 kN/m | −14 % |
| Effort du buton N_d | 65,4 kN | 53,4 kN | −18 % |

## Origine des écarts

L'outil traite encore la berlinoise comme une paroi continue. GGU applique en plus :
- la butée de Weißenbach, sur la largeur du profilé, avec effet tridimensionnel ;
- une poussée nulle sous le fond de fouille ;
- un K_a minimal équivalent à φ = 40° dans les sols cohérents ;
- le K_p de la DIN 4085 à surface plane ;
- une surlongueur de fiche C_h/e_ph,C.

Chacun de ces points est une tâche du plan d'amélioration. Les bornes d'écart du test seront resserrées à
chaque étape.
