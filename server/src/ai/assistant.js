/**
 * GenAI Maintenance Assistant
 * Supports OpenAI or Google Gemini API keys via .env,
 * with a rich context-aware rule-based diagnostic fallback when no API key is present.
 */

function buildSystemContext({ vehicle, latestReading, prediction, alerts, serviceRecords }) {
  const topComponents = [...(prediction?.components || [])]
    .sort((a, b) => b.risk - a.risk)
    .map((c) => `- ${c.name}: ${c.risk}% risk (${c.status}) | Reading: ${c.metricLabel} | Normal: ${c.normalRange}`)
    .join('\n');

  const activeAlertsText =
    alerts.length > 0
      ? alerts
          .map(
            (a) =>
              `- [${a.severity.toUpperCase()}] ${a.component}: ${a.title} — ${a.description} Action: ${a.recommended_action}`
          )
          .join('\n')
      : 'None (all monitored systems within safe thresholds).';

  const recentServicesText =
    serviceRecords.length > 0
      ? serviceRecords
          .slice(0, 6)
          .map(
            (s) =>
              `- ${s.service_date} at ${Number(s.mileage).toLocaleString()} km: ${s.service_type} ($${Number(s.cost).toFixed(2)}) — ${s.notes}`
          )
          .join('\n')
      : 'No service records logged.';

  return `You are AutoCare AI, a senior automotive diagnostic engineer and predictive maintenance assistant.
Respond in clear, plain English with structured, step-by-step preventive maintenance recommendations grounded strictly in the telemetry below. Do not invent sensor numbers.

Vehicle: ${vehicle.year} ${vehicle.make} ${vehicle.model} (${Number(vehicle.mileage).toLocaleString()} km)
Current Telemetry:
- Engine Temperature: ${latestReading.engine_temp} °C (trend: ${prediction.telemetrySummary.tempTrend >= 0 ? '+' : ''}${prediction.telemetrySummary.tempTrend} °C)
- Battery Voltage: ${latestReading.battery_voltage} V (trend: ${prediction.telemetrySummary.voltTrend >= 0 ? '+' : ''}${prediction.telemetrySummary.voltTrend} V)
- Vibration Level: ${latestReading.vibration_level} mm/s (trend: ${prediction.telemetrySummary.vibTrend >= 0 ? '+' : ''}${prediction.telemetrySummary.vibTrend} mm/s)
- Mileage: ${Number(latestReading.mileage).toLocaleString()} km

ML Predictive Risk Output:
- Overall Health Score: ${prediction.healthScore}%
- Predicted Failure Risk: ${prediction.failureRiskScore}% (${prediction.riskLevel})
Component Breakdown:
${topComponents}

Active Alerts:
${activeAlertsText}

Recent Service History:
${recentServicesText}`;
}

