import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Wrench,
} from 'lucide-react';

export default function AlertsPanel({ alerts = [], components = [], onResolveAlert, onAskAiAbout }) {
  const getSeverityBadge = (severity) => {
    if (severity === 'critical') {
      return 'bg-rose-500/15 text-rose-500 border-rose-500/30';
    }
    if (severity === 'high') {
      return 'bg-orange-500/15 text-orange-500 border-orange-500/30';
    }
    return 'bg-amber-500/15 text-amber-500 border-amber-500/30';
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            Predictive Maintenance Alerts
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Component-level warnings &amp; preventive repair guidance
          </p>
        </div>

        <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 self-start sm:self-auto">
          {alerts.length} Active
        </span>
      </div>

      {/* Component health pills strip */}
      {components.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-4">
          {components.map((c) => {
            const pillColor =
              c.risk >= 75
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                : c.risk >= 50
                  ? 'border-orange-500/40 bg-orange-500/10 text-orange-500'
                  : c.risk >= 30
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-500'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500';
            return (
              <div
                key={c.name}
                className={`rounded-xl border px-3 py-2 text-xs flex flex-col justify-between ${pillColor}`}
              >
                <span className="font-medium truncate text-slate-800 dark:text-slate-200">
                  {c.name}
                </span>
                <div className="flex items-baseline justify-between mt-1">
                  <span className="font-mono font-bold text-sm">{c.risk}%</span>
                  <span className="text-[10px] opacity-80">{c.status}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {alerts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-emerald-500/30 bg-emerald-500/5 p-6 text-center">
          <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            All Vehicle Subsystems Nominal
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            No thresholds or maintenance intervals are currently breached. Use the Live Sensor
            Simulator to test warning scenarios.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 transition hover:border-slate-300 dark:hover:border-slate-700"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  {alert.severity === 'critical' ? (
                    <AlertOctagon className="w-4 h-4 text-rose-500 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                  )}
                  <span className="font-semibold text-sm text-slate-900 dark:text-white">
                    {alert.title}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase border ${getSeverityBadge(
                      alert.severity
                    )}`}
                  >
                    {alert.severity}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 border border-cyan-500/20">
                    {alert.component}
                  </span>
                </div>

                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  <Clock className="w-3 h-3" />
                  {alert.estimated_window}
                </span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                {alert.description}
              </p>

              <div className="mt-3 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 text-xs flex items-start gap-2">
                <Wrench className="w-3.5 h-3.5 text-cyan-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Preventive Action:{' '}
                  </span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {alert.recommended_action}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onAskAiAbout(
                      `Explain the ${alert.component} alert ("${alert.title}") and give me a step-by-step check.`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 transition"
                >
                  <Bot className="w-3.5 h-3.5" />
                  Ask AI Assistant
                </button>
                <button
                  type="button"
                  onClick={() => onResolveAlert(alert.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
                >
                  <Check className="w-3.5 h-3.5" />
                  Acknowledge
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
