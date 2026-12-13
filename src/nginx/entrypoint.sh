#!/bin/sh
set -e

HTPASSWD_FILE="/etc/nginx/.htpasswd"
RAW_USERS="${AUTH_USERS:-admin:orama}"

: > "$HTPASSWD_FILE"

OLD_IFS="$IFS"
IFS=','
for entry in $RAW_USERS; do
    entry=$(echo "$entry" | xargs)
    [ -z "$entry" ] && continue
    user="${entry%%:*}"
    pass="${entry#*:}"
    if [ -n "$user" ] && [ -n "$pass" ] && [ "$user" != "$entry" ]; then
        htpasswd -nbB "$user" "$pass" >> "$HTPASSWD_FILE"
    fi
done
IFS="$OLD_IFS"

if [ ! -s "$HTPASSWD_FILE" ]; then
    htpasswd -nbB "admin" "orama" > "$HTPASSWD_FILE"
fi

ENABLE_SSL_LOWER=$(echo "${ENABLE_SSL:-false}" | tr '[:upper:]' '[:lower:]' | xargs)

if [ "$ENABLE_SSL_LOWER" = "true" ] || [ "$ENABLE_SSL_LOWER" = "1" ] || [ "$ENABLE_SSL_LOWER" = "yes" ]; then
    CLEAN_DOMAIN=$(echo "${DOMAIN:-}" | sed -e 's|^https\?://||' -e 's|/.*$||' | xargs)
    if [ -z "$CLEAN_DOMAIN" ]; then
        echo "ERROR: DOMAIN must be set in .env when ENABLE_SSL=true." >&2
        exit 1
    fi

    CERT_DIR="/etc/letsencrypt/live/$CLEAN_DOMAIN"

    if [ -n "${SSL_EMAIL:-}" ]; then
        EMAIL_FLAG="--email $SSL_EMAIL"
    else
        EMAIL_FLAG="--register-unsafely-without-email"
    fi

    if [ ! -f "$CERT_DIR/fullchain.pem" ] || [ ! -f "$CERT_DIR/privkey.pem" ]; then
        echo "Obtaining initial Let's Encrypt certificate for $CLEAN_DOMAIN..."
        cp /etc/nginx/templates/http.conf /etc/nginx/conf.d/default.conf
        nginx

        if certbot certonly \
            --webroot \
            -w /var/www/certbot \
            -d "$CLEAN_DOMAIN" \
            $EMAIL_FLAG \
            --agree-tos \
            --non-interactive \
            --no-eff-email; then
            echo "Certificate obtained for $CLEAN_DOMAIN! Switching Nginx to HTTPS..."
            nginx -s quit
            sleep 2
            sed "s/__DOMAIN__/$CLEAN_DOMAIN/g" /etc/nginx/templates/https.conf.template > /etc/nginx/conf.d/default.conf
        else
            echo "WARNING: Certbot failed to obtain certificate for $CLEAN_DOMAIN." >&2
            echo "Ensure port 80 on $CLEAN_DOMAIN reaches this gateway (FRONTEND_PORT=80 or port-forwarded). Serving HTTP for now and retrying every 15m..." >&2
            nginx -s quit
            sleep 2
            (
                while [ ! -f "$CERT_DIR/fullchain.pem" ]; do
                    sleep 15m
                    if certbot certonly \
                        --webroot \
                        -w /var/www/certbot \
                        -d "$CLEAN_DOMAIN" \
                        $EMAIL_FLAG \
                        --agree-tos \
                        --non-interactive \
                        --no-eff-email; then
                        sed "s/__DOMAIN__/$CLEAN_DOMAIN/g" /etc/nginx/templates/https.conf.template > /etc/nginx/conf.d/default.conf
                        nginx -s reload || true
                        break
                    fi
                done
            ) &
        fi
    else
        sed "s/__DOMAIN__/$CLEAN_DOMAIN/g" /etc/nginx/templates/https.conf.template > /etc/nginx/conf.d/default.conf
    fi

    # Background auto-renewal loop (checks every 12h and reloads nginx on renewal)
    (
        while :; do
            sleep 12h
            if [ -f "$CERT_DIR/fullchain.pem" ]; then
                certbot renew --webroot -w /var/www/certbot --quiet --deploy-hook "nginx -s reload" || true
            fi
        done
    ) &
else
    cp /etc/nginx/templates/http.conf /etc/nginx/conf.d/default.conf
fi

exec nginx -g "daemon off;"
