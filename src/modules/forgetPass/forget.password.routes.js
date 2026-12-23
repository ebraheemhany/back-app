const express = require("express");
const route = express.Router();
const { otpLimiter, otpGuessLimiter } = require("../../config/rate.limit");
const {
  sendOTPController,
  verifyOTPController,
  resetPasswordController,
} = require("./forget.password.controller");

route.post("/forget-password", otpLimiter, sendOTPController);
route.post("/verify-otp", otpGuessLimiter, verifyOTPController);
route.post("/reset-password", otpGuessLimiter, resetPasswordController);

module.exports = route;
