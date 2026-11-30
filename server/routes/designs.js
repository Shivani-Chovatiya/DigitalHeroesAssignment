const router = require("express").Router();
const c = require("../controllers/designController");
const { protect } = require("../middleware/auth");

router.use(protect);
router.post("/", c.createDesign);
router.get("/", c.myDesigns);
router.get("/:id", c.getDesign);
router.get("/:id/thumbnail", c.thumbnail);
router.delete("/:id", c.removeDesign);

module.exports = router;
