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

  // PostgreSQL doesn't index foreign keys by itself
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_posts_created ON posts (created_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_posts_user ON posts (user_id);
    CREATE INDEX IF NOT EXISTS idx_likes_post ON likes (post_id);
    CREATE INDEX IF NOT EXISTS idx_comments_post ON comments (post_id);
    CREATE INDEX IF NOT EXISTS idx_follows_following ON follows (following_id);
    CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages (conversation_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_receiver ON notifications (receiver_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_stories_user ON stories (user_id);
  `);
};

module.exports = migrate;
