import { useCallback, useEffect, useState } from 'react'
import DonorRankingTab from './components/DonorRankingTab'
import { ErcsLogo, IconAlert, IconHospital, IconLogOut, IconRotateCcw } from './components/Icons'
import LoginPage from './components/LoginPage'
import SingleTestTab from './components/SingleTestTab'
import {
  API_BASE,
  HOSPITALS,
  RANK_EXAMPLES,
  SINGLE_EXAMPLES,
  computeContactDuringPreferredHours,
  createInitialRankForm,
  createInitialSingleForm,
} from './constants'

const STORAGE_KEY = 'ercs_session_v1'

function loadSavedSession() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed?.isAuthenticated && parsed?.user?.username && parsed?.hospital) {
      const h = HOSPITALS.find(item => item.id === parsed.hospital) || HOSPITALS[0]
      return {
        isAuthenticated: true,
        user: { username: parsed.user.username },
        hospital: h.id,
        distance: h.distance_km,
      }
    }
  } catch {
    // Ignore storage errors
  }
  return null
}

function App() {
  const [auth, setAuth] = useState(
    () =>
      loadSavedSession() || {
        isAuthenticated: false,
        user: null,
        hospital: HOSPITALS[0].id,
        distance: HOSPITALS[0].distance_km,
      },
  )

  const login = (username, _password, hospitalId) => {
    const h = HOSPITALS.find(item => item.id === hospitalId) || HOSPITALS[0]
    const nextAuth = {
      isAuthenticated: true,
      user: { username },
      hospital: h.id,
      distance: h.distance_km,
    }
    setAuth(nextAuth)
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(nextAuth))
    } catch {
      // Ignore storage errors
    }
  }

  const logout = () => {
    setAuth({
      isAuthenticated: false,
      user: null,
      hospital: HOSPITALS[0].id,
      distance: HOSPITALS[0].distance_km,
    })
    try {
      sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
  }

  const switchHospital = hospitalId => {
    const h = HOSPITALS.find(item => item.id === hospitalId)
    if (!h) return
    const nextAuth = { ...auth, hospital: h.id, distance: h.distance_km }
    setAuth(nextAuth)
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(nextAuth))
    } catch {
      // Ignore storage errors
    }
  }

  if (!auth.isAuthenticated) {
    return <LoginPage onLogin={login} hospitals={HOSPITALS} />
  }

  return <MainApp auth={auth} onLogout={logout} onSwitchHospital={switchHospital} />
}

