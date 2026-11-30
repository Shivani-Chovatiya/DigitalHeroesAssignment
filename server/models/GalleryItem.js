const mongoose = require("mongoose");
const { DIVISIONS } = require("./Product");

const galleryItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    division: { type: String, enum: DIVISIONS, required: true, index: true },
    caption: { type: String, default: "", maxlength: 200 },
    image: {
      fileId: { type: mongoose.Schema.Types.ObjectId, required: true },
      mime: String,
    },
    seeded: { type: Boolean, default: false }, // sample items, replaced when the seed is rerun
  },
  { timestamps: true },
);

module.exports = mongoose.model("GalleryItem", galleryItemSchema);
