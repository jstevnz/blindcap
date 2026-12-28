# HEIC photo uploads

Phone photo uploads try native browser decoding first, then lazily load heic-to 1.6.7's CSP-compatible decoder for HEIC/HEIF. The decoder runs in a local background worker. No original photo or GPS metadata is sent to an external conversion service.

Camera timestamps are read from the original file before conversion. Existing event-year review, chronological sorting, private storage, maximum 1600px WebP images and 400px WebP thumbnails are unchanged. The existing queue processes one photo at a time to limit phone memory use.

Only worker-src self/blob was added to the content policy; unsafe-eval is not enabled. The fallback downloads only when a HEIC file cannot be decoded natively. Unreadable files receive a specific retry/JPEG-export message.

Validation: native bypass, HEIC name/MIME/file-brand detection, fallback and corrupt-file errors; an actual HEIC fixture decoded using the production decoder in an isolated worker with native HEIC disabled; existing image resizing, metadata, upload permissions and gallery tests; complete application tests and TypeScript checks; hosted build. No personal photos uploaded and no real emails sent. Physical iPhone/Android browser testing was not performed.

Dependency: heic-to 1.6.7, unmodified, LGPL-3.0. Source and build instructions: https://github.com/hoppergee/heic-to and https://www.npmjs.com/package/heic-to/v/1.6.7 . License served at /licenses/heic-to-LICENSE.txt. The package embeds libheif and libde265; upstream distribution/source includes their notices. The small synthetic HEIC test fixture comes from libheif tests/data/conformance_window_padding.heic (LGPL-3.0), stored as base64 for repository publication.
