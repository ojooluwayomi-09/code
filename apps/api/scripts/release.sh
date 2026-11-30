#!/bin/sh
# Runs before each deploy (Railway "pre-deploy command", or by hand on a server):
# create/update the database tables, load starter data, and make the listed accounts admins.
set -e
node_modules/.bin/prisma migrate deploy
node dist/seed.js
# ADMIN_EMAILS: comma-separated emails of accounts that should be reviewers. They must sign up first;
# unknown emails are skipped, so it's safe to set before the account exists and redeploy later.
if [ -n "$ADMIN_EMAILS" ]; then
  for email in $(echo "$ADMIN_EMAILS" | tr ',' ' '); do
    node dist/cli/grant-admin.js "$email" || true
  done
fi
