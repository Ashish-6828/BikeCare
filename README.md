# MV OIL — Wholesale Oil Stockist & Distribution Management System

MV OIL is a full-stack SaaS platform tailored for Indian wholesale engine oil & lubricants stockists and distributors (specializing in Hero Genuine engine oils and wholesale oil supply).

---

## Tech Stack

- **Frontend:** React 19 (JSX + Vite), Tailwind CSS v4, Radix/Shadcn-style UI components, Lucide Icons, Recharts, Framer Motion, React Router v7, Axios (with JWT auto-refresh), React Hook Form + Zod, jsPDF + AutoTable, Sonner toasts
- **Backend:** Node.js, Express.js, MongoDB + Mongoose ODM, JWT (Access + Refresh tokens), bcryptjs, Zod validation, Rate Limiting, Helmet, Multer + Cloudinary (with local `/uploads` fallback), OpenAI SDK

---

## Project Structure

```
motodesk-pro/
├── backend/
│   ├── src/
│   │   ├── config/            # env, MongoDB/Mongoose connection, cloudinary/multer
│   │   ├── controllers/       # Route handlers
│   │   ├── middleware/        # auth, RBAC, validation, error handler
│   │   ├── models/            # 19 shop-isolated Mongoose models
│   │   ├── routes/            # Express API routes
│   │   ├── seed/              # Realistic Indian bike shop & Hero oil seed data
│   │   ├── services/          # Business logic & atomic stock/financial ops
│   │   ├── utils/             # Formatters, sequential doc numbers, audit logs
│   │   ├── validators/        # Zod schemas
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   └── .env.example
├── frontend/
│   ├── public/logo.svg
│   └── src/
│       ├── components/        # ui/, layout/, common/
│       ├── context/           # AuthContext + Theme/Preferences state
│       ├── layouts/           # DashboardLayout, AuthLayout
│       ├── pages/             # All 12 business modules + Login
│       ├── routes/            # Protected & public routing
│       ├── services/          # Axios API client & service wrappers
│       ├── styles/            # Dark/light CSS theme variables
│       └── utils/             # INR formatters, CSV & PDF generators
└── package.json
```

---

## Local Development Setup

### 1. Ensure MongoDB is Running
Make sure your local MongoDB Server is running on `127.0.0.1:27017` (or set `MONGODB_URI` in `backend/.env` to your MongoDB Atlas URI).

### 2. Configure Environment Variables
```bash
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env
```

### 3. Install Dependencies
```bash
npm run install:all
```

### 4. Seed MongoDB Database
```bash
npm run seed
```

### 5. Run Full-Stack Development Servers
```bash
npm run dev
```
- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:5000/api/health

### Seeded Demo Credentials
- **Admin (Owner):** `rajesh@motodesk.in` / `Admin@123`
- **Staff (Advisor):** `amit@motodesk.in` / `Staff@123`

---

## Testing & Verification

```bash
# Run backend unit & integration tests
npm test --prefix backend

# Build production frontend bundle
npm run build --prefix frontend
```
