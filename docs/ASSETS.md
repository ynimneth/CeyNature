# Asset provenance

Phase 04F keeps new uploads in private storage and retains the existing approved logo files and legacy references. See [Media storage](MEDIA_STORAGE.md).

No image, logo, icon, or other binary assets were supplied in the workspace for Phase 01. The frontend uses a text wordmark and Lucide icons, which are code dependencies. No external commercial asset or unverified brand claim was added.

## Phase 02 status

No approved photography was added. Public routes use accessible, clearly labeled colour placeholders with the replacement requirement embedded in their alternative text. The owner-provided logo is now integrated into the shared header and footer. Before launch, replace each placeholder with owner-provided or appropriately licensed Sri Lankan photography, record the source and licence here, and optimise the approved assets for responsive delivery.

External font requests were intentionally avoided. The CSS declares Playfair Display and Inter first, followed by local/system fallbacks.

## Owner-provided logo files

The following owner-provided logo files are present under `frontend/src/assets/brand/`:

- `ceynature-primary-logo.png`
- `ceynature-monochrome-logo.png`
- `ceynature-white-logo-dark-background.png`

They were preserved from the existing misspelled `frontend/src/assests/brand/` directory and moved without content changes. The monochrome logo is used in the light site header and the white logo is used in the dark site footer. The primary logo remains available for a future approved use; no substitute logo was invented.


## Phase 04G

Phase 04G matched all three original logo SHA-256 digests. The default development media directory was absent and the development MediaAsset table was empty. Recovery tests used generated synthetic raster content.
