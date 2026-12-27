# TrustTrade — Escrow-Style P2P Marketplace

TrustTrade is a full-stack peer-to-peer marketplace with an escrow-style order workflow: payment status is tracked through delivery, disputes, and release, with real-time chat and AI-assisted listings and fraud scoring.

Built with the **MERN** stack (MongoDB, Express, React, Node.js) plus Socket.IO for real-time features, Redis/Bull for background jobs, Razorpay for payments, and Google Gemini for AI features.

## ✨ Features

- **Escrow-style payments** — Razorpay checkout updates an order to funded. Delivery confirmation or auto-release credits the seller's in-app wallet ledger.
- **Role-based access** — Buyer, Seller, and Admin roles with protected and role-gated routes on both client and server.
- **Authentication** — Email/password with OTP email verification, JWT access + refresh tokens, and OAuth login via Google and GitHub.
- **Product listings** — Sellers create listings with multi-image upload (Cloudinary), category/condition tags, and full-text search.
- **AI-assisted listings** — Google Gemini generates an enhanced product description at listing time.
- **Real-time chat** — Buyer–seller messages are saved in MongoDB and delivered through authenticated Socket.IO chat rooms.
- **Disputes & AI risk scoring** — Either party can raise a dispute with evidence uploads; Gemini assigns an automatic fraud-risk score to help admins triage.
- **Admin dashboard** — Platform-wide stats, user management (ban/unban), product moderation, and dispute resolution.
- **Reviews & ratings** — Post-order reviews between buyer and seller, rolled up into user ratings.
- **Seller wallet** — Tracks aggregate in-app balance; order records store the fee and seller credit amounts.
- **Notifications** — In-app real-time notifications via Socket.IO rooms.

## 🏗️ Tech Stack

**Frontend (`client/`)**
- React 19 + Vite
- Redux Toolkit + React Redux (state) and TanStack Query (server state)
- React Router v7
- Tailwind CSS
- React Hook Form + Zod (forms & validation)
- Socket.IO Client
- Recharts (dashboards), Lucide React (icons), React Hot Toast (notifications)

**Backend (`server/`)**
- Node.js + Express 5
- MongoDB + Mongoose
- Socket.IO (real-time chat & notifications)
- Redis (ioredis) + Bull (escrow auto-release queue)
- Passport.js (Google & GitHub OAuth)
- JSON Web Tokens (access + refresh)
- Razorpay (payments & webhooks)
- Cloudinary + Multer (image uploads)
- Google Gemini (`@google/genai`) — AI descriptions & dispute risk scoring
- Nodemailer (OTP / transactional email)
- Winston + Morgan (logging), Helmet (security headers), express-rate-limit

## 📂 Project Structure

```
TrustTrade/
├── client/                      # React frontend (Vite)
│   └── src/
│       ├── components/          # auth guards, layout, shared UI
│       ├── pages/                # auth, buyer, seller, admin pages
│       ├── store/                # Redux slices + API client (Axios)
│       ├── hooks/                # useSocket, usePayment
│       └── constants/
│
├── server/                      # Express backend
│   └── src/
│       ├── config/              # db, redis, cloudinary, passport, razorpay
│       ├── controllers/         # auth, product, order, payment, chat, dispute, review, admin, user
│       ├── routes/
│       ├── models/              # user, product, order, dispute, chat, review
│       ├── middlewares/         # auth, error handler, rate limiter
│       ├── sockets/              # Socket.IO setup & helpers
│       ├── jobs/                 # Bull queue — escrow auto-release
│       └── utils/                # jwt, email, logger, apiResponse
│
└── docs/
```

## 🔄 How the Escrow Flow Works

1. **Order placed** — Buyer checks out; an `Order` is created with `escrowStatus: pending`.
2. **Payment** — Buyer pays via Razorpay; on verified payment, order status moves to `funded`. A 2% platform fee and seller wallet credit are recorded in the app database.
3. **Delivery** — Seller ships/delivers; order status updates accordingly.
4. **Release** — Buyer confirmation or a Bull job seven days after seller-marked delivery changes the status to `released` and credits the seller's in-app wallet.
5. **Disputes** — Either party can raise a dispute on a `funded`/`delivered` order instead of releasing funds. Gemini scores the dispute for fraud risk to help admins prioritize review; an admin resolves it in favor of buyer or seller.

