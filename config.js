/*
 * TSIMAP — configuration
 *
 * Fond de carte :
 *  - par défaut OpenStreetMap (gratuit, sans clé). La page doit être servie en http(s)
 *    (serveur local ou site en ligne) : ouverte en double-cliquant (file://), OSM bloque les tuiles.
 *  - pour le style CARTO "Voyager", demander une clé gratuite sur https://carto.com/basemaps/apikey
 *    et la coller ci-dessous.
 */
window.TSIMAP_CONFIG = {
  cartoKey: "", // ex: "abc123..." — laisser vide pour utiliser OpenStreetMap
};
