/* Proposition de répartition des clubs - réunion I AM Foundation du 10 décembre 2026.
 * Ce fichier se modifie à la main (il n'est PAS généré par outils/generer_data.py).
 *
 * Un « club » = une place dans la future ligue.
 *  - commune   : identifiant de la commune dans data.js (ex. "parakou")
 *  - places    : nombre de clubs à cet endroit (ex. 3 à Parakou)
 *  - statut    : "retenu" | "a-choisir" | "a-constituer" | "a-creer"
 *  - club      : nom retenu (si statut "retenu")
 *  - candidats : associations entre lesquelles choisir / à regrouper
 *  - rattaches : communes dont les classes sportives envoient leurs talents vers ce club
 *  - note      : remarque issue de la réunion
 *  - equipes   : nom(s) d'équipe de la ligue (un par place), chacun en BOY et en GIRL
 */
window.TSIMAP_PROPOSITION = {
  titre: "Proposition de répartition - réunion du 10 décembre 2026",
  date: "2026-12-10",
  objectifParConference: 15,

  /* Noms des équipes de la ligue : 15 repris de la Summer League + 15 nouveaux (divinités et cours d'eau du Bénin).
   * Chaque nom existe en BOY et en GIRL. sens = explication du nom ; mot = traduction du mot anglais. */
  nomsEquipes: {
    "DAMBALLAH WISDOM": { source: "Summer League", sens: "Damballah (Dan), le serpent sacré du vodun, symbole de la vie, de la continuité et de la sagesse.", mot: "Wisdom = sagesse" },
    "ESU TRICKSTERS": { source: "Summer League", sens: "Esu (Legba chez les Fon), messager des divinités et gardien des carrefours, connu pour sa malice.", mot: "Tricksters = farceurs, malins" },
    "GBADU DANCERS": { source: "Summer League", sens: "Gbadu, divinité liée au Fa (la divination), qui voit le monde de ses seize yeux.", mot: "Dancers = danseurs" },
    "LISSA RAINBOWS": { source: "Summer League", sens: "Lissa, partenaire de Mawu dans le couple créateur Mawu-Lissa, associé au soleil et à la force.", mot: "Rainbows = arcs-en-ciel" },
    "GLETI SCHOLARS": { source: "Summer League", sens: "Gleti, la lune dans la tradition fon.", mot: "Scholars = savants, élèves" },
    "IBEJI YOUTH": { source: "Summer League", sens: "Ibeji, les jumeaux sacrés (hoho chez les Fon), signe de chance et de jeunesse.", mot: "Youth = jeunesse" },
    "LOKO ROOTS": { source: "Summer League", sens: "Loko, le vodun de l'arbre (l'iroko), lieu des racines et de la mémoire.", mot: "Roots = racines" },
    "MAWU SUNRAYS": { source: "Summer League", sens: "Mawu, divinité créatrice suprême chez les Fon, qui forme avec Lissa le couple Mawu-Lissa.", mot: "Sunrays = rayons de soleil" },
    "OGUN WARRIORS": { source: "Summer League", sens: "Ogun (Gu chez les Fon), divinité du fer, des forgerons et de la guerre.", mot: "Warriors = guerriers" },
    "ORUNMILA STARS": { source: "Summer League", sens: "Orunmila, divinité de la sagesse et de la divination Ifa (le Fa).", mot: "Stars = étoiles" },
    "XEVIOSO ARTISANS": { source: "Summer League", sens: "Xevioso (Hêbiosso), vodun du tonnerre et de la foudre, garant de la justice.", mot: "Artisans = artisans" },
    "OBATALA TITANS": { source: "Summer League", sens: "Obatala, divinité créatrice des êtres humains, symbole de pureté et de sagesse.", mot: "Titans = géants" },
    "OLOKUN DEPTHS": { source: "Summer League", sens: "Olokun, divinité des profondeurs de l'océan.", mot: "Depths = profondeurs" },
    "YEWA GUARDIANS": { source: "Summer League", sens: "Yewa, divinité de la rivière Yewa, à la frontière entre le Bénin et le Nigeria.", mot: "Guardians = gardiens" },
    "ORI DESTINIES": { source: "Summer League", sens: "Ori, « la tête » chez les Yoruba : le destin propre à chaque personne.", mot: "Destinies = destinées" },
    "SAKPATA EARTHSHAKERS": { source: "Nouveau", sens: "Sakpata, vodun de la terre.", mot: "Earthshakers = ceux qui font trembler la terre" },
    "AGBÉ TIDES": { source: "Nouveau", sens: "Agbé, vodun de la mer.", mot: "Tides = marées" },
    "NAÉTÉ PEARLS": { source: "Nouveau", sens: "Naété, divinité de la mer, compagne d'Agbé.", mot: "Pearls = perles" },
    "AZIZA HUNTERS": { source: "Nouveau", sens: "Les Aziza, esprits de la forêt qui guident les chasseurs.", mot: "Hunters = chasseurs" },
    "OYA STORMS": { source: "Nouveau", sens: "Oya, divinité des vents et des tempêtes.", mot: "Storms = tempêtes" },
    "OSUN HEALERS": { source: "Nouveau", sens: "Osun, divinité des rivières et de la guérison.", mot: "Healers = guérisseurs" },
    "KOKOU BRAVES": { source: "Nouveau", sens: "Kokou, vodun guerrier.", mot: "Braves = braves, courageux" },
    "TOHOSSOU KINGS": { source: "Nouveau", sens: "Les Tohossou, vodun des rois d'Abomey.", mot: "Kings = rois" },
    "NOKOUÉ FISHERS": { source: "Nouveau", sens: "Le lac Nokoué, où se trouve la cité lacustre de Ganvié.", mot: "Fishers = pêcheurs" },
    "OUÉMÉ CURRENTS": { source: "Nouveau", sens: "Le fleuve Ouémé, le plus long du Bénin.", mot: "Currents = courants" },
    "MONO MARINERS": { source: "Nouveau", sens: "Le fleuve Mono, à la frontière avec le Togo.", mot: "Mariners = marins" },
    "SOTA RIDERS": { source: "Nouveau", sens: "La rivière Sota (Alibori), qui se jette dans le fleuve Niger près de Malanville.", mot: "Riders = cavaliers" },
    "PENDJARI RANGERS": { source: "Nouveau", sens: "La rivière Pendjari et son parc national (Atacora).", mot: "Rangers = gardes du parc" },
    "MÉKROU FALLS": { source: "Nouveau", sens: "La rivière Mékrou et ses chutes, dans le parc W.", mot: "Falls = chutes" },
    "OKPARA RAPIDS": { source: "Nouveau", sens: "La rivière Okpara (Borgou), à la frontière avec le Nigeria.", mot: "Rapids = rapides" },
  },

  clubs: [
    /* ===================== CONFÉRENCE NORD ===================== */
    { conference: "Nord", departement: "Alibori", commune: "malanville", equipes: ["SOTA RIDERS"], places: 1, statut: "retenu",
      club: "WINNER BBC", note: "Reste en place." },
    { conference: "Nord", departement: "Alibori", commune: "kandi", equipes: ["MÉKROU FALLS"], places: 1, statut: "retenu",
      club: "KABAS BBC", note: "Reste en place." },

    { conference: "Nord", departement: "Atacora", commune: "tanguieta", equipes: ["PENDJARI RANGERS"], places: 1, statut: "retenu",
      club: "FLECHE NOIRE", rattaches: ["taiacou"],
      note: "Les talents du CEG de Taïacou sont orientés vers Tanguiéta : 22 km, environ 39 min en voiture et 50 min en bus (route en mauvais état). Partenariat transport à étudier (ex. Baobab). Tanguiéta préféré à Taïacou (complexe, zone plus sûre)." },
    { conference: "Nord", departement: "Atacora", commune: "natitingou", equipes: ["AZIZA HUNTERS"], places: 1, statut: "a-choisir",
      candidats: ["ATA SPORT BBC", "LION BBC"],
      note: "Natitingou choisit une association entre les deux. Galaxie BBC était cité au départ dans le regroupement." },
    { conference: "Nord", departement: "Atacora", commune: "pehunco", equipes: ["OYA STORMS"], places: 1, statut: "retenu",
      club: "TATAPOURANOU BBC",
      note: "Troisième pôle de l'Atacora : le CEG de Péhunco est isolé (environ 2h30 de Natitingou). L'association locale devient le pôle." },

    { conference: "Nord", departement: "Donga", commune: "bassila", equipes: ["LOKO ROOTS"], places: 1, statut: "retenu",
      club: "LOUNGOU BBC" },
    { conference: "Nord", departement: "Donga", commune: "ouake", equipes: ["KOKOU BRAVES"], places: 1, statut: "retenu",
      club: "ASSOCIES BBC" },
    { conference: "Nord", departement: "Donga", commune: "djougou", equipes: ["ESU TRICKSTERS"], places: 1, statut: "a-choisir",
      candidats: ["AS GOUNOU", "TIGERS BBC", "YOUNG STAR BBC", "LYNX SPORT", "PANTHERE BBC"],
      note: "Djougou se débrouille pour présenter un seul club." },

    { conference: "Nord", departement: "Collines", commune: "savalou", equipes: ["GBADU DANCERS"], places: 1, statut: "retenu",
      club: "LES ESPOIRS BBC", rattaches: ["ouesse"],
      note: "Savalou retenu car plus proche de Ouèssè. Ouèssè a un complexe mais aucune association : environ 1h25 en voiture et 1h50 en bus jusqu'à une association." },
    { conference: "Nord", departement: "Collines", commune: "save", equipes: ["OGUN WARRIORS"], places: 1, statut: "retenu",
      club: "LIONS BBC", note: "À confirmer (nom mal compris à l'enregistrement)." },
    { conference: "Nord", departement: "Collines", commune: "dassa-zoume", equipes: ["OBATALA TITANS"], places: 1, statut: "a-choisir",
      candidats: ["LIBERTES SOS BBC", "LEAKERS"], rattaches: ["glazoue"],
      note: "Dassa choisit entre les deux. Les associations de Glazoué (26 min de Dassa) se rattachent à ce club - à confirmer." },

    { conference: "Nord", departement: "Borgou", commune: "parakou", equipes: ["OKPARA RAPIDS", "ORUNMILA STARS", "IBEJI YOUTH"], places: 3, statut: "a-constituer",
      candidats: ["ASPAL BBC", "AIGLE BBC", "CAVALIER BBC", "BOSCO STAR BBC", "AZAZEL BBC", "ALBATROS BBC", "ETOILE BBC", "INDOMPTABLE BBC", "KOBOUROU", "ELITE BBC PARAKOU", "REAL SPORT BBC", "ACADEMIE LEGEND SPORT", "EBD"],
      note: "13 associations à regrouper en 3 clubs (une même personne en détient 6). Vérifier lesquelles sont réellement actives (enfants, coachs). Les 3 CEG de Parakou alimentent ces clubs." },
    { conference: "Nord", departement: "Borgou", commune: "n-dali", equipes: ["ORI DESTINIES"], places: 1, statut: "retenu",
      club: "N'DALI BBC",
      note: "Reste en place. N'Dali est à 61 km (environ 1h) de Parakou. Aucune classe sportive dans le Borgou hors Parakou (Nikki, N'Dali)." },

    /* ===================== CONFÉRENCE SUD ===================== */
    { conference: "Sud", departement: "Zou", commune: "abomey", equipes: ["TOHOSSOU KINGS"], places: 1, statut: "a-choisir",
      candidats: ["JSPA", "VALEUR UNIVERSELLE"],
      note: "Un seul club par fusion ou par choix (pas de tournoi de qualification annuel). Rivalités fortes entre associations." },
    { conference: "Sud", departement: "Zou", commune: "bohicon", equipes: ["XEVIOSO ARTISANS"], places: 1, statut: "a-choisir",
      candidats: ["BEVERLY BBC", "SIKA"], note: "Bohicon présente un club." },

    { conference: "Sud", departement: "Couffo", commune: "azove", equipes: ["SAKPATA EARTHSHAKERS", "DAMBALLAH WISDOM"], places: 2, statut: "a-choisir",
      candidats: ["WOLVES BBC", "ENTENTE SPORTING CLUB", "CHEETAH"], rattaches: ["aplahoue", "toviklin", "klouekanme"],
      note: "Deux associations à retenir pour couvrir les 4 CEG (Azovè, Aplahoué et deux CEG excentrés). Complexe à Aplahoué. Pistes : classes sportives transformées en clubs, coachs embauchés par les CEG, bourses vers Azovè." },

    { conference: "Sud", departement: "Mono", commune: "lokossa", equipes: ["MONO MARINERS"], places: 1, statut: "retenu",
      club: "EAGLE BBC", rattaches: ["houeyogbe"],
      note: "Bloc Lokossa / Athiémé / Houéyogbé. Réserves exprimées (traçabilité des joueuses), retenu car meilleure équipe de la zone." },
    { conference: "Sud", departement: "Mono", commune: "come", equipes: ["AGBÉ TIDES"], places: 1, statut: "retenu",
      club: "TREMPLIN SPORT CLUB", rattaches: ["bopa", "grand-popo"],
      note: "Bloc Bopa / Grand-Popo / Comè. Nom de l'association à confirmer (entendu « Play Sport Club » à l'enregistrement)." },

    { conference: "Sud", departement: "Atlantique", commune: "abomey-calavi", equipes: ["MAWU SUNRAYS", "LISSA RAINBOWS"], places: 2, statut: "a-choisir",
      candidats: ["SHOOTING STAR", "UAC BBC", "MERIDIEN ACADEMY SPORTS", "DESTINY", "GALAXIE JEUNESSE"],
      note: "2, voire 3 clubs parmi les 5 associations." },
    { conference: "Sud", departement: "Atlantique", commune: "ouidah", places: 0, statut: "a-creer",
      rattaches: ["kpomasse"],
      note: "Aucune association. Ouidah a un CEG, un complexe et un terrain : encourager quelqu'un à y créer une association. Calavi est à environ 45 km (1h), trop loin." },

    { conference: "Sud", departement: "Ouémé", commune: "porto-novo", equipes: ["OUÉMÉ CURRENTS", "OSUN HEALERS", "NAÉTÉ PEARLS"], places: 3, statut: "a-constituer",
      candidats: ["ELAN SPORTIF BBC", "ASCEC BBC", "ELITES BBC P-N", "STAR BBC P-N", "I'BAADE BBC", "ETERNEL BBC", "ASO MODELE BBC", "WIZARDS BBC", "S'FALAAH BBC", "ASJBC", "WETTON BBC", "FLAMME BBC"],
      note: "3 places pour 12 associations : regroupements à imposer." },
    { conference: "Sud", departement: "Plateau", commune: "pobe", equipes: ["YEWA GUARDIANS"], places: 1, statut: "retenu",
      club: "SPORT-CHIK", rattaches: ["ketou"],
      note: "Seule association du Plateau. Les talents de Kétou (46 km, environ 1h) y sont rattachés." },

    { conference: "Sud", departement: "Littoral", commune: "cotonou", equipes: ["NOKOUÉ FISHERS", "GLETI SCHOLARS", "OLOKUN DEPTHS"], places: 3, statut: "a-constituer",
      candidats: ["PHOENIX BBC", "HERITIERS 2A2B", "ESPOIR BBC", "ESPACE BENIN SPORT", "OLYMPIQUE BBC", "ASPAC BBC", "RENAISSANCE BBC", "WINNERS", "AOL", "ENERGIE BBC", "ACADEMIE H", "AS COTONOU"],
      note: "3 places pour 12 associations. Plusieurs associations sont inconnues de l'équipe : tri nécessaire." },
  ],


  /* Présentation commentée (bouton « ▶ Présenter la proposition » du panneau).
   * Chaque étape : titre, texte (le gras s'écrit **comme ceci**), communes à montrer
   * (vide = tout le Bénin) et conférence ("Tous", "Nord" ou "Sud"). */
  presentation: [
    { titre: "La proposition de la Foundation", conf: "Tous", communes: [],
      texte: "Une ligue jeunes de **30 équipes** : **15 au Nord**, **15 au Sud**, chacune en garçons et en filles. L'idée est simple : chaque collège qui a une classe sportive de basket doit pouvoir envoyer ses meilleurs éléments vers un club proche, qui joue dans la ligue." },
    { titre: "Le constat de départ", conf: "Tous", communes: [],
      texte: "Les classes sportives de l'OBSSU repèrent des talents, mais après, il n'y a souvent rien. Les associations sont **mal réparties** : 13 à Parakou, 12 à Cotonou, 12 à Porto-Novo, et aucune dans plusieurs communes qui ont pourtant une classe sportive. Hors de Parakou, le Borgou n'a même pas de classe sportive." },
    { titre: "Nos règles de répartition", conf: "Tous", communes: [],
      texte: "**Un club référent stable par zone**, pour suivre les coachs et les joueurs d'une saison à l'autre : pas de tournoi de qualification chaque année. Un club seulement là où il y a **un terrain ou un complexe**. **2 à 3 clubs par département**, 4 pour le Borgou. Là où plusieurs associations existent, elles se **regroupent** en un seul club avec plusieurs catégories d'âge." },
    { titre: "Alibori : les clubs en place", conf: "Nord", communes: ["malanville", "kandi"],
      texte: "Les deux associations existantes deviennent les clubs de la ligue : **Winner BBC** à Malanville (**Sota Riders**) et **Kabas BBC** à Kandi (**Mékrou Falls**). Chacune est déjà à côté d'un CEG à classe sportive." },
    { titre: "Atacora : trois pôles", conf: "Nord", communes: ["tanguieta", "taiacou", "natitingou", "pehunco"],
      texte: "**Tanguiéta** (Flèche Noire, **Pendjari Rangers**) accueille aussi les talents de **Taïacou** : 22 km, mais près de 40 min de route en mauvais état, d'où un partenariat transport à trouver. **Natitingou** (**Aziza Hunters**) choisit entre Ata Sport et Lion BBC. **Péhunco** (**Oya Storms**) est trop isolé (2h30 de Natitingou) : son association locale devient un pôle." },
    { titre: "Donga : trois clubs", conf: "Nord", communes: ["bassila", "ouake", "djougou"],
      texte: "**Bassila** (Loungou BBC, **Loko Roots**) et **Ouaké** (Associés BBC, **Kokou Braves**) gardent leur association. **Djougou** (**Esu Tricksters**) a cinq associations : elles s'entendent pour présenter un seul club." },
    { titre: "Collines : relier les CEG isolés", conf: "Nord", communes: ["savalou", "ouesse", "save", "dassa-zoume", "glazoue"],
      texte: "**Savalou** (Les Espoirs BBC, **Gbadu Dancers**) est retenu parce qu'il est le plus proche de **Ouèssè**, qui a un complexe mais aucune association. **Savè** (Lions BBC, **Ogun Warriors**) complète. **Dassa** (**Obatala Titans**) choisit entre Libertés SOS et Leakers ; Glazoué, à 26 min, s'y rattache." },
    { titre: "Borgou : regrouper Parakou", conf: "Nord", communes: ["parakou", "n-dali"],
      texte: "**14 associations** pour un seul pôle de classes sportives. Les 13 de Parakou se regroupent en **3 clubs** (**Okpara Rapids**, **Orunmila Stars**, **Ibeji Youth**), alimentés par les 3 CEG de la ville. **N'Dali BBC** (**Ori Destinies**) reste en place, à une heure de route." },
    { titre: "Bilan Nord : 15 places sur 15", conf: "Nord", communes: [],
      texte: "**9 clubs sont déjà retenus.** Restent à trancher : Natitingou, Djougou, Dassa et les 3 clubs de Parakou. La conférence Nord descend jusqu'aux Collines." },
    { titre: "Zou : un club par ville", conf: "Sud", communes: ["abomey", "bohicon"],
      texte: "**Abomey** (**Tohossou Kings**, le vodun des rois) et **Bohicon** (**Xevioso Artisans**) ont chacune deux associations rivales. Plutôt qu'un match de qualification chaque année, elles **fusionnent ou choisissent** un club, pour que le travail des coachs dure." },
    { titre: "Couffo : 2 clubs pour 4 CEG", conf: "Sud", communes: ["azove", "aplahoue", "toviklin", "klouekanme"],
      texte: "Seule **Azovè** a des associations. Elle porte **2 clubs** (**Sakpata Earthshakers**, **Damballah Wisdom**) pour couvrir Azovè, Aplahoué et les deux CEG excentrés. Pistes pour ces élèves : transport, bourses, ou classes sportives transformées en clubs." },
    { titre: "Mono : les blocs de l'OBSSU", conf: "Sud", communes: ["lokossa", "houeyogbe", "come", "bopa", "grand-popo"],
      texte: "On reprend les deux blocs déjà utilisés par l'OBSSU : **Lokossa** avec Eagle BBC (**Mono Mariners**) et **Comè** avec Tremplin Sport Club (**Agbé Tides**), qui accueille Bopa et Grand-Popo." },
    { titre: "Atlantique : Calavi, et Ouidah à construire", conf: "Sud", communes: ["abomey-calavi", "ouidah", "kpomasse"],
      texte: "**Abomey-Calavi** a 5 associations pour **2 clubs** (**Mawu Sunrays**, **Lissa Rainbows**). **Ouidah** a un CEG, un complexe et un terrain, mais **aucune association** : il faut pousser quelqu'un à en créer une. Calavi est trop loin (1h de route)." },
    { titre: "Ouémé et Plateau", conf: "Sud", communes: ["porto-novo", "pobe", "ketou"],
      texte: "**Porto-Novo** : 12 associations pour **3 clubs** (**Ouémé Currents**, **Osun Healers**, **Naété Pearls**), les regroupements seront imposés. **Pobè** : Sport-Chik, seule association du Plateau, devient **Yewa Guardians** et accueille les talents de **Kétou**." },
    { titre: "Littoral : 3 clubs pour Cotonou", conf: "Sud", communes: ["cotonou"],
      texte: "**12 associations**, dont plusieurs que nous ne connaissons pas encore. Il faut faire le tri et en tirer **3 clubs** : **Nokoué Fishers**, **Gleti Scholars** et **Olokun Depths**." },
    { titre: "Les noms : la culture béninoise", conf: "Tous", communes: [],
      texte: "Les **15 noms de la Summer League** sont repris, et **15 nouveaux** les complètent, sur la même idée : **divinités et cours d'eau du Bénin**. Les noms suivent la carte : la Pendjari à Tanguiéta, l'Okpara à Parakou, le Mono à Lokossa, le lac Nokoué à Cotonou, les rois d'Abomey à Abomey. La ligue prolonge la Summer League et reste attachée à la Foundation." },
    { titre: "Comment la ligue fonctionne", conf: "Tous", communes: [],
      texte: "Catégories **U13, U16, U18**, garçons et filles. L'OBSSU garde son championnat scolaire et laisse **les week-ends et les vacances** à la ligue. En année scolaire, les matchs se jouent **seulement le week-end, de 10h à 17h**. Saison de 4 mois : division, conférence, playoffs, finales. Licence à **50 000 FCFA** au lieu de 1 000. L'OBSSU finance **120 bourses** : **5 filles et 5 garçons par département**, de **125 000 à 167 000 FCFA** chacune, pour envoyer les meilleurs élèves des classes sportives en club. La Foundation apporte le concept et l'expertise." },
    { titre: "Prochaines étapes", conf: "Tous", communes: [],
      texte: "Faire trancher les choix restants par les associations, présenter la proposition à la **Fédération**, puis ensemble à l'**OBSSU**. Objectif : lancer la ligue pour la **saison 2027-2028**." },
  ],


  /* Simulation de saison (bouton « Simulation de la saison » du panneau).
   * Format décidé en réunion : 4 mois - division, conférence, playoffs, finales.
   * Les valeurs marquées « hypothèse » n'ont pas été fixées en réunion : à ajuster. */
  simulation: {
    divisions: {
      "Nord-Ouest": ["PENDJARI RANGERS", "AZIZA HUNTERS", "OYA STORMS", "LOKO ROOTS", "KOKOU BRAVES", "ESU TRICKSTERS", "GBADU DANCERS"],
      "Nord-Est":   ["SOTA RIDERS", "MÉKROU FALLS", "OKPARA RAPIDS", "ORUNMILA STARS", "IBEJI YOUTH", "ORI DESTINIES", "OBATALA TITANS", "OGUN WARRIORS"],
      "Sud-Ouest":  ["TOHOSSOU KINGS", "XEVIOSO ARTISANS", "SAKPATA EARTHSHAKERS", "DAMBALLAH WISDOM", "MONO MARINERS", "AGBÉ TIDES", "MAWU SUNRAYS", "LISSA RAINBOWS"],
      "Sud-Est":    ["NOKOUÉ FISHERS", "GLETI SCHOLARS", "OLOKUN DEPTHS", "OUÉMÉ CURRENTS", "OSUN HEALERS", "NAÉTÉ PEARLS", "YEWA GUARDIANS"],
    },
    /* BUDGET DE LA SAISON (onglet « Budget de la saison » : les 3 catégories cumulées)
     * Réunion du 11 décembre 2026 : 6 personnes de staff par club, payées chaque mois ; un coach autour de 150 000 FCFA par mois.
     * Les autres salaires sont des hypothèses à remplacer par la grille retenue. */
    budget: {
      // Grille validée le 14 décembre 2026. Salaires : FCFA par mois et par personne, un poste de chaque par club.
      salaires: {
        "Coach principal": 150000,
        "Assistant coach": 80000,
        "Team manager": 80000,
        "Préparateur physique": 70000,
        "Créateur de contenu": 60000,
        "Journaliste": 60000,
      },
      moisSalaire: 12,                // toute l'année : chaque catégorie occupe environ 4 mois
      coordinateurs: { nombre: 4, salaire: 100000 },   // un responsable par division, FCFA par mois
      // Officiels payés au match (FCFA par personne et par match). Barème à vérifier avec le comité des arbitres.
      officiels: {
        "Arbitre de champ": { nombre: 3, prix: 5000 },
        "Officiel de table": { nombre: 3, prix: 3000 },
        "Statisticien": { nombre: 4, prix: 3000 },
      },
      // Assurance (proposition validée le 14 décembre 2026, à confirmer par devis d'assureurs au Bénin) :
      // responsabilité civile + individuelle accident + assistance en déplacement, par personne et par saison.
      // Assurance : trois niveaux au choix (estimations, à confirmer par devis d'assureurs au Bénin).
      // Responsabilité civile, individuelle accident et assistance en déplacement, par personne et par saison.
      assurance: {
        niveau: "renforce",           // "minimum", "renforce" ou "complet"
        niveaux: {
          minimum:  { nom: "Minimum",  joueur: 5000,  adulte: 10000, rcOrganisateur: 1000000, garanties: "responsabilité civile et petits frais médicaux" },
          renforce: { nom: "Renforcé", joueur: 10000, adulte: 20000, rcOrganisateur: 2000000, garanties: "frais médicaux jusqu'à environ 500 000 FCFA par blessé, invalidité, décès, assistance en déplacement" },
          complet:  { nom: "Complet",  joueur: 15000, adulte: 25000, rcOrganisateur: 3000000, garanties: "frais médicaux plus élevés, invalidité, décès, rapatriement et assistance renforcée" },
        },
        remplacants: 0.2,             // officiels assurés en plus du samedi le plus chargé (20 % de remplaçants)
      },

      // Équipement (proposition validée le 14 décembre 2026) : un kit par ville qui reçoit des matchs, plus réserve.
      // Prix rendus au Bénin : prix relevés + 35 % de transport et de taxes pour le matériel importé.
      equipement: {
        kits: 25,                     // 22 villes + lieu du Final Four + 2 de réserve
        tableau: 450000,              // tableau d'affichage portatif (Favero PS-M : 504 € HT)
        tablettes: 2, tablette: 90000,    // tablettes pour les statistiques (Samsung Tab A11 : 88 800 FCFA)
        petitMateriel: 50000,         // feuilles de match, plaquettes de fautes, flèche de possession, chronos, sifflets
        ballons: 2, ballon: 35000,    // ballons de match (filles et garçons)
        chrono24: 1500000,            // 2 plots 24 secondes, seulement au Final Four (Favero FS-24s-1B : 860 € HT pièce)
        amortissement: 3,             // saisons sur lesquelles on répartit l'achat
      },
      sources: [
        ["Favero PS-M, tableau portatif (504 € HT)", "https://favero.com/en3_pdf-12-1.pdf"],
        ["Favero FS-24s-1B, plot 24 secondes (860 € HT)", "https://www.favero.com/fr3_pdf-302-3.pdf"],
        ["Samsung Tab A11 sur Jumia (88 800 FCFA)", "https://www.jumia.ci/samsung-tab-a11-64gb-32304623.html"],
        ["Assurance scolaire NSIA en Côte d'Ivoire (1 000 FCFA par an)", "https://www.koaci.com/article/2022/09/02/cote-divoire/societe/cote-divoire-rentree-scolaire-2022-2023-pour-couvrir-la-responsabilite-civile-de-leurs-enfants-des-parents-deleves-signent-une-convention-dassurance_162832.html"],
      ],
    },
    nuitClub: 30000,                  // FCFA par nuit pour un club en déplacement (filles + garçons + staff) (décision du 11 décembre 2026)

    /* FORMAT ALTERNATIF « régional » (proposition pour réduire les coûts, non décidé en réunion).
     * Les clubs proches forment 8 poules de 3 ou 4 et jouent en aller-retour (le samedi, derbies le dimanche).
     * Deux poules voisines forment une zone : matchs contre la poule voisine, puis tournoi de zone.
     * Final Four au centre du pays. */
    formatB: {
      poules: {
        "Poule Atacora":          ["PENDJARI RANGERS", "AZIZA HUNTERS", "OYA STORMS"],
        "Poule Donga":            ["ESU TRICKSTERS", "KOKOU BRAVES", "LOKO ROOTS"],
        "Poule Alibori-Borgou":   ["SOTA RIDERS", "MÉKROU FALLS", "ORI DESTINIES", "OKPARA RAPIDS"],
        "Poule Borgou-Collines":  ["ORUNMILA STARS", "IBEJI YOUTH", "OBATALA TITANS", "OGUN WARRIORS"],
        "Poule Zou-Collines":     ["GBADU DANCERS", "TOHOSSOU KINGS", "XEVIOSO ARTISANS", "SAKPATA EARTHSHAKERS"],
        "Poule Mono-Couffo":      ["DAMBALLAH WISDOM", "MONO MARINERS", "AGBÉ TIDES", "LISSA RAINBOWS"],
        "Poule Littoral":         ["MAWU SUNRAYS", "NOKOUÉ FISHERS", "GLETI SCHOLARS", "OLOKUN DEPTHS"],
        "Poule Ouémé-Plateau":    ["OUÉMÉ CURRENTS", "OSUN HEALERS", "NAÉTÉ PEARLS", "YEWA GUARDIANS"],
      },
      // Deux poules voisines forment une zone : matchs contre la poule voisine, puis tournoi de zone
      zones: [
        ["Zone Nord-Ouest", "Poule Atacora", "Poule Donga"],
        ["Zone Nord-Est", "Poule Alibori-Borgou", "Poule Borgou-Collines"],
        ["Zone Centre-Sud-Ouest", "Poule Zou-Collines", "Poule Mono-Couffo"],
        ["Zone Sud-Est", "Poule Littoral", "Poule Ouémé-Plateau"],
      ],
      finalFourLieu: "dassa-zoume",     // lieu central (hypothèse : terrain à valider)
    },

    // Saison 2027-2028 par catégorie : 4 mois (division, conférence, playoffs, Final Four).
    // finale = période dans laquelle se joue le Final Four.
    categories: {
      U13: { debut: "2027-09-01", finale: ["2027-12-18", "2027-12-30"] },   // septembre à décembre, finale du 18 au 30 décembre
      U16: { debut: "2028-01-08", finale: ["2028-04-08", "2028-04-23"] },   // janvier à avril, finale pendant les congés de Pâques (Pâques : 16 avril 2028 ; dates des congés à caler sur le calendrier scolaire officiel)
      U18: { debut: "2028-05-01", finale: ["2028-08-01", "2028-08-31"] },   // mai à août, finale en août
    },
    qualifiesParDivision: 4,          // playoffs : les 4 premiers de chaque division
    finalFourLieu: "cotonou",         // hypothèse : lieu du Final Four national
    licence: 50000,                   // FCFA par joueur (décision du 14 décembre 2026)
    boursesParDepartement: 10,        // bourses OBSSU : 5 filles et 5 garçons par département (120 au total)
    boursesCategories: ["U13"],       // l'OBSSU ne finance des bourses que pour les U13 (pas de bourses U16 ni U18)
    bourseMin: 125000,                // FCFA par bourse (fourchette basse)
    bourseMax: 167000,                // FCFA par bourse (fourchette haute)
    joueursParEquipe: 15,             // décision du 14 décembre 2026 (12 à 15 évoqués le 11 décembre)
    partFederation: 20,               // % de la licence pour la Fédération (hypothèse : « la FED prend une partie »)
    /* TRANSPORT (mis à jour le 11 décembre 2026 avec les prix réels relevés en ligne)
     * Deux façons de faire voyager un club (filles + garçons + staff, 2 × 15 joueurs + 6 staff) :
     *  - "location" : un autocar loué avec chauffeur pour le club. Coût = carburant (km × consommation × prix du gasoil)
     *                 + forfait par jour (car + chauffeur). Le gasoil est au prix officiel ; le forfait est une hypothèse
     *                 à confirmer par devis (Baobab Express propose la location de bus sur devis).
     *  - "billets"  : chaque personne achète un billet sur les lignes régulières (Baobab Express, ATT...).
     *                 Prix réel quand la ligne existe (grille Baobab Express ci-dessous), sinon estimé avec la formule
     *                 base + prix par km, calée sur cette même grille.
     *  - "auto"     : pour chaque déplacement, l'option la moins chère. */
    transport: {
      mode: "auto",                   // "auto", "location" ou "billets"
      staff: 6,                       // staff qui voyage avec le club ; personnes par déplacement = 2 × joueursParEquipe + staff = 36
      gasoil: 765,                    // FCFA le litre, prix officiel à la pompe depuis le 8 octobre 2026
      conso: 30,                      // litres aux 100 km pour un autocar de 40 places (hypothèse)
      forfaitJour: 150000,            // FCFA par jour pour le car et le chauffeur, hors carburant (hypothèse, à confirmer par devis)
      billetBase: 1000,               // estimation d'un billet : base + prix par km, arrondi à 500 FCFA
      billetKm: 15,                   //   (calée sur la grille Baobab Express : Cotonou-Parakou 7 500, Cotonou-Malanville 11 500...)
      // Billets réels relevés (FCFA, aller simple, par personne). Clés : communes, dans un sens ou dans l'autre.
      billets: {
        "cotonou|parakou": 7500, "cotonou|natitingou": 8500, "cotonou|djougou": 8000, "cotonou|kandi": 10000,
        "cotonou|malanville": 11500, "cotonou|n-dali": 8500, "porto-novo|parakou": 7500, "porto-novo|kandi": 10000,
        "porto-novo|malanville": 12500, "porto-novo|n-dali": 9000, "lokossa|parakou": 7500, "lokossa|malanville": 10000,
        "lokossa|kandi": 9500, "lokossa|natitingou": 9500, "azove|parakou": 6000, "azove|kandi": 8500, "azove|tanguieta": 9500,
        "come|parakou": 8000, "come|kandi": 10000, "come|natitingou": 10500, "come|save": 7000, "bohicon|kandi": 9000,
        "bohicon|natitingou": 8000, "pobe|kandi": 8500, "bassila|parakou": 3500, "natitingou|parakou": 3500,
        "malanville|tanguieta": 15000, "kandi|tanguieta": 12000,
      },
      sources: [
        ["Baobab Express, lignes et tarifs", "https://baobabexpress.org/travelline"],
        ["Baobab Express, location de bus (sur devis)", "https://baobabexpress.org/services/travel/location/terms"],
        ["Parakou Transport Hub (ATT Cotonou-Parakou environ 7 000 FCFA)", "https://way4i.com/parakou-transport-hub/"],
        ["Prix du gasoil au Bénin (765 FCFA depuis le 8 octobre 2026)", "https://blog.iambeezy.app/fr/prix-essence-benin-station-mini-station-kpayo-750-850-fcfa/"],
      ],
    },
    vitesseBus: 50,                   // km/h moyens sur route (hypothèse)
    facteurRoute: 1.3,                // distance route ≈ distance à vol d'oiseau × 1,3
    // Horaires : en année scolaire, matchs seulement le week-end, de 10h à 17h.
    // Un seul terrain par lieu. Un créneau = 1h30 de match + 15 min de battement ; le dernier se termine à 17h.
    // Chaque rencontre = match filles puis match garçons (2 créneaux) : au plus 2 rencontres par terrain et par jour.
    creneaux: ["10:00", "11:45", "13:30", "15:15"],
    departMatin: "06:00",             // heure de départ du bus le jour du match (hypothèse)
    margeArrivee: 45,                 // minutes entre l'arrivée et le début du match (échauffement)
    // Déplacements le samedi seulement ; le dimanche, uniquement des derbies (clubs de la même ville).
    // Un club qui ne peut pas être rentré chez lui avant cette heure dort sur place et repart le dimanche matin (avant midi).
    retourMax: "21:00",
  },

  principes: [
    "Chaque CEG à classe sportive oriente ses meilleurs éléments vers un club proche, qui devient le club de référence de la ligue.",
    "Un pôle n'a de sens que là où il y a un espace de jeu (complexe ou terrain).",
    "2 à 3 clubs par département, 4 pour le Borgou ; jusqu'à 30 équipes (15 Nord, 15 Sud).",
    "Un club référent stable par zone : pas de tournoi de qualification annuel ; les associations d'une même ville fusionnent en un club avec plusieurs catégories d'âge.",
    "Cadre fixé et non négocié : les associations qui n'adhèrent pas restent en dehors.",
  ],

  ligue: [
    "30 noms d'équipes : les 15 de la Summer League + 15 nouveaux (divinités et cours d'eau du Bénin), chacun en garçons et en filles.",
    "Garçons et filles : chaque club doit avoir une équipe féminine.",
    "Catégories U13, U16, U18. Chaque rencontre entre deux clubs : un match filles puis un match garçons, à la suite, sur le même terrain (un seul terrain par lieu, au plus 2 rencontres par jour).",
    "L'OBSSU libère week-ends et vacances scolaires ; 2 à 3 entraînements par semaine. Matchs avec déplacement le samedi de 10h à 17h ; le dimanche, seulement les derbies (clubs de la même ville) ; les visiteurs repartent le dimanche avant midi.",
    "Saison de 4 mois : division (Nord-Est / Nord-Ouest, Sud-Est / Sud-Ouest), conférence, playoffs, finales.",
    "Licence à 50 000 FCFA (contre 1 000 aujourd'hui). Bourses OBSSU : 5 filles et 5 garçons par département, soit 120 bourses de 125 000 à 167 000 FCFA.",
    "Objectif : saison 2027-2028, sous réserve de l'accord de l'OBSSU.",
  ],

  suspens: [
    "Choix du club à Natitingou, Djougou, Dassa-Zoumè, Abomey et Bohicon.",
    "Les 3 clubs de Parakou, les 2 du Couffo, ceux d'Abomey-Calavi, de Porto-Novo et de Cotonou.",
    "Solution pour Ouidah, Kétou et les CEG isolés du Couffo.",
    "Catégories d'âge réellement présentes dans chaque association.",
    "Partenariat transport CEG → club (ex. Taïacou → Tanguiéta).",
  ],
};
