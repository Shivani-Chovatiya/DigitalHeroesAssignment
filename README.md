# Digital Heroes Print Platform

A custom web-to-print platform for a six-division print business: labels & stickers, race & event numbers, MTB boards, stamps, trophies and laser-cut work. Customers configure a product, get an instant price, design or upload artwork, approve a versioned proof, pay and reorder in one click. Staff run every job through a production pipeline and download print-ready files.

Built for the Digital Heroes PRD (Level 2, 2026 edition).

|               |                                                              |
| ------------- | ------------------------------------------------------------ |
| **Live site** | https://digital-heroes-assignment-gamma.vercel.app           |
| **API**       | https://digitalheroesassignment-v4n8.onrender.com/api/health |
| **Payments**  | Stripe, **test mode only**                                   |

---

## 1. Test credentials

| Role          | Email                         | Password       |
| ------------- | ----------------------------- | -------------- |
| Administrator | `admin@digitalheroes.test`    | `Admin@123`    |
| Shivani       | `chovatiyashivani@gmail.com`  | `Shivu123`     |
| Customer      | `customer@digitalheroes.test` | `Customer@123` |

Payments use Stripe **test mode**. No real money moves.

| Card number           | Result           |
| --------------------- | ---------------- |
| `4242 4242 4242 4242` | Payment succeeds |
| `4000 0000 0000 0002` | Card declined    |

Use any future expiry date, any 3-digit CVC and any postal code.

> These are demo credentials for assessment only. Change the passwords after the review.

---

## 2. Tech stack

The PRD recommends Next.js and Supabase and accepts equivalents "if justified". This project uses the MERN stack the author already works in. See `ASSUMPTIONS.md` for the reasoning.

| Layer       | Technology                                                                                   |
| ----------- | -------------------------------------------------------------------------------------------- |
| Frontend    | React 19, Vite, Tailwind CSS 4, Framer Motion, Recharts, Fabric.js 6 (designer), SweetAlert2 |
| Backend     | Node.js, Express, JWT authentication (bcrypt password hashing)                               |
| Database    | MongoDB Atlas (Mongoose), GridFS for files                                                   |
| Payments    | Stripe Checkout (test mode) with a signed webhook                                            |
| File engine | `@napi-rs/canvas`, `pdf-lib`, `pdfjs-dist`, `papaparse`, `archiver`                          |
| Email       | Nodemailer (SMTP, or an Ethereal test inbox in development)                                  |
| Hosting     | Vercel (frontend), Render (API), MongoDB Atlas (database)                                    |

---

## 3. PRD coverage

| PRD section                               | Where it lives                                                                                                             |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| §03 User roles (visitor, customer, admin) | `server/middleware/auth.js` (`protect`, `authorize`), `client/src/components/ProtectedRoute.jsx`                           |
| §04 Catalogue and configuration           | `server/models/Product.js`, `server/seedProducts.js`: one parameter-driven product per division, no SKU per size           |
| §05 Pricing and checkout                  | `server/utils/pricing.js` (pure function, tested), `server/services/payment.js`, `server/controllers/webhookController.js` |
| §06 Web-to-print designer                 | `client/src/pages/Designer.jsx`, `client/src/lib/designer.js`, `client/src/pages/UploadArtwork.jsx`                        |
| §07 Print-file and variable-data engine   | `server/services/renderer.js`, `server/services/printService.js`                                                           |
| §08 Proof and version control             | `server/models/Proof.js`, `server/services/proofService.js`, `server/controllers/proofController.js`                       |
| §09 Accounts and reorder                  | `server/controllers/authController.js`, `server/controllers/orderController.js` (`reorder`)                                |
| §10 Customer dashboard                    | `client/src/pages/Dashboard.jsx`                                                                                           |
| §11 Production dashboard                  | `client/src/pages/Admin.jsx`, `AdminOrder.jsx`, `AdminReports.jsx`                                                         |
| §12 UI/UX                                 | Tailwind theme in `client/src/index.css`, reusable components in `client/src/components`                                   |
| §13 Technical requirements                | helmet, rate limits, JWT, HTTPS (Vercel and Render), Nodemailer emails                                                     |
| §14 Scalability                           | divisions are data, not code; storage and payment sit behind service wrappers                                              |

---

## 4. Project structure

