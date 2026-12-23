const rateLimit = require("express-rate-limit");

const skipOptions = (req) => req.method === "OPTIONS"; // ✅ استثني الـ preflight

// protection all routes

// protection auth route
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skip: skipOptions, // ✅
  // Many people can share one mobile IP, so only failed logins count
  skipSuccessfulRequests: true,
  message: { message: "Too many login attempts, please try again later" },
});

// protection send otp
const otpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  skip: skipOptions, // ✅
  message: { message: "Too many OTP requests, please try again after an hour" },
});

// A 6-digit code can be guessed if tries are unlimited. Counted per account, so
// switching IP doesn't help.
const otpGuessLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  skip: skipOptions,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `otp:${String(req.body?.email).trim().toLowerCase()}`,
  message: { message: "Too many attempts, please try again after an hour" },
});

module.exports = { authLimiter, otpLimiter, otpGuessLimiter };
