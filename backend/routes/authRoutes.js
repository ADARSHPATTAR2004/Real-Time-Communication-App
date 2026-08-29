const express = require("express");

const {
  registerUser,
  loginUser,
  getCurrentUser,
} = require("../controllers/authController");

const protect = require("../middleware/authMiddleware");

const router = express.Router();

/* =========================================================
   PUBLIC AUTHENTICATION ROUTES
========================================================= */

// Register a new user
// POST /api/auth/register
router.post("/register", registerUser);

// Log in an existing user
// POST /api/auth/login
router.post("/login", loginUser);

/* =========================================================
   PROTECTED AUTHENTICATION ROUTES
========================================================= */

// Get the currently logged-in user
// GET /api/auth/me
router.get("/me", protect, getCurrentUser);

module.exports = router;