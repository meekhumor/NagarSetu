import { emergencyData } from '../../data/mockAnalyticsData.js'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faExclamationTriangle, faClock, faUsers, faMapMarkerAlt,
  faArrowRight, faShieldAlt, faHourglassHalf, faBolt, faWrench
} from '@fortawesome/free-solid-svg-icons'
import WardChip from '../WardChip.jsx'

function SLABadge({ hours, lang = 'en' }) {
  const bg = hours <= 2 ? 'bg-red-600' : hours <= 6 ? 'bg-orange-500' : hours <= 12 ? 'bg-yellow-500' : 'bg-gray-400'
  const pulse = hours <= 2 ? 'animate-pulse' : ''
  const label = hours <= 2 ? (lang === 'mr' ? 'अत्यंत तातडीचे' : 'URGENT') 
               : hours <= 6 ? (lang === 'mr' ? 'उच्च' : 'HIGH') 
               : (lang === 'mr' ? 'मध्यम' : 'MODERATE')
  return (
    <span className={`${bg} ${pulse} text-white text-[10px] font-bold px-2.5 py-1 rounded-full inline-flex items-center gap-1`}>
      <FontAwesomeIcon icon={faClock} style={{ fontSize: '0.55rem' }} />
      {label}
    </span>
  )
}

