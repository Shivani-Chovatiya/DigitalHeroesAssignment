const router = require("express").Router();
const admin = require("../controllers/adminController");
const proofs = require("../controllers/proofController");
const print = require("../controllers/printController");

const reports = require("../controllers/reportController");
const gallery = require("../controllers/galleryController");
const { protect, authorize } = require("../middleware/auth");

router.use(protect, authorize("admin"));
router.get("/orders", admin.listOrders);
router.patch("/orders/:id/status", admin.updateStatus);
router.get("/orders/:id/proofs", proofs.listForOrder);
router.post("/orders/:id/proofs", proofs.adminIssue);

// below the existing routes:
router.get("/orders/:id", print.job);
router.post("/orders/:id/print-files", print.generate);
router.post("/orders/:id/merge", print.merge);
router.get("/orders/:id/files.zip", print.zip);
router.get("/files/:fileId", print.download);

// below the existing routes:
router.get("/reports/summary", reports.summary);
router.get("/reports/export.csv", reports.exportCsv);
router.post("/gallery", gallery.uploadOne, gallery.create);
router.delete("/gallery/:id", gallery.remove);

router.get("/users", admin.listUsers);
router.patch("/users/:id", admin.updateUser);
router.get("/products", admin.listProducts);
router.patch("/products/:id", admin.updateProduct);
module.exports = router;
