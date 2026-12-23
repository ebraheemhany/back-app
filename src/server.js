const http = require("http");
const { Server } = require("socket.io");
const app = require("./app");
const migrate = require("./config/migrate");
const { setupSocket } = require("./config/socket.service");
const {
  deleteExpiredStoriesService,
} = require("./modules/Stories/story.service");
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: [
      "http://localhost:3000",
      "https://social-app-8jsk.vercel.app",
    ],
    credentials: true,
  },
});

global.io = io;

setupSocket(io);

// ✅ شغّل كل ساعة
setInterval(
  () =>
    deleteExpiredStoriesService().catch((error) =>
      console.error("Deleting expired stories failed:", error.message),
    ),
  60 * 60 * 1000,
);

const PORT = process.env.PORT || 8080;
migrate()
  .catch((error) => console.error("❌ Migration failed:", error.message))
  .finally(() => {
    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  });