## 🚀 Getting Started

### Prerequisites

- Node.js (LTS)
- MongoDB (local or Atlas)
- Redis (local or hosted, e.g. Upstash)
- Accounts/API keys for: Razorpay, Cloudinary, Google OAuth, GitHub OAuth, an SMTP provider, and Google Gemini

### 1. Clone and install

```bash
git clone <repo-url>
cd TrustTrade

# Backend
cd server
npm install

# Frontend
cd ../client
npm install
```

### 2. Configure environment variables

**`server/.env`** (copy from `server/.env.example`):

```env
# Server
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# MongoDB
MONGO_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/trusttrade

# JWT
JWT_ACCESS_SECRET=your_access_secret
JWT_REFRESH_SECRET=your_refresh_secret
JWT_ACCESS_EXPIRES=15m
JWT_REFRESH_EXPIRES=7d

# Redis
REDIS_URL=redis://localhost:6379

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Razorpay
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret

# Google OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

# GitHub OAuth
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret

# Email
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
EMAIL_FROM=TrustTrade <noreply@trusttrade.com>

# Google Gemini (AI descriptions & dispute risk scoring)
GEMINI_API_KEY=your_gemini_api_key

# OAuth Redirect
OAUTH_REDIRECT_URL=http://localhost:5173/auth/callback
```

> **Note:** `GEMINI_API_KEY` is required for AI-generated product descriptions and dispute risk scoring but isn't listed in `server/.env.example` — add it manually as shown above. The AI calls are wrapped in try/catch, so the app keeps working without it; you'll just lose those AI-only features.

**`client/.env`** (copy from `client/.env.example`):

```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
VITE_RAZORPAY_KEY_ID=your_razorpay_key_id
```

### 3. Run the app

```bash
# Terminal 1 — backend (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — frontend (http://localhost:5173)
cd client
npm run dev
```

Visit `http://localhost:5173` and `GET http://localhost:5000/health` to confirm the API is up.

### Demo accounts

To provide ready-to-use buyer, seller, and admin accounts, set `DEMO_MODE=true` in the backend environment and run this once against the same MongoDB database used by the deployed API:

```bash
cd server
npm run seed:demo
```

| Role | Email | Password |
|---|---|---|
| Buyer | `buyer@trusttrade.demo` | `TrustTradeBuyer2026!` |
| Seller | `seller@trusttrade.demo` | `TrustTradeSeller2026!` |
| Admin | `admin@trusttrade.demo` | `TrustTradeAdmin2026!` |

The seed command creates these verified accounts and eight demo listings with product photos. The login screen also has one-click demo sign-in. With `DEMO_MODE=true`, checkout offers a clearly labelled simulated payment for every buyer, even when Razorpay keys are configured; it never charges or transfers money and does not require a gateway OTP. Checkout collects a shipping address and shares it with the seller on the order. Buyer and seller order notifications are saved and remain available after reload. Set `DEMO_MODE=false` when you want actual Razorpay checkout. These credentials are intentionally public for a shared demo, so treat all data and admin actions in that environment as public test data.

The wallet is an application ledger: this repository does not implement real Razorpay escrow custody, bank payouts, or Razorpay refunds. A real deployment must add and reconcile those money movement flows before representing wallet credits as cash that can be withdrawn.

For a hosted backend, configure `INTERNAL_JOB_SECRET` to a long random value. The Bull worker sends that secret to the protected auto-release endpoint. Google/GitHub login only appears when its provider credentials and `BACKEND_URL` are configured. AI descriptions and dispute scoring are optional and need `GEMINI_API_KEY`.

## 📡 Key API Endpoints

