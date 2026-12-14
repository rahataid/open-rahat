#!/bin/sh
# Runs once, when the database volume is first created. The application connects as this role:
# not a superuser, cannot bypass row-level security, owns nothing. Grants are in the migrations.
set -eu
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v app_password="$APP_DB_PASSWORD" <<'SQL'
CREATE ROLE openrahat_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS PASSWORD :'app_password';
SQL
