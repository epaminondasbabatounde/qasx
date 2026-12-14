# Carte des classes sportives de basket et des associations — Bénin

Document de travail **confidentiel** de I AM Foundation, préparé pour la proposition à la Fédération (FBBB) et à l'OBSSU.
La carte reprend le modèle de TSIMAP (Junior NBA League) : fond de carte, trajets entre communes, vue 3D, filtres.
Elle ne reprend aucune de ses données.

## Ce que montre la carte

- **Vue d'ensemble** (dézoomée) : une pastille par commune avec trois compteurs. Le bleu compte les classes sportives, l'orange les associations, et l'orange en pointillés les associations dont la commune est inconnue.
- **Vue détaillée** (zoom ≥ 9, ou clic sur une commune dans la liste) : chaque établissement et chaque association a son propre symbole, disposé en cercle autour de la commune. Un clic ouvre sa fiche.
  - ■ carré bleu = classe sportive (CEG / lycée). Bord en pointillés = statut à vérifier.
  - ● rond orange = association affiliée dont la commune est connue.
  - ◌ rond en pointillés = association dont la commune est inconnue. Elle est affichée au chef-lieu de son groupe FBBB, sur l'anneau extérieur (onglet Départements, colonne « Ancre »).
- **Départements et zones** : limites des 12 départements, colorées selon la zone de la future ligue (Nord-Ouest, Nord-Est, Sud-Ouest, Sud-Est). Ces zones sont une proposition. Un clic sur un département zoome dessus.
- **Zone couverte par chaque pôle** : cercle rouge pointillé du rayon choisi autour de chaque pôle. La fiche d'une classe sportive indique l'association connue la plus proche.
- **Pôles recommandés ★** (rouge) : endroit où devrait se trouver une association de référence. Les classes sportives voisines y sont reliées en pointillés.
  - ★ plein : aucune association localisée dans le pôle (à créer ou à rattacher).
  - ★ contour : une association existe déjà dans le pôle.
  - Calcul : par département, les communes sont regroupées dans un rayon réglable (50 km par défaut). Le centre est la commune qui a le plus de classes sportives.
  - Un département qui a des pôles fixés dans l'onglet « Recommandations » de l'Excel n'est pas recalculé. C'est le cas du Mono, avec les blocs OBSSU Grand-Popo/Comè et Lokossa/Athiémé.
- **Bilan par groupe FBBB** : classes (dont confirmées), associations, ratio associations / classe sportive, nombre de pôles. Un clic sur une ligne zoome sur le groupe.
- **Statut** : on peut filtrer les classes sportives par statut (Confirmé, À vérifier, etc.).

## Proposition de la réunion du 10 décembre 2026

Le bouton **★ Proposition Foundation** (en haut à droite) ouvre le panneau de la proposition. On peut aussi l'ouvrir directement avec le lien `index.html#proposition`. Quand la proposition est ouverte, les boutons de la carte de base (Tout afficher, Présenter la carte, Vue 3D) sont masqués. En haut du panneau, **Réduire** le replie (les équipes restent sur la carte) et **Fermer** revient à la carte des classes sportives.

### Présenter

- **Présenter la proposition** : récit immersif en 18 étapes, en plein écran, qui avance tout seul. Il explique les choix de répartition région par région, puis les noms, le fonctionnement de la ligue et les prochaines étapes. Lien direct : `index.html#proposition-presentation`.
- **Voir une saison en mouvement** (U13, U16 ou U18) : la saison simulée de la catégorie, animée sur la carte étape par étape : une par journée (le samedi pour les matchs avec déplacement, le dimanche pour les derbies), puis les playoffs, le Final Four et le champion. Les affiches passent **l'une après l'autre** (filles puis garçons), et la carte zoome sur chaque confrontation (le lieu du match et la ville de chaque équipe). Un bandeau en bas de l'écran donne l'heure, le lieu et l'affiche, explique le déplacement (km parcourus, départ la veille si l'équipe vient de trop loin), puis affiche le score. Sur la carte, le trajet se dessine et un ballon suit la route. La pause arrête aussi le défilement des matchs. Une saison complète dure environ 15 minutes ; on peut sauter des journées avec les points. La durée de chaque match se règle avec `SECONDES_PAR_MATCH` dans `saison-anim.js`. Lien direct : `index.html#saison-U13` (ou `U16`, `U18`).
- Pendant ces deux présentations : ⏸ Pause / ▶ Lecture (ou Espace), ◀ et Suivant ▶ (ou ← →), les points pour sauter à une étape, ⛶ pour le plein écran, Échap ou ✕ Quitter pour sortir. Chaque étape dure le temps de lire son texte (environ 3 mots par seconde, réglable avec `MOTS_PAR_SECONDE` dans `proposition.js`).
- **Simulation détaillée de la saison** : la simulation détaillée en 6 onglets (Format, Calendrier, Classements, Playoffs et finales, Déplacements, Finances). Le bouton « ▶ Voir cette saison sur la carte » lance l'animation de la catégorie affichée, et « Tirer d'autres scores » refait un tirage. Lien direct : `index.html#simulation`.

