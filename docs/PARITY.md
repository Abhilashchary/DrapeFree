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
