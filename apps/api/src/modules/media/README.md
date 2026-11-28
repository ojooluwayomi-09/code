# media

**Purpose:** file uploads (profile photos, intro videos, portfolio files, school documents). Files go straight from the browser to storage; this module records them, checks them, and hands out URLs.

## Upload flow
1. `POST /media/uploads` `{ kind, mime, sizeBytes }` → `{ assetId, uploadUrl, headers }`. Type and size are checked against `MEDIA_RULES` in contracts.
2. The browser `PUT`s the file to `uploadUrl` with `headers`.
3. `POST /media/uploads/:assetId/complete` → checks the file arrived and isn't too big (presigned uploads can't enforce size), then marks it READY.
4. The owning feature attaches it, e.g. `PUT /teachers/me/photo { assetId }`, after calling `MediaFacade.requireUsable`.

## Public API (`index.ts`)
- `MediaFacade.requireUsable(assetId, ownerUserId, kind)`: throws unless it's the user's own completed upload of that kind
- `MediaFacade.resolve(ids)` → `Map<id, { url, mime, kind }>`. Public files get stable URLs; private files get 10-minute links.
- `MediaFacade.release(assetId)`: deletes a replaced or removed file

## Storage
`STORAGE_PORT` (`src/integrations/storage`): `local` (dev, `apps/api/.storage`, signed links served by the API; upload links point straight at the API, like R2 links, because the web app's `/api` forwarding only passes the first 10 MB of a body) or `r2` (Cloudflare R2, presigned URLs, see `sigv4.ts`). There are two buckets: public (photos, videos) and private (portfolio, documents).

## Owned tables
MediaAsset

## Privacy
- Photos are re-encoded in the browser before upload (strips EXIF/GPS, resizes).
- **Known gap:** video files keep their original metadata (which can include where they were recorded). Server-side stripping needs ffmpeg in the worker; do this before production launch.

## Not yet
A scheduled job to delete PENDING uploads that were never completed (worker, Phase 3).
