const router = require("express").Router();
const { summary } = require("../controllers/dashboardController");
const { protect } = require("../middleware/auth");

router.get("/", protect, summary);
module.exports = router;
