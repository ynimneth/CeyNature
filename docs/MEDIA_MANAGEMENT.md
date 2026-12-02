# Media management

Open [Media library](http://localhost:5173/admin/media). OWNER, ADMIN and EDITOR can search, filter by status or format, upload images, edit metadata and select an active cover on an editable tour, destination, experience or journal draft. The picker provides protected thumbnails, search and pagination. Clearing a managed cover leaves the legacy image fields intact.

Only OWNER can archive or restore. Archiving is blocked while any content record references the image. Attach and archive lock the same media row. Archived files remain available through authenticated preview and are excluded from active picker choices.

The API is under `/api/v1/admin/media`. GET lists or reads metadata, authenticated GET `/:id/image?variant=thumb` delivers a derivative, POST uploads one image, PATCH changes metadata, and owner-only POST `/:id/archive` and `/:id/restore` change lifecycle state. PATCH `/attachments/:kind/:id` assigns or clears a managed cover. All writes require Origin and session CSRF. Versioned updates use the last observed updatedAt. All responses use private, no-store.
