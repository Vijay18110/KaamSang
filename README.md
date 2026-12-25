# KaamSang

Kaam Bhi, Kaamgar Bhi. A dual-role marketplace foundation with a Next.js web client and a versioned Express API for web and future native clients.

## Start local MongoDB

Install and start Docker Desktop, then from the project directory run:

```powershell
docker compose up -d
# Wait for STATUS to show healthy; the first start downloads MongoDB.
docker compose ps
```

The container starts a single-node replica set on `127.0.0.1:27017` and keeps data in the `kaamsang_mongo` Docker volume. This is a development-only database configuration. Do not remove the volume if you need to preserve the data. To stop the container without deleting data, run `docker compose stop`.

The current Windows setup also has a separate KaamSang MongoDB replica set using `.local/mongodb` on port `27018`. Its connection string is `mongodb://127.0.0.1:27018/?replicaSet=kaamsang-rs&directConnection=true`. It does not change the existing MongoDB service on port 27017. After restarting the computer, start that `mongod` process with its existing data directory and replica-set name before starting the API.

## Run locally

Requires Node.js 22+, npm, and MongoDB configured as a replica set (local single-node replica set or MongoDB Atlas). Booking confirmations use MongoDB transactions, which require a replica set or sharded cluster.

```sh
npm install
# PowerShell example; replace with your MongoDB connection string
$env:MONGODB_URI='mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true'
npm run dev:api
# in a second terminal
npm run dev:web
```

Open http://localhost:3000 and Swagger UI at http://localhost:4000/api/docs. The OpenAPI document is at http://localhost:4000/api/v1/openapi.json. Set `NEXT_PUBLIC_API_URL` when the API is hosted elsewhere. Set `MONGODB_URI` (required), optionally `MONGODB_DB` (defaults to `kaamsang`) and `PORT` for the API. MongoDB indexes are created on startup. Never commit connection credentials.

To add 100 clearly marked demo marketplace records (50 skill listings and 50 work posts, plus 20 demo accounts), set `MONGODB_URI` as above and run `npm run seed:demo`. The seed is safe to repeat: it adds missing demo records and does not overwrite existing records. It covers 10 skill categories, 10 cities, four rate types and five work types. Demo sign-in: `user1@demo.kaamsang.invalid` / `KaamSangDemo123!`; optionally set `DEMO_PASSWORD` before the first seed. Demo profiles and jobs are samples, not real people or opportunities. Run `npm run seed:users` for the additional 100 accounts and `npm run seed:realistic` to replace untouched placeholder names and sample descriptions with realistic fictional ones. The latter skips listings with booking/contact history and work posts with applications/booking history.

For integration tests, use a PowerShell terminal with:

```powershell
$env:MONGODB_TEST_URI='mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true'
npm test
```

Alternatively set `MONGODB_TEST_URI` to another replica set dedicated to testing. Tests create and drop a uniquely named temporary database; without this variable the integration test is skipped. Run `npm run build` for the production web build. Existing SQLite data is not migrated automatically.

Worker discovery supports keyword, exact category, city, rate type and rate range; a rate range requires a rate type. Work discovery supports keyword, exact category, city, work type and budget-range filters. `GET /api/v1/listings` and `GET /api/v1/work-posts` return `pagination` metadata and default to 50 items per page (maximum 50); see Swagger for parameters.

For local moderation, create a normal account and obtain its immutable `id` from the authenticated `GET /api/v1/me` endpoint. Before starting the API, set `ADMIN_USER_IDS` to a comma-separated list of the exact account IDs allowed to moderate (for example, `$env:ADMIN_USER_IDS='id-one,id-two'`). Restart the API after changing the list. An empty or missing value grants no admin access; email addresses and self-registration do not grant access. Admin report decisions and audit entries are written together using a MongoDB transaction. Account verification, stronger admin authentication, granular permissions, report target moderation and deployment security remain necessary before production.

Organization owners can invite existing account IDs as managers or read-only viewers. Members must accept invitations; managers can publish and manage organization work posts and applications, while viewers can see organization posts and applications without managing them. Only owners can edit organization profiles, change roles and manage members. Existing bookings remain accessible to their recorded participants after a manager is removed or downgraded. Finer permissions and stronger production authorization controls remain pending.

