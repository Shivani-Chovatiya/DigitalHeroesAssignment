const router = require("express").Router();
const c = require("../controllers/galleryController");

router.get("/", c.list);
router.get("/:id/image", c.image);

module.exports = router;