function MainApp({ auth, onLogout, onSwitchHospital }) {
  const [tab, setTab] = useState('rank')

  const [rankForm, setRankForm] = useState(() => createInitialRankForm(auth.distance))
  const [singleForm, setSingleForm] = useState(() => createInitialSingleForm(auth.distance))

  const [rankExampleIdx, setRankExampleIdx] = useState(0)
  const [singleExampleIdx, setSingleExampleIdx] = useState(0)

  const [rankLoading, setRankLoading] = useState(false)
  const [rankResult, setRankResult] = useState(null)
  const [rankError, setRankError] = useState(null)

  const [singleLoading, setSingleLoading] = useState(false)
  const [singleResult, setSingleResult] = useState(null)
  const [singleError, setSingleError] = useState(null)
  const [inspectedDonorId, setInspectedDonorId] = useState(null)

  const [health, setHealth] = useState(null)
  const [healthStatus, setHealthStatus] = useState('checking')
  const [metadata, setMetadata] = useState(null)

  const runHealthCheck = useCallback(async () => {
    try {
      const [hRes, mRes] = await Promise.all([
        fetch(`${API_BASE}/health`),
        fetch(`${API_BASE}/metadata`),
      ])
      if (!hRes.ok) throw new Error('Health check failed')
      const hData = await hRes.json()
      setHealth(hData)
      setHealthStatus(hData.model_loaded && hData.database_loaded ? 'online' : 'degraded')

      if (mRes.ok) {
        const mData = await mRes.json()
        setMetadata(mData)
      }
    } catch {
      setHealth(null)
      setHealthStatus('offline')
    }
  }, [])

  const fetchBackendStatus = useCallback(() => {
    setHealthStatus('checking')
    runHealthCheck()
  }, [runHealthCheck])

  useEffect(() => {
    let active = true
    Promise.all([fetch(`${API_BASE}/health`), fetch(`${API_BASE}/metadata`)])
      .then(async ([hRes, mRes]) => {
        if (!active) return
        if (!hRes.ok) throw new Error('Health check failed')
        const hData = await hRes.json()
        if (!active) return
        setHealth(hData)
        setHealthStatus(hData.model_loaded && hData.database_loaded ? 'online' : 'degraded')
        if (mRes.ok) {
          const mData = await mRes.json()
          if (active) setMetadata(mData)
        }
      })
      .catch(() => {
        if (!active) return
        setHealth(null)
        setHealthStatus('offline')
      })
    return () => {
      active = false
    }
  }, [])

  const handleHospitalChange = e => {
    const newId = e.target.value
    const h = HOSPITALS.find(item => item.id === newId)
    if (!h) return
    onSwitchHospital(newId)
    setRankForm(prev => ({ ...prev, 'Distance to Hospital (km)': h.distance_km }))
    setSingleForm(prev => ({ ...prev, 'Distance to Hospital (km)': h.distance_km }))
  }

  const updateRankForm = (key, value) => {
    setRankForm(prev => ({ ...prev, [key]: value }))
  }

  const updateSingleForm = (key, value) => {
    setInspectedDonorId(null)
    setSingleForm(prev => ({ ...prev, [key]: value }))
  }

  const loadRankExample = () => {
    const preset = RANK_EXAMPLES[rankExampleIdx % RANK_EXAMPLES.length]
    setRankExampleIdx(i => i + 1)
    setRankForm({
      ...createInitialRankForm(auth.distance),
      ...preset.values,
      'Distance to Hospital (km)': auth.distance,
    })
    setRankResult(null)
    setRankError(null)
  }

  const resetRankForm = () => {
    setRankForm(createInitialRankForm(auth.distance))
    setRankResult(null)
    setRankError(null)
  }

  const loadSingleExample = () => {
    const preset = SINGLE_EXAMPLES[singleExampleIdx % SINGLE_EXAMPLES.length]
    setSingleExampleIdx(i => i + 1)
    setInspectedDonorId(null)
    setSingleForm({
      ...createInitialSingleForm(auth.distance),
      ...preset.values,
      'Distance to Hospital (km)': auth.distance,
    })
    setSingleResult(null)
    setSingleError(null)
  }

  const resetSingleForm = () => {
    setInspectedDonorId(null)
    setSingleForm(createInitialSingleForm(auth.distance))
    setSingleResult(null)
    setSingleError(null)
  }

  const rankDonors = async () => {
    setRankLoading(true)
    setRankError(null)
    try {
      const payload = {
        blood_group_required: rankForm['Blood Group Required'],
        units_required: Math.max(1, parseInt(rankForm['Units Required'], 10) || 1),
        urgency: rankForm.Urgency,
        request_time: rankForm['Request Time'],
        day_of_week: rankForm['Day of Week'],
        distance_to_hospital_km: Math.max(0, parseFloat(rankForm['Distance to Hospital (km)']) || 0),
      }
      const res = await fetch(`${API_BASE}/rank-donors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Rank donors failed')
      setRankResult(data)
    } catch (e) {
      setRankError(e.message || 'Could not reach backend API.')
    } finally {
      setRankLoading(false)
    }
  }

  const runSinglePrediction = async formValues => {
    setSingleLoading(true)
    setSingleError(null)
    try {
      const pch = formValues['Preferred Contact Hours']
      const cdp = computeContactDuringPreferredHours(pch, formValues['Request Time'])
      const avgRespRaw = formValues['Average Response Time (min)']
      const avgResp =
        avgRespRaw === '' || avgRespRaw === null || avgRespRaw === undefined
          ? null
          : Math.max(0, parseFloat(avgRespRaw) || 0)

      const payload = {
        data: {
          'Donor Blood Group': formValues['Donor Blood Group'],
          'Preferred Travel Radius (km)': Math.max(0, parseFloat(formValues['Preferred Travel Radius (km)']) || 0),
          'Days Since Last Donation': Math.max(0, parseInt(formValues['Days Since Last Donation'], 10) || 0),
          'Total Previous Donations': Math.max(0, parseInt(formValues['Total Previous Donations'], 10) || 0),
          'Previous Requests Received': Math.max(0, parseInt(formValues['Previous Requests Received'], 10) || 0),
          'Previous Requests Accepted': Math.max(0, parseInt(formValues['Previous Requests Accepted'], 10) || 0),
          'Previous Response Rate': Math.min(1, Math.max(0, parseFloat(formValues['Previous Response Rate']) || 0)),
          'Average Response Time (min)': avgResp,
          'Preferred Contact Hours': pch,
          'Days Since Last Contact': Math.max(0, parseInt(formValues['Days Since Last Contact'], 10) || 0),
          'Blood Group Required': formValues['Blood Group Required'],
          'Units Required': Math.max(1, parseInt(formValues['Units Required'], 10) || 1),
          Urgency: formValues.Urgency,
          'Request Time': formValues['Request Time'],
          'Day of Week': formValues['Day of Week'],
          'Distance to Hospital (km)': Math.max(0, parseFloat(formValues['Distance to Hospital (km)']) || 0),
          'Contact During Preferred Hours': cdp,
        },
      }
      const res = await fetch(`${API_BASE}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Prediction failed')
      setSingleResult(data)
    } catch (e) {
      setSingleError(e.message || 'Could not reach backend API.')
    } finally {
      setSingleLoading(false)
    }
  }

  const handleInspectDonor = (donor, requestInfo) => {
    const nextSingle = {
      'Donor Blood Group': donor.donor_blood_group,
      'Preferred Travel Radius (km)': donor.preferred_travel_radius_km ?? 15,
      'Days Since Last Donation': donor.days_since_last_donation ?? 0,
      'Total Previous Donations': donor.total_previous_donations ?? 0,
      'Previous Requests Received': donor.previous_requests_received ?? 0,
      'Previous Requests Accepted': donor.previous_requests_accepted ?? 0,
      'Previous Response Rate': donor.previous_response_rate ?? 0,
      'Average Response Time (min)': donor.average_response_time_min ?? '',
      'Preferred Contact Hours': donor.preferred_contact_hours || 'Anytime',
      'Days Since Last Contact': donor.days_since_last_contact ?? 0,
      'Blood Group Required': requestInfo?.blood_group_required || rankForm['Blood Group Required'],
      'Units Required': requestInfo?.units_required || rankForm['Units Required'],
      Urgency: requestInfo?.urgency || rankForm.Urgency,
      'Request Time': requestInfo?.request_time || rankForm['Request Time'],
      'Day of Week': requestInfo?.day_of_week || rankForm['Day of Week'],
      'Distance to Hospital (km)':
        requestInfo?.distance_to_hospital_km ?? rankForm['Distance to Hospital (km)'],
    }
    setSingleForm(nextSingle)
    setInspectedDonorId(donor.donor_id)
    setTab('single')
    runSinglePrediction(nextSingle)
  }

  const hospital = HOSPITALS.find(h => h.id === auth.hospital) || HOSPITALS[0]

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Clinical Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <ErcsLogo className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-slate-900">ERCS AI</span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                  Model Test Console
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                Operator: <span className="font-medium text-slate-700">{auth.user?.username}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Hospital Switcher */}
            <div className="hidden md:flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <IconHospital className="w-4 h-4 text-slate-400 shrink-0" />
              <select
                value={auth.hospital}
                onChange={handleHospitalChange}
                aria-label="Active Hospital"
                className="bg-transparent text-xs font-medium text-slate-700 outline-none cursor-pointer pr-1"
              >
                {HOSPITALS.map(h => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.distance_km} km)
                  </option>
                ))}
              </select>
            </div>

            {/* Live Health Status Indicator */}
            {healthStatus === 'online' ? (
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold tabular-nums">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>API Online · {health?.donor_count?.toLocaleString() ?? 0} Donors</span>
              </div>
            ) : healthStatus === 'checking' ? (
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-xs font-medium">
                <span className="w-2 h-2 rounded-full bg-slate-400 animate-pulse" />
                <span>Checking API...</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={fetchBackendStatus}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-100 transition"
              >
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <span>API Offline</span>
                <IconRotateCcw className="w-3 h-3 ml-0.5" />
              </button>
            )}

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent hover:border-slate-200 transition"
            >
              <IconLogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {healthStatus === 'offline' && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <IconAlert className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Unable to reach FastAPI backend at <code className="font-mono font-semibold">{API_BASE}</code>.
                Ensure <code className="font-mono">uvicorn main:app --reload</code> is running in <code className="font-mono">backend/</code>.
              </span>
            </div>
            <button
              type="button"
              onClick={fetchBackendStatus}
              className="px-3 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-semibold transition"
            >
              Retry Connection
            </button>
          </div>
        )}

        {/* Mode Switcher & Title Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {tab === 'rank' ? 'Donor Pool Ranking Workflow' : 'Single Donor Response Predictor'}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {tab === 'rank'
                ? 'Filter compatible donors from SQLite and rank by ML response probability.'
                : 'Inspect all 17 model input features for a single donor-request scenario.'}
            </p>
          </div>

          <nav
            aria-label="Evaluation mode"
            className="inline-flex p-1 rounded-2xl bg-slate-200/70 border border-slate-200 self-start sm:self-auto"
          >
            <button
              type="button"
              onClick={() => setTab('rank')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                tab === 'rank'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Donor Ranking
            </button>
            <button
              type="button"
              onClick={() => setTab('single')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                tab === 'single'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Single Donor Test
            </button>
          </nav>
        </div>

        {tab === 'rank' ? (
          <DonorRankingTab
            form={rankForm}
            onChange={updateRankForm}
            onRun={rankDonors}
            onLoadExample={loadRankExample}
            onReset={resetRankForm}
            loading={rankLoading}
            result={rankResult}
            error={rankError}
            compatibilityMap={metadata?.compatibility}
            hospitalDefaultDistance={hospital.distance_km}
            hospitalName={hospital.name}
            onInspectDonor={handleInspectDonor}
          />
        ) : (
          <SingleTestTab
            form={singleForm}
            onChange={updateSingleForm}
            onPredict={() => runSinglePrediction(singleForm)}
            onLoadExample={loadSingleExample}
            onReset={resetSingleForm}
            loading={singleLoading}
            result={singleResult}
            error={singleError}
            compatibilityMap={metadata?.compatibility}
            hospitalDefaultDistance={hospital.distance_km}
            hospitalName={hospital.name}
            inspectedDonorId={inspectedDonorId}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            ERCS AI Model Test — wrapping <code className="font-mono text-slate-500">ercs_donor_response_model.pkl</code> (unmodified).
          </span>
          <span>Synthetic donor dataset · Direct predict_proba() probability ranking</span>
        </div>
      </footer>
    </div>
  )
}

export default App
