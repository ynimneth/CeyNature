# Experience management

Open [Experiences](http://localhost:5173/admin/experiences) in the existing admin workspace. Search titles, slugs, descriptions and categories. Filter by status or category and sort by title or update time.

Editable draft fields are title, slug at creation, category and short and full descriptions. Existing images are shown as read-only references. The Experience model has no destination association, duration, price or booking fields. The API rejects unknown fields.

OWNER, ADMIN and EDITOR can create and edit drafts and view saved previews. Only OWNER can archive an eligible draft or restore an archived record to draft. Published and archived records remain read-only. New drafts are excluded from public list, search and detail responses.

See the [API contract](API.md#phase-04e-content-management) and [admin guide](ADMIN_GUIDE.md) for testing.
