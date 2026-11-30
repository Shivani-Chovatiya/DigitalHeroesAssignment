const router = require("express").Router();
const c = require("../controllers/productController");
const { protect, authorize } = require("../middleware/auth");

router.get("/", c.getProducts);
router.get("/:slug", c.getProduct);
router.post("/:slug/price", c.quotePrice);

router.post("/", protect, authorize("admin"), c.createProduct);
router.put("/:id", protect, authorize("admin"), c.updateProduct);

module.exports = router;