function buildSmartDiagnosticReply(message, context) {
  const q = String(message || '').toLowerCase();
  const { vehicle, latestReading, prediction, alerts, serviceRecords } = context;

  const sortedComponents = [...prediction.components].sort((a, b) => b.risk - a.risk);
  const topRisk = sortedComponents[0];
  const secondRisk = sortedComponents[1];
  const summary = prediction.telemetrySummary;

  const temp = Number(latestReading.engine_temp);
  const volt = Number(latestReading.battery_voltage);
  const vib = Number(latestReading.vibration_level);
  const mileage = Number(latestReading.mileage);

  // Specific topic queries
  if (q.includes('battery') || q.includes('alternator') || q.includes('volt') || q.includes('electrical')) {
    const electrical = prediction.components.find((c) => c.name.includes('Alternator'));
    const statusNote =
      volt < 12.2
        ? `At **${volt.toFixed(2)} V**, your electrical system is below the healthy running charging band (**13.2–14.5 V**), which strongly points to battery cell sulfation or weak alternator output.`
        : volt > 14.7
          ? `At **${volt.toFixed(2)} V**, your system is overcharging above **14.6 V**, likely due to a failing alternator voltage regulator.`
          : `At **${volt.toFixed(2)} V**, your charging voltage is currently within a healthy operating range (**13.2–14.5 V**).`;

    return `### Electrical & Alternator Diagnostic (${electrical?.risk ?? 0}% Risk — ${electrical?.status ?? 'Healthy'})

${statusNote} Across recent logs, voltage has shifted by **${summary.voltTrend >= 0 ? '+' : ''}${summary.voltTrend} V**.

**Recommended Preventive Steps:**
1. **Alternator & Battery Load Test:** Measure resting voltage (engine off, target 12.5–12.7 V) and loaded charging voltage (engine running with headlights/AC on, target 13.5–14.4 V).
2. **Terminal & Ground Inspection:** Clean any corrosion on the battery posts and verify the chassis ground strap is tight.
3. **Serpentine Belt Check:** Confirm the drive belt shows no glazing or slippage driving the alternator pulley.`;
  }

  if (q.includes('temp') || q.includes('overheat') || q.includes('cool') || q.includes('radiator')) {
    const cooling = prediction.components.find((c) => c.name.includes('Cooling'));
    const tempNote =
      temp >= 105
        ? `Your engine temperature is critically elevated at **${temp.toFixed(1)} °C** (normal operating band: **82–96 °C**). Continuing to drive under load risks head gasket or cylinder head warping.`
        : temp >= 97
          ? `Your engine temperature is slightly warm at **${temp.toFixed(1)} °C** compared to the ideal **82–96 °C** band.`
          : `Your engine temperature is currently stable at **${temp.toFixed(1)} °C** inside the optimal **82–96 °C** window.`;

    return `### Cooling System Diagnostic (${cooling?.risk ?? 0}% Risk — ${cooling?.status ?? 'Healthy'})

${tempNote} It has been **${summary.kmSinceCoolant.toLocaleString()} km** since your last logged coolant service.

**Recommended Preventive Steps:**
1. **Coolant Level & Leak Check:** Once the engine is completely cool, verify the overflow reservoir level and inspect upper/lower radiator hoses for seepage.
2. **Thermostat & Fan Verification:** Confirm the electric cooling fan engages around 98–102 °C and that the thermostat opens smoothly at operating temperature.
3. **Pressure Test:** If temperature stays above 98 °C at idle, have a technician perform a cooling system pressure test and radiator fin cleaning.`;
  }

  if (q.includes('vibrat') || q.includes('mount') || q.includes('shake') || q.includes('bearing')) {
    const vibComp = prediction.components.find((c) => c.name.includes('Vibration') || c.name.includes('Mounts'));
    const vibNote =
      vib >= 4.0
        ? `Vibration is abnormally high at **${vib.toFixed(2)} mm/s** (baseline **0.8–2.6 mm/s**), indicating mechanical imbalance, worn engine/transmission mounts, or a cylinder misfire.`
        : `Vibration sits at **${vib.toFixed(2)} mm/s**, which is ${vib <= 2.6 ? 'smooth and within normal tolerances' : 'mildly elevated above the 2.6 mm/s baseline'}.`;

    return `### Drivetrain & Vibration Diagnostic (${vibComp?.risk ?? 0}% Risk — ${vibComp?.status ?? 'Healthy'})

${vibNote}

**Recommended Preventive Steps:**
1. **Engine & Transmission Mount Inspection:** Check rubber/hydraulic mounts for cracks, collapsed bushings, or excess movement when shifting from Drive to Reverse.
2. **OBD-II Misfire & Ignition Check:** Scan for pending misfire codes (P0300–P0304) and inspect spark plugs/ignition coils if vibration spikes at idle.
3. **Wheel Bearing & Tire Balance:** If vibration intensifies with road speed rather than engine RPM, check wheel balance and hub bearings.`;
  }

  if (q.includes('schedule') || q.includes('next') || q.includes('maintenance') || q.includes('plan') || q.includes('checklist')) {
    const items = [];
    if (alerts.length > 0) {
      alerts.forEach((a, idx) => {
        items.push(`${idx + 1}. **${a.component} (${a.estimated_window}):** ${a.recommended_action}`);
      });
    }
    if (summary.kmSinceOil >= 7500 && !alerts.some((a) => a.component.includes('Oil'))) {
      items.push(
        `${items.length + 1}. **Synthetic Oil & Filter Service (Within 1,000 km):** You have driven ${summary.kmSinceOil.toLocaleString()} km since your last oil change.`
      );
    }
    if (summary.kmSinceBrake >= 22000 && !alerts.some((a) => a.component.includes('Brake'))) {
      items.push(
        `${items.length + 1}. **Brake Pad & Rotor Inspection (Next service visit):** ${summary.kmSinceBrake.toLocaleString()} km logged since last brake service.`
      );
    }
    if (items.length === 0) {
      items.push(
        '1. **Routine Inspection Only:** All primary sensors and service intervals are currently healthy. Continue regular synthetic oil changes every 8,000–10,000 km and tire rotations every 10,000 km.'
      );
    }

    const totalSpend = serviceRecords.reduce((acc, s) => acc + Number(s.cost || 0), 0);

    return `### Recommended Maintenance Roadmap — ${vehicle.year} ${vehicle.make} ${vehicle.model}

At **${mileage.toLocaleString()} km**, your Vehicle Health Score is **${prediction.healthScore}%** (**${prediction.riskLevel}** failure risk at **${prediction.failureRiskScore}%**).

**Prioritized Action Plan:**
${items.join('\n')}

**Service Context:** You have **${serviceRecords.length}** logged service records totaling **$${totalSpend.toFixed(2)}**. Keeping up with the top item(s) above will bring your predicted failure risk back down toward the Low (<25%) zone.`;
  }

  if (q.includes('why') || q.includes('risk') || q.includes('high') || q.includes('alert') || q.includes('score')) {
    const drivers = sortedComponents
      .slice(0, 3)
      .map(
        (c, i) =>
          `${i + 1}. **${c.name}** — **${c.risk}% risk (${c.status})**: Current reading is \`${c.metricLabel}\` vs normal \`${c.normalRange}\`.`
      )
      .join('\n');

    const headline =
      prediction.failureRiskScore >= 55
        ? `Your predicted failure risk is elevated at **${prediction.failureRiskScore}% (${prediction.riskLevel})**, lowering your Vehicle Health Score to **${prediction.healthScore}%**.`
        : prediction.failureRiskScore >= 28
          ? `Your predicted failure risk is **${prediction.failureRiskScore}% (${prediction.riskLevel})** with a Health Score of **${prediction.healthScore}%** — early wear indicators are appearing.`
          : `Your vehicle is in healthy condition with a **${prediction.healthScore}%** Health Score and **${prediction.failureRiskScore}% (${prediction.riskLevel})** failure risk.`;

    const mostUrgentAlert =
      alerts.find((a) => a.severity === 'critical') ||
      alerts.find((a) => a.severity === 'high') ||
      alerts[0];

    const primaryFix =
      mostUrgentAlert?.recommended_action ||
      `Keep monitoring ${topRisk.name.toLowerCase()} and follow scheduled mileage intervals.`;

    return `### Why Your Risk Score Is ${prediction.failureRiskScore}% (${prediction.riskLevel})

${headline}

**Top Contributing Factors:**
${drivers}

**Immediate Recommendation:**
${primaryFix}`;
  }

  // Default executive diagnostic summary
  return `### AutoCare AI Diagnostic Summary (${vehicle.year} ${vehicle.make} ${vehicle.model})

- **Vehicle Health Score:** **${prediction.healthScore}%** | **Failure Risk:** **${prediction.failureRiskScore}% (${prediction.riskLevel})**
- **Live Telemetry:** Engine **${temp.toFixed(1)} °C**, Battery **${volt.toFixed(2)} V**, Vibration **${vib.toFixed(2)} mm/s** at **${mileage.toLocaleString()} km**
- **Primary Watch Areas:** **${topRisk.name}** (${topRisk.risk}% risk) and **${secondRisk.name}** (${secondRisk.risk}% risk)

${
  alerts.length > 0
    ? `**Active Warnings (${alerts.length}):**\n${alerts
        .slice(0, 3)
        .map((a) => `- **${a.component}:** ${a.title} — ${a.recommended_action}`)
        .join('\n')}`
    : '**Status:** All monitored systems are operating inside normal thresholds.'
}

Ask me *"Why is my failure risk high?"* or *"What maintenance should I schedule next?"* for a deeper breakdown.`;
}