Booking requests need a mobile number, a location and a paid receipt. Use explicit UTC start and end times for scheduled requests. Historical bookings without a preference keep their previous negotiation behavior.

Booking histories record newly created and changed booking states, including optional cancellation reasons; old bookings may have incomplete or no history, and no past events are invented.

Each accepted application can have one assignment request; requested, negotiating, confirmed, in-progress and completed assignments occupy work-post headcount. Declined or cancelled assignments free headcount but the same application cannot be assigned again. Full-time posts remain recruitment-only.

## Optional booking SMS and direct calling

Users may enter a phone number in E.164 format (for example, `+919876543210`) in Profile. Public display for calls and booking SMS are separate, disabled-by-default choices. Publicly shared numbers appear on the user's listings and work posts; call links open the device dialer. Booking and assignment requests always create an in-app notification. When the recipient has opted in to SMS, configure the API process with `SMS_TWILIO_ACCOUNT_SID`, `SMS_TWILIO_AUTH_TOKEN` and `SMS_TWILIO_FROM` (an E.164 sender number). Never commit credentials. Without provider configuration, SMS is recorded as `not_configured`; a provider-accepted message is recorded as `queued`, not delivered. Failures and timeouts are recorded as `failed` or `unknown`, respectively. The current implementation does not have delivery callbacks or automatic retries; verify sender and destination requirements before enabling a provider.

Authentication and contact endpoints have basic in-process throttling; use shared rate limiting and a trusted proxy configuration for multi-instance production deployments.

This is an early development foundation, not a production launch: see [MODULES.md](MODULES.md) for implemented and outstanding scope. Do not use real personal data until security, operations and deployment work is complete.

### Everyday sample jobs

Run `npm run seed:demo` followed by `npm run seed:everyday` to add clearly marked fictional urban and rural job examples. Re-running does not overwrite existing records.

### Authentication

Login returns a 15-minute `accessToken` and a rotating `refreshToken` valid for up to 30 days. Send the access token as a Bearer token; POST the refresh token to `/api/v1/auth/refresh` to rotate both tokens. Logging out revokes that session. Existing sessions created before this change must sign in again. The web client stores tokens in browser local storage, so production deployment must mitigate XSS and use HTTPS; native apps should use secure platform storage.

### Locality-based discovery

The API supports exact, case-insensitive city and locality matching, including named worker service areas. The web app uses a map pin or browser geolocation for radius-based discovery; existing records without pins are excluded until their owners add one. The API also supports the older locality filters for compatible clients. Search also matches skill tags. Remote-work discovery remains open. Map tiles use OpenStreetMap by default for development; set NEXT_PUBLIC_MAP_TILE_URL to an appropriate tile provider for deployment and follow that provider’s terms.

### Nearby map search

The location drawer selects a coordinate using the map or browser geolocation and searches within a selectable 1–100 km radius. Only jobs and skills whose owners explicitly saved a map pin are returned; older records need their owners to add one. Public search responses do not expose stored coordinates. Nearby search orders by distance before pagination and applies each worker’s optional travel limit in addition to the search radius. Availability breaks equal-distance ties for skills. Signed-in feeds exclude blocked accounts in either direction.

### Address labels

When the user requests current location, the browser sends device coordinates directly to BigDataCloud to resolve the city and locality. Use follows its client-side current-location fair use policy. Arbitrary map pin lookup uses the optional server-side `LOCATIONIQ_API_KEY`; without it, the pin and nearby search still work but the address name is unavailable. Coordinates used for map pin lookup are sent to LocationIQ when configured.

## Branch demo and verification

Use a dedicated development database. The scripts create fictional data with a shared password. Keep these accounts isolated from live payments and messaging.

```sh
npm ci
docker compose up -d --wait
export MONGODB_URI='mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true'
npm run seed:demo
MONGODB_TEST_URI="$MONGODB_URI" npm test
npm run dev:api
# In another terminal
NEXT_PUBLIC_API_URL=/api/v1 npm run dev:web
```

