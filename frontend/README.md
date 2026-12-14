# CampusNav frontend (React + Vite)
    npm install
    npm run dev        # http://localhost:5173  (needs the backend running on port 5000)
    npm run build

Local development reads the backend API (see src/services/api.js). A production build without VITE_API_URL uses the static snapshot in public/demo-data.

The **Campus maps** browser displays the supplied campus and floor-plan images without duplicate vector room boxes. Active route lines and destination markers remain available over the original images. Existing vector-only maps remain unchanged. Destinations use the searchable routing graph; added building routes and campus paths are provisional until surveyed.

Review `backend/scripts/migrate-db.js` and back up the database before running `npm run db:migrate` from the repository root. This refreshes the supplied plan images, routing geometry, and provisional campus paths while preserving Admin Block data. To update the static site snapshot afterward, run `npm --prefix backend run demo:export`.
