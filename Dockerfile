# Carte des classes sportives — site statique servi par Nginx, protégé par mot de passe
FROM nginx:1.29-alpine

RUN apk add --no-cache openssl

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY outils/creer-mot-de-passe.sh /docker-entrypoint.d/40-creer-mot-de-passe.sh
RUN chmod +x /docker-entrypoint.d/40-creer-mot-de-passe.sh

# Fichiers du site (l'Excel source n'est pas copié dans l'image)
COPY index.html styles.css script.js map3d.js data.js departements.js benin.js config.js proposition.js proposition-data.js simulation.js saison-anim.js /usr/share/nginx/html/

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null || exit 1
