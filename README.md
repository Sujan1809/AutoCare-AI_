# AutoCare AI — Predictive Vehicle Maintenance & Telemetry

Full-stack prototype for a GenAI-powered vehicle predictive maintenance system built with **React (Vite + Tailwind CSS + Recharts)**, **Node.js / Express**, and **SQLite (`node:sqlite`)**.

## Features

- **Authentication & Session Persistence**: Sign-up, login, HMAC-signed session tokens, and **Quick Demo Login** pre-loaded with a 2022 Sedan (`68,500 km`, 10 historical sensor readings, and 5 service records).
- **Vehicle Health Monitoring Dashboard**: Real-time Health Score (`0–100%`), Active Alerts count, Odometer Mileage, Failure Risk Level (`Low` / `Medium` / `High` / `Critical`), and interactive Recharts trend graphs for Engine Temperature, Battery Voltage, Vibration, and Subsystem Risk.
- **Live Sensor Data Simulator**: Adjust Engine Temperature (`°C`), Battery Voltage (`V`), Vibration (`mm/s`), and Mileage (`km`) or trigger presets (`Normal Driving`, `Overheating Warning`, `Battery Degradation`, `Critical Engine Vibration`) to execute the ML risk-scoring model immediately.
- **Predictive ML Risk Engine** (`server/src/ml/predictor.js`): Multi-factor weighted & sigmoid scoring model incorporating sensor readings, short-term trend slopes, and mileage-based service intervals.
- **Maintenance Alerts & Service History**: Component-specific alerts with preventive repair actions, plus a searchable/filterable service history table with an "Add Service Record" form that recalculates ML risk on save.
- **GenAI Maintenance Assistant** (`server/src/ai/assistant.js`): Slide-out diagnostic copilot supporting `OPENAI_API_KEY` or `GEMINI_API_KEY` in `server/.env`, with a built-in smart diagnostic fallback so it works immediately without external keys.

## Setup & Running Locally

### 1. Install Dependencies

```bash
npm --prefix server install
npm --prefix client install
```

*(Optional)* Copy `server/.env.example` to `server/.env` and add your `OPENAI_API_KEY` or `GEMINI_API_KEY`. If omitted, the built-in Smart Diagnostic Engine works out of the box, and the SQLite database auto-seeds on first run.

### 2. Start the App

**Option 1 (One-Click on Windows):** Double-click `start-app.bat` to launch both servers and open `http://localhost:5173/` automatically.

**Option 2 (Manual Terminals):**

```bash
# Terminal 1: Backend (http://localhost:5000)
npm --prefix server run dev

# Terminal 2: Frontend (http://localhost:5173)
npm --prefix client run dev
```
