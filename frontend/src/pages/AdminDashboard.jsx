import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext.jsx'
import PriorityBadge from '../components/PriorityBadge.jsx'
import WardChip from '../components/WardChip.jsx'
import DispatchTeamModal from '../components/DispatchTeamModal.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { MapContainer, TileLayer, CircleMarker, Popup, useMapEvents, Circle } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import ComplaintHistory from '../components/analytics/ComplaintHistory.jsx'
import PredictiveIntel from '../components/analytics/PredictiveIntel.jsx'
import EmergencyPanel from '../components/analytics/EmergencyPanel.jsx'
import WardPerformance from '../components/analytics/WardPerformance.jsx'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faClipboardList, faSearch, faFilter, faSync, faInfoCircle, faArrowRight,
  faCheckCircle, faExclamationTriangle, faTools, faUser, faClock, faCoins,
  faChevronDown, faFire, faLocationArrow, faChevronRight,
  faLightbulb, faHistory, faBolt, faMedal, faBrain, faMapMarkerAlt, faSignOutAlt,
  faCheck, faCircle, faTimes, faTimesCircle, faTrash, faUsers, faUserTie,
  faPaperPlane, faMicroscope, faCheckDouble, faRoadBarrier, faHourglassHalf
} from '@fortawesome/free-solid-svg-icons'
import api from '../api.js'

const WARDS = ['All', 'A', 'B', 'C', 'D', 'E', 'F/N', 'F/S', 'G/N', 'G/S', 'H/E', 'H/W', 'K/E', 'K/W', 'L', 'M/E', 'M/W', 'N', 'P/N', 'P/S', 'R/N', 'R/S', 'R/C', 'S', 'T']
const STATUSES = ['All', 'DETECTED', 'VERIFIED', 'ROUTED', 'BEING_SOLVED', 'PENDING_VALIDATION', 'RESOLVED']
const TIERS = ['All', 'Critical', 'High', 'Standard', 'Low']
const TYPES = ['All', 'Pothole', 'Road Damage', 'Garbage / Waste']
const BMC_BOUNDS = [[18.85, 72.75], [19.30, 73.00]]

const STATUS_TRANSITIONS = {
  DETECTED: ['VERIFIED'],
  VERIFIED: ['ROUTED', 'BEING_SOLVED'],
  ROUTED: ['BEING_SOLVED'],
  BEING_SOLVED: ['PENDING_VALIDATION', 'RESOLVED'],
  PENDING_VALIDATION: ['RESOLVED', 'BEING_SOLVED'],
  RESOLVED: [],
}

