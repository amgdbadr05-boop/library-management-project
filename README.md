# Library Management API

Express REST API using MongoDB Atlas, Prisma 6, Jest and Supertest.

## Features

- Maintenance mode: when `MAINTENANCE=true`, all requests except `GET /health` return 503 with `Retry-After`.
- Borrow endpoint: `POST /api/books/:id/borrow`.
- Return endpoint: `POST /api/books/:id/return`.
- Members may return only their own active loan; librarians may return any active loan.
- Return updates `returnedAt` and increments book stock in one Prisma transaction.
- Members may have at most three unreturned loans; a fourth borrow returns 409.

## Why the loan limit is in the service

The loan limit is business logic because it requires querying the database for a member's active loans. Authentication and role checks belong in middleware; the service owns the borrowing rules and database operations.

## Requirements

- Node.js (LTS recommended)
- MongoDB Atlas or a MongoDB replica set (MongoDB transactions require a replica set)

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and replace `DB_USERNAME`, `DB_PASSWORD`, and `YOUR_CLUSTER` with your Atlas values. Use a dedicated test database in the URI, for example `library_test`.

3. Generate Prisma Client and sync the schema:

   ```bash
   npx prisma generate
   npx prisma db push
   ```

4. Run tests:

   ```bash
   npm test
   ```

5. Start the API:

   ```bash
   npm start
   ```

## Important test database warning

The test suite deletes all `Loan` and `Book` documents in the database specified by `DATABASE_URL` before each test. Never point `.env` at a production database when running `npm test`. Use a separate database such as `library_test`.

## Authentication

The production authentication middleware expects a JWT Bearer token whose payload contains `id` (or `sub`) and `role` (`MEMBER` or `LIBRARIAN`). The `x-user-id` and `x-user-role` headers are used only by the automated tests.

## API examples

- `GET /health`
- `POST /api/books/:id/borrow` (Bearer JWT; MEMBER)
- `POST /api/books/:id/return` (Bearer JWT; MEMBER or LIBRARIAN)

Set `MAINTENANCE=true` in `.env` to enable maintenance mode. Restart the server after changing environment variables.
