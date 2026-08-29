const express = require("express");

const protect = require("../middleware/authMiddleware");

const {
  upload,
  uploadFile,
  downloadFile,
  handleUploadError,
} = require("../controllers/fileController");

const router = express.Router();

/* =========================================================
   UPLOAD AN ENCRYPTED FILE
========================================================= */

// POST /api/files/upload
router.post(
  "/upload",
  protect,
  upload.single("file"),
  handleUploadError,
  uploadFile
);

/* =========================================================
   DOWNLOAD AND DECRYPT A FILE
========================================================= */

// GET /api/files/download/:fileName
router.get(
  "/download/:fileName",
  protect,
  downloadFile
);

module.exports = router;