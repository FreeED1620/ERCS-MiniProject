import { useState } from 'react'
import { ErcsLogo, IconAlert, IconArrowRight, IconCheckCircle, IconHospital } from './Icons'

export default function LoginPage({ onLogin, hospitals }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [hospitalId, setHospitalId] = useState(hospitals[0]?.id || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const selectedHospital = hospitals.find(h => h.id === hospitalId)

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')
    const trimmedUser = username.trim()
    if (!trimmedUser || !password || !hospitalId) {
      setError('Please enter your operator username, password, and select a hospital.')
      return
    }
    setLoading(true)
    try {
      await new Promise(r => setTimeout(r, 350))
      onLogin(trimmedUser, password, hospitalId)
    } catch {
      setError('Sign in failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const fillDemo = () => {
    setUsername('coordinator')
    setPassword('ercs-demo')
    if (!hospitalId && hospitals.length > 0) {
      setHospitalId(hospitals[0].id)
    }
    setError('')
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Subtle ambient medical-tech backdrop */}
      <div
        className="pointer-events-none absolute -top-40 -left-40 w-[34rem] h-[34rem] rounded-full bg-rose-600/15 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-40 -right-40 w-[34rem] h-[34rem] rounded-full bg-sky-500/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-4xl grid md:grid-cols-12 rounded-3xl overflow-hidden shadow-2xl border border-slate-800/80 bg-slate-900">
        {/* Left Clinical Brand Panel */}
        <div className="md:col-span-5 bg-gradient-to-br from-slate-900 via-slate-900 to-rose-950/70 p-8 sm:p-10 flex flex-col justify-between text-white border-b md:border-b-0 md:border-r border-slate-800">
          <div>
            <div className="inline-flex items-center gap-3 mb-8">
              <div className="w-11 h-11 rounded-2xl bg-rose-600/20 border border-rose-500/30 flex items-center justify-center text-rose-400">
                <ErcsLogo className="w-6 h-6" />
              </div>
              <div>
                <span className="text-lg font-bold tracking-tight">ERCS AI</span>
                <p className="text-[11px] uppercase tracking-widest text-rose-300/80 font-medium">
                  Model Evaluation Console
                </p>
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight text-white">
              Intelligent Blood Donor Response Ranking
            </h1>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              Evaluate emergency and routine blood requests against verified donor profiles,
              red-cell compatibility rules, and the trained response probability pipeline.
            </p>
          </div>

          <div className="mt-8 space-y-3 text-xs text-slate-300">
            <div className="flex items-start gap-2.5">
              <IconCheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>2,000 synthetic donor records in SQLite</span>
            </div>
            <div className="flex items-start gap-2.5">
              <IconCheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>ABO/Rh red-cell compatibility &amp; travel radius constraints</span>
            </div>
            <div className="flex items-start gap-2.5">
              <IconCheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>17-feature LogisticRegression probability ranking</span>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 bg-white p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">Operator Sign In</h2>
              <p className="text-sm text-slate-500 mt-1">
                Select your dispatching hospital to configure distance defaults.
              </p>
            </div>
            <button
              type="button"
              onClick={fillDemo}
              className="shrink-0 text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1.5 rounded-lg transition"
            >
              Quick Fill
            </button>
          </div>

          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-rose-800 text-sm">
              <IconAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-username" className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                Username
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={e => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-sm placeholder-slate-400 focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 outline-none transition"
                placeholder="e.g. coordinator"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-sm placeholder-slate-400 focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 outline-none transition"
                placeholder="Enter password"
              />
            </div>

            <div>
              <label htmlFor="login-hospital" className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                Dispatching Hospital
              </label>
              <div className="relative">
                <select
                  id="login-hospital"
                  value={hospitalId}
                  onChange={e => setHospitalId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-sm focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 outline-none transition"
                >
                  <option value="">Choose a hospital...</option>
                  {hospitals.map(h => (
                    <option key={h.id} value={h.id} className="text-slate-900 bg-white">
                      {h.name} — {h.location} ({h.distance_km} km)
                    </option>
                  ))}
                </select>
              </div>
              {selectedHospital && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
                  <IconHospital className="w-3.5 h-3.5 text-slate-400" />
                  Default hospital distance set to{' '}
                  <span className="font-semibold text-slate-700 tabular-nums">{selectedHospital.distance_km} km</span>
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold shadow-sm transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Enter Console</span>
                  <IconArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-5 text-xs text-slate-400 text-center">
            Demo session — any non-empty credentials grant access to the model test workspace.
          </p>
        </div>
      </div>
    </div>
  )
}
