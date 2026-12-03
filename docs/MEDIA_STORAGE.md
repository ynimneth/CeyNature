# Private media storage

The default root is the ignored `.media-storage` directory. `MEDIA_STORAGE_DIR` can select an external private directory or a directory below the ignored root. Keep the root outside all served paths and writable only by the application identity. The adapter rejects symbolic links and junctions in its directory chain and checks file identity before serving it.

The upload route authenticates and validates Origin and CSRF before Multer can buffer an image. Streaming parser limits allow one JPEG, PNG or WebP file up to 10 MiB and four bounded metadata fields. At most two requests are processed per API process, with per-IP upload throttling. Sharp checks signatures, rejects animated or malformed input, limits images to 8192 pixels per side and 32 megapixels, applies orientation, and emits WebP display and thumbnail variants capped at 2400 and 400 pixels. Original uploads and EXIF or GPS data are not retained.

PostgreSQL serializes quota checks with an advisory lock. The default disk quota is 512 MiB. Derivative files use exclusive server-generated names. On database failure, compensating cleanup removes uncommitted files where it can confirm the transaction outcome. The OWNER-only reconciliation check reports missing, untracked and unsafe entry counts. It does not remove files.

New assets are private. Legacy public asset behavior remains intact. Durable production storage, OS permissions, backups and restore, monitoring, and public media delivery remain deployment decisions.


## Phase 04G

See the [Phase 04G recovery runbook](BACKUP_AND_RECOVERY.md) for the coordinated database and derivative backup procedure and measured isolated recovery results.
