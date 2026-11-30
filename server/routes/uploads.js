const router = require("express").Router();
const c = require("../controllers/uploadController");
const { protect } = require("../middleware/auth");

router.use(protect); // login required before any file is accepted
router.post("/", c.uploadOne, c.create);
router.get("/:id/preview", c.preview);
router.post("/:id/design", c.createDesign);

module.exports = router;
