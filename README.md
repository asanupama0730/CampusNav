# CampusNav: React + Node.js + MySQL

Smart campus navigation for the SMVITM Admin Block (Basement, Ground, First, Second, Third floors).

```
campusnav-fullstack/
├─ database/    schema.sql (tables) · seed.sql (all maps, rooms, people) · tools/ (regenerates seed.sql)
├─ backend/     Node.js + Express + mysql2  (reads MySQL, finds routes, locates users)
├─ frontend/    React + Vite                (the website; talks only to the backend API)
└─ package.json root shortcuts
```

## 1. Requirements
Node.js 18+ and MySQL 8 (or MariaDB 10.5+) running on your computer.

## 2. Set up (once)
```
npm install                       # installs "concurrently" for the shortcut below
npm run install:all               # backend + frontend packages
```
Open `backend/.env` and set your MySQL login:
```
DB_USER=root
DB_PASSWORD=your-mysql-password
```
Create the tables and load the data:
```
npm run db:init
```
You should see: `Database "campusnav" ready: 70 rooms, 160 nodes, 169 edges.`

## 3. Run
```
npm run dev        # starts the API (port 5000) and the website (port 5173) together
npm test           # 13 tests: routes, stairs/lift rules, SQL search, QR/beacon locate
```
Open http://localhost:5173. Or run the two parts in separate terminals:
`npm run dev --prefix backend` and `npm run dev --prefix frontend`.

## Where the data lives (MySQL tables)
| Table | Holds |
|---|---|
| floors, floor_shapes | the digital maps (every room, corridor, stair, lift, balcony shape) |
| nodes, edges | the walking graph: doors, corridor points, stairs, lifts and their distances |
| rooms, people | destinations, Principal / Dean / HODs and their rooms |
| beacons, qr_checkpoints | Bluetooth beacon ids and QR links for locating the user |

Change a name in MySQL, then restart the backend (or set `GRAPH_REFRESH_SECONDS=60` in `backend/.env`).

## API (backend)
`GET /api/health · /floors · /places · /faculty · /search?q=` and `POST /api/route {startNodeId,endNodeId,accessible}` · `POST /api/locate {qr | beacons | gps}`

Normal route = stairs only. "Step-free route" = lifts only.

## Deploy
- Database: any hosted MySQL (PlanetScale, Railway, Aiven, Clever Cloud). Run `npm run db:init` against it.
- Backend: Render / Railway. Set the DB_* variables and `CORS_ORIGIN=https://your-site.vercel.app`.
- Frontend: Vercel, root directory `frontend`, variable `VITE_API_URL=https://your-backend-address`.

## Notes
- Distances are estimates from the drawings; replace after surveying. Beacon ids are placeholders.
- QR codes: `https://<your-site>/?start=<NODE_ID>` (all listed in the `qr_checkpoints` table).
- GPS places a user at the entrance only if you set `ENTRANCE_LAT` and `ENTRANCE_LNG` in `backend/.env`.
- Changing the drawings: edit `database/tools/source/`, run `node generate-seed.mjs` there, then `npm run db:init`.
