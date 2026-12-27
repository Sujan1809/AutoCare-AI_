import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import {
  db,
  initDatabase,
  seedVehicleForUser,
  syncAlertsForVehicle,
  getPrimaryVehicle,
} from './db.js';
import { authMiddleware, createToken, hashPassword, verifyPassword } from './auth.js';
import { evaluateVehicleRisk } from './ml/predictor.js';
import { generateAssistantReply } from './ai/assistant.js';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(cors());
app.use(express.json());

function buildDashboardPayload(userId) {
  let vehicle = getPrimaryVehicle(userId);
  if (!vehicle) {
    seedVehicleForUser(userId);
    vehicle = getPrimaryVehicle(userId);
  }

  const readingsDesc = db
    .prepare('SELECT * FROM sensor_readings WHERE vehicle_id = ? ORDER BY id DESC LIMIT 30')
    .all(vehicle.id);

  const serviceRecords = db
    .prepare('SELECT * FROM service_records WHERE vehicle_id = ? ORDER BY service_date DESC, id DESC')
    .all(vehicle.id);

  const latestRaw = readingsDesc[0] || {
    engine_temp: 90,
    battery_voltage: 13.8,
    vibration_level: 1.8,
    mileage: vehicle.mileage,
    recorded_at: new Date().toISOString(),
  };

  const prediction = evaluateVehicleRisk({
    reading: {
      engineTemp: latestRaw.engine_temp,
      batteryVoltage: latestRaw.battery_voltage,
      vibrationLevel: latestRaw.vibration_level,
      mileage: latestRaw.mileage,
      recordedAt: latestRaw.recorded_at,
    },
    history: readingsDesc.slice(1).map((r) => ({
      engineTemp: r.engine_temp,
      batteryVoltage: r.battery_voltage,
      vibrationLevel: r.vibration_level,
      mileage: r.mileage,
      recordedAt: r.recorded_at,
    })),
    serviceRecords: serviceRecords.map((s) => ({
      serviceDate: s.service_date,
      mileage: s.mileage,
      serviceType: s.service_type,
      cost: s.cost,
      notes: s.notes,
    })),
    vehicle,
  });

  const activeAlerts = db
    .prepare(
      `SELECT * FROM alerts WHERE vehicle_id = ? AND resolved = 0
       ORDER BY CASE severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 ELSE 3 END, id DESC`
    )
    .all(vehicle.id);

  const resolvedAlertsCount = db
    .prepare('SELECT COUNT(*) as count FROM alerts WHERE vehicle_id = ? AND resolved = 1')
    .get(vehicle.id).count;

  return {
    vehicle,
    latestReading: latestRaw,
    readings: [...readingsDesc].reverse(), // chronological for charts
    prediction,
    alerts: activeAlerts,
    resolvedAlertsCount,
    serviceRecords,
    aiMode: process.env.OPENAI_API_KEY
      ? 'OpenAI LLM'
      : process.env.GEMINI_API_KEY
        ? 'Google Gemini LLM'
        : 'Smart Diagnostic Engine',
  };
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Auth endpoints
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name?.trim() || !email?.trim() || !password || String(password).length < 6) {
    return res.status(400).json({
      error: 'Please provide name, valid email, and password (at least 6 characters).',
    });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const info = db
    .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run(name.trim(), normalizedEmail, hashPassword(password));

  const userId = Number(info.lastInsertRowid);
  seedVehicleForUser(userId);

  const user = { id: userId, name: name.trim(), email: normalizedEmail };
  const token = createToken(user);
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const record = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
  if (!record || !verifyPassword(password, record.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const user = { id: record.id, name: record.name, email: record.email };
  const token = createToken(user);
  res.json({ token, user });
});

app.post('/api/auth/demo', (_req, res) => {
  const demoEmail = 'demo@autocare.ai';
  const record = db.prepare('SELECT id, name, email FROM users WHERE email = ?').get(demoEmail);
  if (!record) {
    return res.status(500).json({ error: 'Demo user is not initialized.' });
  }
  const user = { id: record.id, name: record.name, email: record.email };
  const token = createToken(user);
  res.json({ token, user });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }
  res.json({ user });
});

// Dashboard aggregate endpoint
app.get('/api/dashboard', authMiddleware, (req, res) => {
  const payload = buildDashboardPayload(req.user.id);
  res.json(payload);
});

