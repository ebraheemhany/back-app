const pool = require("./db");

// Changes the live database is missing. Runs on every start, so each statement
// must be safe to repeat.
const migrate = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS saved_posts (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      created_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(user_id, post_id)
    )
  `);
};

module.exports = migrate;
