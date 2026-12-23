const pool = require("../../config/db");
const { sendOTPEmail } = require("../../config/email.service");
const bcrypt = require("bcrypt");
const crypto = require("crypto");

const normalizeEmail = (email) => String(email ?? "").trim().toLowerCase();

// send otp
const sendOTPService = async ({ email }) => {
  if (!email) {
    throw new Error("Email is required");
  }

  const cleanEmail = normalizeEmail(email);
  // check if user not found
  const user = await pool.query(`SELECT * FROM users WHERE email = $1 `, [
    cleanEmail,
  ]);

  if (user.rows.length === 0) {
    throw Error("user not found");
  }

  // delete old otp
  await pool.query(`DELETE FROM password_reset_otp WHERE user_id = $1`, [
    user.rows[0].id,
  ]);

  // send new otp
  const otp = crypto.randomInt(100000, 1000000).toString();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  // save otp in db
  await pool.query(
    `INSERT INTO password_reset_otp (user_id, otp, expires_at) 
     VALUES ($1, $2, $3)`,
    [user.rows[0].id, otp, expiresAt],
  );

  await sendOTPEmail(email, otp);

  return { message: "OTP sent to your email" };
};

// verifyO TP
const verifyOTPService = async ({ email, otp }) => {
  // check if user not found
  const user = await pool.query(`SELECT * FROM users WHERE email = $1`, [
    normalizeEmail(email),
  ]);

  if (user.rows.length === 0) {
    throw new Error("Email not found");
  }

  // check otp
  const result = await pool.query(
    `SELECT * FROM password_reset_otp WHERE user_id = $1 AND otp = $2 AND expires_at > NOW()`,
    [user.rows[0].id, otp],
  );

  if (result.rows.length === 0) {
    throw new Error("Invalid or expired OTP");
  }
  //   change is_verified to true
  await pool.query(
    `UPDATE password_reset_otp SET is_verified = TRUE 
     WHERE user_id = $1`,
    [user.rows[0].id],
  );
  return { message: "OTP verified successfully" };
};

// change password
const resetPasswordService = async ({ email, otp, newPassword }) => {
  if (typeof newPassword !== "string" || newPassword.length < 6) {
    throw new Error("Password must be at least 6 characters");
  }
  // check if user not found
  const user = await pool.query(`SELECT * FROM users WHERE email = $1`, [
    normalizeEmail(email),
  ]);

  if (user.rows.length === 0) {
    throw new Error("Email not found");
  }
  // The code is needed again: otherwise, once the owner has confirmed it, anyone
  // who knows the email could set the password
  const result = await pool.query(
    `SELECT * FROM password_reset_otp 
     WHERE user_id = $1 AND otp = $2 AND is_verified = TRUE
     AND expires_at > NOW()`,
    [user.rows[0].id, String(otp ?? "")],
  );

  if (result.rows.length === 0) {
    throw new Error("Please verify OTP first");
  }
  // hash new password
  const hashedPassword = await bcrypt.hash(newPassword, 10);

  //   update password
  await pool.query(`UPDATE users SET password = $1 WHERE id = $2`, [
    hashedPassword,
    user.rows[0].id,
  ]);

  // delete otp
  await pool.query(`DELETE FROM password_reset_otp WHERE user_id = $1`, [
    user.rows[0].id,
  ]);

  // Sign out every device that used the old password
  await pool.query(`DELETE FROM refresh_tokens WHERE user_id = $1`, [
    user.rows[0].id,
  ]);

  return { message: "Password reset successfully" };
};

module.exports = { sendOTPService, verifyOTPService, resetPasswordService };