The relative URL enables the Next.js proxy to port 4000. For a production web build set the same variable during build and start. Choose Lucknow, Hazratganj in the location picker. The demo seed adds pins for the ten sample cities and fills missing pins only on matching tagged demo jobs and skills. It leaves existing pins alone. MongoDB records are stored in the Docker volume. Recreate the dataset from the script on other computers.

In Profile → Schedule, add hours before enabling enforcement. India time applies. One booking must fit within the same day, including contiguous slots. With enforcement off, hours influence discovery only. Job deadlines are inclusive through the selected day in India and limit applications only. Past applications retain their original screening question and answer.

## Optional providers

Set server environment variables outside source control. Restart the API after configuring them.

| Service | API configuration | Behavior |
|---|---|---|
| Razorpay | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Start with a test key pair and automatic capture enabled. The web client opens hosted checkout. The API checks the signature and fetches the captured payment to verify the order, amount and currency before storing a receipt. |
| Twilio Verify | `SMS_TWILIO_ACCOUNT_SID`, `SMS_TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` | Save a phone number in Profile, request a code and enter it there. Verification applies to that saved number. Booking alerts separately need `SMS_TWILIO_FROM` and SMS opt-in. |
| Firebase Cloud Messaging | `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, `FIREBASE_WEB_APP_ID`, `FIREBASE_SENDER_ID`, `FIREBASE_VAPID_KEY` | Enable FCM and use Google Application Default Credentials on the server. For local development point `GOOGLE_APPLICATION_CREDENTIALS` to a private service account file outside the repo. Enable push in Profile on localhost or HTTPS. |

The API simulates checkout without keys outside production. With `NODE_ENV=production` missing keys disable checkout. Partial keys also disable it. Do not enable live keys until you have tested settlement, duplicate requests, refunds, webhook reconciliation and failure recovery. Current verification depends on the browser returning the Razorpay proof. A lost callback requires manual reconciliation. A single API process watches MongoDB notification inserts for browser push. Multiple watchers can duplicate notifications. Provider tests use local substitutes and require no credentials.

### Additional web checks

- In My Posts, add a JPEG, PNG or WebP file up to 5 MB to an owned skill. The API decodes and re-encodes it as WebP, with a maximum output size of 1000 × 800 pixels. Check the skill detail page, then replace or remove the image.
- Publish work with a screening question. Sign in as another demo user to answer it, then check the response in Activity. Managers can select several visible applications and shortlist them together. Each uses the existing permission and state checks.
- To test discovery, block a demo member and refresh both feeds. To test content moderation, use a separately configured admin account and a disposable demo record. Resolving with Hide checked also hides the reported content. No restore UI is available yet.

### Web checkout on the hosted API

The Vercel API uses `GET /payments/razorpay/config` for the public key and `GET /payments/quote` for pricing. The web client requests a Razorpay order for `booking_checkout` or `balance_settlement`, checks the quoted INR amount in paise, opens hosted checkout and submits the proof with the internal payment ID to `/payments/razorpay/verify`. Only the server verifies payment. Cancellation and failure reports go to `/payments/razorpay/fail`. No Razorpay secret belongs in the web environment.

Use `node --test apps/web/test/razorpay.test.mjs` for simulated checks. Never test with a live card or UPI account. If verification loses connectivity, retry in the same tab without refreshing. The proof is held in memory only. After a reload check Activity and reconcile any debits before creating another order. For the local API, use `NEXT_PUBLIC_API_URL=/api/v1` and the local provider configuration above.

### Interface language

Use the हिन्दी / English button in the web header to switch without navigating away. English is the default. The browser remembers the choice under `ks-ui-language` and shares it between open tabs on the same origin. Profile languages describe what a member speaks and remain separate. User-written posts, names and messages retain their original text.

Add Hindi labels in `apps/web/app/hi.json` and call `tr` from `useLanguage()` for display text. Keep API values and identifiers unchanged. Run `node --test apps/web/test/*.test.mjs` from the repository root.
