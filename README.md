# Yalla Book API

REST and real-time API for [Yalla Book](https://github.com/ebraheemhany/social-app), a social app with posts, stories, follows and chat.

**[Live site](https://social-app-8jsk.vercel.app)** · **[Front end](https://github.com/ebraheemhany/social-app)**

## What it handles

- **Accounts:** email and Google sign-in, 15-minute JWT access tokens with 7-day refresh tokens, and password reset by emailed code.
- **Social features:** posts, likes, comments, saved posts, follows, friends and notifications.
- **Stories:** expire after 24 hours, with an hourly cleanup.
- **Real time:** messages, typing indicators and notifications over Socket.io. Each socket is authenticated by its token, and only members can join a conversation.
- **Uploads:** photos and videos stored on Cloudinary.

## Stack

Node.js, Express 5, PostgreSQL (plain SQL through `pg`), Socket.io, Passport, Cloudinary, Brevo for email, Helmet and rate limiting. Ships with a Dockerfile.

## Run it locally

You need Node 22 and a PostgreSQL database that accepts SSL connections.

```bash
npm install
psql "$DATABASE_URL" -f schema.sql
npm run dev      # http://localhost:8080
```

Put these in `.env`:

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Signs the access tokens |
| `CLOUD_NAME`, `API_KEY`, `API_SECRET` | Cloudinary |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | Google sign-in |
| `BREVO_API_KEY`, `SENDER_EMAIL` | Password reset emails |

## Where things live

| Path | Contents |
| --- | --- |
| `src/modules` | One folder per feature: route, controller, service |
| `src/config` | Database, sockets, email, uploads, rate limits |
| `src/middleware` | Auth and validation |
| `schema.sql` | Database tables |
