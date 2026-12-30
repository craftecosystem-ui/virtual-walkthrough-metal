# How rooms and works reach a visitor

| Step | Where | What it does |
|---|---|---|
| 1. The list | `scripts/deploy/sources.json` | The only place where a new bake or a new archive of works is entered: name, sha256 and, for a bake, its exposure in stops. `body-2.zip` and `thread-2.zip` are refused by name, and so is every archive that ends in `-draw`. |
| 2. Laid together | workflow `rooms` | Compares the list with the releases, packs every room on a machine of its own, gathers the works, prints what a visitor downloads. Needs no secret, sends nothing. |
| 3. Seen | workflow `look` | Builds the site on a Mac with a store on the same machine, opens it in Chrome and keeps pictures. |
| 4. Committed | artifact `kept` of step 2 | `index.json` → `public/rooms/`, `works.json` → `scripts/deploy/`, `cases.json` → `src/metal/content/`. |
| 5. Sent | workflow `store`, by hand, on `main` | Compares every file with what is committed, adds it under `metal/`, looks at each from outside, and writes the mark of the release last. |
| 6. Released | workflow `deploy`, by hand | Stops before the database is touched if the store does not hold the release of this commit. |

In the store:

- `metal/files/rooms/<room>/<name>.<hash>.<kind>` and `metal/files/skins/…`: every file under the hash of what is in it.
- `metal/works/<hash of the set>/<id>.glb`, with `.far`, `.full` and, where a work lies on a support, `.rest`.
- `metal/complete/<release>.txt`: written last.

Nothing in it is ever changed or deleted, so files are cached for a year, and a page that was opened before a release keeps its own rooms. `/rooms/index.json`
is the site's own and is asked for anew each time; it says which files belong to this version. `next.config.ts` leads every other name to the store. The museum does not take
that way at its first question: it knows the store's address from the same `assets.json` (`src/metal/engine/direct.ts`) and asks there. Only what does not come is asked for again by the site's own address.

A new bake: enter its name and digest in the list, push to a branch `site/…`, wait for `rooms` and `look`, commit what lies in `kept`, and after it is on `main` start `store`.
The bucket has to allow `GET` and `HEAD` from the site's address (CORS); requests for a part of a file (`Range: bytes=…`) need no further header.

To build with rooms that lie in `public/` instead: `DELIVERY=inside npm run vercel-build`.
