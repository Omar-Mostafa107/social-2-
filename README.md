# Social Media API

A social media REST API built with **Node.js, Express 5, MongoDB (Mongoose) and Redis**.
Users can sign up, follow each other, publish posts with images, like and comment.

## Features

- **Auth**: signup with email OTP confirmation, login, Google login, access/refresh JWT with rotation and revocation, logout (one device / all devices), forgot/reset password.
- **Profiles**: unique `@username`, bio, profile and cover images, public profile with `isFollowing` / `isFollowedBy`, user search.
- **Follow system**: follow / unfollow, followers and following lists, denormalized counters.
- **Posts**: text and up to 5 images, privacy levels (`public`, `followers`, `private`), edit, delete, feed, explore, per-user timeline.
- **Likes**: toggle like, list of users who liked, `isLiked` flag on every post.
- **Comments**: comments with one level of replies, edit, delete (comment author, post author or admin).
- **Security**: Helmet, CORS whitelist, rate limiting, Argon2 password hashing, AES-encrypted phone numbers, OTP brute-force protection (Redis), image content sniffing (not just the mimetype), role-based authorization.

## Stack

| Layer | Tech |
|---|---|
| Runtime / language | Node.js, JavaScript (ES modules) |
| Framework | Express 5 |
| Database | MongoDB + Mongoose 9 |
| Cache | Redis (OTP, attempts, revoked tokens) |
| Validation | Zod |
| Auth | JWT (access + refresh), Google OAuth |
| Uploads | Multer + file-type |
| Mail | Nodemailer |

## Project structure

```
src/
  main.js
  config/            env loading
  database/
    models/          user, post, comment, follow, like
    repo/            base repository + one repo per model
    connection.js, redis.connection.js
  common/
    enums/ middleware/ security/ service/ utils/ events/ templates/
  module/
    auth/            controller / service / validation
    user/            profile, search, follow, images
    post/            posts, feed, likes
    comment/         comments and replies
```

## Getting started

```bash
npm install
cp .env.example development.env     # then fill in the values
npm run start:dev
```

MongoDB and Redis must be running. Uploaded images are stored in `./uploads` and served from `/uploads/...`.

### Environment variables

See `.env.example`. Notes:

- `ENC_KEY` must be a hex string of 64 characters when `ENC_ALGO=aes-256-cbc`.
- `ORIGINS` is a comma separated CORS whitelist (your frontend URLs).
- `TRUST_PROXY=1` when running behind nginx or a load balancer, so rate limiting sees the real client IP.

## API

All responses have the shape `{ "message": "...", "data": ... }`. Protected routes need `Authorization: Bearer <accessToken>`.
List endpoints accept `?page=1&limit=10` (max 50) and return `{ result, meta }`.

### Auth `/auth`

| Method | Path | Description |
|---|---|---|
| POST | `/signup` | `email, password, confirmPassword, fullName, username, phone?, gender?` |
| POST | `/confirm-email` | `email, otp` (6 digits) |
| POST | `/resend-otp` | `email` |
| POST | `/login` | `email, password` → `accessToken, refreshToken` |
| POST | `/loginWithGmail` | `idToken` |
| POST | `/rotate-token` | send the **refresh** token as Bearer |
| POST | `/logout` | refresh token as Bearer, body `{ "action": 0 }` device / `1` all devices |
| POST | `/forget-password` | `email` |
| POST | `/verify-forget-password-otp` | `email, otp` |
| POST | `/reset-password` | `email, otp, newPassword` |

### Users `/user`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/profile` | yes | my profile |
| PATCH | `/profile` | yes | `fullName, username, bio, phone, gender` |
| PATCH | `/profile-image` | yes | multipart, field `image` |
| PATCH | `/cover-image` | yes | multipart, field `image` |
| GET | `/search?q=` | no | search by username / name |
| GET | `/:userId` | optional | public profile |
| POST | `/:userId/follow` | yes | follow |
| DELETE | `/:userId/follow` | yes | unfollow |
| GET | `/:userId/followers` | no | followers list |
| GET | `/:userId/following` | no | following list |
| GET | `/:userId/posts` | optional | user's posts (filtered by privacy) |
| GET | `/admin-profile` | admin | admin only |

### Posts `/post`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/` | yes | JSON or multipart: `content?`, `privacy?` (0 public, 1 followers, 2 private), `attachments` (up to 5 images) |
| GET | `/feed` | yes | posts from people I follow + mine |
| GET | `/explore` | optional | all public posts |
| GET | `/:postId` | optional | single post |
| PATCH | `/:postId` | yes | owner only: `content?`, `privacy?` |
| DELETE | `/:postId` | yes | owner or admin |
| POST | `/:postId/like` | yes | toggle like |
| GET | `/:postId/likes` | optional | users who liked |

### Comments `/post/:postId/comment`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/` | yes | `content`, `parentId?` (reply) |
| GET | `/` | optional | top-level comments, or replies with `?parentId=` |
| PATCH | `/:commentId` | yes | author only |
| DELETE | `/:commentId` | yes | comment author, post author or admin |

## Design notes

- **Counters** (`followersCount`, `likesCount`, `commentsCount`, `postsCount`, ...) are stored on the documents and updated with `$inc`, so reads never need a `count`.
- **Unique indexes** on `Follow (follower, following)` and `Like (user, post)` make follow and like safe under concurrent requests.
- **Feed** is built on read (fan-out on read): fine for small/medium scale. For large scale you would precompute feeds or switch to cursor pagination.
- **Privacy**: a post you cannot see answers `404`, so its existence is not leaked.
- Reply-to-a-reply is flattened into a reply of the root comment (one nesting level).