export async function generateAssistantReply({ message, history = [], context }) {
  const systemPrompt = buildSystemContext(context);
  const openAiKey = (process.env.OPENAI_API_KEY || '').trim();
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();

  if (openAiKey) {
    try {
      const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
      const messages = [
        { role: 'system', content: systemPrompt },
        ...history.slice(-6).map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: String(m.content || ''),
        })),
        { role: 'user', content: message },
      ];

      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({ model, messages, temperature: 0.35, max_tokens: 600 }),
      });

      if (res.ok) {
        const data = await res.json();
        const reply = data?.choices?.[0]?.message?.content?.trim();
        if (reply) {
          return { reply, source: 'openai', model };
        }
      }
    } catch (err) {
      console.warn('OpenAI call failed, falling back to diagnostic engine:', err.message);
    }
  }

  if (geminiKey) {
    try {
      const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        geminiKey
      )}`;
      const contents = [
        ...history.slice(-6).map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: String(m.content || '') }],
        })),
        { role: 'user', parts: [{ text: message }] },
      ];

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.35, maxOutputTokens: 600 },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (reply) {
          return { reply, source: 'gemini', model };
        }
      }
    } catch (err) {
      console.warn('Gemini call failed, falling back to diagnostic engine:', err.message);
    }
  }

  // Smart rule-based fallback
  const reply = buildSmartDiagnosticReply(message, context);
  return { reply, source: 'rule-based', model: 'AutoCare Diagnostic Engine v1.0' };
}
