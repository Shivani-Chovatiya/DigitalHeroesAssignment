const mongoose = require("mongoose");
const { Schema } = mongoose;

const fileRef = {
  fileId: { type: Schema.Types.ObjectId, required: true }, // GridFS
  size: Number,
  mime: String,
};

const uploadAssetSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    format: { type: String, enum: ["pdf", "ai", "svg", "png"], required: true },
    kind: { type: String, enum: ["raster", "vector"], required: true },
    originalName: String,
    original: fileRef, // exactly what the customer uploaded
    normalized: { ...fileRef, widthPx: Number, heightPx: Number }, // the PNG we preview and print
    pages: { type: Number, default: 1 },
    warnings: [String],
    used: { type: Boolean, default: false, index: true }, // unfinished uploads are cleaned up
  },
  { timestamps: true },
);

module.exports = mongoose.model("UploadAsset", uploadAssetSchema);
