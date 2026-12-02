# Travel Journal management

Open [Travel Journal](http://localhost:5173/admin/journal) in the existing admin workspace. Search titles, slugs, excerpts and categories. Filter by status or category and sort by title or update time.

Editable draft fields are title, slug at creation, category, excerpt, article body and optional SEO title and description. The body is plain text, bounded at 40,000 characters. Preview preserves line breaks and renders markup literally. Existing cover references are read-only. Author names, tags and publication dates are not generated.

OWNER, ADMIN and EDITOR can create and edit drafts and view authenticated saved previews. Only OWNER can archive or restore. Restoration returns to draft. No endpoint publishes articles or assigns a publication timestamp. New drafts are excluded from public list, search and detail responses.

See the [API contract](API.md#phase-04e-content-management) and [admin guide](ADMIN_GUIDE.md) for testing.
