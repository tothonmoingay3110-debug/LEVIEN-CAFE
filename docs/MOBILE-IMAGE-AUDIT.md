# Live mobile image audit

Target: https://leviencafe.com after deployment `cmxzjx5cilkw80i5f8hw0pcep` (commit `3e3c6fe`).

Tested with system Chrome through Playwright viewport emulation:

| Viewport | Product cards checked | Product image issues | Homepage overflow | Hero slides checked |
| --- | ---: | ---: | --- | ---: |
| 320 x 740 | 132 | 0 | none | 3 |
| 375 x 812 | 132 | 0 | none | 3 |
| 390 x 844 | 132 | 0 | none | 3 |
| 430 x 932 | 132 | 0 | none | 3 |
| 844 x 390 landscape | 132 | 0 | none | 3 |

- Each native product image was decoded; transparent drink SVG images were decoded through their referenced media URL. Image-container horizontal centering, `contain` for raster products, and page overflow were checked. All passed.
- Every current hero slide was selected at each viewport. Uploaded images decoded successfully and used `contain`; the combo slide intentionally uses the designed brand illustration, not a missing raster image. Portrait phones selected the dedicated franchise mobile asset; landscape selected the desktop asset. The franchise banner screenshot was visually inspected with all headings, cup and sandwich visible.
- Found and fixed category text min-content overflow on the 320px homepage: document width was 334px before the fix and 320px afterward. A shrinkable wrapping text child resolves it without hiding content.
- No browser page errors occurred. Analytics POSTs were intercepted to avoid test-traffic pollution.
- Online ordering remains false; the order endpoint still rejects requests with HTTP 503. No order was created.

Artifacts and the complete per-card/slide report are in the private local folder `D:/codexdata/levien-migration-checks/mobile-image-audit/`. Runner: `audit-all-mobile-images.cjs` in the desktop task workspace. These checks cover viewport-emulated Chrome, not a claim of physical-device Safari testing or every possible browser/device.
