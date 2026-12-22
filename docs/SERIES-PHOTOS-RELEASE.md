# Series photo albums

Private curated photo collection, available from the Photos item in the series navigation and Photos links on yearly cards and personal historical recaps. All photos combines general series photos and annual albums; the year selector opens a specific year. Empty albums contain no sample images.

Responsive two/three-column thumbnails, lazy-loaded images, modal full-image viewer, previous/next controls, keyboard arrows and mobile swipe navigation. Photos preserve their full aspect ratio in the viewer. Images are loaded in pages of sixty; More photos appends a page. Caption and year accompany images when available.

## Privacy and storage

`bourbon_series_photos` has RLS enabled, no public/authenticated access, and service-only CRUD permissions. The private `bourbon-series-photos` bucket allows JPEG, PNG and WebP up to 10 MB per file. The existing series authorization check runs before the photos operation. One-hour signed image links are created only for that authorized series and validated storage paths. Members cannot upload or modify photos through this release.

Metadata: id, series_id, optional year (null for general series photos), storage_path, caption, sort_order and created_at. Series deletion cascades metadata; storage objects must be removed separately during archive cleanup. No photos are uploaded by this release.

## Future photo batches supplied in chat

Confirm the intended series/year, prepare web-sized JPEG/WebP images, upload to the private bucket under `<series uuid>/<year or general>/<unique filename>`, then insert metadata with that same series UUID, year, caption and desired sort order. Verify every image before adding its published metadata. Preserve originals separately if desired; the gallery serves the web copy. No email/login profiles are changed by a photo import. Do not use public URLs or put images into the site's public directory. Photos links use `/events?series=<id>&photos=<year>#series-photos`.

## Verification

357 tests passed, including private series access, unrelated-user denial before signing, empty albums, year validation, page windows, cross-series path rejection, private bucket/table permissions and metadata cascade. Both TypeScript checks and production build verified separately. No real photos or email deliveries used; no phone/browser visual inspection performed.
