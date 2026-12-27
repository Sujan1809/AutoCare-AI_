/**
 * Predictive Risk-Scoring Module
 * Combines weighted multi-factor logistic scoring, sensor anomaly detection,
 * short-horizon trend slope analysis, and mileage-based service debt.
 */

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

const sigmoid = (z) => 1 / (1 + Math.exp(-z));

/**
 * Find the highest mileage at which a matching service type was performed.
 */
function findLastServiceMileage(serviceRecords, keywords) {
  let maxMileage = 0;
  for (const rec of serviceRecords) {
    const type = (rec.serviceType || '').toLowerCase();
    const notes = (rec.notes || '').toLowerCase();
    if (keywords.some((kw) => type.includes(kw) || notes.includes(kw))) {
      if (Number(rec.mileage) > maxMileage) {
        maxMileage = Number(rec.mileage);
      }
    }
  }
  return maxMileage;
}

/**
 * Compute linear trend delta across recent readings (newest minus oldest).
 */
function computeRecentTrend(history, field) {
  if (!Array.isArray(history) || history.length < 2) return 0;
  const recent = history.slice(0, 4); // assumes newest first
  const newest = Number(recent[0]?.[field] ?? 0);
  const oldest = Number(recent[recent.length - 1]?.[field] ?? newest);
  return newest - oldest;
}

