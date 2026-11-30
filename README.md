# SkillSwap

A skill-sharing network: people list what they know and share learning materials. Others request access and owners approve. Everyone talks in a live feed and chat with voice notes, and every skill you learn credits the person who taught you.

| Part | Built with | Folder |
| --- | --- | --- |
| Website | Next.js 16 + Tailwind CSS 4 | `client/` |
| API and live chat | Node.js + Express 5 + Socket.IO | `server/` |
| Database and uploaded files | MongoDB (local or Atlas), files in GridFS | |

---

## Run it on your computer (easiest: Docker)

You need **Docker Desktop** ([download](https://www.docker.com/products/docker-desktop/)). Nothing else.

1. Unzip `skillswap-app.zip` and open a terminal in the `skillswap-app` folder.
2. Start everything:
   ```sh
   docker compose up --build
   ```
   The first run takes a few minutes. It is ready when you see `SkillSwap API on http://localhost:4000`.
3. Optional: add demo people and skills. Run this in a second terminal:
   ```sh
   docker compose exec server node src/seed.js
   ```
4. Open **http://localhost:3000** in your browser.
   - Create your own account, or
   - log in as `asha`, `ben` or `chen` with the password `password123` (demo data only).

To stop it, press `Ctrl + C` in the first terminal. Your data is kept for next time. `docker compose down -v` deletes it.

## Run it without Docker

You need **Node.js 20 or newer** and a MongoDB. Either install MongoDB Community locally, or create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas) and copy its connection string.

Terminal 1, the API:
```sh
cd server
cp .env.example .env      # then edit .env: set MONGODB_URI and JWT_SECRET
npm install
npm run seed              # optional demo data
npm run dev               # http://localhost:4000
```

Terminal 2, the website:
```sh
cd client
cp .env.example .env.local
npm install
npm run dev               # http://localhost:3000
```

On Windows, use `copy` instead of `cp`.

## Tests

The API has 10 end-to-end tests covering all four modules. Start MongoDB on `localhost:27017`, then:
```sh
cd server && npm test
```

---

## What's inside

**1. Identity and skills.** Sign up and log in with email or username (passwords hashed with bcrypt, JWT sessions). Each profile lists skills by category and level. You can attach PDFs, videos, audio (up to 50 MB each) or links, and set each one to public or on request.

**2. Exchange workflow.** On-request materials are locked. Others send a request with a note, and the owner approves, declines or later revokes it from **Requests**. Both people get a live notification. Files open through short-lived signed links, so a locked file cannot be shared by copying its URL.

**3. Social and chat.** The global feed shows posts plus automatic activity: new members, new skills, new materials and skills learned. One-to-one chat is live, with typing indicators and unread counts. Voice notes are recorded in the browser and turned into text while you speak. This uses the browser's built-in speech recognition, which works in Chrome, Edge and Safari but not Firefox. The audio is always sent, even without text.

**4. Lineage.** When you add a skill, SkillSwap checks whether an owner approved your request for materials of the same skill. If one did, that person is credited as your teacher automatically, along with whoever started the chain. If several did, you pick one. You can also name a teacher by hand, and that link is marked unverified. Each skill page shows the chain above it and a tree of everyone who learned it.

## Deploying on Vercel + MongoDB Atlas

Both halves run on Vercel as two projects, and the database is a free Atlas cluster.

1. **MongoDB Atlas:** create a free cluster, a database user, and allow access from anywhere (`0.0.0.0/0`), since Vercel has no fixed IP. Copy the connection string.
2. **API project:** root directory `server`. `server/vercel.json` runs the whole Express app as one function (`server/api/index.js`). Set `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN` (the website URL) and `MAX_UPLOAD_MB=4`.
3. **Website project:** root directory `client`, framework Next.js. Set `NEXT_PUBLIC_API_URL` to the API URL and `NEXT_PUBLIC_REALTIME=poll`.

Vercel functions cannot hold WebSocket connections, so on Vercel live updates (chat, typing, requests, feed) are delivered by polling `/api/events` every 3 seconds instead of Socket.IO. Events are kept in MongoDB for one hour. Vercel also caps request bodies at 4.5 MB, so uploads are limited to 4 MB there. Running locally or with Docker still uses Socket.IO and 50 MB uploads.
