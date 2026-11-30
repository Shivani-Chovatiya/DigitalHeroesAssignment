const express = require("express");
if (process.env.NODE_ENV !== "production") {
  const dns = require("node:dns");
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
}
const cors = require("cors");
const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const connectDB = require("./config/db");
const errorHandler = require("./middleware/errorHandler");
const { startUploadCleanup } = require("./services/uploadCleanup");

const app = express();
const allowedOrigins = ["http://localhost:5173", process.env.CLIENT_URL].filter(
  Boolean,
);
console.log(allowedOrigins);
// app.use(cors());
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);
app.post(
  "/api/webhooks/stripe",
  express.raw({ type: "application/json" }),
  require("./controllers/webhookController").stripeWebhook,
);

// app.use(express.json());
app.use(express.json({ limit: "10mb" }));
app.get("/api/health", (req, res) => res.json({ ok: true }));

// routes will be added here later, e.g. app.use("/api/auth", require("./routes/auth"));

app.use("/api/auth", require("./routes/auth"));
app.use("/api/products", require("./routes/products"));
app.use("/api/designs", require("./routes/designs"));
app.use("/api/orders", require("./routes/orders"));
app.use("/api/proofs", require("./routes/proofs"));
app.use("/api/admin", require("./routes/admin"));
app.use("/api/dashboard", require("./routes/dashboard"));
app.use("/api/gallery", require("./routes/gallery"));
app.use("/api/uploads", require("./routes/uploads"));
app.use(errorHandler);
connectDB();
// .then(() => {
// startUploadCleanup();
// app.listen(process.env.PORT || 5000, () => console.log("Server running"));
// });

app.listen(process.env.PORT || 5000, () => {
  startUploadCleanup();
  console.log(`Server running on port ${process.env.PORT || 5000}`);
});
// startUploadCleanup(); // if you still want it to run
//
// module.exports = app;