export function evaluateVehicleRisk({ reading, history = [], serviceRecords = [], vehicle = {} }) {
  const engineTemp = Number(reading.engineTemp ?? 90);
  const batteryVoltage = Number(reading.batteryVoltage ?? 13.8);
  const vibrationLevel = Number(reading.vibrationLevel ?? 1.8);
  const mileage = Number(reading.mileage ?? vehicle.mileage ?? 0);

  // Service interval debts (in km)
  const lastOilMileage = findLastServiceMileage(serviceRecords, ['oil', 'lubrication', 'synthetic']);
  const lastBrakeMileage = findLastServiceMileage(serviceRecords, ['brake', 'pad', 'rotor']);
  const lastCoolantMileage = findLastServiceMileage(serviceRecords, ['coolant', 'radiator', 'thermostat']);
  const lastBatteryMileage = findLastServiceMileage(serviceRecords, ['battery', 'alternator', 'electrical']);

  const kmSinceOil = Math.max(0, mileage - lastOilMileage);
  const kmSinceBrake = Math.max(0, mileage - lastBrakeMileage);
  const kmSinceCoolant = Math.max(0, mileage - lastCoolantMileage);
  const kmSinceBattery = Math.max(0, mileage - lastBatteryMileage);

  // Short-horizon trends
  const tempTrend = computeRecentTrend([reading, ...history], 'engineTemp');
  const voltTrend = computeRecentTrend([reading, ...history], 'batteryVoltage');
  const vibTrend = computeRecentTrend([reading, ...history], 'vibrationLevel');

  // 1. Cooling System Risk (0-100)
  let coolingScore = 8;
  if (engineTemp > 95) {
    const excess = engineTemp - 95;
    coolingScore = clamp(15 + sigmoid((excess - 9) * 0.28) * 82, 8, 99);
  } else if (engineTemp < 65) {
    // Thermostat stuck open / cold sensor anomaly
    coolingScore = clamp(25 + (65 - engineTemp) * 1.2, 15, 65);
  }
  if (kmSinceCoolant > 40000) {
    coolingScore = clamp(coolingScore + Math.min(18, (kmSinceCoolant - 40000) / 1500), 0, 99);
  }
  if (tempTrend > 8 && engineTemp > 94) {
    coolingScore = clamp(coolingScore + 8, 0, 99);
  }
  coolingScore = Math.round(coolingScore);

  // 2. Alternator & Battery Risk (0-100)
  let electricalScore = 7;
  if (batteryVoltage < 12.6) {
    const deficit = 12.6 - batteryVoltage;
    electricalScore = clamp(14 + sigmoid((deficit - 0.65) * 3.1) * 84, 7, 99);
  } else if (batteryVoltage > 14.7) {
    // Overcharging regulator fault
    const over = batteryVoltage - 14.7;
    electricalScore = clamp(24 + over * 42, 15, 96);
  }
  if (kmSinceBattery > 50000) {
    electricalScore = clamp(electricalScore + 12, 0, 99);
  }
  if (voltTrend < -0.6 && batteryVoltage < 12.5) {
    electricalScore = clamp(electricalScore + 8, 0, 99);
  }
  electricalScore = Math.round(electricalScore);

  // 3. Engine Mounts & Bearings Risk (0-100)
  let vibrationScore = 8;
  if (vibrationLevel > 2.6) {
    const excess = vibrationLevel - 2.6;
    vibrationScore = clamp(12 + sigmoid((excess - 2.2) * 0.95) * 86, 8, 99);
  }
  if (vibTrend > 1.5 && vibrationLevel > 3.2) {
    vibrationScore = clamp(vibrationScore + 7, 0, 99);
  }
  vibrationScore = Math.round(vibrationScore);

  // 4. Brake Pads & Rotors Risk (0-100)
  const brakeWearRatio = kmSinceBrake / 32000;
  let brakeScore = clamp(10 + Math.pow(brakeWearRatio, 1.65) * 48 + Math.max(0, vibrationLevel - 3.5) * 4, 6, 95);
  brakeScore = Math.round(brakeScore);

  // 5. Engine Oil & Drivetrain Risk (0-100)
  const oilWearRatio = kmSinceOil / 10000;
  let oilScore = clamp(8 + Math.pow(oilWearRatio, 1.5) * 45 + Math.max(0, engineTemp - 102) * 1.4, 6, 95);
  oilScore = Math.round(oilScore);

  const components = [
    {
      name: 'Cooling System',
      risk: coolingScore,
      metricLabel: `${engineTemp.toFixed(1)} °C`,
      normalRange: '82–96 °C',
      status: coolingScore >= 75 ? 'Critical' : coolingScore >= 50 ? 'High' : coolingScore >= 30 ? 'Moderate' : 'Healthy',
    },
    {
      name: 'Alternator & Battery',
      risk: electricalScore,
      metricLabel: `${batteryVoltage.toFixed(2)} V`,
      normalRange: '13.2–14.5 V',
      status: electricalScore >= 75 ? 'Critical' : electricalScore >= 50 ? 'High' : electricalScore >= 30 ? 'Moderate' : 'Healthy',
    },
    {
      name: 'Engine Mounts & Bearings',
      risk: vibrationScore,
      metricLabel: `${vibrationLevel.toFixed(2)} mm/s`,
      normalRange: '0.8–2.6 mm/s',
      status: vibrationScore >= 75 ? 'Critical' : vibrationScore >= 50 ? 'High' : vibrationScore >= 30 ? 'Moderate' : 'Healthy',
    },
    {
      name: 'Brake Pads & Rotors',
      risk: brakeScore,
      metricLabel: `${kmSinceBrake.toLocaleString()} km since service`,
      normalRange: '< 30,000 km interval',
      status: brakeScore >= 75 ? 'Critical' : brakeScore >= 50 ? 'High' : brakeScore >= 30 ? 'Moderate' : 'Healthy',
    },
    {
      name: 'Engine Oil & Drivetrain',
      risk: oilScore,
      metricLabel: `${kmSinceOil.toLocaleString()} km since oil change`,
      normalRange: '< 10,000 km interval',
      status: oilScore >= 75 ? 'Critical' : oilScore >= 50 ? 'High' : oilScore >= 30 ? 'Moderate' : 'Healthy',
    },
  ];

  // Weighted composite + max-component safety ceiling so single-system failures dominate appropriately
  const weightedAvg =
    coolingScore * 0.28 +
    electricalScore * 0.24 +
    vibrationScore * 0.26 +
    brakeScore * 0.12 +
    oilScore * 0.1;

  const peakComponentRisk = Math.max(coolingScore, electricalScore, vibrationScore, brakeScore, oilScore);
  const failureRiskScore = Math.round(clamp(weightedAvg * 0.45 + peakComponentRisk * 0.58, 4, 99));
  const healthScore = Math.round(clamp(100 - failureRiskScore, 1, 99));

  let riskLevel = 'Low';
  if (failureRiskScore >= 80) riskLevel = 'Critical';
  else if (failureRiskScore >= 55) riskLevel = 'High';
  else if (failureRiskScore >= 28) riskLevel = 'Medium';

  // Generate actionable maintenance alerts when thresholds or service intervals are breached
  const generatedAlerts = [];

  if (engineTemp >= 102 || coolingScore >= 48) {
    const isCrit = engineTemp >= 112 || coolingScore >= 78;
    generatedAlerts.push({
      component: 'Cooling System',
      severity: isCrit ? 'critical' : 'high',
      title: isCrit ? 'Severe Engine Overheating Detected' : 'Elevated Coolant / Engine Temperature',
      description: `Engine temperature reached ${engineTemp.toFixed(1)} °C (normal operating range 82–96 °C). ${
        tempTrend > 5 ? `Trending up +${tempTrend.toFixed(1)} °C across recent logs.` : ''
      }`.trim(),
      recommendedAction: isCrit
        ? 'Pull over safely and shut off the engine immediately. Inspect coolant reservoir level (once cool), radiator fan operation, and thermostat housing for leaks.'
        : 'Schedule a cooling system pressure test, inspect thermostat and water pump flow, and top up or flush coolant.',
      estimatedWindow: isCrit ? 'Immediate action required' : 'Within 2–5 days',
    });
  }

  if (batteryVoltage <= 12.2 || batteryVoltage >= 14.8 || electricalScore >= 48) {
    const isCrit = batteryVoltage <= 11.5 || batteryVoltage >= 15.2 || electricalScore >= 78;
    const isOver = batteryVoltage >= 14.8;
    generatedAlerts.push({
      component: 'Alternator & Battery',
      severity: isCrit ? 'critical' : 'high',
      title: isOver
        ? 'Voltage Regulator Overcharging Fault'
        : isCrit
          ? 'Critical Alternator / Battery Failure Risk'
          : 'Battery Voltage Degradation Warning',
      description: isOver
        ? `System voltage measured ${batteryVoltage.toFixed(2)} V (above safe 14.6 V ceiling), risking battery boiling and ECU stress.`
        : `Bus voltage dropped to ${batteryVoltage.toFixed(2)} V (normal running range 13.2–14.5 V). Risk of cranking failure or alternator under-output.`,
      recommendedAction: isOver
        ? 'Test alternator voltage regulator immediately and inspect battery terminals for overheating or acid venting.'
        : 'Run an alternator load test and battery CCA health check; clean terminals and verify serpentine belt tension.',
      estimatedWindow: isCrit ? 'Within 24 hours' : 'Within 3–7 days',
    });
  }

  if (vibrationLevel >= 3.8 || vibrationScore >= 48) {
    const isCrit = vibrationLevel >= 6.0 || vibrationScore >= 78;
    generatedAlerts.push({
      component: 'Engine Mounts & Bearings',
      severity: isCrit ? 'critical' : 'high',
      title: isCrit ? 'Critical Mechanical Vibration Anomaly' : 'Abnormal Drivetrain / Mount Vibration',
      description: `Vibration sensor recorded ${vibrationLevel.toFixed(2)} mm/s (baseline < 2.6 mm/s). Indicates worn engine mounts, misfire harmonics, or bearing wear.`,
      recommendedAction: isCrit
        ? 'Avoid highway speeds. Inspect engine/transmission mounts, harmonic balancer, wheel bearings, and run an OBD-II misfire scan immediately.'
        : 'Inspect rubber engine mounts for cracking, check wheel balance/alignment, and monitor harmonic vibration under idle and load.',
      estimatedWindow: isCrit ? 'Immediate inspection' : 'Within 500 km',
    });
  }

  if (kmSinceBrake >= 25000 || brakeScore >= 52) {
    generatedAlerts.push({
      component: 'Brake Pads & Rotors',
      severity: brakeScore >= 75 ? 'high' : 'warning',
      title: 'Brake Pad Wear Interval Approaching Limit',
      description: `Vehicle has traveled ${kmSinceBrake.toLocaleString()} km since the last logged brake service.`,
      recommendedAction: 'Measure remaining brake pad thickness, inspect rotor scoring, and test brake fluid moisture content.',
      estimatedWindow: 'Next 1,000–1,500 km',
    });
  }

  if (kmSinceOil >= 8500 || oilScore >= 50) {
    generatedAlerts.push({
      component: 'Engine Oil & Drivetrain',
      severity: oilScore >= 72 ? 'high' : 'warning',
      title: 'Synthetic Oil Change Service Due',
      description: `${kmSinceOil.toLocaleString()} km accumulated since the last oil change (recommended interval: 8,000–10,000 km).`,
      recommendedAction: 'Replace engine oil and oil filter, and inspect drain plug/gaskets for thermal sludge or seepage.',
      estimatedWindow: 'Within 500–1,000 km',
    });
  }

  return {
    failureRiskScore,
    healthScore,
    riskLevel,
    components,
    generatedAlerts,
    telemetrySummary: {
      engineTemp,
      batteryVoltage,
      vibrationLevel,
      mileage,
      kmSinceOil,
      kmSinceBrake,
      kmSinceCoolant,
      tempTrend: Number(tempTrend.toFixed(1)),
      voltTrend: Number(voltTrend.toFixed(2)),
      vibTrend: Number(vibTrend.toFixed(2)),
    },
  };
}
