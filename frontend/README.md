# CampusNav frontend (React + Vite)
    npm install
    npm run dev        # http://localhost:5173  (needs the backend running on port 5000)
    npm run build

Local development reads the backend API (see src/services/api.js). A production build without VITE_API_URL uses the read-only snapshot in public/demo-data.

The **Campus maps** browser includes the supplied campus overview and Electronics & Communication and Civil & Mechanical floor plans alongside the existing Admin Block maps. Destinations use the existing searchable routing graph. Added building routes and campus paths are provisional until surveyed; no Civil & Mechanical ground-floor photo was supplied.

Review `backend/scripts/migrate-db.js` and back up the database before running `npm run db:migrate` from the repository root. This refreshes the provisional campus paths and supplied floor-map geometry while preserving Admin Block data. To update the static demo snapshot afterward, run `npm --prefix backend run demo:export`.
