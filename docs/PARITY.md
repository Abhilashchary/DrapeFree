# Public feature comparison

Research snapshot, 16 December 2026. Sources are the public [AnyWear product page](https://anywear.live/), [fitting room](https://anywear.live/try-on), [pricing](https://anywear.live/pricing) and [virtual try-on overview](https://anywear.live/virtual-try-on). These are advertised workflows. We did not sign in, purchase time, test output quality, inspect private traffic or reuse assets. The marketing page describes an extension while also marking it "coming soon". Its release status and actual performance are unverified.

| Advertised workflow | Independent DrapeFree design | Acceptance check |
| --- | --- | --- |
| Free camera preview, garment uploads and samples without sign-in | Browser camera, local files and original sample drawings | Select a garment with camera denied |
| Live AI follows motion, including arm raises and turns | Pose landmarks drive a 2D clothing mesh. No generative video or simulation of fabric | Measure inference, drawing and dropout separately |
| Switch garments and cameras mid-session, landscape support | Change texture or reopen stream with new facing mode. Responsive stage | Stop prior tracks and verify new frames |
| Photos, camera roll, screenshots, paste, drag and links including product pages and HEIC | Local JPEG, WebP and PNG. No scraping, general URL fetch or HEIC decoder | Accept valid files and reject disguised, excessive and broken files |
| Floating Chrome/Edge view and extension with in-page buttons, right click, drag, collapsed capsule and short clips | Optional context menu import and local recording. No site-wide buttons or capsule | Test import consent and supported capture formats |
| Time shared across accounts, extension and devices | Local browser storage and portable wardrobe files | Restore after clearing storage, reject invalid backups |
| Full retail integrations, teams and billing | Outside scope | No checkout, usage quota, account or application watermark |
| Realistic still generation, wardrobe planner, stylist, offline use and Indian garment support | Additional project goals. No equivalent assumed from these pages | Document results and limitations separately |

## Pricing context

The pricing page describes metered live use, a sign-in to start, balances by the second and reservations of up to four minutes. The preview and adding clothing are free. At review, one-time Flash packs of 1, 3, 8 and 18 were listed at US$1.99, $3.99, $7.99 and $14.99 with 12-month validity. Monthly Plus ($19.99), Pro ($49.99) and Business ($499) advertised 5, 14 and 150 Ultra units or 60, 168 and 1,800 Flash units respectively. Business advertised three simultaneous users. Plans described one month of carryover. Prices and availability can change. These are product claims, not benchmark data.

DrapeFree removes metering by doing the work on the user's device. CPU time, battery, storage and initial data transfer still have real costs. The main trade-off is visual fidelity. An aligned cutout cannot replace clothes, predict size or reconstruct hidden details. No exact parity claim.

## Release evidence

The free and premium descriptions above define the comparison. There is no evidence here about the reference service's unpublished architecture or the quality a paying user would observe. This table records what was built independently and how to check it.

| Capability | State in 0.1.0 | Check or remaining gap |
| --- | --- | --- |
| Unlimited preview and clothing swaps | Available | 9 starter SVGs and local upload. Switching pieces changes canvas pixels without sign-in. |
| Camera, facing mode and capture | Available on supported browsers | Synthetic streams exercise front to back requests, recording and release. Physical lens selection, rotation and camera roll still need device tests. |
| Live body alignment | Partial | Offline Chromium returns 33 landmarks and follows a translated fixture. The source garment underneath can remain visible. Manual fallback if browser graphics or detection fails. |
| Tracking while raising an arm or turning | Experimental | Smoothed landmarks, limited prediction and rotating sleeves on selected samples. Forearm compositing is approximate. Back views, fully articulated garments and generative video are missing. |
| Product extraction | Partial | Color-based connected background removal, manual Erase and Restore brushes and transparent PNG support. No semantic garment segmentation. Complex backgrounds require manual correction. |
| Product links, in-store widgets and browser capsule | Partial | Right-click importer for permitted HTTPS image responses. No retail HTML ingestion, HEIC decoder, automatic page decoration or floating store overlay. |
| Saved photos and video | Available with constraints | Canvas PNG and silent clips. Browser format varies. The app does not add marks or remove existing marks. |
| Cross-device use | Manual transfer | Export and restore versioned JSON. No account sync, history of private model photos, subscription balance or team dashboard. |
| Generative still | Separate experimental installation | One pinned flat-lay model with CPU inference and comparison. See [benchmarks](BENCHMARKS.md). No verified equivalence in identity, detailing or speed. |
| Local closet and planning | Available | Manual collection labels, search, favorites, dated outfits, side-by-side comparison and local color, style and season rules. No learned preference model. |
| Regional clothing | Partial | [Garment notes](GARMENTS.md) distinguish tested names and starter patterns from real-world wear. Saree and dupatta drape is unsupported. |
| Offline installation | Available after caching | Three browser engines can reload and fit a saved garment with the local server stopped. A fresh install and an extension image fetch still need connectivity. |

Acceptance for core fitting requires a usable manual garment when camera or tracking fails, a successful offline reload, visible changes to a selected layer and local persistence or an actionable backup warning. The real detector test requires 33 points on all 15 fixture frames and positive shoulder travel above 0.02 normalized units. That is a smoke test, not an accuracy target for arbitrary people. [Test details](TESTING.md) describe how to reproduce these checks.