```
/client                      React app (Vite)
  src/components/ui          Button, Input, Select, Reveal, AnimatedNumber ...
  src/components/layout      Navbar, Footer
  src/context                AuthContext
  src/lib                    api, designer, download, alert, format
  src/pages                  Home, Products, ProductDetail, Designer, UploadArtwork,
                             Checkout, ProofPage, Dashboard, Admin*, Gallery ...
/server                      Express API
  config/db.js               MongoDB connection
  models/                    Mongoose schemas (see docs/SCHEMA.md)
  controllers/ routes/       HTTP layer
  services/                  payment, storage (GridFS), renderer, print engine,
                             proofs, uploads, email, notifications, invoice
  middleware/ utils/         auth, errors, pricing, csv, file-type sniffing
  tests/                     pricing, render and upload tests
  seedUsers.js seedProducts.js seedGallery.js
/docs/SCHEMA.md              Database schema documentation
ASSUMPTIONS.md              Decisions made where the PRD is silent
```

---

## 5. Run it locally

**Requirements:** Node.js 20 or newer, a MongoDB Atlas cluster (free tier is fine), a Stripe test account.

```bash
git clone <your-repo-url>
cd <your-repo>

# API
cd server
npm install
cp .env.example .env          # then fill it in (section 6)
node seedUsers.js             # admin + demo customer
node seedProducts.js          # six product divisions
node seedGallery.js           # sample gallery items
npm run dev                   # http://localhost:5000

# Client (second terminal)
cd client
npm install
cp .env.example .env
npm run dev                   # http://localhost:5173
```

**Stripe webhook locally** (optional, the success page also confirms payments directly):

```bash
stripe login
stripe listen --forward-to localhost:5000/api/webhooks/stripe
```

Copy the `whsec_...` it prints into `STRIPE_WEBHOOK_SECRET`.

### Seed commands

| Command                | What it does                                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `node seedUsers.js`    | Creates the admin and a demo customer. Safe to rerun.                                                              |
| `node seedProducts.js` | Inserts the six products. **Only inserts missing products and never overwrites prices edited in the admin panel.** |
| `node seedGallery.js`  | Replaces the generated sample gallery items. Items an admin uploaded are kept.                                     |

### Tests

```bash
cd server
node tests/pricing.test.js
node tests/render.test.js
node tests/upload.test.js
```

---

## 6. Environment variables

Never commit a real `.env` file. Both are listed in `.gitignore`, and `.env.example` files hold placeholders only.

### Server (`server/.env`, and the Render dashboard in production)

