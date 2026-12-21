#!/usr/bin/env bash
# Builds the site the suite runs against: the open-source service desk and
# asset manager at a pinned release, from its release archive, installed with
# its own command-line installer, in a DDEV project of type php (docroot
# public/) on the project's MariaDB. Then the test data of this pack
# (site/tools/webship-test-setup.php, run with the application's own classes):
# the accounts below, a group, a ticket category, a computer, a ticket and a
# knowledge base article. The installer's own default accounts are disabled.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME       the DDEV project name                      (default glpisteps)
#   SITE_DIR           the project folder                         (default a new temporary folder)
#   PHP_VERSION        the PHP of the web container               (default 8.3)
#   APP_VERSION        the release of the application             (default 12.0.3)
#   APP_ARCHIVE        a release archive already downloaded       (default: download it)
#   ACCOUNT_PASSWORD   the password of the accounts below         (default the workspace's shared test password)
#   ACCOUNTS_ONLY      1: build nothing, make the accounts of the site in SITE_DIR again
#   COUNTS_ONLY        1: build nothing, print what the site holds, to compare runs
#   TIDY_ONLY          1: build nothing, remove what a stopped run left behind ("Webship test ...")
#   MEMORY_LIMIT       the memory cap of each container           (default 1g; "" for none)
#   START_LOCK         a lock file: `ddev start` runs under `flock -x` on it (machines with several builds at once)
#
# The accounts are configuration: this script creates them and cucumber.js names
# them; the features never create or delete users. Each signs in with its login.
#   administrator  the Super-Admin profile
#   technician     the Technician profile, in the group "Service Desk"
#   requester      the Self-Service profile (the simplified interface)
#
# Only the open-source release is installed: no paid service, no marketplace,
# no sign-in to any service; the usage statistics stay off (the default).
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-glpisteps}"
PHP_VERSION="${PHP_VERSION:-8.3}"
APP_VERSION="${APP_VERSION:-12.0.3}"
MEMORY_LIMIT="${MEMORY_LIMIT-1g}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"
DEFAULT_PASSWORD='dD.123123ddd'

# The password goes to the container in a file only its owner reads, never on a
# command line; the file is removed right after.
setup_tool() {
  cp "$REPO_DIR/site/tools/webship-test-setup.php" webship-test-setup.php
  (umask 077; printf '%s\n' "${ACCOUNT_PASSWORD:-$DEFAULT_PASSWORD}" > .webship-test-password)
  local status=0
  ddev exec "WEBSHIP_TEST_PASSWORD_FILE=.webship-test-password php webship-test-setup.php $1" < /dev/null || status=$?
  rm -f .webship-test-password webship-test-setup.php
  return "$status"
}

mkdir -p "$SITE_DIR"
cd "$SITE_DIR"

if [ "${ACCOUNTS_ONLY:-}" = "1" ]; then setup_tool users; exit 0; fi
if [ "${COUNTS_ONLY:-}" = "1" ]; then setup_tool counts; exit 0; fi
if [ "${TIDY_ONLY:-}" = "1" ]; then setup_tool tidy; exit 0; fi

# The release archive (the code, its libraries and its built assets).
if [ -n "${APP_ARCHIVE:-}" ]; then
  tar xzf "$APP_ARCHIVE" --strip-components=1
else
  curl -fsSL --retry 5 --retry-delay 5 "https://github.com/glpi-project/glpi/releases/download/${APP_VERSION}/glpi-${APP_VERSION}.tgz" | tar xz --strip-components=1
fi

# Node.js 24, the line of the Webship Workspace (the site itself needs none: the
# release carries its built assets).
ddev config --project-type=php --docroot=public --project-name="$PROJECT_NAME" --php-version="$PHP_VERSION" --nodejs-version=24 --webserver-type=nginx-fpm --database=mariadb:10.11
mkdir -p .ddev/php
cat > .ddev/php/glpi.ini <<'INI'
; The settings the application's own checks ask for.
session.cookie_httponly = on
session.cookie_secure = on
session.cookie_samesite = Lax
memory_limit = 512M
INI
if [ -n "$MEMORY_LIMIT" ]; then
  cat > .ddev/docker-compose.memory.yaml <<YAML
# The memory cap of the containers of this project.
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
  db:
    mem_limit: ${MEMORY_LIMIT}
YAML
fi
start() {
  if [ -n "${START_LOCK:-}" ]; then
    flock -x "$START_LOCK" ddev "$@" < /dev/null
  else
    ddev "$@" < /dev/null
  fi
}
start start -y
# Every address goes to public/index.php, the application's one entry point (its
# pages under /front/*.php are routes, not files): DDEV's web server config,
# which the first start writes, taken over (no "#ddev-generated" line) and
# changed in two places, then the project started again with it.
sed -i -e '/^#ddev-generated/d' \
  -e 's|try_files $uri $uri/ /index.php?$query_string;|try_files $uri /index.php$is_args$args;|' \
  -e 's|location ~ \\.php$ {|location ~ ^/index\\.php$ {|' .ddev/nginx_full/nginx-site.conf
grep -qF 'location ~ ^/index\.php$ {' .ddev/nginx_full/nginx-site.conf
start restart
SITE_URL="$(ddev describe -j | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['primary_url'])")"

# The installer: the tables and the data every new site starts with (profiles,
# the root entity, the default accounts, which the test setup disables).
ddev exec "php bin/console db:install --db-host=db --db-port=3306 --db-name=db --db-user=db --db-password=db --default-language=en_GB --force --no-interaction" < /dev/null

setup_tool setup

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
echo "Built release ${APP_VERSION} at $SITE_URL"
