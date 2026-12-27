import React from 'react';
import { AlertTriangle, Gauge, HeartPulse, ShieldAlert } from 'lucide-react';

export default function OverviewCards({ vehicle, prediction, alerts }) {
  const healthScore = prediction?.healthScore ?? 100;
  const riskScore = prediction?.failureRiskScore ?? 0;
  const riskLevel = prediction?.riskLevel ?? 'Low';
  const activeAlertsCount = alerts?.length ?? 0;
  const criticalCount = alerts?.filter((a) => a.severity === 'critical').length ?? 0;

  const healthColor =
    healthScore >= 75
      ? 'text-emerald-500'
      : healthScore >= 50
        ? 'text-amber-500'
        : 'text-rose-500';

  const ringStroke =
    healthScore >= 75 ? '#10b981' : healthScore >= 50 ? '#f59e0b' : '#f43f5e';

  const riskBadgeStyle =
    riskLevel === 'Critical'
      ? 'bg-rose-500/15 text-rose-500 border-rose-500/30'
      : riskLevel === 'High'
        ? 'bg-orange-500/15 text-orange-500 border-orange-500/30'
        : riskLevel === 'Medium'
          ? 'bg-amber-500/15 text-amber-500 border-amber-500/30'
          : 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30';

  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (healthScore / 100) * circumference;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* Vehicle Health Score */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex items-center justify-between shadow-sm">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <HeartPulse className="w-3.5 h-3.5 text-cyan-500" />
            Vehicle Health Score
          </div>
          <div className={`text-3xl font-bold font-mono mt-2 ${healthColor}`}>
            {healthScore}%
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {healthScore >= 75
              ? 'Optimal mechanical condition'
              : healthScore >= 50
                ? 'Preventive service advised'
                : 'Immediate diagnostics needed'}
          </p>
        </div>
        <div className="relative w-16 h-16 flex items-center justify-center">
          <svg className="w-16 h-16 -rotate-90" viewBox="0 0 60 60">
            <circle
              cx="30"
              cy="30"
              r={radius}
              strokeWidth="6"
              fill="none"
              className="stroke-slate-200 dark:stroke-slate-800"
            />
            <circle
              cx="30"
              cy="30"
              r={radius}
              strokeWidth="6"
              fill="none"
              stroke={ringStroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="transition-all duration-500"
            />
          </svg>
          <span className="absolute text-xs font-mono font-semibold text-slate-700 dark:text-slate-200">
            {healthScore}
          </span>
        </div>
      </div>

      {/* Active Alerts Count */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            Active Alerts
          </span>
          {criticalCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-500 border border-rose-500/30 animate-pulse">
              {criticalCount} Critical
            </span>
          )}
        </div>
        <div className="text-3xl font-bold font-mono mt-2 text-slate-900 dark:text-white">
          {activeAlertsCount}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          {activeAlertsCount === 0
            ? 'No threshold breaches detected'
            : `Across ${new Set(alerts.map((a) => a.component)).size} vehicle subsystem(s)`}
        </p>
      </div>

      {/* Current Mileage */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <Gauge className="w-3.5 h-3.5 text-blue-500" />
          Current Odometer
        </div>
        <div className="text-3xl font-bold font-mono mt-2 text-slate-900 dark:text-white">
          {Number(vehicle?.mileage ?? 0).toLocaleString()}
          <span className="text-base font-normal text-slate-400 ml-1.5">km</span>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
          {vehicle?.year} {vehicle?.make} {vehicle?.model}
        </p>
      </div>

      {/* Predicted Failure Risk Level */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
            Failure Risk Level
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${riskBadgeStyle}`}
          >
            {riskLevel}
          </span>
        </div>
        <div className="text-3xl font-bold font-mono mt-2 text-slate-900 dark:text-white">
          {riskScore}%
        </div>
        <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 mt-2.5 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              riskScore >= 80
                ? 'bg-rose-500'
                : riskScore >= 55
                  ? 'bg-orange-500'
                  : riskScore >= 28
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
            }`}
            style={{ width: `${riskScore}%` }}
          />
        </div>
      </div>
    </div>
  );
}
