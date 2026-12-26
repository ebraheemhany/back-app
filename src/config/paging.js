const pool = require("./db");

const positiveInt = (value) => {
  const n = parseInt(value, 10);
  return n > 0 && n <= 2147483647 ? n : null;
};

// Reads ?limit=, falling back when it is missing or not a positive number
const readLimit = (value, fallback) => {
  const limit = positiveInt(value);
  return limit ? Math.min(limit, 50) : fallback;
};

// ?limit= and ?before= of a list of people
const readPeoplePage = (query) => ({
  limit: readLimit(query.limit, 30),
  before: positiveInt(query.before),
});

const PEOPLE_LISTS = {
  followers: { table: "follows", person: "follower_id", owner: "following_id" },
  following: { table: "follows", person: "following_id", owner: "follower_id" },
  likes: { table: "likes", person: "user_id", owner: "post_id" },
};

// One page of a list of people, newest first, with whether the viewer follows
// each of them. `before` is the nextCursor of the previous page.
const getPeoplePage = async (list, ownerId, viewerId, { limit, before }) => {
  const { table, person, owner } = PEOPLE_LISTS[list];

  const [page, total] = await Promise.all([
    pool.query(
      `SELECT
        users.id,
        users.username,
        users.profile_image,
        users.bio,
        list.created_at,
        list.id AS cursor,
        EXISTS (
          SELECT 1 FROM follows
          WHERE follows.follower_id = $2 AND follows.following_id = users.id
        ) AS is_following
       FROM ${table} list
       JOIN users ON users.id = list.${person}
       WHERE list.${owner} = $1 AND ($3::int IS NULL OR list.id < $3)
       ORDER BY list.id DESC
       LIMIT $4`,
      [ownerId, viewerId, before, limit + 1],
    ),
    pool.query(`SELECT COUNT(*) FROM ${table} WHERE ${owner} = $1`, [ownerId]),
  ]);

  // One extra row is read to know whether another page exists
  const rows = page.rows.slice(0, limit);
  return {
    people: rows.map(({ cursor, ...user }) => user),
    total: parseInt(total.rows[0].count),
    nextCursor: page.rows.length > limit ? rows[limit - 1].cursor : null,
  };
};

module.exports = { readLimit, readPeoplePage, getPeoplePage };
