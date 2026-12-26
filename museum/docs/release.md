# The first release: what has to be there

What opens is decided by `openOf` in `src/metal/world/plan.ts`: the way over the chain, the round hall with its eight bells, the lamps and the crown.
The Fire opens with one word in `drawn.json`, `finished: ["fire"]`. A room counts only when its bake is entered in `scripts/deploy/sources.json`;
a room named in `scripts/rooms/waiting.json` is packed but not shown until somebody has looked at it and takes it out of that list.

State of 27 December 2026, shortly after midnight.

**The longest way:** the collection names 403 works, and by the last whole packing (`67b0a85f`) 178 of them had no file that may be served: Field 41, Lamp 35, Body 32, Sky 24, Crown 12, Voice 9, Market 7, Silver 6, House 4, Lip 3, Bronze 2, Brass, Thread and Iron 1 each.
The saxophone `si-c7c58` was there under a longer name and is taken in now (`names` in `sources.json`). All others lie in archives for drawing, which are proven by `scripts/look/proof.json`. An archive for drawing never goes into the museum: after its proof its maker puts the work up in one that may, and that one is entered in `scripts/deploy/sources.json`.

## Rooms and works

| Point | There | Missing |
|---|---|---|
| The outside: sky, great Bell, chain | bake `2` | a look; its mirror panoramas still show the old rooms; the sky with hills |
| Crossings between the bells | bake `2` | a look |
| Copper | bake `6ee3cbb`; the one before it was seen in a browser | a look; its shadow maps, which the engine cannot read yet |
| Brass | bake `aa2724c` | a look at it in a browser |
| Iron | bake `2007665`, twelve works | a look; the proof of the anchor `6acb87f8` in its middle; its weight when one stands close, 89 MB in the bake before, over the 60 MB we aim at |
| House, a later floor | bake `6e36c45` | a look; its works and labels; `1817e17` is refused, its lamps make the works white |
| Voice | bake `8fb80bb`, takes the place of the accepted `4c7f8e3`, with the lamps and places its maker listed after the bake; no longer waits | packed, its line in the index committed together with `finished: ["voice"]` in drawn.json |
| Silver | bake `d561fb5`, ten works; its eleventh shelf is empty | a look; the bottle `8181fe0d` for the shelf |
| Sky | bake `7b4d315` with the lamps its maker reckoned afterwards | a look at the strength of 40 lamps no picture was drawn with; its acceptance |
| Gold | bake `9a7034b` | packed with the outside around it, a look; its next bake `gold-i` is being made |
| Bidri | bake `abd9947`, eleven works on eleven places | a look; the proof of `31768f77` and `d4317629` |
| Body | bake `df96af4`, 24 works at the places its maker gives | a look: pale patches in the ceiling and strips at the foot of the wall, seen in the drawing |
| Bronze | bake `017c8ee`, thirteen works | a look: the cloth from far away, the arcs on the floor; the proof of the owl `ca77ae13` |
| Thread (Dhokra) | bake `7bdfe11`, its check left open with its reasons | a look |
| Lamp | bake `a85d468`; it names its 530 lamps itself, a place for each of its 37 stands | the proof of `9f109d60` and `98a093f6` on one column in the south hall, which is taken out until then (`without` in `scripts/rooms/added.json`); both halls look dark while the shaft behind their doors is not built |
| Crown | bake `460a50e` with its light picture sewn (`crown-460a50e-sewn`), accepted; twelve works on twelve places, each turned to the walk | packed, a look; the proof of its twelve files; `fc83df98` (place 3) is out until its museum has answered |
| The Fire, if it opens too | bake `974944d`; an earlier one was seen in a browser | a look with the gong's shaft hidden (patch 0022); one more bake with small mends at the tapping hole and the stream; its works in `collection.json` |
| Closed doors | a shut door in the metal of the room one stands in, which tells its name; no door in the open air before a bell without a bake | a look |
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

Done on 26 December 2026:

- Vercel: project `great-bell`, https://great-bell.vercel.app, root directory `museum`, Node 26, a deploy hook for `main`; building by itself is off. Previews are off too, and `museum/vercel.json` keeps every push from building (`deploymentEnabled: false`); the owner had a mail for each push. Both stay as they are at the release: only the deploy hook builds.
- Parameter Store, the secrets on GitHub, the variable `SITE_URL`, the environment `production` (only `main`).
- The bucket allows the site's address (CORS).
- `SUTRADHAR_URL` `NEXT_PUBLIC_SUTRADHAR_ORIGIN` `SUTRADHAR_VALUES` `SUTRADHAR_PREVIEW_SECRET`: Parameter Store and Vercel.

Still open:

- `ELEVENLABS_API_KEY` has no value and needs none: no workflow reads it.
- Google sign-in: only the owner can add the site's address. As long as `GOOGLE_CLIENT_ID` is set on Vercel and the address is not allowed, the button stands there and Google's own window shows an error.
  Without `GOOGLE_CLIENT_ID` on Vercel there is no button, and one signs in with email and password. It should be left out there until the address is allowed.
- The key for `store` is the one all museums share. `scripts/deploy/pieces.mjs` therefore refuses by itself every command that is not a copy of new files to a place under `metal/`, and stops if `S3_PREFIX` is not this museum's.

## The order on the day

1. `rooms` and `look` are green, the pictures have been looked at, and what lies in `kept` is committed.
2. The branch goes to `main`.
3. `store`, by hand, with the number of the run of `rooms`. It refuses while works of the collection have no file, unless `incomplete` is ticked.
4. `deploy`, by hand. It stops before the database is touched if the store does not hold this release.
5. `curl -sI https://great-bell.vercel.app/sutradhar` must not answer 308: that would mean the site was built without `SUTRADHAR_URL`.
6. Every room is walked once on the live site.

## New bakes of the Market and the Field

Both are built on a changed plan: nearly all of their stands move. Take `room.json`, `plan.json` and `works.json` of such a bake together, in one commit. Then take the room out of `unbuilt` in `scripts/rooms/added.json`, and leave the files in `scripts/rooms/stands/` alone: they are named after the bake they belong to.
