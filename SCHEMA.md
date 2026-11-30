# Database schema

MongoDB (Atlas) through Mongoose. Models live in `server/models/`. Binary files (print files, uploads, gallery images) are stored in a GridFS bucket named `printfiles`, and documents refer to them by `fileId`.

All money is stored as **integer paise** (₹1 = 100 paise). Every model has `createdAt` and `updatedAt` (Mongoose timestamps).

## Relationships

```mermaid
erDiagram
    User ||--o{ Order : places
    User ||--o{ SavedDesign : owns
    User ||--o{ UploadAsset : uploads
    Product ||--o{ SavedDesign : "is designed for"
    Product ||--o{ Order : "is ordered as item"
    SavedDesign ||--o{ Proof : "is shown in"
    Order ||--o{ Proof : has
    Order ||--o{ PrintFile : produces
    Proof ||--o{ PrintFile : "approved version generates"
    Order ||--o| Order : "reorder of"
    UploadAsset ||--o{ SavedDesign : "referenced by"
```

## User

| Field              | Type                  | Notes                                                           |
| ------------------ | --------------------- | --------------------------------------------------------------- |
| `name`             | String                | required                                                        |
| `email`            | String                | required, **unique**, lowercase                                 |
| `password`         | String                | bcrypt hash, `select: false` so it is never returned by default |
| `role`             | `customer` \| `admin` | default `customer`                                              |
| `company`, `phone` | String                | optional. `company` prepares for corporate accounts             |
| `disabled`         | Boolean               | blocks login and every request when true                        |

## Product

One flexible product per division. There is no SKU per size.

| Field                     | Type                         | Notes                                                                                  |
| ------------------------- | ---------------------------- | -------------------------------------------------------------------------------------- |
| `name`, `slug`            | String                       | `slug` is **unique**                                                                   |
| `division`                | enum                         | `labels-stickers`, `race-numbers`, `mtb-boards`, `stamps`, `trophies`, `laser-cut`     |
| `description`             | String                       |                                                                                        |
| `active`                  | Boolean                      | hides the product from the shop                                                        |
| `basePrice`, `ratePerCm2` | Number                       | rupees, excluding GST                                                                  |
| `size`                    | object                       | `minWidth`, `maxWidth`, `defaultWidth`, `minHeight`, `maxHeight`, `defaultHeight` (mm) |
| `materials[]`             | `{ key, label, multiplier }` | price multiplier per material                                                          |
| `minQty`, `maxQty`        | Number                       | quantity limits                                                                        |
| `discountTiers[]`         | `{ minQty, percent }`        | volume discounts, highest reached tier applies                                         |
| `print`                   | `{ bleedMm, dpi }`           | used by the print-file engine                                                          |

## SavedDesign

Immutable once created. Edits create a new design, which keeps approved artwork identical to printed artwork.

| Field                    | Type                                    | Notes                                                                                                                              |
| ------------------------ | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `user`                   | ref User                                | indexed. Owner                                                                                                                     |
| `product`, `productSlug` | ref Product, String                     |                                                                                                                                    |
| `name`                   | String                                  |                                                                                                                                    |
| `config`                 | `{ width, height, material, quantity }` | what the design was made for                                                                                                       |
| `design`                 | Mixed                                   | `{ version, widthMm, heightMm, bleedMm, pxPerMm, canvas, upload? }`. `canvas` is Fabric JSON. `upload` is set for uploaded artwork |
| `thumbnail`              | String                                  | JPEG data URL, served through `/api/designs/:id/thumbnail`                                                                         |
| `source`                 | `designer` \| `upload`                  |                                                                                                                                    |
| `clonedFrom`             | ref SavedDesign                         | set only by the server on reorders with a new quantity                                                                             |

## Order

