import {
  BLOOD_GROUPS,
  DAYS_OF_WEEK,
  PREFERRED_CONTACT_OPTIONS,
  REQUEST_TIMES,
  URGENCY_LEVELS,
  computeContactDuringPreferredHours,
  getProbabilityTier,
  isBloodCompatible,
} from '../constants'
import {
  IconActivity,
  IconAlert,
  IconCheckCircle,
  IconClock,
  IconDroplet,
  IconRotateCcw,
  IconSparkles,
} from './Icons'

export default function SingleTestTab({
  form,
  onChange,
  onPredict,
  onLoadExample,
  onReset,
  loading,
  result,
  error,
  compatibilityMap,
  hospitalDefaultDistance,
  hospitalName,
  inspectedDonorId,
}) {
  const contactMatch = computeContactDuringPreferredHours(
    form['Preferred Contact Hours'],
    form['Request Time'],
  )
  const compatible = isBloodCompatible(
    form['Donor Blood Group'],
    form['Blood Group Required'],
    compatibilityMap,
  )
  const radiusVal = Number(form['Preferred Travel Radius (km)'])
  const distVal = Number(form['Distance to Hospital (km)'])
  const withinRadius =
    form['Preferred Travel Radius (km)'] !== '' &&
    form['Distance to Hospital (km)'] !== '' &&
    radiusVal >= distVal

  const handleIntChange = key => e => {
    const v = e.target.value
    onChange(key, v === '' ? '' : Math.max(0, parseInt(v, 10) || 0))
  }

  const handleFloatChange = (key, max) => e => {
    const v = e.target.value
    if (v === '') {
      onChange(key, '')
      return
    }
    const num = Math.max(0, parseFloat(v) || 0)
    onChange(key, max !== undefined ? Math.min(max, num) : num)
  }

  const autoCalcRate = () => {
    const rec = Number(form['Previous Requests Received']) || 0
    const acc = Number(form['Previous Requests Accepted']) || 0
    const rate = rec > 0 ? Math.min(1, Number((acc / rec).toFixed(4))) : 0
    onChange('Previous Response Rate', rate)
  }

  const tier = result ? getProbabilityTier(result.predicted_response_probability_pct) : null

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left / Main 17-Feature Structured Form */}
      <div className="lg:col-span-7 space-y-5">
        {inspectedDonorId && (
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900 flex items-center justify-between">
            <span>
              Loaded profile from ranked donor <span className="font-mono font-bold">{inspectedDonorId}</span>.
            </span>
            <span className="text-sky-700 font-medium">All 17 model features synced</span>
          </div>
        )}

        {/* Section 1: Donor Profile */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">1. Donor Profile</h2>
            <span className="text-[11px] text-slate-500">5 donor attributes</span>
          </div>
          <div className="p-5 grid sm:grid-cols-2 gap-4">
            <InputField label="Donor Blood Group" htmlFor="st-donor-bg">
              <select
                id="st-donor-bg"
                value={form['Donor Blood Group']}
                onChange={e => onChange('Donor Blood Group', e.target.value)}
                className={inputClass}
              >
                {BLOOD_GROUPS.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </InputField>

            <InputField label="Preferred Contact Hours" htmlFor="st-contact-hrs">
              <select
                id="st-contact-hrs"
                value={form['Preferred Contact Hours']}
                onChange={e => onChange('Preferred Contact Hours', e.target.value)}
                className={inputClass}
              >
                {PREFERRED_CONTACT_OPTIONS.map(o => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </InputField>

            <InputField label="Preferred Travel Radius (km)" htmlFor="st-radius">
              <input
                id="st-radius"
                type="number"
                step="0.5"
                min={0}
                value={form['Preferred Travel Radius (km)']}
                onChange={handleFloatChange('Preferred Travel Radius (km)')}
                className={`${inputClass} tabular-nums`}
              />
            </InputField>

            <InputField label="Days Since Last Donation" htmlFor="st-last-don">
              <input
                id="st-last-don"
                type="number"
                min={0}
                value={form['Days Since Last Donation']}
                onChange={handleIntChange('Days Since Last Donation')}
                className={`${inputClass} tabular-nums`}
              />
            </InputField>

            <InputField label="Days Since Last Contact" htmlFor="st-last-contact">
              <input
                id="st-last-contact"
                type="number"
                min={0}
                value={form['Days Since Last Contact']}
                onChange={handleIntChange('Days Since Last Contact')}
                className={`${inputClass} tabular-nums`}
              />
            </InputField>
          </div>
        </section>

        {/* Section 2: Historical Engagement */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">2. Historical Engagement</h2>
            <span className="text-[11px] text-slate-500">5 behavioral features</span>
          </div>
          <div className="p-5 grid sm:grid-cols-2 gap-4">
            <InputField label="Total Previous Donations" htmlFor="st-tot-don">
              <input
                id="st-tot-don"
                type="number"
                min={0}
                value={form['Total Previous Donations']}
                onChange={handleIntChange('Total Previous Donations')}
                className={`${inputClass} tabular-nums`}
              />
            </InputField>

            <InputField label="Previous Requests Received" htmlFor="st-req-rec">
              <input
                id="st-req-rec"
                type="number"
                min={0}
                value={form['Previous Requests Received']}
                onChange={handleIntChange('Previous Requests Received')}
                className={`${inputClass} tabular-nums`}
              />
            </InputField>

            <InputField label="Previous Requests Accepted" htmlFor="st-req-acc">
              <input
                id="st-req-acc"
                type="number"
                min={0}
                value={form['Previous Requests Accepted']}
                onChange={handleIntChange('Previous Requests Accepted')}
                className={`${inputClass} tabular-nums`}
              />
            </InputField>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="st-resp-rate" className="block text-xs font-semibold text-slate-700">
                  Previous Response Rate (0–1)
                </label>
                <button
                  type="button"
                  onClick={autoCalcRate}
                  className="text-[11px] font-medium text-rose-600 hover:text-rose-700"
                >
                  Calc from reqs
                </button>
              </div>
              <input
                id="st-resp-rate"
                type="number"
                step="0.01"
                min={0}
                max={1}
                value={form['Previous Response Rate']}
                onChange={handleFloatChange('Previous Response Rate', 1)}
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div className="sm:col-span-2">
              <InputField
                label="Average Response Time (min) — optional (blank uses model median)"
                htmlFor="st-resp-time"
              >
                <input
                  id="st-resp-time"
                  type="number"
                  step="1"
                  min={0}
                  placeholder="Leave blank if donor has no prior accepted requests"
                  value={form['Average Response Time (min)']}
                  onChange={handleFloatChange('Average Response Time (min)')}
                  className={`${inputClass} tabular-nums`}
                />
              </InputField>
            </div>
          </div>
        </section>

        {/* Section 3: Request Context */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">3. Blood Request &amp; Context</h2>
            <span className="text-[11px] text-slate-500">6 request + 1 derived feature</span>
          </div>
          <div className="p-5 grid sm:grid-cols-2 gap-4">
            <InputField label="Blood Group Required" htmlFor="st-req-bg">
              <select
                id="st-req-bg"
                value={form['Blood Group Required']}
                onChange={e => onChange('Blood Group Required', e.target.value)}
                className={inputClass}
              >
                {BLOOD_GROUPS.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </InputField>

            <InputField label="Units Required" htmlFor="st-units">
              <input
                id="st-units"
                type="number"
                min={1}
                value={form['Units Required']}
                onChange={e => {
                  const v = e.target.value
                  onChange('Units Required', v === '' ? '' : Math.max(1, parseInt(v, 10) || 1))
                }}
                className={`${inputClass} tabular-nums`}
              />
            </InputField>

            <InputField label="Urgency" htmlFor="st-urgency">
              <select
                id="st-urgency"
                value={form.Urgency}
                onChange={e => onChange('Urgency', e.target.value)}
                className={inputClass}
              >
                {URGENCY_LEVELS.map(u => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </InputField>

            <InputField label="Request Time" htmlFor="st-req-time">
              <select
                id="st-req-time"
                value={form['Request Time']}
                onChange={e => onChange('Request Time', e.target.value)}
                className={inputClass}
              >
                {REQUEST_TIMES.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </InputField>

            <InputField label="Day of Week" htmlFor="st-day">
              <select
                id="st-day"
                value={form['Day of Week']}
                onChange={e => onChange('Day of Week', e.target.value)}
                className={inputClass}
              >
                {DAYS_OF_WEEK.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </InputField>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="st-dist" className="block text-xs font-semibold text-slate-700">
                  Distance to Hospital (km)
                </label>
                {Number(form['Distance to Hospital (km)']) !== Number(hospitalDefaultDistance) && (
                  <button
                    type="button"
                    onClick={() => onChange('Distance to Hospital (km)', hospitalDefaultDistance)}
                    className="text-[11px] font-medium text-rose-600 hover:text-rose-700"
                  >
                    Reset ({hospitalDefaultDistance} km)
                  </button>
                )}
              </div>
              <input
                id="st-dist"
                type="number"
                step="0.1"
                min={0}
                value={form['Distance to Hospital (km)']}
                onChange={handleFloatChange('Distance to Hospital (km)')}
                className={`${inputClass} tabular-nums`}
              />
              <p className="mt-1 text-[11px] text-slate-400">{hospitalName} default: {hospitalDefaultDistance} km</p>
            </div>

            <div className="sm:col-span-2 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <IconClock className="w-4 h-4 text-slate-400" />
                <span>Derived feature — Contact During Preferred Hours:</span>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  contactMatch === 'Yes'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {contactMatch}
              </span>
            </div>
          </div>

          <div className="px-5 py-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onPredict}
              disabled={loading}
              className="flex-1 min-w-[180px] py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold shadow-sm transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Predicting...</span>
                </>
              ) : (
                <>
                  <IconActivity className="w-4 h-4" />
                  <span>Predict Response</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onLoadExample}
              className="py-2.5 px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition flex items-center gap-1.5"
            >
              <IconSparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Load Example</span>
            </button>
            <button
              type="button"
              onClick={onReset}
              className="py-2.5 px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition flex items-center gap-1.5"
            >
              <IconRotateCcw className="w-3.5 h-3.5 text-slate-500" />
              <span>Reset</span>
            </button>
          </div>
        </section>
      </div>

      {/* Right: Pre-flight Diagnostics & Prediction Output */}
      <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
        {/* Live ERCS Constraint Check */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            ERCS Workflow Pre-Check
          </h3>
          <div className="space-y-2.5">
            <CheckRow
              ok={compatible}
              label="Red-Cell Blood Compatibility"
              detail={`${form['Donor Blood Group']} → ${form['Blood Group Required']}`}
            />
            <CheckRow
              ok={withinRadius}
              label="Travel Radius Constraint"
              detail={`${distVal || 0} km hospital vs ${radiusVal || 0} km max`}
            />
            <CheckRow
              ok={contactMatch === 'Yes'}
              label="Preferred Contact Window"
              detail={`${form['Preferred Contact Hours']} vs ${form['Request Time']}`}
              neutralOnFail
            />
          </div>
          {(!compatible || !withinRadius) && (
            <p className="mt-3 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              Note: This pairing would be filtered out during full Donor Ranking, but Single Test still evaluates the raw 17-feature ML model directly.
            </p>
          )}
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-800 text-sm flex items-start gap-3">
            <IconAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Prediction failed</p>
              <p className="text-rose-700 text-xs mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {result ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center">
                  <IconDroplet className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Model Prediction</h3>
                  <p className="text-xs text-slate-500">Direct predict_proba() output</p>
                </div>
              </div>
              <span className={`px-2.5 py-1 rounded-full border text-xs font-semibold ${tier.badge}`}>
                {tier.label} Likelihood
              </span>
            </div>

            {/* Big Probability Gauge */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-5">
              <div className="flex items-baseline justify-between mb-2">
                <span className="text-xs font-medium text-slate-500">P(Responded = 1)</span>
                <span className={`text-4xl font-bold tabular-nums ${tier.text}`}>
                  {result.predicted_response_probability_pct.toFixed(1)}%
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${tier.bar}`}
                  style={{ width: `${Math.min(100, Math.max(2, result.predicted_response_probability_pct))}%` }}
                />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 pt-3 border-t border-slate-200/70 text-xs">
                <div>
                  <span className="text-slate-500 block">Responded (1)</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {result.probability_responded_1.toFixed(4)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 block">Not Responded (0)</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {result.probability_responded_0.toFixed(4)}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Probability is returned directly from the trained scikit-learn LogisticRegression pipeline
              without applying an arbitrary 0.5 classification cutoff.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-8 text-center">
            <p className="text-sm font-semibold text-slate-700">No prediction run yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Click <span className="font-semibold text-slate-700">Predict Response</span> to score this donor-request pairing.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 outline-none transition'

function InputField({ label, htmlFor, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-xs font-semibold text-slate-700 mb-1.5">
        {label}
      </label>
      {children}
    </div>
  )
}

function CheckRow({ ok, label, detail, neutralOnFail = false }) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-2 min-w-0">
        {ok ? (
          <IconCheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
        ) : (
          <IconAlert className={`w-4 h-4 shrink-0 ${neutralOnFail ? 'text-slate-400' : 'text-amber-500'}`} />
        )}
        <span className="font-medium text-slate-700 truncate">{label}</span>
      </div>
      <span
        className={`shrink-0 px-2 py-0.5 rounded-md font-medium tabular-nums ${
          ok
            ? 'bg-emerald-50 text-emerald-700'
            : neutralOnFail
            ? 'bg-slate-100 text-slate-600'
            : 'bg-amber-50 text-amber-700'
        }`}
      >
        {detail}
      </span>
    </div>
  )
}
