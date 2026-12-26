# The first release: what has to be there

What opens is decided by `openOf` in `src/metal/world/plan.ts`: the way over the chain, the round hall with its eight bells, the lamps and the crown.
The Fire opens with one word in `drawn.json`, `finished: ["fire"]`. A room counts only when its bake is entered in `scripts/deploy/sources.json`;
a room named in `scripts/rooms/waiting.json` is packed but not shown until somebody has looked at it and takes it out of that list.

State of 26 December 2026.

## Rooms and works

| Point | There | Missing |
|---|---|---|
| The outside: sky, great Bell, chain | the engine, a drawn stand-in | the bake `outside`; without it a visitor sees the grid and the plain yellow bell |
| Crossings between the bells | bake `3356738` | |
| Copper | bake `a1adaa4`, seen in a browser | the brighter bake that is being made |
| Brass | bake `682f770` | a look at it in a browser |
| Iron | bake `8354723` | a look; 89 MB when one stands close, over the 60 MB we aim at |
| House, a later floor | bake `e8edd7b` | a new bake; `1817e17` is refused, its lamps make the works white |
| Silver | bake `0c19645` | a look; works at silver-3, -4, -5 and -9 |
| Gold | bake `9a7034b` | cannot be packed without the bake of the outside; its next bake `gold-i` is being made |
| Bidri | nine works | the bake |
| Bronze | | the bake and its nine works |
| Thread (Dhokra) | works | the bake; `36c0227` was for judging only |
| Lamp | one work | the bake; 34 works of the present list, or the new list of works in its place |
| Crown | one work | the bake; the hall is being thought out anew, twelve works |
| The Fire, if it opens too | bake `e0fcbbe`, seen in a browser | the gong's shaft in its middle, a plain yellow drum today; its next bake; its works in `collection.json` |
| Closed doors | | the dark wall in the skin of the room one stands in; until it is here an unbuilt room shows the yellow plain wall, and nothing may be released |
| `public/rooms/index.json`, `scripts/deploy/works.json`, `src/metal/content/cases.json` | made by the workflow `rooms`, artifact `kept` | committed together, when the rooms of the release are chosen |
| Rooms that wait | `scripts/rooms/waiting.json` | taken out one by one after a look |

## The site

| Point | There | Missing |
|---|---|---|
| Checks, build, Postgres | green on GitHub for every push | |
| Apple graphics | packed panoramas go through a buffer; proven on a hosted Mac, up to the size of the sky | a real Mac, iPhone and iPad; the road of ASTC HDR |
| Phones | a walk round the Fire, counted: 123 MB until all of it is there, 162 MB more on 93 metres | a phone's pictures weigh two to three times those of a computer, which has a helper to unpack smaller ones; Silver takes 93 of the 162, although one walks in the Fire; a look on a real phone (this one was put on, on a hosted Mac) |
| Languages | English, Hindi, Bengali | the other twenty of the 22 scheduled languages, after the English stands |
| `/brand/landing/bell.svg` | a stand-in, drawn here | a true picture of the Bell |
| Opening page | works | the number of works it names must be that of the release |

## Stores and settings, by name

`scripts/deploy/settings.mjs` takes the values from `.env.local` to Parameter Store, GitHub and Vercel, and `--check` says what is missing where. Names only stand here.

| Where | Names |
|---|---|
| GitHub, variable | `SITE_URL` (https and the host, nothing behind it) |
| GitHub, secrets for `deploy` | `DIRECT_DATABASE_URL` `METAL_REMOTE_DB` `VERCEL_DEPLOY_HOOK_URL` `S3_PUBLIC_BASE_URL` |
| GitHub, secrets for `store` | `S3_BUCKET` `S3_PREFIX` (this museum's own folder; `settings.mjs` checks it) `S3_PUBLIC_BASE_URL` `AWS_REGION` `AWS_ACCESS_KEY_ID` `AWS_SECRET_ACCESS_KEY` |
| Vercel, the site | `DATABASE_URL` `METAL_REMOTE_DB` `S3_BUCKET` `S3_PREFIX` `S3_PUBLIC_BASE_URL` `METAL_REMOTE_MEDIA` `AWS_REGION` `AWS_ACCESS_KEY_ID` `AWS_SECRET_ACCESS_KEY` `MASTER_ADMIN_EMAILS` `GOOGLE_CLIENT_ID` `GOOGLE_CLIENT_SECRET` `NEXT_PUBLIC_SITE_URL` `CRON_SECRET` |
| Vercel, visitors together | `NEXT_PUBLIC_SUPABASE_URL` `NEXT_PUBLIC_SUPABASE_ANON_KEY` `LIVE_TOKEN_SECRET` |
| Vercel, Sutradhar | `SUTRADHAR_URL` `NEXT_PUBLIC_SUTRADHAR_ORIGIN` `SUTRADHAR_VALUES` `SUTRADHAR_PREVIEW_SECRET` |
| Vercel, only when the shop takes money | `STRIPE_…` `RAZORPAY_…` `PAYPAL_…` as listed in `settings.mjs` |

Not needed, with a sensible value when left out: `DATABASE_SSL` `DATABASE_CA_CERT` `DATABASE_POOL_MAX` `COOKIE_SECURE` `ALLOWED_ORIGINS` `DEEPZOOM_ORIGIN` `NEXT_PUBLIC_LIVE_ROOM`
`NEXT_PUBLIC_SENTRY_DSN` `ERROR_SAMPLE_RATE` `NEXT_PUBLIC_ERROR_SAMPLE_RATE`. `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` and `ELEVENLABS_API_KEY` are carried by `settings.mjs`, but no workflow reads them today.

On 26 December the repository holds no secret and no variable yet. Also to be set by hand:

- Vercel: root directory `museum`, a production deploy hook for `main`; building by itself is off in `vercel.json`.
- The bucket: `GET` and `HEAD` allowed from the site's address (CORS). The key for `store` needs to add files under `metal/` and nothing else.
- Google sign-in: the site's address and its way back in the list of allowed addresses.
- GitHub: the environment `production`.

## The order on the day

1. `rooms` and `look` are green, the pictures have been looked at, and what lies in `kept` is committed.
2. The branch goes to `main`.
3. `store`, by hand, with the number of the run of `rooms`. It refuses while works of the collection have no file, unless `incomplete` is ticked.
4. `deploy`, by hand. It stops before the database is touched if the store does not hold this release.
5. Every room is walked once on the live site.
