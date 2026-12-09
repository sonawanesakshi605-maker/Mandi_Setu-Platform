# MANDISETU – Transparent Markets & Collective Selling for Farmers

Built for **PromptWars × HackAegis (Problem Statement 2)**.

## Key Features
- **Live Mandi Price Intelligence**: Integrates official `data.gov.in` AGMARKNET API (`DATA_GOV_API_KEY`) for Onion, Tomato, Potato, Soybean, Cotton, Wheat, and Tur Dal. Strictly verifies live records before showing a `LIVE` badge and falls back transparently to a clearly labelled Reference Fallback Dataset when inactive.
- **Smart Net Realization Comparison**: Computes `Net Realization = Gross Selling Value − Transportation Cost − Handling Cost − Other Costs` across mandis with non-guarantee disclaimers.
- **AI Selling Assistant (Gemini)**: Backend `@google/genai` integration grounded in retrieved mandi data in **English, Hindi, and Marathi**, with grounded offline fallback.
- **Weather & Farming Advisories**: OpenWeatherMap integration (`WEATHER_API_KEY`) showing temperature, humidity, rainfall probability, weather alerts, and farming recommendations.
- **Nearby APMC Markets & Directions**: Geolocation + Haversine distance (and optional Google Maps Distance Matrix via `MAPS_API_KEY`) with direct Google Maps turn-by-turn links.
- **Role-Based Dashboards**: Farmer Dashboard (with Crop Management), Buyer Dashboard, FPO Collective Selling, 8-stage Order Tracking with WebSocket updates (`/ws`), and Admin Governance Dashboard.
- **Multilingual & Accessible (WCAG 2.2 AA)**: EN / HI / MR switcher, skip-to-content link, visible focus rings, and responsive mobile-first design.

## Environment Configuration
Copy `backend/.env.example` to `backend/.env` and set your keys:
- `GEMINI_API_KEY` (Google AI Studio)
- `DATA_GOV_API_KEY` (data.gov.in AGMARKNET)
- `WEATHER_API_KEY` (OpenWeatherMap)
- `MAPS_API_KEY` (Google Maps Distance Matrix, optional)
- `DATABASE_URL` (PostgreSQL / Supabase connection string, optional — defaults to built-in SQLite)
- `JWT_SECRET` (Strong random secret)

## Local Setup & Testing
```powershell
cd backend && npm install && npm test
cd ../frontend && npm install && npm test && npm run build
```
Start both servers locally:
```powershell
cd backend && npm run dev
cd frontend && npm run dev
```

## Deployment Instructions
### Frontend (Vercel)
1. Import this repository in Vercel and set **Root Directory** to `frontend`.
2. Build Command: `npm run build` | Output Directory: `dist`.
3. Update `frontend/vercel.json` `/api/(.*)` destination to your deployed Render backend URL.

### Backend (Render)
1. Use the included `render.yaml` Blueprint (or create a Web Service with **Root Directory** `backend`).
2. Build Command: `npm install` | Start Command: `npm start`.
3. Set `GEMINI_API_KEY`, `DATA_GOV_API_KEY`, `WEATHER_API_KEY`, `MAPS_API_KEY`, `DATABASE_URL`, `JWT_SECRET`, and `FRONTEND_URL` in Render Environment Variables.
