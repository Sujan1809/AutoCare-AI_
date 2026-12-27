import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, BatteryCharging, Flame, Layers, Waves } from 'lucide-react';

const TABS = [
  { id: 'all', label: 'Combined Trends', icon: Activity },
  { id: 'temp', label: 'Engine Temp (°C)', icon: Flame },
  { id: 'voltage', label: 'Battery Voltage (V)', icon: BatteryCharging },
  { id: 'vibration', label: 'Vibration (mm/s)', icon: Waves },
  { id: 'components', label: 'Component Risk %', icon: Layers },
];

function formatPointLabel(isoStr, index) {
  if (!isoStr) return `#${index + 1}`;
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return `#${index + 1}`;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function TelemetryCharts({ readings = [], components = [], darkMode }) {
  const [activeTab, setActiveTab] = useState('all');

  const chartData = readings.map((r, idx) => ({
    label: formatPointLabel(r.recorded_at, idx),
    timestamp: new Date(r.recorded_at).toLocaleString(),
    engineTemp: Number(r.engine_temp),
    batteryVoltage: Number(r.battery_voltage),
    vibrationLevel: Number(r.vibration_level),
    riskScore: Number(r.failure_risk_score),
    mileage: Number(r.mileage),
  }));

  const gridStroke = darkMode ? '#1e293b' : '#e2e8f0';
  const axisTickColor = darkMode ? '#94a3b8' : '#64748b';

  const tooltipStyle = {
    backgroundColor: darkMode ? '#0f172a' : '#ffffff',
    borderColor: darkMode ? '#334155' : '#cbd5e1',
    borderRadius: '12px',
    fontSize: '12px',
    color: darkMode ? '#f1f5f9' : '#0f172a',
  };

  const getBarColor = (risk) => {
    if (risk >= 75) return '#f43f5e';
    if (risk >= 50) return '#f97316';
    if (risk >= 30) return '#f59e0b';
    return '#10b981';
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Telemetry Trends &amp; Subsystem Diagnostics
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Showing {chartData.length} sequential sensor telemetry logs
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-72 w-full">
        {activeTab === 'all' && (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="label" tick={{ fill: axisTickColor, fontSize: 11 }} />
              <YAxis yAxisId="left" tick={{ fill: axisTickColor, fontSize: 11 }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fill: axisTickColor, fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="engineTemp"
                name="Engine Temp (°C)"
                stroke="#f97316"
                strokeWidth={2.2}
                dot={{ r: 3 }}
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="riskScore"
                name="Failure Risk (%)"
                stroke="#06b6d4"
                strokeWidth={2.2}
                strokeDasharray="4 4"
                dot={{ r: 3 }}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="batteryVoltage"
                name="Battery (V)"
                stroke="#10b981"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="vibrationLevel"
                name="Vibration (mm/s)"
                stroke="#a855f7"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}

        {activeTab === 'temp' && (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f97316" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="label" tick={{ fill: axisTickColor, fontSize: 11 }} />
              <YAxis domain={[60, 'auto']} tick={{ fill: axisTickColor, fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <ReferenceLine
                y={105}
                stroke="#ef4444"
                strokeDasharray="4 4"
                label={{ value: 'Overheat 105°C', fill: '#ef4444', fontSize: 11, position: 'insideTopRight' }}
              />
              <Area
                type="monotone"
                dataKey="engineTemp"
                name="Engine Temp (°C)"
                stroke="#f97316"
                strokeWidth={2.5}
                fill="url(#tempGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}

        {activeTab === 'voltage' && (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="voltGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="label" tick={{ fill: axisTickColor, fontSize: 11 }} />
              <YAxis domain={[10, 15.5]} tick={{ fill: axisTickColor, fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <ReferenceLine
                y={12.2}
                stroke="#f59e0b"
                strokeDasharray="4 4"
                label={{ value: 'Low Floor 12.2V', fill: '#f59e0b', fontSize: 11, position: 'insideBottomRight' }}
              />
              <Area
                type="monotone"
                dataKey="batteryVoltage"
                name="Battery Voltage (V)"
                stroke="#10b981"
                strokeWidth={2.5}
                fill="url(#voltGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}

        {activeTab === 'vibration' && (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="vibGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#a855f7" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="label" tick={{ fill: axisTickColor, fontSize: 11 }} />
              <YAxis domain={[0, 'auto']} tick={{ fill: axisTickColor, fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <ReferenceLine
                y={4.5}
                stroke="#ef4444"
                strokeDasharray="4 4"
                label={{ value: 'Warning 4.5 mm/s', fill: '#ef4444', fontSize: 11, position: 'insideTopRight' }}
              />
              <Area
                type="monotone"
                dataKey="vibrationLevel"
                name="Vibration (mm/s)"
                stroke="#a855f7"
                strokeWidth={2.5}
                fill="url(#vibGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}

        {activeTab === 'components' && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={components}
              layout="vertical"
              margin={{ top: 5, right: 24, left: 30, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis type="number" domain={[0, 100]} tick={{ fill: axisTickColor, fontSize: 11 }} />
              <YAxis
                type="category"
                dataKey="name"
                width={150}
                tick={{ fill: axisTickColor, fontSize: 11 }}
              />
              <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`${val}% Risk`, 'ML Score']} />
              <Bar dataKey="risk" radius={[0, 6, 6, 0]} barSize={22}>
                {components.map((entry, idx) => (
                  <Cell key={`cell-${idx}`} fill={getBarColor(entry.risk)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