### Format alternatif : championnat régional (optionnel)

Le panneau propose un **troisième bouton**, « Format alternatif : championnat régional ». C'est une autre façon d'organiser la compétition pour réduire les coûts ; elle n'a pas été décidée en réunion.

- 8 poules de 3 ou 4 clubs voisins, regroupées en 4 zones.
- 8 poules de 3 ou 4 clubs voisins, en aller-retour (chaque paire se rencontre 2 fois, une fois chez chacun), puis une fois contre les clubs de la poule voisine (2 poules = 1 zone).
- Phases finales : tournoi de zone (demi-finales un samedi chez le 1er de poule, finale le samedi suivant), puis Final Four au centre du pays (Dassa-Zoumè, hypothèse) : demi-finales un samedi, finales le samedi suivant.
- Les boutons U13, U16 et U18 animent la saison sur la carte. « Comparer avec le format de la réunion » ouvre l'onglet **Comparer les 2 formats** (km, nuits, coûts, matchs). Dans les tableaux, le sélecteur en haut passe d'un format à l'autre.
- Les deux formats comptent l'**hébergement** (`nuitClub`, 150 000 FCFA par nuit et par club, hypothèse) : départ la veille si le club ne peut pas arriver à temps, nuit du samedi s'il ne peut pas être rentré avant `retourMax` (21h, hypothèse).
- Poules, zones et lieu du Final Four : `proposition-data.js`, partie `simulation.formatB`. Liens directs : `index.html#saison-U13-regional` (ou U16, U18).

### Explorer la répartition