| Variable                                        | Required   | Notes                                                                                           |
| ----------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                      | production | Set to `production` on Render                                                                   |
| `PORT`                                          | no         | Render sets it automatically                                                                    |
| `MONGO_URI`                                     | yes        | Atlas connection string, **new project** per the PRD                                            |
| `JWT_SECRET`                                    | yes        | Long random string (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`) |
| `CLIENT_URL`                                    | yes        | The frontend URL **without a trailing slash**. Used for CORS and Stripe redirects               |
| `GST_RATE`                                      | no         | Default 18                                                                                      |
| `STRIPE_SECRET_KEY`                             | yes        | `sk_test_...`                                                                                   |
| `STRIPE_WEBHOOK_SECRET`                         | yes        | `whsec_...` of the webhook endpoint                                                             |
| `ADMIN_EMAIL`                                   | no         | Receives "proof approved" and "changes requested" emails                                        |
| `MAIL_FROM`                                     | no         | Sender address                                                                                  |
| `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` | no         | Without `SMTP_HOST`, emails are skipped in production                                           |
| `XERO_ACCOUNT_CODE` `XERO_TAX_TYPE`             | no         | Defaults `200` and `GST on Income`                                                              |
| `ADMIN_PASSWORD` `CUSTOMER_PASSWORD`            | no         | Override the seeded demo passwords                                                              |

### Client (`client/.env`, and the Vercel project settings)

| Variable       | Notes                                                                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_URL` | API base **including `/api`**, e.g. `https://your-api.onrender.com/api`. It is baked in at build time, so redeploy after changing it. |

---

## 7. Deployment

The PRD requires a **new** Vercel account, a **new** database project and properly configured, uncommitted environment variables.

### 7.1 Database (MongoDB Atlas)

1. Create a new Atlas project and a free cluster.
2. Create a database user.
3. **Network Access:** allow `0.0.0.0/0`. Render's outbound IP addresses change, so a fixed allow-list is not possible on the free plan. The database is protected by its credentials.
4. Copy the connection string into `MONGO_URI`.

### 7.2 API (Render)

1. New **Web Service** from the repo, root directory `server`.
2. Build command `npm install`, start command `node index.js`.
3. Add every variable from section 6.
4. Health check path: `/api/health`.
5. The free plan sleeps after inactivity, so the first request can take about 30 to 60 seconds.

### 7.3 Frontend (Vercel)

1. Import the repo, root directory `client`, framework Vite.
2. Add `VITE_API_URL` and redeploy.
3. `client/vercel.json` rewrites every path to `index.html`, so links like `/products/stamps` work on refresh.

### 7.4 Seed the live database

Run the three seed commands once from your machine with `MONGO_URI` pointing at the live Atlas database (section 5).

### 7.5 Stripe webhook on the live URL (test mode)

1. Stripe Dashboard, **test mode / sandbox** on, then **Developers → Webhooks → Add endpoint**.
2. Endpoint URL: `https://<LIVE_API_URL>/api/webhooks/stripe`
3. Events to send:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `checkout.session.expired`
4. Copy the endpoint's **Signing secret** (`whsec_...`) into `STRIPE_WEBHOOK_SECRET` on Render and redeploy.
5. Place a test order on the live site. The endpoint's delivery log in Stripe should show `200`.

The signing secret of the dashboard endpoint is different from the one printed by `stripe listen`. Use the dashboard one in production.

---

## 8. Security notes

- Passwords are hashed with bcrypt. Sessions use signed JWTs that expire after 7 days.
- Roles are enforced on the server for every route. The client never decides what a user may do.
- Prices are always recalculated on the server. Stripe's charged amount is compared with the calculated total before an order is marked paid.
- The Stripe webhook verifies its signature using the raw request body.
- Customers can only reach their own orders, designs, uploads and invoices. Production files are admin-only and locked until a proof is approved.
- Uploads are checked by file contents, size-limited, and SVGs containing scripts or external references are rejected.
- helmet security headers, a CORS allow-list and rate limits on login, signup and uploads.
- CSV exports neutralise spreadsheet formula injection.

---

## 9. Testing checklist (PRD §16)

Run this against the live site with the credentials in section 1.

| #   | Check                              | How                                                                                                                        | Expected                                                                                            |
| --- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 1   | Signup and login                   | Register a new account, log out, log back in                                                                               | Lands on the dashboard. A wrong password shows an error.                                            |
| 2   | Configuration and live pricing     | Open _Labels & Stickers_, change size, material and quantity                                                               | The price updates within a moment. Out-of-range values show a clear message.                        |
| 3   | Volume discount                    | Set quantity 99, then 100                                                                                                  | 10% discount appears at 100 and the "add X more" bar disappears or moves to the next tier.          |
| 4   | Designer print-area constraints    | Add text and a logo, then drag, resize and rotate beyond the edges                                                         | Objects cannot leave the print area. Long text shrinks to fit.                                      |
| 5   | Proof versioning and approval gate | Pay, request changes, submit a revision, approve. As admin, try moving the order to _production_ before and after approval | Versions v1, v2 are logged. Production is blocked until approval, and the files stay locked.        |
| 6   | Print files and CSV merge          | As admin, open the job, generate files, upload a CSV for a design using `{{number}}` and `{{name}}`                        | PDF and PNG with bleed. One PDF per CSV row, named `OrderID_ProductType_Date_Output`.               |
| 7   | Reorder flow                       | Dashboard, _Reorder_ on an approved order                                                                                  | Checkout opens with the same artwork. After payment the proof is already approved.                  |
| 8   | Admin pipeline and file download   | Admin dashboard, change stages, download a file and the ZIP                                                                | Stage changes are saved. Files download. A customer gets 403 on the same URLs.                      |
| 9   | Responsive on mobile and desktop   | Open the site at 375 px, 768 px and desktop widths                                                                         | No horizontal scrolling. Navigation collapses. The price bar sticks to the bottom on product pages. |
| 10  | Error handling and edge cases      | Declined card, empty CSV, wrong file type, expired session, direct URL of another user's order                             | Clear messages. Another user's data returns "not found".                                            |

---

## 10. Known limitations

Documented in detail in `ASSUMPTIONS.md`. In short: the print engine outputs high-resolution raster PDFs (not vector), colour is RGB (no CMYK or ICC profiles), the full Xero API is not connected (a Xero-ready CSV export is provided), and the free hosting plans add cold-start delay.
