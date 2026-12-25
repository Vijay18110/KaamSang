# KaamSang on Cloudflare Workers

Deploy the web workspace from the repository root using Node 24 and npm.
The API stays on Vercel. Next.js embeds NEXT_PUBLIC_API_URL from
apps/web/.env.production at build time. Keep database credentials and payment
secrets on the API server.

## Prepare and test

```sh
npm ci
node --test apps/web/test/*.test.mjs
npm run cf:build -w @kaamsang/web
cd apps/web
npx wrangler deploy --dry-run
npx wrangler dev --local
```

## Publish

Authenticate with Wrangler or set CLOUDFLARE_ACCOUNT_ID and
CLOUDFLARE_API_TOKEN as protected deployment secrets. Use a token scoped
to the destination account with Workers Scripts edit permission. Verify
the target account and the worker name before deploying.

From the repository root run

```sh
npm run cf:deploy -w @kaamsang/web
```

The Worker is named kaamsang-web. If renaming, update both name and the
WORKER_SELF_REFERENCE service in apps/web/wrangler.jsonc. Check the
workers.dev URL printed by Wrangler, including a direct link to a listing.
Verify that the API accepts the deployed origin before testing login.