function timeAgo(d, lang = 'en') {
  if (!d) return '-'
  const m = Math.floor((Date.now() - new Date(d)) / 60000)
  if (m < 60) return lang === 'mr' ? `${m}मि पूर्वी` : `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return lang === 'mr' ? `${h}ता पूर्वी` : `${h}h ago`
  return lang === 'mr' ? `${Math.floor(h / 24)}दि पूर्वी` : `${Math.floor(h / 24)}d ago`
}

export default function AdminDashboard() {
  const T = {
    en: {
      issues: 'Issues', stats: 'Stats', heatmap: 'Risk Heatmap', intelligence: 'Intelligence',
      total: 'Total Issues', critical: 'Critical', pending: 'Pending Action', resolved: 'Resolved',
      searchPl: 'Search ID, type, ward...', ward: 'Ward', status: 'Status', tier: 'Tier',
      type: 'Type', all: 'All', reset: 'RESET', refresh: 'Refresh', image: 'Image',
      priority: 'Priority', confirmed: 'Confirmed', reported: 'Reported', actions: 'Actions',
      verify: 'Verify Fix', dispatch: 'Dispatch', detail: 'Issue Detail',
      assigned: 'Assigned Personnel', budgetTitle: 'Financial Budgeting', allocate: 'ALLOCATE',
      logout: 'Logout', signedIn: 'Signed in as', adminPortal: 'BMC Admin Portal',
      historyTab: 'History', forecastTab: 'Forecast', emergencyTab: 'Emergency', performanceTab: 'Performance',
      statusNames: {
        DETECTED: 'Detected', VERIFIED: 'Verified', ROUTED: 'Routed', 
        BEING_SOLVED: 'Solving', PENDING_VALIDATION: 'Awaiting Audit', RESOLVED: 'Resolved'
      },
      typeNames: {
        'Pothole': 'Pothole', 'Road Damage': 'Road Damage', 'Garbage / Waste': 'Garbage'
      }
    },
    mr: {
      issues: 'प्रकरणे', stats: 'सांख्यिकी', heatmap: 'जोखीम नकाशा', intelligence: 'इंटेलिजन्स',
      total: 'एकूण प्रकरणे', critical: 'गंभीर', pending: 'प्रलंबित क्रिया', resolved: 'निराकरण',
      searchPl: 'ID, प्रकार, वॉर्ड शोधा...', ward: 'वॉर्ड', status: 'स्थिती', tier: 'स्तर',
      type: 'प्रकार', all: 'सर्व', reset: 'पुसा', refresh: 'रिफ्रेश', image: 'चित्र',
      priority: 'प्राधान्य', confirmed: 'पुष्टी केलेले', reported: 'अहवाल', actions: 'क्रिया',
      verify: 'दुरुस्ती तपासा', dispatch: 'रवाना करा', detail: 'प्रकरण तपशील',
      assigned: 'नियुक्त कर्मचारी', budgetTitle: 'आर्थिक बजेटिंग', allocate: 'वाटप करा',
      logout: 'बाहेर पडा', signedIn: 'म्हणून साइन इन केले', adminPortal: 'BMC ॲडमिन पोर्टल',
      historyTab: 'इतिहास', forecastTab: 'अंदाज', emergencyTab: 'आणीबाणी', performanceTab: 'कामगिरी',
      statusNames: {
        DETECTED: 'सापडले', VERIFIED: 'पुष्टी केली', ROUTED: 'पाठवले', 
        BEING_SOLVED: 'कार्यरत', PENDING_VALIDATION: 'तपासणी शिल्लक', RESOLVED: 'निकाली'
      },
      typeNames: {
        'Pothole': 'खड्डा', 'Road Damage': 'रस्त्याचे नुकसान', 'Garbage / Waste': 'कचरा / घाण'
      }
    }
  }

  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [lang, setLang] = useState('en')
  const t = T[lang]
  const [view, setView] = useState('issues')
  const [issues, setIssues] = useState([])
  const [clusters, setClusters] = useState([])
  const [predictions, setPredictions] = useState([])
  const [hotspots, setHotspots] = useState([])
  const [intelTab, setIntelTab] = useState('history')
  const [loading, setLoading] = useState(true)
  const [filterWard, setFilterWard] = useState('All')
  const [filterStatus, setFilterStatus] = useState('All')
  const [filterTier, setFilterTier] = useState('All')
  const [filterType, setFilterType] = useState('All')
  const [search, setSearch] = useState('')
  const [selectedIssue, setSelectedIssue] = useState(null)
  const [dispatchingId, setDispatchingId] = useState(null)
  const [dispatchResult, setDispatchResult] = useState(null)
  const [budgetingId, setBudgetingId] = useState(null)
  const [budgetValues, setBudgetValues] = useState({})
  const [updatingId, setUpdatingId] = useState(null)
  const [statusMenuId, setStatusMenuId] = useState(null)
  const [probeResult, setProbeResult] = useState(null)
  const [probingPos, setProbingPos] = useState(null)
  const [isProbing, setIsProbing] = useState(false)
  const [probingStep, setProbingStep] = useState(0)
  const [toast, setToast] = useState(null)

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  const fetchIssues = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (filterWard !== 'All') params.ward = filterWard
      if (filterStatus !== 'All') params.status = filterStatus
      if (filterTier !== 'All') params.min_tier = filterTier
      if (filterType !== 'All') params.level1 = filterType
      const res = await api.get('/issues', { params: { ...params, limit: 100 } })
      setIssues(res.data)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [filterWard, filterStatus, filterTier, filterType])

  useEffect(() => { fetchIssues() }, [fetchIssues])

  useEffect(() => {
    if (view === 'clusters') {
      api.get('/clusters').then(r => setClusters(r.data)).catch(console.error)
      // Fetch more hotspots for the map visualization
      api.get('/predictions/hotspots', { params: { limit: 100 } }).then(r => setHotspots(r.data)).catch(console.error)
    }

    if (view === 'clusters') {
      api.get('/heatmap').then(r => {
        if (r.data && r.data.length > 0) {
          setHotspots(r.data);
        } else {
          // Fallback mock data for demo if backend is empty
          setHotspots([
            { id: 'm1', center_lat: 19.0178, center_lon: 72.8478, composite_risk_score: 0.88, road_score: 0.9, issue_density: 0.85, road_type: 'Dadar Market Junction' },
            { id: 'm2', center_lat: 19.0596, center_lon: 72.8295, composite_risk_score: 0.72, road_score: 0.6, issue_density: 0.8, road_type: 'Bandra West SV Road' },
            { id: 'm3', center_lat: 19.1136, center_lon: 72.8697, composite_risk_score: 0.45, road_score: 0.4, issue_density: 0.5, road_type: 'Andheri East Station Road' },
            { id: 'm4', center_lat: 19.0622, center_lon: 72.9024, composite_risk_score: 0.95, road_score: 0.98, issue_density: 0.92, road_type: 'Chembur Eastern Express Hwy' },
            { id: 'm5', center_lat: 19.2307, center_lon: 72.8567, composite_risk_score: 0.61, road_score: 0.55, issue_density: 0.68, road_type: 'Borivali Link Road' }
          ]);
        }
      }).catch(console.error)
    }
  }, [view])

  const handleDispatch = async (issue) => {
    setDispatchingId(issue.id)
    try {
      const res = await api.post(`/issues/${issue.id}/dispatch`)
      setDispatchResult(res.data)
      showToast(`Dispatched to: ${res.data.dispatched_to}`)
      fetchIssues()
    } catch (e) {
      showToast('Dispatch failed', 'error')
    } finally {
      setDispatchingId(null)
    }
  }

  const handleBudgetUpdate = async (issueId) => {
    const amount = budgetValues[issueId]
    if (!amount) return
    setBudgetingId(issueId)
    try {
      const formData = new FormData()
      formData.append('budget', amount)
      await api.post(`/issues/${issueId}/budget`, formData)
      showToast(`Budget Allocated: ₹${amount}`)
      fetchIssues()
      setSelectedIssue(prev => prev?.id === issueId ? { ...prev, budget_allocated: amount } : prev)
    } catch (e) {
      showToast('Budget allocation failed', 'error')
    } finally {
      setBudgetingId(null)
    }
  }

  const handleStatusChange = async (issueId, newStatus) => {
    setUpdatingId(issueId)
    setStatusMenuId(null)
    try {
      await api.patch(`/issues/${issueId}/status`, { status: newStatus })
      fetchIssues()
      showToast(`Status → ${newStatus}`)
    } catch (e) {
      showToast('Status update failed', 'error')
    } finally {
      setUpdatingId(null)
    }
  }

  const handleVerifyResolve = async (issue) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.onchange = async (e) => {
      const file = e.target.files[0]
      if (!file) return

      const formData = new FormData()
      formData.append('image', file)
      
      setUpdatingId(issue.id)
      try {
        const res = await api.post(`/resolve/${issue.id}/resolve`, formData)
        alert(`AI Audit Complete!\nVerdict: ${res.data.verdict.toUpperCase()}\nStatus: ${res.data.new_status}\n\nReason: ${res.data.ai_reason}`)
        fetchIssues()
      } catch (err) {
        alert(err.response?.data?.detail || 'Verification failed')
      } finally {
        setUpdatingId(null)
      }
    }
    input.click()
  }

  const filtered = issues.filter(i =>
    !search || i.id.toLowerCase().includes(search.toLowerCase()) ||
    (i.level1 || '').toLowerCase().includes(search.toLowerCase()) ||
    (i.ward || '').toLowerCase().includes(search.toLowerCase())
  )

  const stats = {
    total: issues.length,
    critical: issues.filter(i => i.priority_tier === 'Critical').length,
    resolved: issues.filter(i => i.status === 'RESOLVED').length,
    pending: issues.filter(i => ['DETECTED', 'VERIFIED', 'ROUTED'].includes(i.status)).length,
  }

  const navItems = [
    { key: 'issues', icon: faClipboardList, label: t.issues },
    { key: 'clusters', icon: faFire, label: t.heatmap },
    { key: 'intelligence', icon: faBrain, label: t.intelligence },
  ]

  const intelSubTabs = [
    { key: 'history',     icon: faHistory,    label: t.historyTab },
    { key: 'forecast',    icon: faLightbulb,  label: t.forecastTab },
    { key: 'emergency',   icon: faBolt,       label: t.emergencyTab },
    { key: 'performance', icon: faMedal,      label: t.performanceTab },
  ]

  const PIPELINE_STEPS = [
    "Snapping to Municipal Grid...",
    "Querying Overpass AI for Road Data...",
    "Analyzing Surface Materials...",
    "Fetching Land Use & Zoning...",
    "Applying Seasonal Weather Hazards...",
    "Aggregating Composite Risk Score..."
  ]

  useEffect(() => {
    let interval;
    if (isProbing) {
      setProbingStep(0)
      interval = setInterval(() => {
        setProbingStep(prev => (prev + 1) % PIPELINE_STEPS.length)
      }, 700)
    } else {
      setProbingStep(0)
    }
    return () => clearInterval(interval)
  }, [isProbing])

  function MapEvents() {
    useMapEvents({
      click: async (e) => {
        if (view !== 'clusters') return
        const { lat, lng } = e.latlng
        setProbingPos({ lat, lng })
        setIsProbing(true)
        setProbeResult(null)
        try {
          const res = await api.post('/predictions/probe', { lat, lon: lng })
          setProbeResult(res.data)
          // Append to persistent hotspots layer
          setHotspots(prev => {
            const exists = prev.find(h => h.center_lat.toFixed(4) === res.data.center_lat.toFixed(4) && h.center_lon.toFixed(4) === res.data.center_lon.toFixed(4))
            if (exists) return prev.map(h => (h.center_lat === res.data.center_lat && h.center_lon === res.data.center_lon) ? res.data : h)
            return [res.data, ...prev]
          })
        } catch (err) {
          console.error('Probe failed', err)
          showToast('Risk calculation failed', 'error')
        } finally {
          setIsProbing(false)
        }
      }
    })
    return null
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Top bar */}
      <header className="bg-[#0D1B2A] text-white px-4 md:px-6 py-3 flex flex-col md:flex-row items-center gap-4 shadow-lg z-30">
        <div className="flex items-center justify-between w-full md:w-auto">
          <div className="flex items-center gap-2">
            <FontAwesomeIcon icon={faMapMarkerAlt} style={{ fontSize: '1.5rem', color: '#E8792D' }} />
            <div>
              <h1 className="font-bold text-lg leading-none" style={{ fontFamily: 'var(--font-heading)' }}>NagarSetu</h1>
              <p className="text-[10px] text-blue-300">BMC Admin Portal</p>
            </div>
          </div>
          
            <div className="flex md:hidden items-center gap-3">
            <button
               onClick={() => setLang(l => l === 'en' ? 'mr' : 'en')}
               className="px-2 py-0.5 rounded border border-blue-400/30 text-[10px] bg-blue-500/10 text-blue-200"
            >
              {lang === 'en' ? 'मराठी' : 'EN'}
            </button>
            <div className="text-right">
              <p className="text-[10px] text-blue-200">{user?.ward ? `${t.ward} ${user.ward}` : 'Admin'}</p>
            </div>
            <button onClick={() => { logout(); navigate('/admin/login') }} className="text-white/50 text-xs">
              <FontAwesomeIcon icon={faSignOutAlt} />
            </button>
          </div>
        </div>

        <div className="hidden md:block h-6 w-px bg-white/20 mx-2" />

        {/* Nav - Scrollable on mobile */}
        <nav className="flex gap-1 w-full md:w-auto overflow-x-auto no-scrollbar pb-1 md:pb-0">
          {navItems.map(n => (
            <button
              key={n.key}
              onClick={() => setView(n.key)}
              className={`px-3 md:px-4 py-1.5 rounded-lg text-xs md:text-sm font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
                view === n.key ? 'bg-[#E8792D] text-white' : 'text-blue-200 hover:bg-white/10'
              }`}
              style={{ fontFamily: 'var(--font-heading)', letterSpacing: '0.04em' }}
            >
              <FontAwesomeIcon icon={n.icon} /> {n.label}
            </button>
          ))}
        </nav>

        <div className="hidden md:flex ml-auto items-center gap-4">
          <button
             onClick={() => setLang(l => l === 'en' ? 'mr' : 'en')}
             className="px-3 py-1 rounded bg-white/10 hover:bg-white/20 text-xs font-bold border border-white/20 transition"
          >
            {lang === 'en' ? 'मराठी' : 'English'}
          </button>
          <div className="text-right">
            <p className="text-xs text-blue-200">{t.signedIn}</p>
            <p className="text-sm font-semibold">{user?.ward ? `${t.ward} ${user.ward}` : 'Admin'}</p>
          </div>
          <button
            onClick={() => { logout(); navigate('/admin/login') }}
            className="bg-white/10 hover:bg-white/20 text-white text-xs px-3 py-1.5 rounded-lg transition"
          >
            {t.logout}
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Main content */}
        <main className="flex-1 overflow-y-auto p-6">
          {/* ─── ISSUES VIEW ─── */}
          {view === 'issues' && (
            <div className="space-y-5">
              {/* Stats row */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                {[
                  { label: t.total, value: stats.total, color: 'border-[#1B3A5C]', icon: faPaperPlane, iconColor: 'text-[#1B3A5C]' },
                  { label: t.critical, value: stats.critical, color: 'border-red-500', icon: faCircle, iconColor: 'text-red-500' },
                  { label: t.pending, value: stats.pending, color: 'border-orange-400', icon: faHourglassHalf, iconColor: 'text-orange-400' },
                  { label: t.resolved, value: stats.resolved, color: 'border-emerald-500', icon: faCheck, iconColor: 'text-emerald-500' },
                ].map(s => (
                  <div key={s.label} className={`bg-white rounded-xl p-3 md:p-4 border-l-4 ${s.color} shadow-sm`}>
                    <FontAwesomeIcon icon={s.icon} className={`text-xl md:text-2xl ${s.iconColor}`} />
                    <p className="text-2xl md:text-3xl font-bold text-[#1B3A5C] mt-1" style={{ fontFamily: 'var(--font-mono)' }}>{s.value}</p>
                    <p className="text-[10px] md:text-xs text-[#6B7280] mt-0.5">{s.label}</p>
                  </div>
                ))}
              </div>

              {/* Filters */}
              <div className="bg-white rounded-xl p-4 shadow-sm overflow-x-auto no-scrollbar">
                <div className="flex flex-nowrap md:flex-wrap gap-4 items-center min-w-max md:min-w-0">
                  <div className="relative">
                    <input
                      type="text"
                      placeholder={t.searchPl}
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      className="border border-gray-200 rounded-lg pl-3 pr-8 py-2 text-sm w-48 md:w-56 focus:outline-none focus:border-[#1B3A5C]"
                    />
                    {search && <FontAwesomeIcon icon={faTimesCircle} onClick={() => setSearch('')} className="absolute right-2.5 top-3 text-gray-300 cursor-pointer" />}
                  </div>
                  {[
                    { label: t.ward, value: filterWard, setter: setFilterWard, options: WARDS },
                    { label: t.status, value: filterStatus, setter: setFilterStatus, options: STATUSES },
                    { label: t.tier, value: filterTier, setter: setFilterTier, options: TIERS },
                    { label: t.type, value: filterType, setter: setFilterType, options: TYPES },
                  ].map(f => (
                    <div key={f.label} className="flex flex-col md:flex-row md:items-center gap-1 md:gap-1.5">
                      <label className="text-[10px] md:text-xs text-gray-400 font-bold uppercase">{f.label}</label>
                      <select
                        value={f.value}
                        onChange={e => f.setter(e.target.value)}
                        className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs md:text-sm focus:outline-none focus:border-[#1B3A5C] bg-white"
                      >
                        {f.options.map(o => <option key={o} value={o}>{o === 'All' ? t.all : o}</option>)}
                      </select>
                    </div>
                  ))}
                  <button
                    onClick={() => { setFilterWard('All'); setFilterStatus('All'); setFilterTier('All'); setFilterType('All'); setSearch('') }}
                    className="text-xs font-bold text-red-500 hover:text-red-700 transition md:ml-auto"
                  >
                    {t.reset}
                  </button>
                </div>
              </div>

              {/* Table / Cards Container */}
              <div className="bg-white rounded-xl shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-100 flex justify-between items-center">
                  <h2 className="section-header">{t.issues} — {filtered.length} shown</h2>
                  <button onClick={fetchIssues} className="text-xs text-[#1D7874] hover:underline flex items-center gap-1">
                    <FontAwesomeIcon icon={faSync} /> {t.refresh}
                  </button>
                </div>

                {loading ? (
                  <div className="flex items-center justify-center h-40">
                    <div className="w-8 h-8 border-4 border-[#E8792D] border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : filtered.length === 0 ? (
                  <EmptyState message="No issues match filters." />
                ) : (
                  <>
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50 text-gray-400 text-xs uppercase tracking-wider">
                          <tr>
                            <th className="text-left px-4 py-3 font-medium">{t.image}</th>
                            <th className="text-left px-4 py-3 font-medium">{t.type}</th>
                            <th className="text-left px-4 py-3 font-medium">{t.ward}</th>
                            <th className="text-left px-4 py-3 font-medium">{t.priority}</th>
                            <th className="text-left px-4 py-3 font-medium">{t.status}</th>
                            <th className="text-left px-4 py-3 font-medium">{t.confirmed}</th>
                            <th className="text-left px-4 py-3 font-medium">{t.reported}</th>
                            <th className="text-left px-4 py-3 font-medium">{t.actions}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {filtered.map(issue => (
                            <tr
                              key={issue.id}
                              className="hover:bg-gray-50 transition cursor-pointer"
                              onClick={() => setSelectedIssue(selectedIssue?.id === issue.id ? null : issue)}
                            >
                              <td className="px-4 py-3">
                                {issue.image_url ? (
                                  <img src={issue.image_url} alt="" className="w-12 h-10 object-cover rounded-lg" />
                                ) : (
                                  <div className="w-12 h-10 bg-gray-100 rounded-lg flex items-center justify-center text-xl">
                                    {issue.level1 === 'Pothole' ? <FontAwesomeIcon icon={faCircle} className="text-gray-400" /> : issue.level1 === 'Garbage / Waste' ? <FontAwesomeIcon icon={faTrash} className="text-gray-400" /> : <FontAwesomeIcon icon={faRoadBarrier} className="text-gray-400" />}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <div className="font-medium text-[#1B3A5C]">{t.typeNames?.[issue.level1] || issue.level1 || '—'}</div>
                                {issue.level2 && <div className="text-xs text-gray-400">{issue.level2}</div>}
                              </td>
                              <td className="px-4 py-3"><WardChip ward={issue.ward} /></td>
                              <td className="px-4 py-3"><PriorityBadge tier={issue.priority_tier} lang={lang} /></td>
                              <td className="px-4 py-3">
                                <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                                  issue.status === 'RESOLVED' ? 'bg-emerald-50 text-emerald-700'
                                  : issue.status === 'DETECTED' ? 'bg-gray-100 text-gray-500'
                                  : 'bg-blue-50 text-[#1B3A5C]'
                                }`}>
                                  {t.statusNames?.[issue.status] || issue.status}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-mono text-sm text-center">
                                {issue.confirmation_count > 0 ? (
                                  <span className="bg-[#1D7874]/10 text-[#1D7874] px-2 py-0.5 rounded-full text-xs flex items-center gap-1">
                                    <FontAwesomeIcon icon={faUsers} style={{ fontSize: '0.7rem' }} /> {issue.confirmation_count}
                                  </span>
                                ) : '—'}
                              </td>
                              <td className="px-4 py-3 text-xs text-gray-400">{timeAgo(issue.created_at, lang)}</td>
                              <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                                <div className="flex gap-2 items-center">
                                  {(issue.status === 'BEING_SOLVED' || issue.status === 'PENDING_VALIDATION' || issue.status === 'ROUTED') && (
                                      <button
                                        onClick={() => handleVerifyResolve(issue)}
                                        className="px-2 py-1 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-700 transition flex items-center gap-1 whitespace-nowrap"
                                      >
                                        <FontAwesomeIcon icon={faCheckDouble} /> {t.verify}
                                      </button>
                                    )}
                                    <button
                                      onClick={() => handleDispatch(issue)}
                                      disabled={dispatchingId === issue.id}
                                      className="px-2 py-1 bg-[#1B3A5C] text-white rounded-lg text-xs font-medium hover:bg-[#0D2A4C] transition disabled:opacity-40 whitespace-nowrap"
                                    >
                                      {dispatchingId === issue.id ? '...' : <><FontAwesomeIcon icon={faPaperPlane} /> {t.dispatch}</>}
                                    </button>
                                    {STATUS_TRANSITIONS[issue.status]?.length > 0 && (
                                      <div className="relative">
                                        <button
                                          onClick={() => setStatusMenuId(statusMenuId === issue.id ? null : issue.id)}
                                          disabled={updatingId === issue.id}
                                          className="px-2 py-1 border border-[#1D7874] text-[#1D7874] rounded-lg text-xs font-medium hover:bg-[#1D7874]/5 transition disabled:opacity-40 whitespace-nowrap"
                                        >
                                          {updatingId === issue.id ? '...' : <><FontAwesomeIcon icon={faSync} /> {t.status}</>}
                                        </button>
                                      {statusMenuId === issue.id && (
                                        <div className="absolute right-0 top-8 bg-white border border-gray-200 rounded-xl shadow-xl z-50 py-1 min-w-[160px]">
                                          {STATUS_TRANSITIONS[issue.status].map(next => (
                                            <button
                                              key={next}
                                              onClick={() => handleStatusChange(issue.id, next)}
                                              className="w-full text-left px-4 py-2 text-xs text-gray-700 hover:bg-[#E8792D]/10 hover:text-[#E8792D] transition"
                                            >
                                              → {next}
                                            </button>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Card View */}
                    <div className="block md:hidden divide-y divide-gray-100">
                      {filtered.map(issue => (
                        <div key={issue.id} className="p-4 bg-white" onClick={() => setSelectedIssue(selectedIssue?.id === issue.id ? null : issue)}>
                          {/* Row 1: Image + Info */}
                          <div className="flex gap-3 items-start">
                            {issue.image_url ? (
                              <img src={issue.image_url} alt="" className="w-16 h-16 object-cover rounded-xl flex-shrink-0" />
                            ) : (
                              <div className="w-16 h-16 bg-gray-100 rounded-xl flex items-center justify-center text-2xl flex-shrink-0 text-gray-400">
                                <FontAwesomeIcon icon={issue.level1 === 'Pothole' ? faCircle : issue.level1 === 'Garbage / Waste' ? faTrash : faRoadBarrier} />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              {/* Type + Priority row */}
                              <div className="flex items-center gap-2 mb-1">
                                <PriorityBadge tier={issue.priority_tier} />
                                <span className="text-xs font-bold text-[#1B3A5C] truncate">{t.typeNames?.[issue.level1] || issue.level1}</span>
                              </div>
                              {/* Sub-type */}
                              {issue.level2 && <p className="text-[11px] text-gray-500 mb-1.5 truncate">🔧 {issue.level2}</p>}
                              {/* Ward + Confirmations row */}
                              <div className="flex items-center gap-2 flex-wrap">
                                <WardChip ward={issue.ward} />
                                {issue.confirmation_count > 0 && (
                                  <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                                    <FontAwesomeIcon icon={faUsers} style={{ fontSize: '0.6rem' }} /> {issue.confirmation_count}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Row 2: Description (if any) */}
                          {issue.ai_summary && (
                            <p className="text-[11px] text-gray-500 mt-2 leading-relaxed line-clamp-2">{issue.ai_summary}</p>
                          )}

                          {/* Row 3: Status + Time footer */}
                          <div className="flex items-center justify-between mt-2.5">
                            <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold ${
                              issue.status === 'RESOLVED' ? 'bg-emerald-50 text-emerald-700'
                              : issue.status === 'DETECTED' ? 'bg-gray-100 text-gray-500'
                              : issue.status === 'PENDING_VALIDATION' ? 'bg-amber-50 text-amber-700'
                              : 'bg-blue-50 text-[#1B3A5C]'
                            }`}>
                              {t.statusNames?.[issue.status] || issue.status.replace(/_/g, ' ')}
                            </span>
                            <span className="text-[10px] text-gray-400 flex items-center gap-1">
                              <FontAwesomeIcon icon={faClock} style={{ fontSize: '0.55rem' }} /> {timeAgo(issue.created_at, lang)}
                            </span>
                          </div>

                          {/* Row 4: Action buttons */}
                          <div className="flex gap-2 mt-3" onClick={e => e.stopPropagation()}>
                            {(issue.status === 'BEING_SOLVED' || issue.status === 'PENDING_VALIDATION' || issue.status === 'ROUTED') && (
                              <button onClick={() => handleVerifyResolve(issue)} className="flex-1 py-2 bg-emerald-600 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider">{t.verify}</button>
                            )}
                            <button onClick={() => handleDispatch(issue)} className="flex-1 py-2 bg-[#1B3A5C] text-white rounded-lg text-[10px] font-bold uppercase tracking-wider">{t.dispatch}</button>
                            {STATUS_TRANSITIONS[issue.status]?.length > 0 && (
                              <div className="flex-1 relative">
                                <button onClick={() => setStatusMenuId(statusMenuId === issue.id ? null : issue.id)} className="w-full py-2 border border-[#1B3A5C] text-[#1B3A5C] rounded-lg text-[10px] font-bold uppercase tracking-wider">
                                  {t.status}
                                </button>
                                {statusMenuId === issue.id && (
                                  <div className="absolute left-0 right-0 bottom-full mb-2 bg-white border border-gray-200 rounded-xl shadow-xl z-50 py-1">
                                    {STATUS_TRANSITIONS[issue.status].map(next => (
                                      <button key={next} onClick={() => handleStatusChange(issue.id, next)} className="w-full text-center py-2 text-[10px] font-bold text-gray-700 hover:bg-orange-50 border-b last:border-0">{next}</button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Expanded issue detail row */}
              {selectedIssue && (
                <div className="bg-white rounded-xl p-5 shadow-sm border-l-4 border-[#E8792D]">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="section-header">{t.detail}</h3>
                    <button onClick={() => setSelectedIssue(null)} className="text-gray-400 hover:text-gray-600">
                      <FontAwesomeIcon icon={faTimes} />
                    </button>
                  </div>
                  <div className="flex flex-col md:grid md:grid-cols-3 gap-6">
                    {selectedIssue.image_url && (
                      <img src={selectedIssue.image_url} alt="issue" className="rounded-xl h-40 md:h-60 w-full object-cover col-span-1" />
                    )}
                    <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="bg-blue-50/50 p-3 rounded-xl border border-blue-100">
                        <p className="text-[10px] font-bold text-blue-800 uppercase mb-1">{t.assigned}</p>
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                            <FontAwesomeIcon icon={faUserTie} />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-[#1B3A5C]">
                              {selectedIssue.level1 === 'Pothole' ? (lang === 'mr' ? 'रस्ता देखभाल अभियंता' : 'Road Maintenance Engineer')
                               : selectedIssue.level1 === 'Garbage / Waste' ? (lang === 'mr' ? 'SWM पर्यवेक्षक' : 'SWM Supervisor')
                               : selectedIssue.level1 === 'Drainage' ? (lang === 'mr' ? 'हायड्रोलिक अभियंता' : 'Hydraulic Engineer')
                               : (lang === 'mr' ? 'वॉर्ड देखभाल टीम' : 'Ward Maintenance Team')}
                            </p>
                            <p className="text-[10px] text-gray-500">{lang === 'mr' ? `${t.typeNames?.[selectedIssue.level1] || selectedIssue.level1} साठी नियुक्त` : `Designated for ${selectedIssue.level1}`}</p>
                          </div>
                        </div>
                      </div>

                      <div className="bg-emerald-50/50 p-3 rounded-xl border border-emerald-100">
                        <p className="text-[10px] font-bold text-emerald-800 uppercase mb-1">{t.budgetTitle}</p>
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <span className="absolute left-2 top-1.5 text-emerald-600 text-xs font-bold">₹</span>
                            <input 
                              type="number"
                              placeholder={selectedIssue.budget_allocated || (lang === 'mr' ? "रक्कम टाका" : "Enter Amount")}
                              className="w-full bg-white border border-emerald-200 rounded-lg py-1 pl-5 pr-2 text-xs font-bold text-[#1B3A5C]"
                              value={budgetValues[selectedIssue.id] || ''}
                              onChange={(e) => setBudgetValues({ ...budgetValues, [selectedIssue.id]: e.target.value })}
                            />
                          </div>
                          <button 
                            onClick={() => handleBudgetUpdate(selectedIssue.id)}
                            disabled={budgetingId === selectedIssue.id}
                            className="bg-emerald-600 text-white px-3 py-1 rounded-lg text-xs font-bold hover:bg-emerald-700 transition"
                          >
                            {budgetingId === selectedIssue.id ? '...' : t.allocate}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ─── RISK HEATMAP VIEW ─── */}
          {view === 'clusters' && (
            <div className="flex flex-col space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="section-header">Municipal Risk Heatmap</h2>
                  <p className="text-xs text-gray-400 mt-1">Live geographical risk assessment across the BMC grid (250m resolution)</p>
                </div>
                <div className="flex gap-4 text-[10px] font-bold">
                   <div className="flex items-center gap-1"><div className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" /> High Risk</div>
                   <div className="flex items-center gap-1"><div className="w-2.5 h-2.5 rounded-full bg-[#FB923C]" /> Moderate</div>
                   <div className="flex items-center gap-1"><div className="w-2.5 h-2.5 rounded-full bg-[#10B981]" /> Low</div>
                </div>
              </div>

              <div className="flex flex-col md:grid md:grid-cols-12 gap-6 items-start">
                {/* Left: Map View - Responsive height */}
                <div className="w-full md:col-span-8 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden relative h-[400px] md:h-[600px]">
                  <MapContainer 
                    center={[19.076, 72.8777]} 
                    zoom={12} 
                    style={{ height: '100%', width: '100%' }}
                    zoomControl={true}
                    maxBounds={BMC_BOUNDS}
                    maxBoundsViscosity={1.0}
                    minZoom={11}
                  >
                    <MapEvents />
                    <TileLayer 
                      url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" 
                      attribution='&copy; CARTO'
                    />
                    
                    {/* Probing Heatmap-style Highlight */}
                    {probingPos && (
                      <>
                        <Circle 
                          center={[probingPos.lat, probingPos.lng]} 
                          radius={300} 
                          pathOptions={{ color: 'transparent', fillColor: '#E8792D', fillOpacity: 0.1 }} 
                        />
                        <Circle 
                          center={[probingPos.lat, probingPos.lng]} 
                          radius={200} 
                          pathOptions={{ color: 'transparent', fillColor: '#E8792D', fillOpacity: 0.2 }} 
                        />
                        <Circle 
                          center={[probingPos.lat, probingPos.lng]} 
                          radius={100} 
                          pathOptions={{ color: '#E8792D', weight: 1, fillColor: '#E8792D', fillOpacity: 0.4 }} 
                        />
                      </>
                    )}

                    {hotspots.map((h, i) => {
                      const risk = h.composite_risk_score
                      const color = risk > 0.7 ? '#EF4444' : risk > 0.4 ? '#FB923C' : '#10B981'
                      return (
                        <CircleMarker
                          key={i}
                          center={[h.center_lat, h.center_lon]}
                          radius={8 + (risk * 15)}
                          pathOptions={{ 
                            fillColor: color, 
                            color: color, 
                            weight: 1,
                            fillOpacity: 0.5 + (risk * 0.2) 
                          }}
                        >
                          <Popup>
                            <div className="p-1 min-w-[120px]">
                              <p className="text-sm font-bold text-[#1B3A5C] mb-1">Risk Score: {risk.toFixed(2)}</p>
                              <div className="space-y-1 text-xs text-gray-500">
                                <p className="flex justify-between"><span>Traffic:</span> <strong className="text-[#1B3A5C]">{(h.road_score * 100).toFixed(0)}%</strong></p>
                                <p className="flex justify-between"><span>Density:</span> <strong className="text-[#1B3A5C]">{(h.issue_density * 100).toFixed(0)}%</strong></p>
                              </div>
                            </div>
                          </Popup>
                        </CircleMarker>
                      )
                    })}
                  </MapContainer>

                  {isProbing && (
                    <div className="absolute inset-0 bg-[#0D1B2A]/10 backdrop-blur-[2px] z-[1000] flex items-end justify-center pb-12 pointer-events-none">
                      <div className="bg-[#0D1B2A] text-white px-6 py-4 rounded-2xl shadow-2xl flex flex-col items-center gap-3 border border-orange-500/50 min-w-[320px]">
                        <div className="w-full h-1 bg-gray-800 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-orange-500 transition-all duration-700" 
                            style={{ width: `${((probingStep + 1) / PIPELINE_STEPS.length) * 100}%` }}
                          />
                        </div>
                        <div className="flex items-center gap-3 text-sm font-bold">
                          <FontAwesomeIcon icon={faMicroscope} className="text-[#E8792D] animate-pulse" />
                          <span className="font-mono">{PIPELINE_STEPS[probingStep]}</span>
                        </div>

                      </div>
                    </div>
                  )}
                </div>

                {/* Right: XAI / Audit View */}
                <div className="w-full md:col-span-4 space-y-4 h-auto md:h-[600px] overflow-y-auto pr-0 md:pr-2 custom-scrollbar">
                  {probeResult ? (
                    <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden flex flex-col max-h-[480px] animate-in slide-in-from-right duration-500">
                      {/* Subdued Header - Compact */}
                      <div className="bg-[#1B3A5C] p-3 text-white">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-[9px] text-orange-200 font-black tracking-widest uppercase">Empirical Audit</span>
                          <button onClick={() => setProbeResult(null)} className="text-white/50 hover:text-white transition"><FontAwesomeIcon icon={faTimesCircle} /></button>
                        </div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-2xl font-black">{probeResult.composite_risk_score.toFixed(2)}</h3>
                          <span className="text-[8px] bg-red-500/20 text-red-100 px-1.5 py-0.5 rounded-full border border-red-500/30 font-bold">LIVE</span>
                          <span className="text-[9px] text-blue-200/70 font-mono ml-auto">
                            {probeResult.center_lat.toFixed(3)}, {probeResult.center_lon.toFixed(3)}
                          </span>
                        </div>
                      </div>
                      
                      {/* Condensed Activity List */}
                      <div className="p-3 flex-1 space-y-3 overflow-y-auto custom-scrollbar bg-white">
                        {probeResult.steps.filter(s => s.value !== 'Unknown' && s.label !== 'Unknown').map((s, idx) => (
                          <div key={idx} className="relative flex gap-3">
                            <div className="flex flex-col items-center">
                              <div className={`w-2 h-2 rounded-full border ${s.multiplier === 0 ? 'bg-gray-200 border-gray-300' : 'bg-orange-500 border-orange-200'}`} />
                              {idx < probeResult.steps.length - 1 && <div className="w-px flex-1 bg-gray-100 my-0.5" />}
                            </div>

                            <div className="flex-1 pb-1">
                              <div className="flex justify-between items-center">
                                <span className="text-[10px] font-black text-[#1B3A5C] uppercase">{s.label}</span>
                                <span className="text-[9px] font-mono font-bold text-gray-400 bg-gray-50 px-1 rounded">
                                  {s.multiplier ? `x${s.multiplier}` : s.value}
                                </span>
                              </div>
                              <p className="text-[9px] text-gray-500 mt-0.5 line-clamp-1">{s.desc}</p>
                            </div>
                          </div>
                        ))}

                        <div className="bg-orange-50 p-2 rounded-lg border border-orange-100 mt-1">
                          <p className="text-[8px] text-orange-800 font-bold">
                            <FontAwesomeIcon icon={faInfoCircle} className="mr-1" /> Composite spatial audit score.
                          </p>
                        </div>
                      </div>
                    </div>
                    ) : (
                      <div className="h-full flex flex-col">
                      <h3 className="text-xs font-bold text-[#1B3A5C] flex items-center gap-2 mb-4 sticky top-0 bg-gray-50 py-1 z-10">
                        <FontAwesomeIcon icon={faFire} className="text-[#E8792D]" /> TOP PRIORITY ZONES
                      </h3>
                      <div className="space-y-3">
                        {hotspots.length === 0 ? (
                          <EmptyState message="No hotspots detected." />
                        ) : (
                          hotspots.slice(0, 10).map((h, i) => (
                            <div key={i} className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 border-l-4 border-l-[#E8792D] hover:shadow-md transition">
                              <div className="flex justify-between items-start mb-2">
                                <span className="text-[10px] text-[#1B3A5C] font-mono font-bold">RANK #{i+1}</span>
                                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                  h.composite_risk_score > 0.7 ? 'bg-red-50 text-red-600' : 'bg-orange-50 text-orange-600'
                                }`}>
                                  SCORE: {h.composite_risk_score.toFixed(1)}
                                </span>
                              </div>
                              <p className="text-sm font-bold text-[#1B3A5C]">
                                {h.road_type || (h.road_score > 0.7 ? 'High Traffic Corridor' : 'Local Danger Zone')}
                              </p>
                              <div className="mt-2 flex flex-wrap gap-2 text-[9px] font-bold uppercase tracking-wider">
                                {h.surface && h.surface !== 'Unknown' && <span className="text-gray-400 bg-gray-50 px-1.5 py-0.5 rounded">Material: {h.surface}</span>}
                                {h.land_use_type && h.land_use_type !== 'Unknown' && <span className="text-gray-400 bg-gray-50 px-1.5 py-0.5 rounded">Zoning: {h.land_use_type}</span>}
                              </div>
                              <p className="text-[10px] text-gray-400 mt-2 font-mono flex items-center gap-1">
                                <FontAwesomeIcon icon={faLocationArrow} className="text-[#E8792D]" style={{ fontSize: '0.6rem' }} /> {h.center_lat.toFixed(4)}, {h.center_lon.toFixed(4)}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ─── INTELLIGENCE VIEW ─── */}
          {view === 'intelligence' && (
            <div className="space-y-5">
              {/* Sub-tab navigation */}
              <div className="bg-white rounded-xl p-1.5 shadow-sm flex gap-1">
                {intelSubTabs.map(tab => (
                  <button
                    key={tab.key}
                    onClick={() => setIntelTab(tab.key)}
                    className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                      intelTab === tab.key
                        ? 'bg-[#E8792D] text-white shadow-md'
                        : 'text-[#6B7280] hover:bg-gray-100 hover:text-[#1B3A5C]'
                    }`}
                    style={{ fontFamily: 'var(--font-heading)', letterSpacing: '0.04em' }}
                  >
                    <FontAwesomeIcon icon={tab.icon} style={{ fontSize: '0.85rem' }} />
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Sub-tab content */}
              {intelTab === 'history' && <ComplaintHistory lang={lang} />}
              {intelTab === 'forecast' && <PredictiveIntel lang={lang} />}
              {intelTab === 'emergency' && <EmergencyPanel lang={lang} />}
              {intelTab === 'performance' && <WardPerformance lang={lang} />}
            </div>
          )}
        </main>
      </div>

      {/* Toast */}
      {toast && (
        <div className={`fixed bottom-6 right-6 px-5 py-3 rounded-xl shadow-lg text-white text-sm font-medium z-[100] transition-all ${
          toast.type === 'error' ? 'bg-red-600' : 'bg-[#2D6A4F]'
        }`}>
          {toast.type === 'error' ? <FontAwesomeIcon icon={faTimesCircle} /> : <FontAwesomeIcon icon={faCheck} />} {toast.msg}
        </div>
      )}

      {/* Dispatch Team modal */}
      {dispatchResult && <DispatchTeamModal dispatchResult={dispatchResult} onClose={() => setDispatchResult(null)} />}

      {/* Status menu dismiss */}
      {statusMenuId && <div className="fixed inset-0 z-40" onClick={() => setStatusMenuId(null)} />}
    </div>
  )
}