// Submit live sensor data & run ML risk model
app.post('/api/sensors', authMiddleware, (req, res) => {
  const { engineTemp, batteryVoltage, vibrationLevel, mileage } = req.body || {};

  const tempNum = Number(engineTemp);
  const voltNum = Number(batteryVoltage);
  const vibNum = Number(vibrationLevel);
  const mileageNum = Number(mileage);

  if (
    !Number.isFinite(tempNum) ||
    !Number.isFinite(voltNum) ||
    !Number.isFinite(vibNum) ||
    !Number.isFinite(mileageNum) ||
    tempNum < 0 ||
    tempNum > 200 ||
    voltNum < 5 ||
    voltNum > 20 ||
    vibNum < 0 ||
    vibNum > 30 ||
    mileageNum < 0
  ) {
    return res.status(400).json({ error: 'Sensor readings are missing or out of valid physical bounds.' });
  }

  const vehicle = getPrimaryVehicle(req.user.id);
  const priorReadings = db
    .prepare('SELECT * FROM sensor_readings WHERE vehicle_id = ? ORDER BY id DESC LIMIT 10')
    .all(vehicle.id);
  const serviceRecords = db
    .prepare('SELECT * FROM service_records WHERE vehicle_id = ? ORDER BY service_date DESC, id DESC')
    .all(vehicle.id);

  const recordedAt = new Date().toISOString();
  const prediction = evaluateVehicleRisk({
    reading: {
      engineTemp: tempNum,
      batteryVoltage: voltNum,
      vibrationLevel: vibNum,
      mileage: mileageNum,
      recordedAt,
    },
    history: priorReadings.map((r) => ({
      engineTemp: r.engine_temp,
      batteryVoltage: r.battery_voltage,
      vibrationLevel: r.vibration_level,
      mileage: r.mileage,
      recordedAt: r.recorded_at,
    })),
    serviceRecords: serviceRecords.map((s) => ({
      serviceDate: s.service_date,
      mileage: s.mileage,
      serviceType: s.service_type,
      cost: s.cost,
      notes: s.notes,
    })),
    vehicle,
  });

  db.prepare(
    `INSERT INTO sensor_readings (
      vehicle_id, engine_temp, battery_voltage, vibration_level, mileage,
      failure_risk_score, health_score, risk_level, recorded_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    vehicle.id,
    tempNum,
    voltNum,
    vibNum,
    mileageNum,
    prediction.failureRiskScore,
    prediction.healthScore,
    prediction.riskLevel,
    recordedAt
  );

  if (mileageNum > vehicle.mileage) {
    db.prepare('UPDATE vehicles SET mileage = ? WHERE id = ?').run(mileageNum, vehicle.id);
  }

  syncAlertsForVehicle(vehicle.id, prediction.generatedAlerts);

  res.status(201).json(buildDashboardPayload(req.user.id));
});

// Resolve/acknowledge an alert
app.patch('/api/alerts/:id/resolve', authMiddleware, (req, res) => {
  const alertId = Number(req.params.id);
  const vehicle = getPrimaryVehicle(req.user.id);
  const alert = db.prepare('SELECT * FROM alerts WHERE id = ? AND vehicle_id = ?').get(alertId, vehicle.id);
  if (!alert) {
    return res.status(404).json({ error: 'Alert not found.' });
  }
  db.prepare('UPDATE alerts SET resolved = 1 WHERE id = ?').run(alertId);
  res.json(buildDashboardPayload(req.user.id));
});

// Service records CRUD
app.get('/api/services', authMiddleware, (req, res) => {
  const vehicle = getPrimaryVehicle(req.user.id);
  const records = db
    .prepare('SELECT * FROM service_records WHERE vehicle_id = ? ORDER BY service_date DESC, id DESC')
    .all(vehicle.id);
  res.json({ serviceRecords: records });
});

app.post('/api/services', authMiddleware, (req, res) => {
  const { serviceDate, mileage, serviceType, cost, notes } = req.body || {};
  if (!serviceDate || !serviceType?.trim() || !Number.isFinite(Number(mileage))) {
    return res.status(400).json({ error: 'Service date, mileage, and service type are required.' });
  }

  const vehicle = getPrimaryVehicle(req.user.id);
  const mileageNum = Number(mileage);
  const costNum = Number(cost || 0);

  db.prepare(
    'INSERT INTO service_records (vehicle_id, service_date, mileage, service_type, cost, notes) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(vehicle.id, serviceDate, mileageNum, serviceType.trim(), costNum, String(notes || '').trim());

  if (mileageNum > vehicle.mileage) {
    db.prepare('UPDATE vehicles SET mileage = ? WHERE id = ?').run(mileageNum, vehicle.id);
  }

  // Re-evaluate risk & alerts with updated service records
  const latestRaw = db
    .prepare('SELECT * FROM sensor_readings WHERE vehicle_id = ? ORDER BY id DESC LIMIT 1')
    .get(vehicle.id);
  if (latestRaw) {
    const payload = buildDashboardPayload(req.user.id);
    db.prepare(
      'UPDATE sensor_readings SET failure_risk_score = ?, health_score = ?, risk_level = ? WHERE id = ?'
    ).run(
      payload.prediction.failureRiskScore,
      payload.prediction.healthScore,
      payload.prediction.riskLevel,
      latestRaw.id
    );
    syncAlertsForVehicle(vehicle.id, payload.prediction.generatedAlerts);
  }

  res.status(201).json(buildDashboardPayload(req.user.id));
});

app.delete('/api/services/:id', authMiddleware, (req, res) => {
  const recordId = Number(req.params.id);
  const vehicle = getPrimaryVehicle(req.user.id);
  const existing = db
    .prepare('SELECT id FROM service_records WHERE id = ? AND vehicle_id = ?')
    .get(recordId, vehicle.id);
  if (!existing) {
    return res.status(404).json({ error: 'Service record not found.' });
  }
  db.prepare('DELETE FROM service_records WHERE id = ?').run(recordId);
  res.json(buildDashboardPayload(req.user.id));
});

// GenAI Maintenance Assistant chat endpoint
app.post('/api/assistant/chat', authMiddleware, async (req, res) => {
  const { message, history } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'Message cannot be empty.' });
  }

  const dashboard = buildDashboardPayload(req.user.id);
  const result = await generateAssistantReply({
    message: String(message).trim(),
    history: Array.isArray(history) ? history : [],
    context: {
      vehicle: dashboard.vehicle,
      latestReading: dashboard.latestReading,
      prediction: dashboard.prediction,
      alerts: dashboard.alerts,
      serviceRecords: dashboard.serviceRecords,
    },
  });

  res.json(result);
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`AutoCare AI Backend running on http://localhost:${PORT}`);
  });
}

export default app;
