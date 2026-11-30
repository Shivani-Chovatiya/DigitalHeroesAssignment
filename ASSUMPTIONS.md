# Assumptions and decisions

The PRD says: where it is silent, make a reasonable decision and document it. This file lists every such decision, grouped by area, with the reason.

## Stack and hosting

- **MERN instead of Next.js and Supabase.** The PRD allows equivalents if justified. MongoDB suits the flexible, parameter-driven product and design documents. React with Vite keeps the client and API independent, so the API can run on a long-lived server, which print-file generation needs.
- **API on Render, frontend on Vercel.** File generation and CSV merge are long-running and CPU-heavy, which does not suit serverless functions.
- **Files in MongoDB GridFS** behind `services/storage.js`. It needs no extra account and survives redeploys. Swapping to S3 or Cloudinary means changing that one file.
- **Free-tier limits.** The API sleeps when idle, so the first request can be slow. CSV merge is capped at 300 rows per run so a request stays within typical timeouts. A background job queue is the scale-up path.

## Users and access

- Three roles: visitor (no account), customer, administrator. Public signup always creates a customer. Admin accounts are seeded or promoted by another admin.
- JWT with a 7-day expiry, stored in `localStorage`. Roles are checked on the server for every protected route.
- Admins cannot change or disable their own account, so at least one admin always exists.
- Accounts are disabled rather than deleted, to keep order history intact. Disabled users are blocked at login and on every request.
- Email is the account identifier and cannot be changed. Password change is a documented extension.
- **PRD ambiguity.** §9 says customers can access their order files, while §10 says customers never see production files. Decision: customers see proofs and invoices, and only admins reach print-ready files.
- "Score / configuration of saved designs" (§10) is read as "store". The dashboard lists saved designs with size, material and quantity.

## Catalogue and pricing

