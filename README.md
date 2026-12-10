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

- Bouton **★ Proposition Foundation** (en haut à droite de la carte), ou lien direct **`index.html#proposition`**.
- Affiche les clubs proposés pour la future ligue, avec une couleur par statut : vert pour un club retenu, orange pour une association à choisir, bleu pour des clubs à constituer par regroupement (le chiffre donne le nombre de places), rouge en pointillés pour une association à créer.
- Les pointillés relient chaque classe sportive isolée au club vers lequel elle oriente ses talents (ex. Taïacou → Tanguiéta, Ouèssè → Savalou).
- Le panneau donne le décompte par conférence (Nord : 15 places sur 15, Sud : 15 places sur 15). Il a trois onglets : Répartition (un clic zoome sur le club), Principes & ligue, En suspens. L'option « Estomper la carte de base » fait ressortir la proposition. Le bouton ▴ en haut du panneau le réduit à son titre (les clubs restent sur la carte) ; ▾ le rouvre.
- Chaque club porte un nom d'équipe de la ligue (en BOY et en GIRL) : les 15 noms de la Summer League et 15 nouveaux noms (divinités et cours d'eau du Bénin). L'onglet **Équipes** donne la liste des 30 noms, le club de chacun et l'explication de chaque nom.
- **▶ Présenter la proposition** (en bas du panneau) : présentation immersive en 18 étapes, en plein écran, qui avance toute seule. Chaque étape dure le temps de lire son texte (environ 3 mots par seconde, réglable en haut de la partie présentation de `proposition.js`). La carte vole vers les clubs de l'étape, les met en avant et estompe les autres ; le texte apparaît phrase par phrase. Pilotage manuel : ⏸ Pause / ▶ Lecture (ou Espace), ◀ et Suivant ▶ (ou les flèches ← →), les points pour sauter à une étape, ⛶ pour le plein écran, Échap ou ✕ pour quitter. Lien direct : `index.html#proposition-presentation`. Les textes se modifient dans `proposition-data.js` (partie `presentation`, le gras s'écrit `**comme ceci**`).
- Les données sont dans **`proposition-data.js`**. Ce fichier se modifie à la main : quand une association est choisie, on passe son statut à `"retenu"` et on renseigne `club`. Il n'est pas régénéré par `generer_data.py`.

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
