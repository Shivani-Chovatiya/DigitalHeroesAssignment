const mongoose = require("mongoose");

// Swap this file for S3 / Cloudinary later; nothing else needs to change
const bucket = () =>
  new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: "printfiles",
  });

exports.save = (buffer, filename, metadata = {}) =>
  new Promise((resolve, reject) => {
    const up = bucket().openUploadStream(filename, { metadata });
    up.on("error", reject);
    up.on("finish", () => resolve(up.id));
    up.end(buffer);
  });

exports.open = (id) => bucket().openDownloadStream(id);

exports.remove = (id) =>
  bucket()
    .delete(id)
    .catch(() => {}); // already gone is fine
exports.readBuffer = (id) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    bucket()
      .openDownloadStream(id)
      .on("data", (c) => chunks.push(c))
      .on("error", reject)
      .on("end", () => resolve(Buffer.concat(chunks)));
  });
