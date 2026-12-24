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

- **Jeux** : Blanc Manger Coco, Le Petit Bac, CarDle, AllVerse, Undercover, Top Ten, RedFlag

Chaque entrée référence le lien GitHub du jeu et sa page jouable.

### Champs d'un jeu

| Champ        | Obligatoire | Rôle                                                               |
| ------------ | ----------- | ------------------------------------------------------------------ |
| `id`         | oui         | Identifiant unique (sert aussi de nom de capture)                  |
| `title`      | oui         | Nom affiché                                                        |
| `author`     | oui         | Pseudo GitHub du membre (doit correspondre à `members[].name`)     |
| `createdAt`  | oui         | Date `AAAA-MM-JJ` (le jeu le plus récent passe « À la une »)       |
| `url`        | oui         | Page jouable                                                       |
| `github`     | oui         | Dépôt du jeu                                                       |
| `desc`       | oui         | Description courte                                                 |
| `icon`       | oui         | Emoji (pastille sur la capture, ou visuel de secours)              |
| `image`      | non         | Capture d'écran locale, ex. `assets/shots/<id>.webp` (16:10)       |
| `imageAlt`   | non         | Texte alternatif de la capture                                     |
| `tagText`    | non         | Genre affiché en badge (Party game, Quiz, TCG…)                    |
| `players`    | non         | Format de joueurs affiché en bas de carte (ex. `4 à 8 joueurs`)    |
| `techs`      | non         | Technologies (utilisées par la recherche, plus affichées en badges) |

Si `image` est absent ou introuvable, la carte retombe automatiquement sur une tuile emoji.

### Captures d'écran

Les aperçus sont dans `assets/shots/` (WebP 1280×800, < 40 Ko). Pour les régénérer
après une mise à jour d'un jeu (Chrome ou Edge requis) :

```bash
node tools/capture.mjs              # tous les jeux
node tools/capture.mjs redflag      # un seul jeu (filtre sur l'id)
```

---

## Fonctionnalités

- Cartes portfolio : capture d'écran du jeu, pastille emoji, badge de genre, date (« Nouveau » si < 7 jours)
- Jeu le plus récent mis en avant en pleine largeur (« À la une »)
- Recherche plein texte (titre, description, genre, auteur, joueurs)
- Filtres par membre et tri (plus récents / A → Z), avec compteur « x jeux sur y »
- Bouton « Au hasard » : ouvre un jeu au hasard parmi ceux affichés
- Thème « Aurora » : halos violet/cyan animés en fond, halo qui suit la souris, cartes à liseré dégradé
- Mode sombre / clair / automatique (mémorisé, suit la préférence système par défaut)
- Image Open Graph PNG 1200×630 (`assets/og-ksos.png`) pour de beaux partages Discord / X
- Contenu et membres pilotés par `data.json`
- Accessibilité : lien d'évitement, focus visible, textes alternatifs, `aria-pressed` sur les filtres, respect de `prefers-reduced-motion`

---

## Licence

MIT — voir [LICENSE](LICENSE)
