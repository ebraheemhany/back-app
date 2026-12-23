const jwt = require("jsonwebtoken");
const pool = require("./db");

const userRoom = (userId) => `user_${userId}`;
const conversationRoom = (conversationId) => `conversation_${conversationId}`;

const setupSocket = (io) => {
  // The user comes from the signed token, never from what the client claims
  io.use((socket, next) => {
    try {
      const { userId } = jwt.verify(
        socket.handshake.auth?.token,
        process.env.JWT_SECRET,
      );
      socket.data.userId = userId;
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const { userId } = socket.data;
    // A room per user reaches every tab and device they have open
    socket.join(userRoom(userId));

    socket.on("join_conversation", async (conversationId) => {
      try {
        const member = await pool.query(
          `SELECT 1 FROM conversations
           WHERE id = $1 AND (user1_id = $2 OR user2_id = $2)`,
          [conversationId, userId],
        );
        if (member.rows.length > 0) {
          socket.join(conversationRoom(conversationId));
        }
      } catch (error) {
        console.error("join_conversation failed:", error.message);
      }
    });

    const relay = (event) =>
      socket.on(event, (payload) => {
        const room = conversationRoom(payload?.conversationId);
        if (socket.rooms.has(room)) socket.to(room).emit(event, { userId });
      });
    relay("typing");
    relay("stop_typing");
  });
};

// ✅ بنستخدمه في أي مكان عشان نبعت Notification
const sendNotification = (receiverId, notification) => {
  global.io.to(userRoom(receiverId)).emit("notification", notification);
};

// One emit to both rooms: Socket.IO delivers it once to a socket in both
const sendChatMessage = (conversationId, receiverId, message) => {
  global.io
    .to(conversationRoom(conversationId))
    .to(userRoom(receiverId))
    .emit("new_message", message);
};

module.exports = { setupSocket, sendNotification, sendChatMessage };
