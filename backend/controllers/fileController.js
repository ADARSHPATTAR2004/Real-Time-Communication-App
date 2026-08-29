const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

/* =========================================================
   FILE UPLOAD SETTINGS
========================================================= */

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});

/* =========================================================
   UPLOADS DIRECTORY
========================================================= */

const uploadsDirectory = path.join(__dirname, "..", "uploads");

if (!fs.existsSync(uploadsDirectory)) {
  fs.mkdirSync(uploadsDirectory, {
    recursive: true,
  });
}

/* =========================================================
   ENCRYPTION SETTINGS
========================================================= */

function getEncryptionKey() {
  if (!process.env.JWT_SECRET) {
    throw new Error(
      "JWT_SECRET is required for file encryption."
    );
  }

  return crypto
    .createHash("sha256")
    .update(process.env.JWT_SECRET)
    .digest();
}

/* =========================================================
   ENCRYPT FILE
========================================================= */

function encryptFile(fileBuffer) {
  const encryptionKey = getEncryptionKey();

  const initializationVector = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv(
    "aes-256-gcm",
    encryptionKey,
    initializationVector
  );

  const encryptedContent = Buffer.concat([
    cipher.update(fileBuffer),
    cipher.final(),
  ]);

  const authenticationTag = cipher.getAuthTag();

  return Buffer.concat([
    initializationVector,
    authenticationTag,
    encryptedContent,
  ]);
}

/* =========================================================
   DECRYPT FILE
========================================================= */

function decryptFile(encryptedBuffer) {
  const encryptionKey = getEncryptionKey();

  const initializationVector = encryptedBuffer.subarray(0, 12);
  const authenticationTag = encryptedBuffer.subarray(12, 28);
  const encryptedContent = encryptedBuffer.subarray(28);

  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    encryptionKey,
    initializationVector
  );

  decipher.setAuthTag(authenticationTag);

  return Buffer.concat([
    decipher.update(encryptedContent),
    decipher.final(),
  ]);
}

/* =========================================================
   CLEAN FILE NAME
========================================================= */

function cleanFileName(fileName) {
  const extension = path.extname(fileName);

  const nameWithoutExtension = path.basename(
    fileName,
    extension
  );

  const safeName = nameWithoutExtension
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .substring(0, 80);

  const safeExtension = extension
    .replace(/[^a-zA-Z0-9.]/g, "")
    .substring(0, 10);

  return `${safeName}${safeExtension}`;
}

/* =========================================================
   UPLOAD AND ENCRYPT FILE
========================================================= */

async function uploadFile(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Select a file to upload.",
      });
    }

    const originalName = cleanFileName(
      req.file.originalname
    );

    const encryptedFileName =
      `${Date.now()}-${crypto.randomUUID()}.enc`;

    const encryptedFilePath = path.join(
      uploadsDirectory,
      encryptedFileName
    );

    const encryptedFile = encryptFile(req.file.buffer);

    await fs.promises.writeFile(
      encryptedFilePath,
      encryptedFile
    );

    return res.status(201).json({
      success: true,
      message: "File encrypted and uploaded successfully.",
      file: {
        id: encryptedFileName,
        originalName,
        mimeType: req.file.mimetype,
        size: req.file.size,
        uploadedBy: {
          id: req.user.userId,
          name: req.user.name,
        },
        downloadUrl:
          `/api/files/download/${encryptedFileName}` +
          `?name=${encodeURIComponent(originalName)}` +
          `&type=${encodeURIComponent(req.file.mimetype)}`,
      },
    });
  } catch (error) {
    console.error("File upload error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to encrypt and upload the file.",
    });
  }
}

/* =========================================================
   DOWNLOAD AND DECRYPT FILE
========================================================= */

async function downloadFile(req, res) {
  try {
    const encryptedFileName = req.params.fileName;

    if (
      !encryptedFileName ||
      !/^[a-zA-Z0-9-]+\.enc$/.test(encryptedFileName)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid file name.",
      });
    }

    const encryptedFilePath = path.join(
      uploadsDirectory,
      encryptedFileName
    );

    if (!fs.existsSync(encryptedFilePath)) {
      return res.status(404).json({
        success: false,
        message: "The shared file was not found.",
      });
    }

    const encryptedFile = await fs.promises.readFile(
      encryptedFilePath
    );

    const decryptedFile = decryptFile(encryptedFile);

    const requestedName = cleanFileName(
      req.query.name || "shared-file"
    );

    const mimeType =
      req.query.type || "application/octet-stream";

    res.setHeader("Content-Type", mimeType);

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${requestedName}"`
    );

    return res.send(decryptedFile);
  } catch (error) {
    console.error("File download error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to decrypt and download the file.",
    });
  }
}

/* =========================================================
   MULTER ERROR HANDLER
========================================================= */

function handleUploadError(error, req, res, next) {
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        success: false,
        message: "The maximum file size is 10 MB.",
      });
    }

    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  if (error) {
    return res.status(500).json({
      success: false,
      message: "File upload failed.",
    });
  }

  next();
}

module.exports = {
  upload,
  uploadFile,
  downloadFile,
  handleUploadError,
};