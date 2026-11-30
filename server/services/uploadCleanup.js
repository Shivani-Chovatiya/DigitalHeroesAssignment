const UploadAsset = require("../models/UploadAsset");
const storage = require("./storage");

async function cleanupUploads() {
  const cutoff = new Date(Date.now() - 24 * 3600 * 1000);
  const stale = await UploadAsset.find({
    used: false,
    createdAt: { $lt: cutoff },
  }).limit(100);
  for (const a of stale) {
    await storage.remove(a.original.fileId);
    await storage.remove(a.normalized.fileId);
    await a.deleteOne();
  }
  if (stale.length) console.log(`Removed ${stale.length} abandoned uploads`);
}

exports.startUploadCleanup = () => {
  const run = () =>
    cleanupUploads().catch((e) =>
      console.error("Upload cleanup failed:", e.message),
    );
  setTimeout(run, 30_000).unref();
  setInterval(run, 3_600_000).unref();
};