| Area | Routes |
|---|---|
| Auth | `POST /api/auth/register`, `/verify-otp`, `/login`, `/refresh-token`, `/logout`, `/forgot-password`, `/reset-password`, `GET /api/auth/google`, `/api/auth/github` |
| Users | `GET /api/users/me`, `PUT /api/users/me`, `GET /api/users/:id` |
| Products | `GET /api/products`, `GET /api/products/:id`, `POST /api/products`, `PUT /api/products/:id`, `DELETE /api/products/:id` |
| Orders | `POST /api/orders`, `GET /api/orders/my`, `GET /api/orders/:id`, `PATCH /api/orders/:id/mark-delivered`, `PATCH /api/orders/:id/cancel` |
| Payments / Escrow | `POST /api/payments/create-order`, `/verify`, `/confirm-delivery/:orderId`, `/release-auto/:orderId` (internal), `GET /api/payments/wallet` |
| Chat | `GET /api/chats`, `GET /api/chats/:id`, `POST /api/chats/start`, `POST /api/chats/:id/messages` |
| Disputes | `POST /api/disputes`, `GET /api/disputes`, `PATCH /api/disputes/:id/resolve` (admin) |
| Reviews | `POST /api/reviews`, `GET /api/reviews/:userId` |
| Admin | `GET /api/admin/stats`, `GET /api/admin/users`, `PATCH /api/admin/users/:id/ban` |

All routes are prefixed with the server's base URL (`http://localhost:5000` in development). Razorpay webhooks are received at `POST /api/payments/webhook`.

## 🔐 User Roles

| Role | Capabilities |
|---|---|
| **Buyer** | Browse/search products, place orders, fund escrow, chat with sellers, confirm delivery, raise disputes, leave reviews |
| **Seller** | Browse and chat, plus create/manage listings, view orders received, mark delivery, and track the in-app wallet ledger |
| **Admin** | Platform stats dashboard, manage/ban users, moderate listings, resolve disputes |

## 🧪 Scripts

**Server**
```bash
npm run dev    # start with nodemon (auto-restart)
npm start      # start in production mode
```

**Client**
```bash
npm run dev      # start Vite dev server
npm run build    # production build
npm run preview  # preview production build locally
npm run lint     # run ESLint
```

## 📦 Deploy on Vercel and Render

The repository includes a Render Blueprint at `render.yaml` and a Vercel SPA rewrite at `client/vercel.json`.

### 1. Deploy the client on Vercel

1. Import this repository into Vercel and set **Root Directory** to `client`.
2. Use the Vite framework preset. Vercel installs the client dependencies and uses `client/vercel.json` for SPA route fallback.
3. Deploy once to get the Vercel site URL. The API will not be connected yet.

### 2. Deploy the API on Render

1. In Render, create a new Blueprint from this GitHub repository. Render reads `render.yaml` and creates the persistent Node web service.
2. Create or choose a MongoDB database and Redis instance (a hosted Redis provider is fine).
3. Set `MONGO_URI`, `REDIS_URL`, and `CLIENT_URL` to your database, Redis, and Vercel site URLs. Leave the generated JWT and `INTERNAL_JOB_SECRET` values in place.
4. Deploy. The Bull worker calls the API through its local service port for auto-release jobs.

The Render service runs `npm ci` and `npm start` from `server/`; `/health` is its health check. The API and Bull worker need a persistent web service, not a serverless function.

### 3. Connect and seed the demo

Set these Vercel Production environment variables (replace the host with the Render service URL), then redeploy the client:

```env
VITE_API_URL=https://<render-service>.onrender.com/api
VITE_SOCKET_URL=https://<render-service>.onrender.com
VITE_GITHUB_OAUTH_ENABLED=false
```

Set `DEMO_MODE=true` on Render for public simulated checkout. The app uses credentialed cross-site cookies, so use the HTTPS production URLs on both hosts.

After the API has connected to MongoDB, open the Render service Shell and run from its `server/` directory:

```bash
npm run seed:demo
```

This pre-seeds the three documented demo accounts and eight sample listings with Unsplash-hosted product photos into the database used by the API. With `DEMO_MODE=true`, one-click demo sign-in can also create a missing demo account and sample listings on first use, and every buyer uses the no-charge simulator even if Razorpay test keys are present. Set `DEMO_MODE=false` only when you intend to test real Razorpay checkout.

Google login remains visible on the login page. The backend needs `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `BACKEND_URL`, with the Google callback URL registered as `https://<render-service>.onrender.com/api/auth/google/callback`. GitHub login is hidden unless `VITE_GITHUB_OAUTH_ENABLED=true` and its provider keys and callback are configured. Cloudinary is needed for uploaded photos; listings can be created without photos. SMTP and Gemini are optional for the demo accounts and simulator.

The demo credentials are public and the admin role can change shared demo data. Do not connect these demo accounts to real payment credentials or production customer data.

## 📄 License

No license file is currently included — add one (e.g. MIT) if you intend to open-source this project.
