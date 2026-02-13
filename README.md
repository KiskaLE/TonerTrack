# Smart Printer Supply Monitor

A full-stack app for monitoring Oki and HP printer consumables via SNMP, storing time-series history in PostgreSQL, and forecasting depletion dates.

## Stack

- Frontend: React + Tailwind CSS + Recharts
- Backend: Node.js + Express + net-snmp
- Database: PostgreSQL
- ORM: Prisma (PostgreSQL datasource)

## Project Layout

- `apps/api`: API service, polling scheduler, prediction engine, Prisma schema
- `apps/web`: Dashboard UI

## Quick Start

1. Install dependencies:
   - `npm install`
2. Configure API env:
   - Copy `apps/api/.env.example` to `apps/api/.env`
3. Generate Prisma client:
   - `npm --workspace apps/api run prisma:generate`
4. Run migrations:
   - `npm --workspace apps/api run prisma:migrate`
5. Start backend:
   - `npm run dev:api`
6. Start frontend:
   - `npm run dev:web`

## Production Docker (Web + API + PostgreSQL)

This repo includes a production-oriented container setup with:
- `postgres` (PostgreSQL 16)
- `api` (Express + Prisma)
- `web` (Nginx serving built React app, reverse-proxying `/api` to API)

### Start stack

```bash
docker compose up --build -d
```

### Open app

- UI: `http://localhost`
- API health: `http://localhost/health`

### Stop stack

```bash
docker compose down
```

### Stop stack and remove database volume

```bash
docker compose down -v
```

### Notes

- API automatically applies Prisma migrations on container start via `prisma migrate deploy`.
- Default database credentials are in `docker-compose.yml` and should be changed for real production.
- Persistent data is stored in Docker volume `postgres_data`.

## API Endpoints

- `GET /health`
- `POST /api/printers`
- `DELETE /api/printers/:printerId`
- `GET /api/printers/dashboard`
- `POST /api/printers/:printerId/poll`
- `GET /api/printers/:printerId/supplies/:supplyItemId/history`
