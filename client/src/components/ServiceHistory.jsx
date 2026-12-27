import React, { useMemo, useState } from 'react';
import { Calendar, DollarSign, Filter, Plus, Search, Trash2, Wrench, X } from 'lucide-react';

const SERVICE_TYPES = [
  'Oil Change',
  'Brake Service',
  'Coolant & Radiator Flush',
  'Electrical & Battery Check',
  'Tire Rotation & Alignment',
  'Engine Mount & Suspension',
  'Multi-Point Inspection',
];

export default function ServiceHistory({
  records = [],
  currentMileage = 68500,
  onAddRecord,
  onDeleteRecord,
}) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    serviceDate: new Date().toISOString().slice(0, 10),
    mileage: currentMileage,
    serviceType: 'Oil Change',
    cost: '95.00',
    notes: '',
  });

  const uniqueTypes = useMemo(() => {
    const set = new Set(records.map((r) => r.service_type));
    return ['ALL', ...Array.from(set)];
  }, [records]);

  const filtered = useMemo(() => {
    return records.filter((rec) => {
      const matchesType = typeFilter === 'ALL' || rec.service_type === typeFilter;
      const q = search.trim().toLowerCase();
      const matchesQuery =
        !q ||
        rec.service_type.toLowerCase().includes(q) ||
        rec.notes.toLowerCase().includes(q) ||
        rec.service_date.includes(q);
      return matchesType && matchesQuery;
    });
  }, [records, search, typeFilter]);

  const totalCost = useMemo(
    () => filtered.reduce((sum, r) => sum + Number(r.cost || 0), 0),
    [filtered]
  );

  const handleOpenModal = () => {
    setForm({
      serviceDate: new Date().toISOString().slice(0, 10),
      mileage: currentMileage,
      serviceType: 'Oil Change',
      cost: '95.00',
      notes: '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onAddRecord({
        serviceDate: form.serviceDate,
        mileage: Number(form.mileage),
        serviceType: form.serviceType,
        cost: Number(form.cost || 0),
        notes: form.notes,
      });
      setShowModal(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Wrench className="w-4 h-4 text-cyan-500" />
            Service History Log
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {filtered.length} record(s) shown • Total spend:{' '}
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
              ${totalCost.toFixed(2)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes or service..."
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          <div className="relative">
            <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="pl-8 pr-6 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              {uniqueTypes.map((t) => (
                <option key={t} value={t}>
                  {t === 'ALL' ? 'All Service Types' : t}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleOpenModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-white text-xs font-semibold shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Service Record
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <th className="py-2.5 pr-4">Date</th>
              <th className="py-2.5 pr-4">Mileage</th>
              <th className="py-2.5 pr-4">Service Type</th>
              <th className="py-2.5 pr-4">Cost</th>
              <th className="py-2.5 pr-4">Notes</th>
              <th className="py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400">
                  No matching maintenance records found.
                </td>
              </tr>
            ) : (
              filtered.map((rec) => (
                <tr
                  key={rec.id}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3 pr-4 font-mono whitespace-nowrap text-slate-700 dark:text-slate-300">
                    {rec.service_date}
                  </td>
                  <td className="py-3 pr-4 font-mono whitespace-nowrap text-slate-700 dark:text-slate-300">
                    {Number(rec.mileage).toLocaleString()} km
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-medium text-slate-800 dark:text-slate-200">
                      {rec.service_type}
                    </span>
                  </td>
                  <td className="py-3 pr-4 font-mono whitespace-nowrap font-semibold text-emerald-600 dark:text-emerald-400">
                    ${Number(rec.cost || 0).toFixed(2)}
                  </td>
                  <td className="py-3 pr-4 text-slate-600 dark:text-slate-400 max-w-md">
                    {rec.notes || '—'}
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteRecord(rec.id)}
                      title="Delete record"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add Service Record Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Log Maintenance Service
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    <Calendar className="w-3 h-3 inline mr-1" />
                    Service Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.serviceDate}
                    onChange={(e) => setForm({ ...form, serviceDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Mileage (km)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={form.mileage}
                    onChange={(e) => setForm({ ...form, mileage: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Service Type
                  </label>
                  <select
                    value={form.serviceType}
                    onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  >
                    {SERVICE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    <DollarSign className="w-3 h-3 inline mr-0.5" />
                    Cost (USD)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.cost}
                    onChange={(e) => setForm({ ...form, cost: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Technician Notes
                </label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Parts replaced, fluid condition, inspection observations..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-white disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save & Recalculate Risk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
