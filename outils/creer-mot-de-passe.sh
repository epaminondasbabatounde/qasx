#!/bin/sh
# Crée /etc/nginx/.htpasswd à partir des variables CARTE_USER et CARTE_PASSWORD.
# Sans mot de passe, le conteneur refuse de démarrer : la carte ne doit jamais être publique.
set -e
if [ -z "$CARTE_PASSWORD" ]; then
  echo "ERREUR : définir CARTE_PASSWORD (et éventuellement CARTE_USER) dans le fichier .env" >&2
  exit 1
fi
printf '%s:%s\n' "${CARTE_USER:-iaf}" "$(openssl passwd -apr1 "$CARTE_PASSWORD")" > /etc/nginx/.htpasswd
chmod 644 /etc/nginx/.htpasswd
echo "Accès protégé : utilisateur ${CARTE_USER:-iaf}"
