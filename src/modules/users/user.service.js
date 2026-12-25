const pool = require("../../config/db");
const bcrypt = require("bcrypt");

// Never select password or google_id here: every signed-in user can read this
const getUserProfileService = async (userId) => {
  const user = await pool.query(
    `SELECT id, username, email, profile_image, bio, created_at
     FROM users WHERE id = $1`,
    [userId],
  );

  if (user.rows.length === 0) {
    throw new Error("User not found");
  }
  return user.rows[0];
};

const updateUserProfileService = async (
  userId,
  { username, email, password, profile_image, bio },
) => {
  // check if user exist
  const user = await pool.query(`SELECT * FROM users WHERE id = $1`, [userId]);

  if (user.rows.length === 0) {
    throw new Error("User not found");
  }

  // check if new email is exist
  if (email) {
    const emailExists = await pool.query(
      `SELECT * FROM users WHERE email = $1 AND id != $2`,
      [email, userId],
    );
    if (emailExists.rows.length > 0) {
      throw new Error("Email already exists");
    }
  }
  const hashPassword = password ? await bcrypt.hash(password, 10) : null;

  //   update user profile
  const update = await pool.query(
    `UPDATE users SET username = COALESCE($1, username),
         email = COALESCE($2, email), 
        password = COALESCE ($3 , password),
        profile_image = COALESCE($4 , profile_image),
         bio = COALESCE($5 , bio)
          WHERE id = $6
     RETURNING id, username, email, created_at, profile_image, bio
         
         `,
    [username, email, hashPassword, profile_image, bio, userId],
  );

  return update.rows[0];
};
// People to suggest: the newest members the user doesn't follow yet
const getAllUsersService = async (currentUserId) => {
  const users = await pool.query(
    `SELECT 
      id,
      username,
      email,
      profile_image,
      bio,
      FALSE AS is_following
     FROM users
     WHERE id != $1
       AND NOT EXISTS (
         SELECT 1 FROM follows
         WHERE follows.follower_id = $1 AND follows.following_id = users.id
       )
     ORDER BY created_at DESC
     LIMIT 30`,
    [currentUserId],
  );
  return users.rows;
};

module.exports = {
  getUserProfileService,
  updateUserProfileService,
  getAllUsersService,
};
