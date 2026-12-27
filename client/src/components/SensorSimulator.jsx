import React, { useEffect, useState } from 'react';
import {
  Activity,
  BatteryWarning,
  CheckCircle2,
  Flame,
  Gauge,
  Play,
  Sliders,
  Waves,
} from 'lucide-react';

const PRESETS = [
  {
    id: 'normal',
    label: 'Normal Driving',
    icon: CheckCircle2,
    tone: 'hover:border-emerald-500/50 hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    values: { engineTemp: 89.5, batteryVoltage: 13.9, vibrationLevel: 1.7, mileageDelta: 40 },
  },
  {
    id: 'overheat',
    label: 'Overheating Warning',
    icon: Flame,
    tone: 'hover:border-orange-500/50 hover:bg-orange-500/10 text-orange-600 dark:text-orange-400',
    values: { engineTemp: 112.4, batteryVoltage: 13.6, vibrationLevel: 2.3, mileageDelta: 65 },
  },
  {
    id: 'battery',
    label: 'Battery Degradation',
    icon: BatteryWarning,
    tone: 'hover:border-amber-500/50 hover:bg-amber-500/10 text-amber-600 dark:text-amber-400',
    values: { engineTemp: 91.0, batteryVoltage: 11.45, vibrationLevel: 2.1, mileageDelta: 50 },
  },
  {
    id: 'vibration',
    label: 'Critical Engine Vibration',
    icon: Waves,
    tone: 'hover:border-rose-500/50 hover:bg-rose-500/10 text-rose-600 dark:text-rose-400',
    values: { engineTemp: 101.5, batteryVoltage: 13.4, vibrationLevel: 7.4, mileageDelta: 80 },
  },
];

export default function SensorSimulator({ latestReading, currentMileage, onSubmitReading, submitting }) {
  const [engineTemp, setEngineTemp] = useState(Number(latestReading?.engine_temp ?? 90));
  const [batteryVoltage, setBatteryVoltage] = useState(
    Number(latestReading?.battery_voltage ?? 13.8)
  );
  const [vibrationLevel, setVibrationLevel] = useState(
    Number(latestReading?.vibration_level ?? 1.8)
  );
  const [mileage, setMileage] = useState(Number(currentMileage ?? 68500));
  const [lastFeedback, setLastFeedback] = useState('');

  useEffect(() => {
    if (latestReading) {
      setEngineTemp(Number(latestReading.engine_temp));
      setBatteryVoltage(Number(latestReading.battery_voltage));
      setVibrationLevel(Number(latestReading.vibration_level));
    }
    if (currentMileage) {
      setMileage(Number(currentMileage));
    }
  }, [latestReading, currentMileage]);

  const applyPreset = (preset) => {
    setEngineTemp(preset.values.engineTemp);
    setBatteryVoltage(preset.values.batteryVoltage);
    setVibrationLevel(preset.values.vibrationLevel);
    setMileage((prev) => Number(prev || currentMileage || 68500) + preset.values.mileageDelta);
    setLastFeedback(`Loaded "${preset.label}" telemetry profile — click Run ML Diagnostics to evaluate.`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLastFeedback('');
    await onSubmitReading({
      engineTemp: Number(engineTemp),
      batteryVoltage: Number(batteryVoltage),
      vibrationLevel: Number(vibrationLevel),
      mileage: Number(mileage),
    });
    setLastFeedback('Telemetry logged & ML risk score updated.');
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-500" />
              Live Sensor Data Simulator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Adjust OBD-II telemetry or trigger presets to test ML risk prediction
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
            ECU LIVE
          </span>
        </div>

        {/* Preset buttons */}
        <div className="grid grid-cols-2 gap-2 mb-5">
          {PRESETS.map((preset) => {
            const Icon = preset.icon;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-medium transition text-left ${preset.tone}`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{preset.label}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Engine Temp */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label className="font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-orange-500" />
                Engine Temperature (°C)
              </label>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {Number(engineTemp).toFixed(1)} °C
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="60"
                max="135"
                step="0.5"
                value={engineTemp}
                onChange={(e) => setEngineTemp(Number(e.target.value))}
                className="flex-1 accent-cyan-500"
              />
              <input
                type="number"
                min="0"
                max="180"
                step="0.1"
                value={engineTemp}
                onChange={(e) => setEngineTemp(e.target.value)}
                className="w-20 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-right"
              />
            </div>
          </div>

          {/* Battery Voltage */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label className="font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-emerald-500" />
                Battery Voltage (V)
              </label>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {Number(batteryVoltage).toFixed(2)} V
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="10.0"
                max="16.0"
                step="0.05"
                value={batteryVoltage}
                onChange={(e) => setBatteryVoltage(Number(e.target.value))}
                className="flex-1 accent-cyan-500"
              />
              <input
                type="number"
                min="6"
                max="18"
                step="0.05"
                value={batteryVoltage}
                onChange={(e) => setBatteryVoltage(e.target.value)}
                className="w-20 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-right"
              />
            </div>
          </div>

          {/* Vibration Level */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label className="font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Waves className="w-3.5 h-3.5 text-purple-500" />
                Vibration Level (mm/s)
              </label>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {Number(vibrationLevel).toFixed(2)} mm/s
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="0.5"
                max="10.0"
                step="0.1"
                value={vibrationLevel}
                onChange={(e) => setVibrationLevel(Number(e.target.value))}
                className="flex-1 accent-cyan-500"
              />
              <input
                type="number"
                min="0"
                max="20"
                step="0.1"
                value={vibrationLevel}
                onChange={(e) => setVibrationLevel(e.target.value)}
                className="w-20 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-right"
              />
            </div>
          </div>

          {/* Mileage */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label className="font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-blue-500" />
                Odometer Mileage (km)
              </label>
              <span className="font-mono text-slate-500 dark:text-slate-400">
                {Number(mileage).toLocaleString()} km
              </span>
            </div>
            <input
              type="number"
              min="0"
              step="1"
              value={mileage}
              onChange={(e) => setMileage(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
            />
          </div>

          {lastFeedback && (
            <div className="text-xs px-3 py-2 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-cyan-600 dark:text-cyan-300">
              {lastFeedback}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold text-sm shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            <Play className="w-4 h-4" />
            {submitting ? 'Running ML Inference...' : 'Run ML Diagnostics & Submit'}
          </button>
        </form>
      </div>
    </div>
  );
}
