import React, { useCallback, useEffect, useState } from 'react';
import { Bot, Car, LogOut, Moon, RefreshCw, Sparkles, Sun } from 'lucide-react';
import { api, getStoredToken, setStoredToken } from './api';
import AuthPage from './components/AuthPage';
import OverviewCards from './components/OverviewCards';
import TelemetryCharts from './components/TelemetryCharts';
import SensorSimulator from './components/SensorSimulator';
import AlertsPanel from './components/AlertsPanel';
import ServiceHistory from './components/ServiceHistory';
import AiAssistantDrawer from './components/AiAssistantDrawer';

export default function App() {
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('autocare_theme');
    return saved ? saved === 'dark' : true;
  });

  const [user, setUser] = useState(null);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [dashboard, setDashboard] = useState(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [submittingSensor, setSubmittingSensor] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  const [aiOpen, setAiOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState('');

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('autocare_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('autocare_theme', 'light');
    }
  }, [darkMode]);

  const loadDashboard = useCallback(async () => {
    setLoadingDash(true);
    setErrorBanner('');
    try {
      const data = await api.getDashboard();
      setDashboard(data);
    } catch (err) {
      setErrorBanner(err.message || 'Failed to load vehicle telemetry.');
    } finally {
      setLoadingDash(false);
    }
  }, []);

  useEffect(() => {
    async function restoreSession() {
      const token = getStoredToken();
      if (!token) {
        setBootstrapping(false);
        return;
      }
      try {
        const res = await api.me();
        setUser(res.user);
        const dash = await api.getDashboard();
        setDashboard(dash);
      } catch {
        setStoredToken(null);
        setUser(null);
      } finally {
        setBootstrapping(false);
      }
    }
    restoreSession();
  }, []);

  const handleAuthSuccess = async (token, authedUser) => {
    setStoredToken(token);
    setUser(authedUser);
    await loadDashboard();
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setDashboard(null);
    setAiOpen(false);
  };

  const handleSubmitSensor = async (payload) => {
    setSubmittingSensor(true);
    setErrorBanner('');
    try {
      const updated = await api.submitSensorReading(payload);
      setDashboard(updated);
    } catch (err) {
      setErrorBanner(err.message || 'Failed to submit sensor telemetry.');
    } finally {
      setSubmittingSensor(false);
    }
  };

  const handleResolveAlert = async (alertId) => {
    try {
      const updated = await api.resolveAlert(alertId);
      setDashboard(updated);
    } catch (err) {
      setErrorBanner(err.message || 'Failed to acknowledge alert.');
    }
  };

  const handleAddService = async (payload) => {
    const updated = await api.addServiceRecord(payload);
    setDashboard(updated);
  };

  const handleDeleteService = async (id) => {
    try {
      const updated = await api.deleteServiceRecord(id);
      setDashboard(updated);
    } catch (err) {
      setErrorBanner(err.message || 'Failed to delete service record.');
    }
  };

  const handleAskAiAbout = (promptText) => {
    setPendingPrompt(promptText);
    setAiOpen(true);
  };

  if (bootstrapping) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-200">
        <div className="flex items-center gap-3 text-sm font-medium">
          <RefreshCw className="w-5 h-5 text-cyan-500 animate-spin" />
          Initializing AutoCare Telemetry...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthPage
        onAuthSuccess={handleAuthSuccess}
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((d) => !d)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Telemetry Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-md shadow-cyan-500/20 shrink-0">
              <Car className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-base text-slate-900 dark:text-white">
                  AutoCare <span className="text-cyan-500">AI</span>
                </span>
                {dashboard?.vehicle && (
                  <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 truncate">
                    {dashboard.vehicle.year} {dashboard.vehicle.make} {dashboard.vehicle.model}
                    <span className="text-slate-400">•</span>
                    <span className="font-mono">VIN {dashboard.vehicle.vin.slice(-6)}</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Predictive Vehicle Maintenance &amp; Diagnostics
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAiOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-semibold shadow-md shadow-cyan-500/20 transition"
            >
              <Bot className="w-4 h-4" />
              <span className="hidden sm:inline">GenAI Assistant</span>
              <Sparkles className="w-3.5 h-3.5 hidden sm:inline" />
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
              <div className="text-right">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {user.name}
                </div>
                <div className="text-[10px] text-slate-400">{user.email}</div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-rose-500/10 hover:text-rose-500 hover:border-rose-500/30 text-slate-500 transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {errorBanner && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center justify-between">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={loadDashboard}
              className="underline font-semibold ml-4"
            >
              Retry
            </button>
          </div>
        )}

        {loadingDash && !dashboard ? (
          <div className="py-20 text-center text-sm text-slate-400">
            Loading vehicle diagnostics...
          </div>
        ) : (
          dashboard && (
            <>
              <OverviewCards
                vehicle={dashboard.vehicle}
                prediction={dashboard.prediction}
                alerts={dashboard.alerts}
              />

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8">
                  <TelemetryCharts
                    readings={dashboard.readings}
                    components={dashboard.prediction?.components}
                    darkMode={darkMode}
                  />
                </div>
                <div className="lg:col-span-4">
                  <SensorSimulator
                    latestReading={dashboard.latestReading}
                    currentMileage={dashboard.vehicle?.mileage}
                    onSubmitReading={handleSubmitSensor}
                    submitting={submittingSensor}
                  />
                </div>
              </div>

              <AlertsPanel
                alerts={dashboard.alerts}
                components={dashboard.prediction?.components}
                onResolveAlert={handleResolveAlert}
                onAskAiAbout={handleAskAiAbout}
              />

              <ServiceHistory
                records={dashboard.serviceRecords}
                currentMileage={dashboard.vehicle?.mileage}
                onAddRecord={handleAddService}
                onDeleteRecord={handleDeleteService}
              />
            </>
          )
        )}
      </main>

      <AiAssistantDrawer
        isOpen={aiOpen}
        onClose={() => setAiOpen(false)}
        vehicle={dashboard?.vehicle}
        prediction={dashboard?.prediction}
        aiMode={dashboard?.aiMode}
        pendingPrompt={pendingPrompt}
        onClearPendingPrompt={() => setPendingPrompt('')}
      />
    </div>
  );
}
