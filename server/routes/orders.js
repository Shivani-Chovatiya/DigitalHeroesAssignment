const router = require("express").Router();
const c = require("../controllers/orderController");
const { protect } = require("../middleware/auth");
const proofs = require("../controllers/proofController");

router.use(protect);
router.post("/checkout", c.createCheckout);
router.get("/", c.myOrders);
router.get("/:id", c.getOrder);
router.post("/:id/confirm", c.confirmPayment);
router.get("/:id/proofs", proofs.listForOrder);
router.post("/:id/revise", proofs.revise);
router.post("/:id/reorder", c.reorder);
router.get("/:id/invoice", c.invoice);
module.exports = router;