- Filtre Nord + Sud / Conférence Nord / Conférence Sud, avec le décompte des places (15 et 15).
- Onglets **Clubs** (un clic zoome sur le club), **Noms d'équipes** (les 30 noms et leur explication), **Règles** et **À trancher**.
- Couleurs : vert pour un club retenu, orange pour une association à choisir, bleu pour des clubs à constituer par regroupement (le chiffre donne le nombre de places), rouge en pointillés pour une association à créer. Les pointillés classe sportive → club n'apparaissent que pendant la présentation de la proposition, à l'étape qui présente leur zone (ex. Ouèssè → Savalou à l'étape Collines).

### Calendrier simulé (saison 2027-2028)

| Catégorie | Saison | Final Four |
|---|---|---|
| U13 | septembre à décembre 2027 | dans la période du 18 au 30 décembre (simulé les 18 et 19 décembre) |
| U16 | janvier à avril 2028 | pendant les congés de Pâques (période retenue : 8 au 23 avril, autour de Pâques le 16 avril ; à caler sur le calendrier scolaire officiel) |
| U18 | mai à août 2028 | en août |

Mois 1 : matchs de division. Mois 2 : matchs de conférence. Mois 3 : playoffs (quarts, demies, finales de conférence). Mois 4 : Final Four.

**Filles et garçons, un seul terrain** : chaque club a une équipe filles et une équipe garçons. Chaque rencontre se joue filles puis garçons, à la suite, sur le seul terrain du lieu. Il y a 4 créneaux par jour (10h00, 11h45, 13h30, 15h15, week-end seulement), donc un terrain reçoit au plus 2 rencontres par jour ; le calendrier le respecte. Les classements, les playoffs et les champions sont séparés pour les filles et pour les garçons. Les deux équipes d'un club voyagent ensemble : un déplacement compte une fois, avec `busParDeplacement` véhicule(s). L'affiche dont le club visiteur vient de plus loin joue le plus tard ; s'il ne peut pas arriver à temps en partant à 6h, il part la veille. 

**Règle du week-end** : les clubs doivent être rentrés chez eux le dimanche (départ au plus tard le dimanche midi). Les matchs avec déplacement se jouent donc le **samedi** ; le **dimanche est réservé aux derbies** (clubs de la même ville). Un club joue une rencontre par week-end. Dans le format de la réunion, la conférence est donc réduite aux journées qui tiennent avant les phases finales (U13 : 4 sur 8 ; U16 et U18 : 2 sur 8), en gardant les plus courtes. Au Final Four, demi-finales un samedi, 3es places et finales le samedi suivant.

### Modifier

Tout se trouve dans **`proposition-data.js`**, qui se modifie à la main et n'est pas régénéré par `generer_data.py` :

- `clubs` : clubs, statuts et noms d'équipes ;
- `nomsEquipes` : explication de chaque nom ;
- `presentation` : textes du récit (le gras s'écrit `**comme ceci**`) ;
- `simulation` : divisions, dates par catégorie, licence (50 000 FCFA), bourses OBSSU pour les U13 seulement (10 par département, de 125 000 à 167 000 FCFA) et hypothèses de transport.

## Présenter et exporter

- **▶ Présenter** : déroule l'argumentaire en 5 étapes (le vivier, la répartition des associations, l'exemple du Mono-Couffo, les pôles proposés, la future ligue). Les flèches ← → passent d'une étape à l'autre et Échap quitte. Les textes sont calculés à partir des données.
- **⎙ PDF** : ouvre l'impression du navigateur sur la vue en cours, en A4 paysage, avec titre, date et mention confidentielle. Choisis « Enregistrer au format PDF ».
- **Couleur des départements** (panneau de gauche) : zones de la future ligue, ou déséquilibre (associations affiliées par classe sportive : rouge = il en manque, bleu = elles se concentrent).

## Mettre à jour les données

Toutes les données sont dans **`donnees/carte_classes_sportives.xlsx`** (un onglet par type de donnée, mode d'emploi dans « Lisez-moi »).

```bash
pip install openpyxl
python3 outils/generer_data.py      # régénère data.js et signale les incohérences
```

- Nouvelle commune → onglet **Communes** (latitude/longitude). Sans cette ligne, le script signale la classe sportive ou l'association comme non placée.
- Commune d'une association connue → colonne **Commune (si connue)** de l'onglet Associations.
- Position exacte d'un établissement → remplacer les coordonnées de la commune, avec la précision « exacte ».

## Lancer

```bash
python3 -m http.server 8080          # test local (sans mot de passe)
```

### En ligne, protégé par mot de passe (Docker)

```bash
cp .env.exemple .env                 # puis choisir un vrai mot de passe dans .env
docker compose up -d --build
```

Sans `CARTE_PASSWORD`, le conteneur refuse de démarrer. L'Excel source et les outils ne sont ni copiés dans l'image ni servis.
**Ne pas publier sur GitHub Pages ni sur un hébergement public** avant la signature du partenariat.

## Limites actuelles

- Les positions sont celles des centres de commune. Certaines sont estimées (marquées « approximative ») et sont à vérifier.
- 47 associations FBBB sur 73 n'ont pas encore de commune connue. Elles apparaissent dans les fiches des pôles de leur département.
- La zone de la future ligue (Nord-Ouest / Nord-Est / Sud-Ouest / Sud-Est) est une proposition à valider.

## Services externes

Fond de carte © OpenStreetMap ; vue 3D MapLibre GL + OpenFreeMap ; itinéraires OSRM (démo). Contour du Bénin : Natural Earth (domaine public). Limites des départements : geoBoundaries (CC BY 4.0).

### Transport aux prix réels (mise à jour du 11 décembre 2026)

Le coût de chaque déplacement n'est plus un forfait au kilomètre. Pour chaque trajet, la simulation compare :
- **un autocar loué avec chauffeur** : carburant (km aller-retour × `conso` L/100 km × prix du `gasoil`, 765 FCFA le litre depuis le 8 octobre 2026) + `forfaitJour` par jour (car + chauffeur, hypothèse à confirmer par devis) ;
- **des billets** pour les `personnes` du club (30 : 24 joueurs et 6 staff) : tarif réel Baobab Express quand la ligne existe (table `billets`), sinon estimation `billetBase` + `billetKm` × km, calée sur la même grille.

`mode` : `"auto"` (le moins cher par trajet), `"location"` ou `"billets"`. Tout se règle dans `proposition-data.js`, partie `simulation.transport`, et dans l'onglet Finances. L'onglet Déplacements contient un **simulateur de trajet** (départ, arrivée, nuits) et la liste des sources.

### Budget de la saison (2e onglet des tableaux)

En haut, le résumé : ce qui manque pour la saison, ce qui rentre, ce qui sort, et les postes de dépense du plus gros au plus petit. En dessous, quatre volets à déplier : détail par catégorie (U13, U16, U18), personnes mobilisées, assurance et équipement (avec sources), modifier les montants.

Montants validés le 14 décembre 2026 (`proposition-data.js`, partie `simulation.budget`) : 15 joueurs par équipe, licence 50 000 FCFA, bourses OBSSU pour les U13 seulement ; salaires (coach 150 000, assistant coach 80 000, team manager 80 000, préparateur physique 70 000, créateur de contenu 60 000, journaliste 60 000 FCFA par mois, 12 mois) ; 4 coordinateurs à 100 000 FCFA ; par match, 3 arbitres à 5 000, 3 officiels de table à 3 000, 4 statisticiens à 3 000 FCFA ; assurance en trois niveaux (minimum, renforcé retenu par défaut, complet), choisis dans le volet assurance ; équipement 25 kits (tableau portatif, 2 tablettes, petit matériel, 2 ballons) + 24 secondes au Final Four, amortis sur 3 saisons. L'onglet « Finances par club » garde le détail club par club.
