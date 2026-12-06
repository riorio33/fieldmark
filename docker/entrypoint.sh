#!/bin/sh
set -e

cd /var/www/html

# Without a key supplied, each container start gets a fresh one. Visitors are
# signed in automatically, so losing old sessions on restart costs nothing.
if [ -z "$APP_KEY" ]; then
    APP_KEY="base64:$(head -c 32 /dev/urandom | base64)"
    export APP_KEY
fi

artisan() {
    runuser -u www-data -- php artisan "$@"
}

attempts=0
until artisan migrate --force --no-interaction; do
    attempts=$((attempts + 1))
    if [ "$attempts" -ge 30 ]; then
        echo "The database did not become ready in time." >&2
        exit 1
    fi
    echo "Waiting for the database..."
    sleep 2
done

artisan db:seed --force --no-interaction
artisan config:cache
artisan route:cache
artisan view:cache

exec "$@"