| Field                   | Type                                                         | Notes                                                                |
| ----------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------- |
| `orderNumber`           | String                                                       | **unique**, like `DH-261129-6A03DC`                                  |
| `user`                  | ref User                                                     | indexed                                                              |
| `customer`              | `{ name, email }`                                            | snapshot, for invoices and accounting export                         |
| `items[]`               | see below                                                    | an array, ready for multi-item carts                                 |
| `totals`                | `{ currency, subtotal, discount, net, gstRate, gst, total }` | paise. `total` includes GST                                          |
| `status`                | enum                                                         | `quote → order → artwork → proof → production → completed` (indexed) |
| `statusHistory[]`       | `{ status, note, at }`                                       | audit trail                                                          |
| `paymentStatus`         | `unpaid` \| `paid` \| `failed` \| `expired`                  | indexed                                                              |
| `paidAt`                | Date                                                         |                                                                      |
| `stripeSessionId`       | String                                                       | indexed. Never sent to customers                                     |
| `stripePaymentIntentId` | String                                                       | never sent to customers                                              |
| `invoice`               | `{ number, issuedAt }`                                       |                                                                      |
| `approvedProof`         | ref Proof                                                    | set on approval                                                      |
| `printUnlocked`         | Boolean                                                      | **the approval gate**, set only by customer approval (indexed)       |
| `reorderOf`             | ref Order                                                    |                                                                      |
| `carriedProof`          | ref Proof                                                    | approval reused by a reorder                                         |

`items[]`: `product`, `productSlug`, `productName`, `division`, `design` (ref SavedDesign), `config` (`width`, `height`, `material`, `materialLabel`, `quantity`) and `pricing`, a full snapshot of the price calculation (`unitPrice`, `subtotal`, `discountPercent`, `discount`, `net`, `gstRate`, `gst`, `total`, and more). Later price changes never alter old orders.

## Proof

| Field           | Type                                                           | Notes                                                   |
| --------------- | -------------------------------------------------------------- | ------------------------------------------------------- |
| `order`         | ref Order                                                      | indexed                                                 |
| `version`       | Number                                                         | 1, 2, 3 ... The pair `(order, version)` is **unique**   |
| `design`        | ref SavedDesign                                                | the immutable artwork this proof shows                  |
| `thumbnail`     | String                                                         | image shown to the customer                             |
| `source`        | `designer` \| `upload`                                         |                                                         |
| `status`        | `pending` \| `approved` \| `changes_requested` \| `superseded` |                                                         |
| `issuedBy`      | `{ role: system\|customer\|admin, user }`                      |                                                         |
| `note`          | String                                                         |                                                         |
| `changeRequest` | `{ note, by, at }`                                             |                                                         |
| `approval`      | `{ by, name, email, at, carriedFrom }`                         | the approval log. `carriedFrom` marks a reused approval |

## UploadAsset

| Field                 | Type                                        | Notes                                             |
| --------------------- | ------------------------------------------- | ------------------------------------------------- |
| `user`                | ref User                                    | indexed. Owner                                    |
| `format`              | `pdf` \| `ai` \| `svg` \| `png`             |                                                   |
| `kind`                | `raster` \| `vector`                        |                                                   |
| `originalName`        | String                                      | sanitised                                         |
| `original`            | `{ fileId, size, mime }`                    | exactly what the customer uploaded                |
| `normalized`          | `{ fileId, size, mime, widthPx, heightPx }` | the PNG that is previewed and printed             |
| `pages`, `warnings[]` |                                             |                                                   |
| `used`                | Boolean                                     | indexed. Unused assets are deleted after 24 hours |

## PrintFile

| Field                            | Type                                     | Notes                                                         |
| -------------------------------- | ---------------------------------------- | ------------------------------------------------------------- |
| `order`, `proof`, `proofVersion` |                                          | which approved proof it came from                             |
| `kind`                           | `print` \| `merge`                       |                                                               |
| `format`                         | `pdf` \| `png` \| `csv` \| `svg` \| `ai` |                                                               |
| `row`                            | Number                                   | CSV row number, for merge files                               |
| `filename`                       | String                                   | `OrderID_ProductType_Date_Output`                             |
| `path`                           | String                                   | `OrderID/print/...` or `OrderID/merge/...`                    |
| `fileId`, `size`, `mime`         |                                          | GridFS reference                                              |
| `meta`                           | Mixed                                    | `requestedDpi`, `effectiveDpi`, pixel size, size in mm, bleed |

## GalleryItem

| Field              | Type               | Notes                         |
| ------------------ | ------------------ | ----------------------------- |
| `title`, `caption` | String             |                               |
| `division`         | enum               | indexed. Same list as Product |
| `image`            | `{ fileId, mime }` | GridFS reference              |
| `seeded`           | Boolean            | marks generated sample items  |

## Status flow

```
quote ──pay──▶ order ──▶ proof ──approve──▶ (print files unlock) ──▶ production ──▶ completed
                  ▲          │
                  │   request changes
                  └─ artwork ◀┘   (customer revises → new proof version → back to proof)
```

An order cannot enter `production` or `completed` unless `approvedProof` is set.
