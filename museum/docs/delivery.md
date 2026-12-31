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
that way at its first question: it knows the store's address from the same `assets.json` (`src/metal/engine/direct.ts`) and asks there. What does not come from there is asked for at the site in the same breath: its own copy, or for rooms, skins and works the way `/through/…`, which the site fetches from the store and hands on. A file that is only slow is not asked for a second time while the store lives. One of which nothing comes at all is given up there after 45 seconds, but only if no other file has brought a byte from the store for as long; that holds for the films, the sounds and the skins' helpers as well. If a file fails there, or not a byte of any file has come for three seconds, the page asks the store for almost nothing (`HEAD complete.json`); only if that is not answered within eight seconds either, and no byte of any file has come meanwhile, does everything go by the site for five minutes, and then the store is asked again.

On a slow line (less than a megabyte in any second of the last ten) six files are on their way at once and the others wait their turn; two places are kept for what the visitor waits for. Whenever a place is free each file that waits is asked for its rank anew, so after a jump by map, gong or link the files of the new hall go before all that waited longer; those already on their way may finish (`src/metal/engine/line.ts`).

A new bake: enter its name and digest in the list, push to a branch `site/…`, wait for `rooms` and `look`, commit what lies in `kept`, and after it is on `main` start `store`.
The bucket has to allow `GET` and `HEAD` from the site's address (CORS); requests for a part of a file (`Range: bytes=…`) need no further header.

To build with rooms that lie in `public/` instead: `DELIVERY=inside npm run vercel-build`.

## The shapes packed, and the site's large files

The store sends files as they lie there. The shapes of the rooms therefore lie there a second time, packed with brotli (198 MB become 87), and beside them the large files of the site itself: clouds and storm, sounds, both films, the table of the market. Lights, skins and works do not get smaller by it and lie there once.

They lie under `metal/near/<release>/`. The release is a hash of their names, their contents and the way they are packed, so it changes only when one of these files changes. `scripts/deploy/near.mjs` packs, sends and compares them (`dry`, `send`, `there`); the workflow `store` started without the number of a run does only this, also from a branch `next/…`. It only ever adds. `complete.json` closes the release; until it is there the build on Vercel stops and the live site stays as it is. `NEAR=without` builds a site that does without it.

The CDN does not tell the page that a file is packed (`Content-Encoding` is not among the headers a page may read), so the page knows it from the address. A packed file cannot be taken up again in the middle: after a break it is asked for from its beginning.
