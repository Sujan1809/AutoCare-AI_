import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.js';
import { evaluateVehicleRisk } from './ml/predictor.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Vercel serverless deployment directories are read-only; use OS temp dir there
const dataDir = process.env.VERCEL
  ? path.join(os.tmpdir(), 'autocare-data')
  : path.resolve(__dirname, '../data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'autocare.sqlite');
export const db = new DatabaseSync(dbPath);

export function initDatabase() {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      year INTEGER NOT NULL,
      make TEXT NOT NULL,
      model TEXT NOT NULL,
      vin TEXT NOT NULL,
      mileage INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sensor_readings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL,
      engine_temp REAL NOT NULL,
      battery_voltage REAL NOT NULL,
      vibration_level REAL NOT NULL,
      mileage INTEGER NOT NULL,
      failure_risk_score INTEGER NOT NULL,
      health_score INTEGER NOT NULL,
      risk_level TEXT NOT NULL,
      recorded_at TEXT NOT NULL,
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS service_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL,
      service_date TEXT NOT NULL,
      mileage INTEGER NOT NULL,
      service_type TEXT NOT NULL,
      cost REAL NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL,
      component TEXT NOT NULL,
      severity TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      recommended_action TEXT NOT NULL,
      estimated_window TEXT NOT NULL DEFAULT 'Soon',
      resolved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
    );
  `);

  // Ensure demo account exists
  const demoEmail = 'demo@autocare.ai';
  const existingDemo = db.prepare('SELECT id FROM users WHERE email = ?').get(demoEmail);
  if (!existingDemo) {
    const info = db
      .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
      .run('Alex Mercer', demoEmail, hashPassword('demo1234'));
    seedVehicleForUser(Number(info.lastInsertRowid));
  }
}

export function seedVehicleForUser(userId) {
  const vehicleInfo = db
    .prepare(
      'INSERT INTO vehicles (user_id, name, year, make, model, vin, mileage) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(userId, '2022 Sedan', 2022, 'Apex', 'Touring 2.0T Sedan', '1HGCM82633A042819', 68500);

  const vehicleId = Number(vehicleInfo.lastInsertRowid);

  // 5 realistic past service entries
  const services = [
    {
      serviceDate: '2026-03-18',
      mileage: 42000,
      serviceType: 'Brake Service',
      cost: 340.0,
      notes: 'Replaced front ceramic brake pads and resurfaced rotors.',
    },
    {
      serviceDate: '2026-06-05',
      mileage: 49200,
      serviceType: 'Coolant & Radiator Flush',
      cost: 165.0,
      notes: 'Flushed coolant circuit, pressure tested hoses, replaced cap.',
    },
    {
      serviceDate: '2026-08-22',
      mileage: 54100,
      serviceType: 'Tire Rotation & Alignment',
      cost: 110.0,
      notes: 'Four-wheel alignment and balanced all-season tires.',
    },
    {
      serviceDate: '2026-10-14',
      mileage: 59800,
      serviceType: 'Oil Change',
      cost: 89.5,
      notes: 'Full synthetic 5W-30 oil and OEM filter replacement.',
    },
    {
      serviceDate: '2026-11-20',
      mileage: 64300,
      serviceType: 'Electrical & Battery Check',
      cost: 75.0,
      notes: 'Battery load test noted early sulfation; serpentine belt nominal.',
    },
  ];

  const insertService = db.prepare(
    'INSERT INTO service_records (vehicle_id, service_date, mileage, service_type, cost, notes) VALUES (?, ?, ?, ?, ?, ?)'
  );
  for (const s of services) {
    insertService.run(vehicleId, s.serviceDate, s.mileage, s.serviceType, s.cost, s.notes);
  }

  // 10 historical sensor logs leading up to today at 68,500 km
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const historicalPoints = [
    { daysAgo: 14, temp: 88.4, volt: 13.85, vib: 1.55, mileage: 67120 },
    { daysAgo: 12, temp: 89.1, volt: 13.78, vib: 1.62, mileage: 67310 },
    { daysAgo: 10, temp: 90.2, volt: 13.62, vib: 1.78, mileage: 67500 },
    { daysAgo: 8, temp: 89.6, volt: 13.45, vib: 1.85, mileage: 67690 },
    { daysAgo: 6, temp: 91.5, volt: 13.15, vib: 2.04, mileage: 67890 },
    { daysAgo: 5, temp: 92.8, volt: 12.92, vib: 2.18, mileage: 68040 },
    { daysAgo: 4, temp: 93.4, volt: 12.74, vib: 2.25, mileage: 68180 },
    { daysAgo: 2, temp: 94.1, volt: 12.48, vib: 2.38, mileage: 68320 },
    { daysAgo: 1, temp: 95.0, volt: 12.31, vib: 2.49, mileage: 68420 },
    { daysAgo: 0, temp: 95.8, volt: 12.16, vib: 2.58, mileage: 68500 },
  ];

  const insertSensor = db.prepare(`
    INSERT INTO sensor_readings (
      vehicle_id, engine_temp, battery_voltage, vibration_level, mileage,
      failure_risk_score, health_score, risk_level, recorded_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const priorReadings = [];
  let latestEval = null;

  for (const pt of historicalPoints) {
    const recordedAt = new Date(now - pt.daysAgo * dayMs).toISOString();
    const readingObj = {
      engineTemp: pt.temp,
      batteryVoltage: pt.volt,
      vibrationLevel: pt.vib,
      mileage: pt.mileage,
      recordedAt,
    };
    const prediction = evaluateVehicleRisk({
      reading: readingObj,
      history: [...priorReadings].reverse(),
      serviceRecords: services,
      vehicle: { year: 2022, make: 'Apex', model: 'Touring 2.0T Sedan', mileage: pt.mileage },
    });
    insertSensor.run(
      vehicleId,
      pt.temp,
      pt.volt,
      pt.vib,
      pt.mileage,
      prediction.failureRiskScore,
      prediction.healthScore,
      prediction.riskLevel,
      recordedAt
    );
    priorReadings.push(readingObj);
    latestEval = prediction;
  }

  if (latestEval && latestEval.generatedAlerts.length > 0) {
    syncAlertsForVehicle(vehicleId, latestEval.generatedAlerts);
  }

  return vehicleId;
}

export function syncAlertsForVehicle(vehicleId, generatedAlerts) {
  // Mark old unresolved alerts as resolved if they are no longer active, or replace active alerts cleanly
  db.prepare('DELETE FROM alerts WHERE vehicle_id = ? AND resolved = 0').run(vehicleId);
  const insertAlert = db.prepare(`
    INSERT INTO alerts (
      vehicle_id, component, severity, title, description, recommended_action, estimated_window, resolved
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0)
  `);
  for (const a of generatedAlerts) {
    insertAlert.run(
      vehicleId,
      a.component,
      a.severity,
      a.title,
      a.description,
      a.recommendedAction,
      a.estimatedWindow
    );
  }
}

export function getPrimaryVehicle(userId) {
  return db.prepare('SELECT * FROM vehicles WHERE user_id = ? ORDER BY id ASC LIMIT 1').get(userId);
}