- One flexible product per division. Size, material, orientation and quantity are configured, not pre-listed.
- Price per unit = (base price + area in cm² × rate per cm²) × material multiplier.
- The highest volume tier reached applies to the whole subtotal (for example 10% at 100 units, 20% at 500).
- **Currency is INR and tax is GST at 18%** (configurable). The PRD says VAT. For an Indian business the equivalent is GST. Displayed totals are GST-inclusive, and the breakdown is shown at checkout and on the invoice.
- All money is calculated and stored as integer paise, to avoid floating-point errors.
- Prices are recalculated on the server at checkout. The client never sends an amount. Stripe's charged amount is compared with the calculated total before an order is marked paid.
- Minimum order value is ₹50 (Stripe's minimum for INR).
- Price changes never alter existing orders, because each order stores a pricing snapshot.
- Admins can edit prices, quantity limits, discount tiers, material multipliers and visibility. Size ranges and print settings change through the seed.

## Checkout and payment

- **Stripe in test mode** (the PRD names Stripe). Stripe India onboarding is invite-only, so a test-mode sandbox account is used. No real payments are taken. The payment code sits in `services/payment.js`, so another gateway (for example Razorpay) could be added without touching the controllers.
- An order is created as a `quote` when checkout starts and becomes `order` only after Stripe confirms payment. Abandoned checkouts are kept but hidden from the customer.
- Payment is confirmed by a signed webhook, with a server-side lookup on the success page as a fallback. Both use one idempotent function, so an order is never paid or proofed twice.
- Invoices are generated on demand as PDFs from the stored order. They use "Rs." because standard PDF fonts cannot print the rupee symbol. They carry no GSTIN or HSN details, which is a documented extension for tax-invoice compliance.
- Accounting: order records are stored in an accounting-friendly shape, and a **Xero-ready CSV export** is provided (one line per order item, ex-GST unit price, discount %, account code and tax type). The full Xero API integration is a documented extension (PRD §14). Account code and tax type are configurable and should be matched to the real chart of accounts before importing.
- Exported text cells that start with `=`, `+`, `-` or `@` are prefixed with an apostrophe to prevent spreadsheet formula injection.

## Designer

- The safe zone is 3 mm inside the trim line. Text size is limited to 2 to 150 mm and text shrinks to fit the safe width.
- Objects cannot leave the printable area (trim plus bleed) while moving, scaling, rotating or being edited.
- Designs are saved as Fabric JSON plus `pxPerMm`, so the server can render them at the product's DPI. Saved designs are immutable, and edits create new designs.
- Logos in the designer are embedded as base64 (3 MB limit).
- The designer is available to logged-in customers, so each design belongs to an account.
- "Manage templates" (§3) is covered by `{{placeholders}}` with per-placeholder fitting rules. A reusable template library is a documented extension.

## Uploaded artwork

- Accepted formats: PDF, SVG, AI and PNG. Limits: 25 MB (SVG 5 MB), PNG up to 30 megapixels, page 1 only for PDF and AI, 20 unfinished uploads per customer, two conversions at a time, 40-second timeout.
- File type is decided by the file's contents, not its extension. A `.ai` file is accepted only if it is PDF-compatible, which is the default in modern Illustrator.
- SVGs containing scripts, event handlers, entities, embedded objects or external references are rejected, not cleaned.
- PDF, AI and SVG are rendered server-side to a PNG at the product's DPI. That exact image is what the customer previews and approves and what the print files contain. The customer's original file is kept and delivered to production as `..._original.*`.
- Placement is **Fit** or **Fill**, over the full trim-plus-bleed area. No bleed is invented.
- Raster images are blocked below 72 DPI at print size and warned below min(product DPI, 150).
- Unfinished uploads are deleted after 24 hours.

## Proofs and approval

- Proof v1 is created automatically after payment from the customer's saved design. The artwork stage is entered only if the customer requests changes.
- Revisions may change artwork only, never the size, material or quantity that was paid for.
- Approval needs an explicit confirmation and records the user, version and time. It is atomic, so double-clicks cannot approve twice. Only the latest version can be approved.
- `printUnlocked` is set only by customer approval. Admins cannot move an order to _production_ or _completed_, or download print files, without it. The gate is enforced on the server.
- A **reorder** reuses the earlier approval only when the artwork is identical to the approved design. The carry-over is logged on the new proof (`carriedFrom`, original approver, date). Reorders are priced at current prices.
- Designs that belong to a paid order, a proof, or a still-payable checkout (about 25 hours) cannot be deleted.

## Print files and CSV merge

- Server-side output follows the PRD: one PDF and one PNG per order at the product's DPI. The PDF page equals trim size plus bleed, with TrimBox and BleedBox set.
- **Raster, not vector.** Artwork is embedded as a high-resolution image. True vector PDF output is a documented upgrade. Very large products are capped at 36 megapixels, and the effective DPI is recorded in the file metadata.
- **RGB only.** CMYK, spot colours, ICC profiles and PDF/X conformance are not handled.
- The server renderer approximates the browser's text layout, so output was visually checked against the approved proof.
- File naming follows `OrderID_ProductType_Date_Output`, inside `OrderID/print` and `OrderID/merge` folders. ZIP downloads keep this structure.
- CSV placeholders are `{{column}}`, matched case-insensitively. Fitting order: tighten tracking slightly, shrink the font to its 2 mm minimum, then tighten tracking further. Rows that still overflow produce a warning. A failed merge is rolled back completely.
- The server never fetches remote images. Only embedded images render.
- Merge is run by the admin on the order record. A customer-side CSV upload at order time is a documented extension.

## Reports, gallery and email

- Reports cover paid orders only, grouped by payment date in IST. "Revenue" includes GST, and the ex-GST figure is shown separately.
- The gallery stores images in GridFS and serves them from cached public URLs. Uploads are checked by content, limited to 5 MB and admin-only. The seeded items are generated sample artwork, to be replaced with real photos.
- Customers are emailed about order confirmation, admin-issued proofs, production and completion. The admin is emailed on approvals and change requests. All dynamic content is HTML-escaped. A failed email is logged and never blocks a payment, an approval or a status change.

## Known limitations (and the upgrade path)

| Limitation                                            | Upgrade path                                                                                                                                                     |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Raster print PDFs, RGB colour                         | Vector PDF output, CMYK and ICC handling                                                                                                                         |
| Full Xero API not connected                           | Add the Xero API behind the existing export shape                                                                                                                |
| CSV merge limited to 300 rows per request             | Background job queue with progress                                                                                                                               |
| Multi-item carts, corporate or multi-account ordering | `Order.items` is already an array, and users can carry a company field                                                                                           |
| Native mobile app                                     | The API is client-agnostic JSON over HTTPS                                                                                                                       |
| New product divisions                                 | One new entry in the `DIVISIONS` list (`models/Product.js`) plus a product document. Orders, proofs, reports and the gallery already read the division from data |
