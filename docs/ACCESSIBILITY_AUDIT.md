# Administrative accessibility and responsive review

The secondary action border changed from 25% to 70% forest over white. Calculations used the WCAG relative-luminance formula with the repository's color values.

| Shared secondary action | Original border | Updated border | Forest label |
|---|---:|---:|---:|
| Default | 1.60:1 | 4.87:1 | 12.04:1 |
| Hover | 1.47:1 | 4.46:1 | 11.02:1 |
| Active | 1.34:1 | 4.07:1 | 10.06:1 |

The dashboard now uses the same action styling, including its focus outline and disabled styles. The production build includes Tailwind output for the revised control. In Edge, the public home and admin login pages and the OWNER dashboard, tours and media screens fit at 320, 360, 390, 768, 1024 and 1440 px. At 390 and 1440 px, the three-role run also covered the tour creation form, content lists, media upload, password change and the applicable access state for users and audit logs. No tested page reported horizontal page overflow. At 390 px, Escape dismissed the admin drawer and returned focus to its trigger for all three roles.

The focused continuation below extends this initial smoke coverage.

## Focused continuation

Edge verified native labels and one main heading in the user creation, activation, upload and populated itinerary views sampled in the mutation workflow. The inspected inputs included the image file picker. Invalid activation produced an alert and itinerary saves produced a status message. The two-day itinerary remained editable after reordering. The cover picker kept focus within the open dialog during eight Tab presses. Escape closed it and returned focus to its opener. The uploaded and selected cover rendered in the isolated browser flow.

The inspected Create, Save, Upload, Select, Archive and Restore controls had a white default background, forest text and a measured height of 44 CSS px. Archive and Restore used the 70% forest border. Create, Save, Upload and Select used full forest. The checks were based on rendered styles and DOM inspection, alongside the earlier calculations and six-width smoke evidence. There was no screen-reader session. [WCAG 2.2 reference](https://www.w3.org/TR/WCAG22/)

| Width | Populated admin views sampled |
|---:|---|
| 320, 1440 | Dashboard, Tours, populated itinerary editor, Destinations, Experiences, Journal, Media Library, Users, Audit Logs, password management |
| 360, 390, 768, 1024 | Dashboard and Media Library |

The 28 responsive checks reported no horizontal overflow, missing native or ARIA control labels, or missing image alt attributes among inspected elements. At 390 px, actual Tab events moved through Email, Password, Show password and Sign in in that order. On the tours list, pointer hover and active states computed as 5% and 10% forest over the surface. The forced keyboard focus-visible state produced a solid 3 px forest outline. Disabled Previous used dark stone text on a pale stone background and stayed 44 px high. Cancel matched the full-forest outlined style. Reduced-motion emulation reported a computed transition duration of 0.01 ms. The list views inspected use list semantics. These are representative checks. Exhaustive keyboard traversal and assistive-technology behavior remain for manual review.