export default function EmergencyPanel({ lang = 'en' }) {
  const T_EMERGENCY = {
    en: {
      active: 'Active Emergencies', critical: 'Critical', high: 'High Priority', avgSla: 'Avg SLA Remaining',
      overdue: 'overdue', immediate: 'Immediate response', within12: 'Within 12 hours', across: 'Across active issues',
      under2: 'Under 2 Hours', under6: 'Under 6 Hours', under12: 'Under 12 Hours',
      queue: 'Priority Queue — Sorted by SLA Urgency', activeTxt: 'active',
      slaRem: 'SLA Remaining', location: 'Location', severity: 'Severity', impact: 'Impact', status: 'Status',
      confirmed: 'confirmed', affected: 'Affected', required: 'Required:', takeAction: 'Take Action'
    },
    mr: {
      active: 'सक्रिय आणीबाणी', critical: 'गंभीर', high: 'उच्च प्राधान्य', avgSla: 'सरासरी SLA शिल्लक',
      overdue: 'उशिर झालेली', immediate: 'त्वरीत प्रतिसाद', within12: '१२ तासांच्या आत', across: 'सक्रिय प्रकरणांमध्ये',
      under2: '२ तासांच्या आत', under6: '६ तासांच्या आत', under12: '१२ तासांच्या आत',
      queue: 'प्राधान्य रांग — SLA तातडीनुसार क्रमवारी', activeTxt: 'सक्रिय',
      slaRem: 'SLA शिल्लक', location: 'स्थान', severity: 'तीव्रता', impact: 'प्रभाव', status: 'स्थिती',
      confirmed: 'पुष्टी केलेले', affected: 'प्रभावित', required: 'आवश्यक:', takeAction: 'कृती करा'
    }
  }
  const t = T_EMERGENCY[lang]
  const { activeEmergencies, summary } = emergencyData

  return (
    <div className="space-y-5">
      {/* ── Summary Stats ── */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: t.active, value: summary.totalActive, sub: `${summary.overdue} ${t.overdue}`, borderColor: 'border-red-500', icon: faBolt, iconColor: 'text-red-500' },
          { label: t.critical, value: summary.critical, sub: t.immediate, borderColor: 'border-[#D62828]', icon: faExclamationTriangle, iconColor: 'text-[#D62828]' },
          { label: t.high, value: summary.high, sub: t.within12, borderColor: 'border-orange-400', icon: faShieldAlt, iconColor: 'text-orange-400' },
          { label: t.avgSla, value: summary.avgSlaRemaining, sub: t.across, borderColor: 'border-[#1B3A5C]', icon: faHourglassHalf, iconColor: 'text-[#1B3A5C]' },
        ].map(s => (
          <div key={s.label} className={`bg-white rounded-xl p-4 border-l-4 ${s.borderColor} shadow-sm`}>
            <FontAwesomeIcon icon={s.icon} className={`text-2xl ${s.iconColor}`} />
            <p className="text-2xl font-bold text-[#1B3A5C] mt-1" style={{ fontFamily: 'var(--font-mono)' }}>{s.value}</p>
            <p className="text-xs text-[#6B7280] font-semibold mt-0.5">{s.label}</p>
            <p className="text-[10px] text-[#9CA3AF]">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* ── SLA Urgency Breakdown ── */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: t.under2, count: activeEmergencies.filter(e => e.slaHours <= 2).length, color: '#D62828', borderColor: 'border-red-500' },
          { label: t.under6, count: activeEmergencies.filter(e => e.slaHours > 2 && e.slaHours <= 6).length, color: '#E07000', borderColor: 'border-orange-400' },
          { label: t.under12, count: activeEmergencies.filter(e => e.slaHours > 6 && e.slaHours <= 12).length, color: '#C9A000', borderColor: 'border-yellow-500' },
        ].map(s => (
          <div key={s.label} className={`bg-white rounded-xl p-4 border-l-4 ${s.borderColor} shadow-sm`}>
            <p className="text-3xl font-bold" style={{ color: s.color, fontFamily: 'var(--font-mono)' }}>{s.count}</p>
            <p className="text-xs text-[#6B7280] font-semibold mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* ── Emergency Cards (Priority Queue) ── */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 flex justify-between items-center">
          <h3 className="section-header">{t.queue}</h3>
          <span className="text-xs text-[#9CA3AF]">{activeEmergencies.length} {t.activeTxt}</span>
        </div>

        <div className="divide-y divide-gray-50">
          {activeEmergencies.sort((a, b) => a.slaHours - b.slaHours).map((emr, index) => (
            <div key={emr.id} className="p-4 hover:bg-gray-50 transition">
              {/* Row 1: Header */}
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs ${
                    emr.priorityTier === 'Critical' ? 'bg-red-600' : 'bg-orange-500'
                  }`}>
                    #{index + 1}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#1B3A5C] text-sm">{emr.type}</span>
                      <span className="text-[10px] text-[#9CA3AF] font-mono">{emr.id}</span>
                    </div>
                    <p className="text-xs text-[#6B7280] mt-0.5">{emr.subtype}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <SLABadge hours={emr.slaHours} lang={lang} />
                  <div className="text-right">
                    <p className="text-lg font-bold" style={{ fontFamily: 'var(--font-mono)', color: emr.slaHours <= 2 ? '#D62828' : '#E07000' }}>
                      {emr.slaRemaining}
                    </p>
                    <p className="text-[9px] text-[#9CA3AF] uppercase">{t.slaRem}</p>
                  </div>
                </div>
              </div>

              {/* Row 2: Details */}
              <div className="grid grid-cols-4 gap-3 bg-gray-50 rounded-lg p-3">
                <div>
                  <p className="text-[9px] text-[#9CA3AF] uppercase font-semibold mb-0.5">{t.location}</p>
                  <div className="flex items-start gap-1">
                    <FontAwesomeIcon icon={faMapMarkerAlt} className="text-[#D62828] text-[10px] mt-0.5" />
                    <div>
                      <WardChip ward={emr.ward} />
                      <p className="text-[10px] text-[#374151] mt-0.5 leading-snug">{emr.location}</p>
                    </div>
                  </div>
                </div>
                <div>
                  <p className="text-[9px] text-[#9CA3AF] uppercase font-semibold mb-0.5">{t.severity}</p>
                  <p className="text-xl font-bold text-[#D62828]" style={{ fontFamily: 'var(--font-mono)' }}>{emr.severityScore}</p>
                  <p className="text-[10px] text-[#6B7280]">
                    <FontAwesomeIcon icon={faUsers} className="text-[#9CA3AF]" style={{ fontSize: '0.55rem' }} /> {emr.confirmations} {t.confirmed}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] text-[#9CA3AF] uppercase font-semibold mb-0.5">{t.impact}</p>
                  <div className="flex items-center gap-1">
                    <FontAwesomeIcon icon={faUsers} className="text-[#1B3A5C] text-[10px]" />
                    <p className="text-[10px] text-[#374151] font-semibold">{emr.affectedPopulation}</p>
                  </div>
                </div>
                <div>
                  <p className="text-[9px] text-[#9CA3AF] uppercase font-semibold mb-0.5">{t.status}</p>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                    emr.status === 'BEING_SOLVED' ? 'bg-blue-50 text-[#1B3A5C]' :
                    emr.status === 'ROUTED' ? 'bg-teal-50 text-[#1D7874]' :
                    'bg-gray-100 text-[#6B7280]'
                  }`}>
                    {emr.status.replace(/_/g, ' ')}
                  </span>
                  <p className="text-[10px] text-[#6B7280] mt-0.5">{emr.assignedTo}</p>
                </div>
              </div>

              {/* Row 3: Resources */}
              <div className="mt-3 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <FontAwesomeIcon icon={faWrench} className="text-[#9CA3AF]" style={{ fontSize: '0.6rem' }} />
                  <span className="text-[9px] text-[#9CA3AF] uppercase font-semibold">{t.required}</span>
                  {emr.requiredResources.map(r => (
                    <span key={r} className="text-[10px] bg-[#1B3A5C] text-blue-100 px-2 py-0.5 rounded-full">{r}</span>
                  ))}
                </div>
                <button className="flex items-center gap-1 text-xs font-semibold text-[#E8792D] hover:text-[#D4691F] transition">
                  {t.takeAction} <FontAwesomeIcon icon={faArrowRight} style={{ fontSize: '0.6rem' }} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
