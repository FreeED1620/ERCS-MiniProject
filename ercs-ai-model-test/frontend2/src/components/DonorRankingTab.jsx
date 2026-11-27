import { useMemo, useState } from 'react'
import {
  BLOOD_GROUPS,
  DAYS_OF_WEEK,
  REQUEST_TIMES,
  URGENCY_LEVELS,
  getCompatibleDonorGroups,
  getProbabilityTier,
} from '../constants'
import {
  IconActivity,
  IconAlert,
  IconArrowRight,
  IconDownload,
  IconDroplet,
  IconMapPin,
  IconRotateCcw,
  IconSearch,
  IconSparkles,
  IconUsers,
} from './Icons'

export default function DonorRankingTab({
  form,
  onChange,
  onRun,
  onLoadExample,
  onReset,
  loading,
  result,
  error,
  compatibilityMap,
  hospitalDefaultDistance,
  hospitalName,
  onInspectDonor,
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [bloodFilter, setBloodFilter] = useState('ALL')
  const [contactFilter, setContactFilter] = useState('ALL')
  const [pageSize, setPageSize] = useState(25)
  const [page, setPage] = useState(1)

  const compatibleGroups = useMemo(
    () => getCompatibleDonorGroups(form['Blood Group Required'], compatibilityMap),
    [form, compatibilityMap],
  )

  const filteredDonors = useMemo(() => {
    if (!result?.ranked_donors) return []
    const q = searchTerm.trim().toLowerCase()
    return result.ranked_donors.filter(d => {
      if (q && !d.donor_id.toLowerCase().includes(q)) return false
      if (bloodFilter !== 'ALL' && d.donor_blood_group !== bloodFilter) return false
      if (contactFilter !== 'ALL' && d.contact_during_preferred_hours !== contactFilter) return false
      return true
    })
  }, [result, searchTerm, bloodFilter, contactFilter])

  const totalPages = pageSize === 'ALL' ? 1 : Math.max(1, Math.ceil(filteredDonors.length / pageSize))
  const safePage = Math.min(page, totalPages)

  const visibleDonors = useMemo(() => {
    if (pageSize === 'ALL') return filteredDonors
    const start = (safePage - 1) * pageSize
    return filteredDonors.slice(start, start + pageSize)
  }, [filteredDonors, pageSize, safePage])

  const handleFilterChange = setter => value => {
    setter(value)
    setPage(1)
  }

  const handleRunClick = () => {
    setPage(1)
    setBloodFilter('ALL')
    setContactFilter('ALL')
    setSearchTerm('')
    onRun()
  }

  const exportCsv = () => {
    if (!filteredDonors.length) return
    const headers = [
      'Rank',
      'Donor ID',
      'Blood Group',
      'Distance (km)',
      'Travel Radius (km)',
      'Preferred Contact Hours',
      'Contact During Preferred Hours',
      'Previous Response Rate',
      'Total Donations',
      'Predicted Probability (%)',
    ]
    const rows = filteredDonors.map(d => [
      d.rank,
      d.donor_id,
      d.donor_blood_group,
      d.distance_to_hospital_km,
      d.preferred_travel_radius_km ?? '',
      d.preferred_contact_hours ?? '',
      d.contact_during_preferred_hours ?? '',
      d.previous_response_rate ?? '',
      d.total_previous_donations ?? '',
      d.predicted_response_probability_pct,
    ])
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `ercs_ranked_donors_${form['Blood Group Required']}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const distanceValue = form['Distance to Hospital (km)']
  const isCustomDistance =
    distanceValue !== '' && Number(distanceValue) !== Number(hospitalDefaultDistance)

  const totalRetrieved = result?.total_donors_retrieved || 0
  const eligibleCount = result?.eligible_donors || 0
  const incompatibleCount = result?.filtered_out_reasons?.blood_group_incompatible || 0
  const outsideRadiusCount = result?.filtered_out_reasons?.outside_travel_radius || 0
  const topDonor = result?.ranked_donors?.[0]

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left: Blood Request Configuration */}
      <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center">
                <IconDroplet className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Blood Request Builder</h2>
                <p className="text-xs text-slate-500">Filters &amp; ranks all 2,000 donors</p>
              </div>
            </div>
          </div>

          <div className="p-5 space-y-5">
            {/* Blood Group Required Pill Grid */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                Blood Group Required
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {BLOOD_GROUPS.map(bg => {
                  const active = form['Blood Group Required'] === bg
                  return (
                    <button
                      key={bg}
                      type="button"
                      onClick={() => onChange('Blood Group Required', bg)}
                      className={`py-2 rounded-xl text-xs font-bold border transition ${
                        active
                          ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-rose-300 hover:bg-rose-50/50'
                      }`}
                    >
                      {bg}
                    </button>
                  )
                })}
              </div>

              <div className="mt-2.5 rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2">
                <p className="text-[11px] font-medium text-slate-500 mb-1">
                  Red-cell compatible donor groups ({compatibleGroups.length}):
                </p>
                <div className="flex flex-wrap gap-1">
                  {compatibleGroups.map(g => (
                    <span
                      key={g}
                      className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white border border-slate-200 text-slate-700"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Units & Urgency */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="rank-units" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Units Required
                </label>
                <input
                  id="rank-units"
                  type="number"
                  min={1}
                  max={100}
                  value={form['Units Required']}
                  onChange={e => {
                    const v = e.target.value
                    onChange('Units Required', v === '' ? '' : Math.max(1, parseInt(v, 10) || 1))
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 outline-none transition"
                />
              </div>
              <div>
                <label htmlFor="rank-day" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Day of Week
                </label>
                <select
                  id="rank-day"
                  value={form['Day of Week']}
                  onChange={e => onChange('Day of Week', e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 outline-none transition"
                >
                  {DAYS_OF_WEEK.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Urgency Segmented Control */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Urgency Level
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
                {URGENCY_LEVELS.map(u => {
                  const active = form.Urgency === u
                  const activeStyle =
                    u === 'Emergency'
                      ? 'bg-rose-600 text-white shadow-sm'
                      : u === 'Urgent'
                      ? 'bg-amber-500 text-white shadow-sm'
                      : 'bg-white text-slate-900 shadow-sm'
                  return (
                    <button
                      key={u}
                      type="button"
                      onClick={() => onChange('Urgency', u)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition ${
                        active ? activeStyle : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {u}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Request Time Segmented Control */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Request Time Window
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
                {REQUEST_TIMES.map(t => {
                  const active = form['Request Time'] === t
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => onChange('Request Time', t)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition ${
                        active
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Distance to Hospital */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="rank-distance" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Distance to Hospital (km)
                </label>
                {isCustomDistance && (
                  <button
                    type="button"
                    onClick={() => onChange('Distance to Hospital (km)', hospitalDefaultDistance)}
                    className="text-[11px] font-medium text-rose-600 hover:text-rose-700"
                  >
                    Reset ({hospitalDefaultDistance} km)
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="rank-distance"
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  value={distanceValue}
                  onChange={e => {
                    const v = e.target.value
                    onChange('Distance to Hospital (km)', v === '' ? '' : Math.max(0, parseFloat(v) || 0))
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-12 py-2 text-sm tabular-nums focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 outline-none transition"
                />
                <IconMapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <span className="text-xs text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  km
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Active default for {hospitalName}: {hospitalDefaultDistance} km
              </p>
            </div>
          </div>

          <div className="px-5 py-4 bg-slate-50 border-t border-slate-100 space-y-2.5">
            <button
              type="button"
              onClick={handleRunClick}
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold shadow-sm transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Filtering &amp; Ranking Donors...</span>
                </>
              ) : (
                <>
                  <IconActivity className="w-4 h-4" />
                  <span>Rank Eligible Donors</span>
                </>
              )}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onLoadExample}
                className="py-2 px-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition flex items-center justify-center gap-1.5"
              >
                <IconSparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Load Example</span>
              </button>
              <button
                type="button"
                onClick={onReset}
                className="py-2 px-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition flex items-center justify-center gap-1.5"
              >
                <IconRotateCcw className="w-3.5 h-3.5 text-slate-500" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Pipeline Results */}
      <div className="lg:col-span-8 space-y-5">
        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-800 text-sm flex items-start gap-3">
            <IconAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Ranking request failed</p>
              <p className="text-rose-700 text-xs mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {!result && !loading && !error && (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-4">
              <IconUsers className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Ready to Rank Compatible Donors</h3>
            <p className="text-sm text-slate-500 max-w-lg mx-auto mt-2 leading-relaxed">
              Configure the blood request parameters on the left and run the workflow to retrieve all
              donor records, enforce ABO/Rh and travel-radius constraints, and rank eligible donors by
              ML predicted response probability.
            </p>

            <div className="mt-7 grid sm:grid-cols-4 gap-3 text-left">
              {[
                { step: '01', title: 'Retrieve Pool', desc: 'Load 2,000 donors from SQLite' },
                { step: '02', title: 'ABO/Rh Match', desc: 'Apply red-cell donation rules' },
                { step: '03', title: 'Radius Check', desc: 'Donor radius ≥ hospital km' },
                { step: '04', title: 'ML Ranking', desc: 'Sort by predict_proba() score' },
              ].map(s => (
                <div key={s.step} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <span className="text-[11px] font-bold text-rose-600 tabular-nums">STEP {s.step}</span>
                  <p className="text-xs font-semibold text-slate-900 mt-1">{s.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{s.desc}</p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleRunClick}
              className="mt-7 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition"
            >
              <span>Run Donor Ranking Now</span>
              <IconArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {result && (
          <>
            {/* KPI Summary Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-medium text-slate-500">Total Pool</p>
                <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {totalRetrieved.toLocaleString()}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">Retrieved from SQLite</p>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
                <p className="text-xs font-medium text-emerald-700">Eligible Donors</p>
                <p className="text-2xl font-bold text-emerald-800 mt-1 tabular-nums">
                  {eligibleCount.toLocaleString()}
                </p>
                <p className="text-[11px] text-emerald-600 mt-1 tabular-nums">
                  {totalRetrieved > 0 ? `${((eligibleCount / totalRetrieved) * 100).toFixed(1)}% of pool` : '0%'}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-medium text-slate-500">Filtered Out</p>
                <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {(incompatibleCount + outsideRadiusCount).toLocaleString()}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                  {incompatibleCount} blood · {outsideRadiusCount} radius
                </p>
              </div>

              <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
                <p className="text-xs font-medium text-rose-700">Top Match Score</p>
                <p className="text-2xl font-bold text-rose-700 mt-1 tabular-nums">
                  {topDonor ? `${topDonor.predicted_response_probability_pct}%` : '—'}
                </p>
                <p className="text-[11px] text-rose-600 mt-1 font-mono">
                  {topDonor ? `${topDonor.donor_id} (${topDonor.donor_blood_group})` : 'No eligible match'}
                </p>
              </div>
            </div>

            {/* Constraint Filter Funnel Bar */}
            {totalRetrieved > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 text-xs">
                  <span className="font-semibold text-slate-700">Constraint Filtering Breakdown</span>
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      Eligible ({eligibleCount})
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                      Outside Radius ({outsideRadiusCount})
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                      Incompatible Blood ({incompatibleCount})
                    </span>
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
                  <div
                    className="bg-emerald-500 h-full transition-all"
                    style={{ width: `${(eligibleCount / totalRetrieved) * 100}%` }}
                  />
                  <div
                    className="bg-amber-400 h-full transition-all"
                    style={{ width: `${(outsideRadiusCount / totalRetrieved) * 100}%` }}
                  />
                  <div
                    className="bg-slate-300 h-full transition-all"
                    style={{ width: `${(incompatibleCount / totalRetrieved) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {result.eligible_donors === 0 ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-900">
                <p className="font-semibold text-sm">{result.message || 'No eligible donors found.'}</p>
                <p className="text-xs text-amber-700 mt-1.5">
                  Try reducing Distance to Hospital (km) or selecting a recipient group with broader red-cell compatibility.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                {/* Table Controls Toolbar */}
                <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 flex-1">
                    <div className="relative flex-1 min-w-[160px] max-w-xs">
                      <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={e => handleFilterChange(setSearchTerm)(e.target.value)}
                        placeholder="Search Donor ID..."
                        className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-1.5 text-xs focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 outline-none"
                      />
                    </div>

                    <select
                      value={bloodFilter}
                      onChange={e => handleFilterChange(setBloodFilter)(e.target.value)}
                      aria-label="Filter by blood group"
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 outline-none"
                    >
                      <option value="ALL">All Compatible Groups</option>
                      {(result.compatible_donor_groups || compatibleGroups).map(bg => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>

                    <select
                      value={contactFilter}
                      onChange={e => handleFilterChange(setContactFilter)(e.target.value)}
                      aria-label="Filter by contact window"
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 outline-none"
                    >
                      <option value="ALL">All Contact Windows</option>
                      <option value="Yes">In Preferred Hours</option>
                      <option value="No">Outside Preferred Hours</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={pageSize}
                      onChange={e => {
                        const val = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value)
                        setPageSize(val)
                        setPage(1)
                      }}
                      aria-label="Rows per page"
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none"
                    >
                      <option value={25}>25 / page</option>
                      <option value={50}>50 / page</option>
                      <option value={100}>100 / page</option>
                      <option value="ALL">All ({filteredDonors.length})</option>
                    </select>

                    <button
                      type="button"
                      onClick={exportCsv}
                      disabled={!filteredDonors.length}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition disabled:opacity-50"
                    >
                      <IconDownload className="w-3.5 h-3.5" />
                      <span>CSV</span>
                    </button>
                  </div>
                </div>

                {/* Responsive Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-left">
                        <th className="py-3 px-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Rank</th>
                        <th className="py-3 px-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Donor</th>
                        <th className="py-3 px-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Blood</th>
                        <th className="py-3 px-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Radius / Dist</th>
                        <th className="py-3 px-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">History</th>
                        <th className="py-3 px-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Preferred Hours</th>
                        <th className="py-3 px-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider min-w-[160px]">P(Responded)</th>
                        <th className="py-3 px-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-right">Inspect</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleDonors.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                            No ranked donors match the current table filters.
                          </td>
                        </tr>
                      ) : (
                        visibleDonors.map(d => {
                          const tier = getProbabilityTier(d.predicted_response_probability_pct)
                          const rankBadge =
                            d.rank === 1
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : d.rank === 2
                              ? 'bg-slate-200 text-slate-800 border-slate-300'
                              : d.rank === 3
                              ? 'bg-orange-100 text-orange-800 border-orange-300'
                              : 'bg-slate-50 text-slate-600 border-slate-200'
                          const respRatePct =
                            d.previous_response_rate != null
                              ? `${Math.round(d.previous_response_rate * 100)}%`
                              : '—'
                          return (
                            <tr key={d.donor_id} className="hover:bg-slate-50/80 transition">
                              <td className="py-3 px-4">
                                <span className={`inline-flex items-center justify-center min-w-[2.2rem] px-2 py-0.5 rounded-lg border text-xs font-bold tabular-nums ${rankBadge}`}>
                                  #{d.rank}
                                </span>
                              </td>
                              <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">
                                {d.donor_id}
                              </td>
                              <td className="py-3 px-4">
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                                  {d.donor_blood_group}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-600 tabular-nums">
                                <span className="font-semibold text-slate-800">{d.distance_to_hospital_km} km</span>
                                {d.preferred_travel_radius_km != null && (
                                  <span className="text-slate-400"> / {d.preferred_travel_radius_km} max</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-600 tabular-nums">
                                <span className="font-medium text-slate-800">{respRatePct}</span>
                                <span className="text-slate-400"> · {d.total_previous_donations ?? 0} don.</span>
                              </td>
                              <td className="py-3 px-4">
                                {d.contact_during_preferred_hours === 'Yes' ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                                    Match ({d.preferred_contact_hours})
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-medium">
                                    {d.preferred_contact_hours || 'No'}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2.5">
                                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${tier.bar}`}
                                      style={{ width: `${Math.min(100, Math.max(2, d.predicted_response_probability_pct))}%` }}
                                    />
                                  </div>
                                  <span className={`text-xs font-bold tabular-nums w-12 text-right ${tier.text}`}>
                                    {d.predicted_response_probability_pct.toFixed(1)}%
                                  </span>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => onInspectDonor(d, result.request)}
                                  className="text-xs font-semibold text-slate-700 hover:text-rose-600 bg-slate-100 hover:bg-rose-50 px-2.5 py-1 rounded-lg transition"
                                >
                                  Test
                                </button>
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination & Note Footer */}
                <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
                  <p>
                    Showing{' '}
                    <span className="font-semibold text-slate-700 tabular-nums">
                      {filteredDonors.length === 0
                        ? 0
                        : pageSize === 'ALL'
                        ? `1–${filteredDonors.length}`
                        : `${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, filteredDonors.length)}`}
                    </span>{' '}
                    of <span className="font-semibold text-slate-700 tabular-nums">{filteredDonors.length}</span> matching donors
                  </p>

                  {pageSize !== 'ALL' && totalPages > 1 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setPage(p => Math.max(1, p - 1))}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-100 disabled:opacity-40"
                      >
                        Prev
                      </button>
                      <span className="px-2 tabular-nums font-medium text-slate-700">
                        Page {safePage} / {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-100 disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            <p className="text-xs text-slate-400">
              Sorted directly by the model&apos;s <code className="font-mono text-slate-500">predict_proba()</code> probability for Responded = 1. No classification threshold is applied.
            </p>
          </>
        )}
      </div>
    </div>
  )
}
