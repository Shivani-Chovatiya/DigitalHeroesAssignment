const router = require("express").Router();
const c = require("../controllers/proofController");
const { protect } = require("../middleware/auth");

router.use(protect);
router.post("/:id/approve", c.approve);
router.post("/:id/request-changes", c.requestChanges);

module.exports = router;
