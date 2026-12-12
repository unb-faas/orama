FROM nginx:1.27-alpine

RUN apk add --no-cache apache2-utils certbot

COPY locations.inc /etc/nginx/locations.inc
COPY http.conf /etc/nginx/templates/http.conf
COPY https.conf.template /etc/nginx/templates/https.conf.template
COPY entrypoint.sh /entrypoint.sh

RUN mkdir -p /var/www/certbot /etc/letsencrypt && chmod +x /entrypoint.sh

ENTRYPOINT ["/entrypoint.sh"]
