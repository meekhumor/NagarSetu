import { useState, useEffect } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { 
  faCircle, faTrash, faRoadBarrier, faTimes, 
  faBuildingColumns, faCog, faClipboardList,
  faRobot, faBrain, faQuestionCircle
} from '@fortawesome/free-solid-svg-icons'
import PriorityBadge from './PriorityBadge.jsx'
import WardChip from './WardChip.jsx'
import ComplaintModal from './ComplaintModal.jsx'
import api from '../api.js'
import { useAuth } from '../contexts/AuthContext.jsx'

const LIFECYCLE = ['DETECTED', 'VERIFIED', 'ROUTED', 'BEING_SOLVED', 'PENDING_VALIDATION', 'RESOLVED']

function timeAgo(dateStr, lang = 'en') {
  if (!dateStr) return ''
  const diff = Date.now() - new Date(dateStr).getTime()
  const m = Math.floor(diff / 60000)
  if (lang === 'mr') {
    if (m < 60) return `${m} मिनिटांपूर्वी`
    const h = Math.floor(m / 60)
    if (h < 24) return `${h} तासांपूर्वी`
    return `${Math.floor(h / 24)} दिवसांपूर्वी`
  }
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

const T_DRAWER = {
  en: {
    classification: 'Classification',
    unclassified: 'Unclassified',
    orderId: 'Order ID',
    aiSummary: 'AI Summary',
    userNote: 'User Note',
    howScored: 'How this was scored',
    scoringAudit: 'Scoring Audit',
    totalScore: 'Total Score',
    status: 'Status',
    nearby: 'Nearby',
    viewComplaint: 'View Generated Complaint',
    generateComplaint: 'Generate Complaint',
    generating: 'Generating...',
    mixed: 'Mixed',
    statusNames: { DETECTED: 'Detected', VERIFIED: 'Verified', ROUTED: 'Dispatched', BEING_SOLVED: 'In Progress', RESOLVED: 'Resolved' },
    typeNames: { 'Pothole': 'Pothole', 'Road Damage': 'Road Damage', 'Garbage / Waste': 'Garbage' }
  },
  mr: {
    classification: 'श्रेणी',
    unclassified: 'अवर्गीकृत',
    orderId: 'मागणी क्रमांक',
    aiSummary: 'AI सारांश',
    userNote: 'वापरकर्ता नोट',
    howScored: 'हे कसे मोजले गेले',
    scoringAudit: 'गुणवत्ता ऑडिट',
    totalScore: 'एकूण गुण',
    status: 'स्थिती',
    nearby: 'जवळपास',
    viewComplaint: 'व्युत्पन्न तक्रार पहा',
    generateComplaint: 'तक्रार तयार करा',
    generating: 'तयार होत आहे...',
    mixed: 'मिश्र',
    statusNames: { DETECTED: 'तपासले', VERIFIED: 'पडताळले', ROUTED: 'रवाना केले', BEING_SOLVED: 'काम सुरू', RESOLVED: 'निराकरण' },
    typeNames: { 'Pothole': 'खड्डा', 'Road Damage': 'रस्त्याचे नुकसान', 'Garbage / Waste': 'कचरा' }
  }
}

export default function IssueDrawer({ issue, onClose, onUpdate, lang = 'en' }) {
  const { user } = useAuth()
  const [generating, setGenerating] = useState(false)
  const [complaint, setComplaint] = useState(null)
  const [error, setError] = useState('')
  const [showSeverityHelp, setShowSeverityHelp] = useState(false)
  const isMobile = window.innerWidth < 768
  const t = T_DRAWER[lang] || T_DRAWER.en

  if (!issue) return null

  const currentStep = LIFECYCLE.indexOf(issue.status)

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = 'auto' }
  }, [])

  const handleGenerateComplaint = async () => {
    setGenerating(true)
    setError('')
    try {
      const res = await api.post(`/issues/${issue.id}/complaint`)
      setComplaint(res.data)
      if (onUpdate) onUpdate()
    } catch (e) {
      setError(e.response?.data?.detail || 'Failed to generate complaint')
    } finally {
      setGenerating(false)
    }
  }

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/40 z-[2000] backdrop-blur-[2px]" onClick={onClose} />

      {/* Drawer */}
      <div
        className={`fixed z-[2100] bg-white shadow-2xl overflow-y-auto ${
          isMobile
            ? 'bottom-0 left-0 right-0 rounded-t-3xl max-h-[92vh] slide-in-up'
            : 'top-0 right-0 h-full w-[480px] slide-in-right'
        }`}
      >
        {/* Image header */}
        <div className="relative">
          {issue.image_url ? (
            <img src={issue.image_url} alt="issue" className="w-full h-48 object-cover" />
          ) : (
            <div className="w-full h-48 bg-gradient-to-br from-[#1B3A5C] to-[#1D7874] flex items-center justify-center text-6xl text-white/20">
              {issue.level1 === 'Pothole' ? <FontAwesomeIcon icon={faCircle} /> : issue.level1 === 'Garbage / Waste' ? <FontAwesomeIcon icon={faTrash} /> : <FontAwesomeIcon icon={faRoadBarrier} />}
            </div>
          )}
          <div className="absolute top-3 right-3">
            <PriorityBadge tier={issue.priority_tier} lang={lang} />
          </div>
          <button
            onClick={onClose}
            className="absolute top-3 left-3 bg-black/40 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-black/60"
          >
            <FontAwesomeIcon icon={faTimes} />
          </button>
        </div>

        <div className="p-4 space-y-4 pb-28">
          {/* Ward + time */}
          <div className="flex items-center gap-2">
            <WardChip ward={issue.ward} />
            <span className="text-xs text-gray-400">{timeAgo(issue.created_at, lang)}</span>
          </div>

          {/* Classification & Order ID */}
          <div className="flex justify-between items-start">
            <div>
              <p className="section-header mb-2">{t.classification}</p>
              <div className="flex gap-2 items-center flex-wrap">
                <span className="bg-[#1B3A5C] text-[#E8792D] px-2 py-1 rounded text-sm font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>
                  {t.typeNames[issue.level1] || issue.level1 || t.unclassified}
                </span>
                {issue.level2 && <span className="text-sm text-gray-600 font-medium">{issue.level2.replace('_',' ')}</span>}
              </div>
            </div>
            {(issue.status === 'ROUTED' || issue.status === 'BEING_SOLVED' || issue.status === 'RESOLVED') && (
              <div className="text-right">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{t.orderId}</p>
                <p className="text-sm font-mono font-black text-[#1B3A5C]">BMC-{issue.id?.slice(0, 6).toUpperCase()}</p>
              </div>
            )}
          </div>

          {/* Descriptions */}
          {(issue.user_description || issue.ai_description) && (
            <div className="space-y-3">
              {issue.ai_description && (
                <div className="bg-white border-l-4 border-[#E8792D] p-3 shadow-sm rounded-r-xl">
                  <p className="text-[10px] font-bold text-[#E8792D] uppercase tracking-wider mb-1">{t.aiSummary}</p>
                  <p className="text-sm text-[#1B3A5C] leading-relaxed italic">
                    "{issue.ai_description}"
                  </p>
                </div>
              )}
              {issue.user_description && (
                <div className="px-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">{t.userNote}</p>
                  <p className="text-sm text-gray-600">
                    {issue.user_description}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* XAI Severity */}
          {issue.xai_breakdown && issue.xai_breakdown.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 relative">
              <div className="flex justify-between items-center mb-2">
                <p className="section-header">{t.howScored}</p>
                <div className="relative">
                  <button 
                    onClick={() => setShowSeverityHelp(!showSeverityHelp)}
                    className="text-amber-600 hover:text-amber-800 transition p-1"
                    title="How is this calculated?"
                  >
                    <FontAwesomeIcon icon={faQuestionCircle} />
                  </button>

                  {/* Popover Audit */}
                  {showSeverityHelp && (
                    <div className="absolute bottom-full right-0 mb-3 w-[280px] z-[70] animate-in slide-in-from-bottom-2 fade-in duration-200">
                      <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden">
                        <div className="bg-[#1B3A5C] p-3 text-white flex justify-between items-center">
                          <span className="text-[10px] uppercase tracking-widest font-black">{t.scoringAudit}</span>
                          <button onClick={() => setShowSeverityHelp(false)} className="text-white/60 hover:text-white">
                            <FontAwesomeIcon icon={faTimes} className="text-[10px]" />
                          </button>
                        </div>
                        <div className="p-4 space-y-3">
                          <div className="space-y-2">
                            {issue.xai_breakdown?.map((step, i) => (
                              <div key={i} className="flex justify-between items-center">
                                <span className="text-[10px] font-bold text-[#1B3A5C]">{step.label}</span>
                                <span className={`font-mono text-[10px] font-black px-1.5 py-0.5 rounded ${
                                  step.multiplier ? 'bg-orange-50 text-[#E8792D]' : 'bg-blue-50 text-[#1B3A5C]'
                                }`}>
                                  {step.multiplier ? `×${step.value.toFixed(2)}` : step.value.toFixed(2)}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="pt-3 border-t border-gray-100 flex justify-between items-center">
                            <div>
                              <p className="text-[8px] uppercase tracking-wider text-gray-400 font-bold">{t.totalScore}</p>
                              <p className="text-xl font-black text-[#1B3A5C] font-mono leading-none">{issue.severity_score?.toFixed(2)}</p>
                            </div>
                            <div className="px-1">
                              <PriorityBadge tier={issue.priority_tier} lang={lang} />
                            </div>
                          </div>
                        </div>
                      </div>
                      {/* Arrow */}
                      <div className="absolute top-full right-3 -mt-3.5 w-3 h-3 bg-white border-r border-b border-gray-100 rotate-45" />
                    </div>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-1 items-center">
                {issue.xai_breakdown.filter(s => s.multiplier).map((step, i) => (
                  <span key={i}>
                    <span className="bg-[#1B3A5C] text-amber-200 px-2 py-0.5 rounded text-xs font-mono">
                      {step.label} ({step.value?.toFixed(2)})
                    </span>
                    {i < issue.xai_breakdown.filter(s => s.multiplier).length - 1 && (
                      <span className="text-gray-400 mx-0.5 text-xs">×</span>
                    )}
                  </span>
                ))}
                <span className="ml-1 text-sm font-bold text-[#D62828]">= {issue.severity_score?.toFixed(1)} <FontAwesomeIcon icon={faCircle} className="text-[0.6rem] align-middle" /></span>
              </div>
            </div>
          )}

          {/* Lifecycle */}
          <div>
            <p className="section-header mb-3">{t.status}</p>
            <div className="flex items-center">
              {LIFECYCLE.map((step, i) => (
                <div key={step} className="flex items-center flex-1">
                  <div className="flex flex-col items-center">
                    <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 ${
                      i <= currentStep ? 'bg-[#E8792D] border-[#E8792D]' : 'bg-white border-gray-200'
                    }`} />
                    <span className="text-[9px] text-gray-500 mt-1 text-center leading-tight max-w-[40px]">
                      {t.statusNames[step] || step.replace('_', ' ')}
                    </span>
                  </div>
                  {i < LIFECYCLE.length - 1 && (
                    <div className={`h-0.5 flex-1 mb-4 ${i < currentStep ? 'bg-[#E8792D]' : 'bg-gray-200'}`} />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Infrastructure */}
          {issue.infrastructure_nearby?.length > 0 && (
            <div className="bg-teal-50 border border-teal-100 rounded-lg p-3 text-sm text-teal-800">
              <FontAwesomeIcon icon={faBuildingColumns} /> {t.nearby}: {issue.infrastructure_nearby.slice(0, 3).map(n => n.type).join(', ')}
            </div>
          )}

          {/* Error */}
          {error && <p className="text-red-600 text-sm">{error}</p>}

          {/* Actions - Hidden for Admin (Deduplication) */}
          {user?.role !== 'bmc_admin' && (
            <div className="flex gap-2 flex-col pt-2">
              {issue.complaint_json || complaint ? (
                <button
                  onClick={() => setComplaint(issue.complaint_json || complaint)}
                  className="w-full py-2.5 bg-[#1D7874] text-white rounded-lg font-semibold flex items-center justify-center gap-2 hover:bg-[#155D5A] transition"
                  style={{ fontFamily: 'var(--font-heading)', fontSize: '1rem' }}
                >
                  <FontAwesomeIcon icon={faClipboardList} /> {t.viewComplaint}
                </button>
              ) : (
                <button
                  onClick={handleGenerateComplaint}
                  disabled={generating}
                  className="w-full py-2.5 bg-[#1B3A5C] text-white rounded-lg font-semibold flex items-center justify-center gap-2 hover:bg-[#0D2A4C] transition disabled:opacity-50"
                  style={{ fontFamily: 'var(--font-heading)', fontSize: '1rem' }}
                >
                  {generating ? (
                    <>
                      <FontAwesomeIcon icon={faCog} className="animate-spin" /> {t.generating}
                    </>
                  ) : <><FontAwesomeIcon icon={faClipboardList} /> {t.generateComplaint}</>}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      {/* Complaint Modal */}
      {complaint && <ComplaintModal complaint={complaint} onClose={() => setComplaint(null)} />}
    </>
  )
}
