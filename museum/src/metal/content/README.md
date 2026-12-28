# Museum content

What stands where, what the labels say, the film and the opening hour. Curators change it in the studio (`/admin#/stone`);
visitors get the last published release, or the museum this build came with when no server answers.

## For the gallery

```ts
import { loadStoneContent } from '../content/load'

loadStoneContent(o?: {
  exhibition?: string    // slug; the default exhibition when left out
  preview?: boolean      // the unpublished draft; ignored unless the visitor is a signed-in curator
  timeoutMs?: number     // 4000
  signal?: AbortSignal
  fetch?: typeof fetch
}): Promise<StoneContent>
```

It never throws. A missing server, an error, a slow answer or a malformed one gives the bundled museum (`source: 'bundled'`).

```ts
interface StoneContent {
  release: number                             // 0 = bundled
  source: 'bundled' | 'published' | 'draft'
  publishedAt: string | null
  pieces: StonePiece[]                        // ready to show: no held or hidden pieces
  film: FilmStop[]                            // same shape as the renderer's KEYS
  opening: 'day' | 'gold' | 'night' | 'local'
  texts: StoneTexts | null
}
```

- `opening` is read and kept, but it does not choose the hour of a visit: every visit begins in the evening (`opensAt` in `sky/sun.ts`). Only a link that names an hour begins at that hour; day, night and the visitor's own clock are a choice in the settings.
- `applyFilm(KEYS, content.film)` (`preview.ts`) hands the film to the renderer.
- `connectStudio({ onContent, onShow, onFilm })` (`preview.ts`) lets the studio frame the gallery and send unsaved edits. Send
  `{ stone: 'ready' }` once the museum can be drawn. Messages count only from the same origin and the framing window.

## Rules

`check.ts` holds them and the server applies them on every save and publish; the studio shows the same ones while typing.

| Rule | Effect |
| --- | --- |
| Two pieces in one place, too tall, into a wall, pillar or neighbour, a room or piece nobody can reach (`fit.ts`) | blocks publishing |
| No model, licence or credit; CC BY or public domain without a link; model over 60 MB | blocks publishing |
| Ivory, tusk, bone, horn, antler, coral | blocks publishing |
| `held` | leaves the public museum as soon as it is saved, and no older release brings it back. An admin lifts it with a material, a confirmation and a reason |
| Wider than its stand, over 20 MB, unconfirmed facts | a note, no block |

Licences are `LICENSES` in `types.ts` and `Piece['license']` in `../world/collection.ts`; add to both.
Uploaded models must be in this site's media library. The server measures them from the file; sizes sent by a browser are ignored.

## Drafts and releases (`src/server/stone.ts`)

Sculptures are `content_items` in `objects` with `kind: 'stone-piece'`, so history, trash and conflict checks come with them.
Film and opening hour are rows in `stone-settings`. Publishing writes the whole museum to `stone-releases` and moves the pointer
`stone-state/live`; the last 60 are kept. Going back makes a new release from the old one. No schema change is needed.

## When the bundled collection changes

After exporting models to `public/pieces`, run `node src/metal/content/measure.mjs` and commit `dims.json`. A piece without a
measured model is left out of the museum. Studios that are already running
offer new pieces under "This build brings…"; nothing a curator changed or deleted is touched.

## Data

Local SQLite and disk by default. `src/server/isolation.ts` refuses `USE_REMOTE`, refuses `DATABASE_URL` without
`METAL_REMOTE_DB` naming that same database (`user@host/name`), and refuses `S3_BUCKET` without `METAL_REMOTE_MEDIA` naming that bucket and an `S3_PREFIX` under `metal/`, so this
app cannot reach the other museums' data by a copied `.env`.
