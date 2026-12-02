# Destination management

Open [Destinations](http://localhost:5173/admin/destinations) in the existing admin workspace. Search names, slugs, descriptions and regions. Filter by region or status and sort by name or update time. Lists are paginated.

Draft fields include name, slug at creation, region, short and full descriptions, travel season and up to 40 attractions. Enter attractions one per line. Existing image references are read-only. The list and detail show itinerary reference counts. Preview uses saved data and requires an admin session.

All admin roles can create and edit drafts. Only OWNER can archive a draft or restore an archived record to draft. Archive returns a conflict while any itinerary day references the destination. Itinerary saves and archive coordinate with PostgreSQL row locks. Existing links and prior archived associations are preserved. Public tour responses and destination searches omit private destination details.

See the [API contract](API.md#phase-04e-content-management) and [admin guide](ADMIN_GUIDE.md) for testing.
