# KSOS

Portail collectif du groupe de dev KSOS — les jeux du collectif réunis en un seul endroit.

**Live →** [florianm974.github.io/KSOS](https://florianm974.github.io/KSOS/)

---

## Présentation

> Un hub partagé pour quatre développeurs, centralisant tous nos jeux en une seule page.

---

## L'équipe

| Membre                                        |
| --------------------------------------------- |
| [fall974](https://github.com/fall974)         |
| [AlbarKun222](https://github.com/AlbarKun222) |
| [Infinity974](https://github.com/Infinity974) |
| [florianm974](https://github.com/florianm974) |

---

## Jeux

Le contenu est entièrement piloté par [`data.json`](data.json) :

- **Jeux** : Blanc Manger Coco, Le Petit Bac, VroomDle, AllVerse, Undercover, Top Ten, RedFlag

Chaque entrée référence le lien GitHub du jeu et sa page jouable.

---

## Fonctionnalités

- Direction artistique commune (`tokens.css` + `ui.css` du design-system) : monochrome + accent rouge, dot-grid, DotGothic16 / Space Grotesk / JetBrains Mono
- Mode sombre / clair au choix (clé `theme`, suit la préférence système par défaut)
- Badge de catégorie, badges de technologies et date de création (pastille « Nouveau » si récent)
- Contenu et membres pilotés par `data.json`
- Accessibilité : lien d'évitement, focus visible, respect de `prefers-reduced-motion`

---

## Licence

MIT — voir [LICENSE](LICENSE)
