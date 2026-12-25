const pool = require("../../config/db");

// Counts run once per returned post, so the cost follows the page size and not
// the size of the likes and comments tables
const POST_FIELDS = `
      posts.id,
      posts.content,
      posts.media_url,
      posts.media_type,
      posts.created_at,
      users.id AS user_id,
      users.username,
      users.profile_image,
      (SELECT COUNT(*) FROM likes WHERE likes.post_id = posts.id) AS likes_count,
      (SELECT COUNT(*) FROM comments WHERE comments.post_id = posts.id) AS comments_count`;

const isLikedBy = (param) => `EXISTS (
        SELECT 1 FROM likes
        WHERE likes.post_id = posts.id AND likes.user_id = ${param}
      ) AS is_liked`;

const createPostService = async (
  userId,
  { content, media_url, media_type, public_id },
) => {
  const post = await pool.query(
    `
    INSERT INTO posts (user_id, content, media_url, media_type ,public_id)
    VALUES ($1, $2, $3, $4 , $5)
    RETURNING *
    `,
    [userId, content, media_url, media_type, public_id],
  );

  return post.rows[0];
};

const deletePostService = async (postId, userId) => {
  const post = await pool.query(`SELECT * FROM posts WHERE id = $1`, [postId]);

  // check post exists
  if (post.rows.length === 0) {
    throw new Error("Post not found");
  }

  // check owner
  if (post.rows[0].user_id !== userId) {
    throw new Error("Unauthorized - this post is not yours");
  }

  return post.rows[0];
};

// No limit returns every post, which front ends without paging still rely on.
// `before` is the nextCursor of the previous page: "<created_at>_<id>".
const getAllPostsService = async (userId, { limit = null, before = null } = {}) => {
  const [beforeDate, beforeId] = before ? before.split("_") : [null, null];

  const result = await pool.query(
    `SELECT ${POST_FIELDS},
      ${isLikedBy("$1")},
      posts.created_at::text AS cursor_date
    FROM posts
    JOIN users ON posts.user_id = users.id
    WHERE $2::timestamp IS NULL
      OR (posts.created_at, posts.id) < ($2::timestamp, $3::int)
    ORDER BY posts.created_at DESC, posts.id DESC
    LIMIT $4`,
    [userId, beforeDate, beforeId, limit === null ? null : limit + 1],
  );

  // One extra row is read to know whether another page exists
  const hasMore = limit !== null && result.rows.length > limit;
  const rows = hasMore ? result.rows.slice(0, limit) : result.rows;
  const last = rows[rows.length - 1];

  return {
    posts: rows.map(({ cursor_date, ...post }) => post),
    nextCursor: hasMore ? `${last.cursor_date}_${last.id}` : null,
  };
};

const updatePostService = async (postId, userId) => {
  const post = await pool.query(`SELECT * FROM posts WHERE id = $1`, [postId]);
  if (!post) {
    throw new Error("post not found");
  }
  if (post.rows[0].user_id !== userId) {
    throw new Error("Unauthorized - this post is not yours");
  }
  return post.rows[0];
};

const searchService = async (query) => {
  // 1- search posts
  const postsResult = await pool.query(
    `
    SELECT 
      posts.id,
      posts.content,
      posts.media_url,
      posts.media_type,
      posts.created_at,

      users.id AS user_id,
      users.username,
      users.profile_image

    FROM posts
    JOIN users ON posts.user_id = users.id
    WHERE posts.content ILIKE $1
    ORDER BY posts.created_at DESC
    LIMIT 30
    `,
    [`%${query}%`],
  );

  // 2- search users
  const usersResult = await pool.query(
    `
    SELECT 
      id,
      username,
      profile_image,
      created_at
    FROM users
    WHERE username ILIKE $1
    ORDER BY username
    LIMIT 30
    `,
    [`%${query}%`],
  );

  return {
    posts: postsResult.rows,
    users: usersResult.rows,
  };
};
const getPostsByUserIdService = async (userId) => {
  const posts = await pool.query(
    `SELECT ${POST_FIELDS}
    FROM posts
    JOIN users ON posts.user_id = users.id
    WHERE posts.user_id = $1
    ORDER BY posts.created_at DESC`,
    [userId],
  );

  return posts.rows;
};

const getTrendingPostsService = async (userId, limit) => {
  // Likes and comments are totalled separately, then only the top posts are read
  const posts = await pool.query(
    `WITH top AS (
      SELECT posts.id, COALESCE(l.n, 0) * 2 + COALESCE(c.n, 0) AS score
      FROM posts
      LEFT JOIN (SELECT post_id, COUNT(*) AS n FROM likes GROUP BY post_id) l
        ON l.post_id = posts.id
      LEFT JOIN (SELECT post_id, COUNT(*) AS n FROM comments GROUP BY post_id) c
        ON c.post_id = posts.id
      ORDER BY score DESC, posts.id DESC
      LIMIT $2
    )
    SELECT ${POST_FIELDS},
      ${isLikedBy("$1")},
      top.score
    FROM top
    JOIN posts ON posts.id = top.id
    JOIN users ON posts.user_id = users.id
    ORDER BY top.score DESC, posts.id DESC`,
    [userId, limit],
  );
  return posts.rows;
};
const getPostByIdService = async (postId, userId) => {
  const result = await pool.query(
    `SELECT ${POST_FIELDS},
      ${isLikedBy("$2")}
    FROM posts
    JOIN users ON posts.user_id = users.id
    WHERE posts.id = $1`,
    [postId, userId],
  );

  if (result.rows.length === 0) throw new Error("Post not found");
  return result.rows[0];
};

module.exports = {
  createPostService,
  deletePostService,
  getAllPostsService,
  updatePostService,
  searchService,
  getPostsByUserIdService,
  getTrendingPostsService,
  getPostByIdService,
};
