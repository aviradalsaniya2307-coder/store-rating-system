# Store Rating Management System

Full-stack starter implementation: NestJS + Prisma + PostgreSQL + React/Vite.

## Requirements
- Node.js 20+
- PostgreSQL 15+
- npm

## Backend setup
```bash
cd backend
cp .env.example .env
# Set DATABASE_URL and JWT_SECRET in .env
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run seed
npm run start:dev
```
Swagger: http://localhost:3000/api/docs

Seeded admin:
- email: admin@example.com
- password: Admin@123

## Frontend setup
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Frontend: http://localhost:5173

## Roles
- ADMIN: manages users and stores; dashboard totals and listings.
- USER: public signup, browse/search stores, submit/update one rating per store.
- STORE_OWNER: sees their store's average and rating submissions.

## Notes
- Change the seeded admin password before deployment.
- Configure CORS and secrets for your environment.
- This is a development-ready challenge implementation. Add production deployment,
  email verification, rate limiting, refresh-token rotation, and automated tests
  before using it for real users.
