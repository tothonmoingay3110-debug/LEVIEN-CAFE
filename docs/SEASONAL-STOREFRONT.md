# Seasonal storefront refinement

## Brief and boundaries

Replace the separate greeting banner with seasonal dressing integrated into
the existing LEVIEN storefront. Preserve every menu item, product image,
photo colour, promotion, price, backend API, theme ID, and ordering setting.
The existing Web Content selector still chooses the theme. Original removes
all seasonal decoration. Online ordering stays Closed.

Latest owner direction supersedes the earlier themed palettes/stages: holidays
must add ornaments only. Original page colours, photo backgrounds, text,
prices, navigation, footer, borders and campaign artwork are invariant across
all selections. No holiday backdrop may be composited behind a product.

## Visual references

- [Starbucks holiday design story](https://about.starbucks.com/stories/2025/its-holiday-cup-season-see-starbucks-new-festive-designs/): a repeated seasonal vocabulary across physical/digital touchpoints, not an extra message panel.
- [Rifle Paper Co holiday collection](https://riflepaperco.com/collections/holiday): coherent illustrative families and warm print/paper treatments.

Reference principles only; no third-party artwork, logos, fonts or code were
copied. Spot illustrations in `SeasonalAccent.tsx` are original authored
vectors. Previously generated holiday backgrounds remain archived assets but
are not used behind products, on card mounts, or on page surfaces.

## Implementation

- Removed `HolidayShowcase` and its conflicting legacy style stack.
- `app/seasonal.css` owns decorative ornaments only. Artwork palette variables
  are scoped to the ornaments/SVG definitions, never to html or page surfaces.
- Original storefront styling applies to every theme. No themed page colour,
  texture, price colour, border colour, photo mount, or hero backdrop remains.
- Existing hero promotions retain their exact content and image sources.
  Full-image advertisements are not overlaid with decorative content.
- One shared SVG symbol definition is rendered per selected theme. Menu cards
  reference it with `use`, rather than duplicating an illustration's paths for
  all 132 products. Ornaments are decorative, non-interactive and hidden from
  assistive technology.
- Product ornaments sit below the photo in a protected corner of the body,
  never on top of the product image. They hide when a promotion/add control
  needs that space. Header/footer ornaments sit at the outer edges.
- Mobile retains compact card bodies and a visible search control. The old
  tablet hero aspect-ratio/min-height interaction is fixed without hiding
  overflow or cropping the product image.
- Original storefront styling is preserved, apart from that tablet repair.
  Admin layout and all database-backed behaviour remain unchanged.
- The existing promotion carousel now has a pause/resume control, pauses on
  hover/keyboard focus, and stops automatic rotation for reduced motion.

## Checks

`node scripts/check-seasonal-browser.cjs` uses live public menu data in an
isolated browser fixture. Theme changes are response overrides only, never
database writes. It checks Original plus all seven U.S. holiday themes on the
home/menu pages, at 320, 390, 768 and 1440 pixels. Checks include layout,
images, unchanged photo fit/filter, no standalone holiday banner, decorative
semantics, search, compact mobile cards, and hidden ordering buttons.
It also compares computed foreground/background/border colours and background
images against Original for every theme, checks for absent hero composites,
and rejects ornaments placed inside product photo containers.

The 64 home/menu/size/theme cases passed, plus 16 checks at the 430px two-column
mobile layout. Separate browser checks verified
slideshow pause/resume and disabled auto-rotation with reduced motion.
Additional production-build checks cover 667 and 700px: the hero's image
bounds must stay inside the slide, including when there is no horizontal
overflow. The old aspect ratio clipped the hero at these widths; the tablet
aspect-ratio reset and compact card-body rules now cover the full breakpoint.
Screenshots and JSON reports are saved outside Git at
`D:/codexdata/levien-migration-checks/seasonal-refresh`.

Run production build, TypeScript, existing backend tests, dependency audit,
and `node scripts/check-ordering-closed.mjs` before/after release as applicable.

Ornaments-only revision: 64 colour-invariance/layout cases passed, followed
by 32 final production-build cases for all eight selections. An independent
browser comparison against the pre-change production Original theme matched
the home/menu foregrounds, backgrounds and borders exactly. Hero image and
halo transforms are centered, and seasonal photo composites are absent.
