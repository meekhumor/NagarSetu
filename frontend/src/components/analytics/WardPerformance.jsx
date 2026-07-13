import { wardPerformance } from '../../data/mockAnalyticsData.js'
import WardChip from '../WardChip.jsx'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faTrophy, faArrowUp, faArrowDown, faMinus, faMedal,
  faPercent, faClock, faStar, faExclamationTriangle,
  faClipboardList, faChartLine
} from '@fortawesome/free-solid-svg-icons'

export default function WardPerformance({ lang = 'en' }) {
  const T_PERF = {
    en: {
      avgRes: 'Avg Resolution Rate', avgResp: 'Avg Response Time', topPerf: 'Top Performer', attention: 'Needs Attention',
      across: 'Across all wards', firstAction: 'First action taken', score: 'Score',
      topPerformers: 'Top Performers', needsImp: 'Needs Improvement',
      rank: 'Rank', ward: 'Ward', resRate: 'Resolution Rate', avgRespTable: 'Avg Response',
      satisfaction: 'Satisfaction', complaints: 'Complaints', trend: 'Trend', scoreTable: 'Score',
      leaderboard: 'Ward Performance Leaderboard', resolved: 'resolved',
      trends: { Improving: 'Improving', Declining: 'Declining', Stable: 'Stable' }
    },
    mr: {
      avgRes: 'सरासरी निवारण दर', avgResp: 'सरासरी प्रतिसाद वेळ', topPerf: 'सर्वोत्कृष्ट वॉर्ड', attention: 'लक्ष देणे आवश्यक',
      across: 'सर्व वॉर्डांमध्ये', firstAction: 'पहिली कृती', score: 'गुण',
      topPerformers: 'सर्वोत्कृष्ट वॉर्ड', needsImp: 'सुधारणा आवश्यक',
      rank: 'क्रमांक', ward: 'वॉर्ड', resRate: 'निवारण दर', avgRespTable: 'सरासरी प्रतिसाद',
      satisfaction: 'समाधान', complaints: 'तक्रारी', trend: 'कल', scoreTable: 'गुण',
      leaderboard: 'वॉर्ड कामगिरी लीडरबोर्ड', resolved: 'निकाली',
      trends: { Improving: 'सुधारणा होत आहे', Declining: 'घसरण होत आहे', Stable: 'स्थिर आहे' }
    }
  }
  const t = T_PERF[lang]
  const TREND_ICONS_LOC = {
    up:     { icon: faArrowUp,   color: '#2D6A4F', bg: 'bg-emerald-50', label: t.trends.Improving },
    down:   { icon: faArrowDown, color: '#D62828', bg: 'bg-red-50',     label: t.trends.Declining },
    stable: { icon: faMinus,     color: '#C9A000', bg: 'bg-yellow-50',  label: t.trends.Stable },
  }

  function RankBadge({ rank }) {
    const colors = {
      1: { bg: 'bg-yellow-100', text: 'text-yellow-700', border: 'border-yellow-300' },
      2: { bg: 'bg-gray-100',   text: 'text-gray-600',   border: 'border-gray-300' },
      3: { bg: 'bg-orange-100', text: 'text-orange-700',  border: 'border-orange-300' },
    }
    const style = colors[rank] || { bg: 'bg-gray-50', text: 'text-[#9CA3AF]', border: 'border-gray-200' }
    return (
      <span className={`inline-flex items-center gap-1 ${style.bg} ${style.text} ${style.border} border text-[10px] font-bold px-2 py-0.5 rounded-full`}>
        {rank <= 3 && <FontAwesomeIcon icon={faMedal} style={{ fontSize: '0.55rem' }} />}
        #{rank}
      </span>
    )
  }

  function StarRating({ value }) {
    const full = Math.floor(value)
    const partial = value - full
    return (
      <div className="flex items-center gap-0.5">
        {[...Array(5)].map((_, i) => (
          <FontAwesomeIcon
            key={i}
            icon={faStar}
            className={i < full ? 'text-yellow-500' : i === full && partial > 0 ? 'text-yellow-300' : 'text-gray-200'}
            style={{ fontSize: '0.55rem' }}
          />
        ))}
        <span className="text-[10px] font-mono font-bold text-[#6B7280] ml-1">{value}</span>
      </div>
    )
  }

  const topPerformers = wardPerformance.slice(0, 3)
  const bottomPerformers = wardPerformance.slice(-3).reverse()
  const avgResolution = (wardPerformance.reduce((s, w) => s + w.resolutionRate, 0) / wardPerformance.length).toFixed(1)
  const avgResponse = (wardPerformance.reduce((s, w) => s + w.avgResponseHrs, 0) / wardPerformance.length).toFixed(1)

  return (
    <div className="space-y-5">
      {/* ── Summary Stats ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        {[
          { label: t.avgRes, value: `${avgResolution}%`, sub: t.across, borderColor: 'border-emerald-500', icon: faPercent, iconColor: 'text-emerald-500' },
          { label: t.avgResp, value: `${avgResponse}${lang === 'mr' ? ' ता' : 'h'}`, sub: t.firstAction, borderColor: 'border-[#E8792D]', icon: faClock, iconColor: 'text-[#E8792D]' },
          { label: t.topPerf, value: topPerformers[0]?.ward || '-', sub: `${t.score}: ${topPerformers[0]?.compositeScore}`, borderColor: 'border-[#1B3A5C]', icon: faTrophy, iconColor: 'text-[#1B3A5C]' },
          { label: t.attention, value: bottomPerformers[0]?.ward || '-', sub: `${t.score}: ${bottomPerformers[0]?.compositeScore}`, borderColor: 'border-red-500', icon: faExclamationTriangle, iconColor: 'text-red-500' },
        ].map(s => (
          <div key={s.label} className={`bg-white rounded-xl p-4 border-l-4 ${s.borderColor} shadow-sm`}>
            <FontAwesomeIcon icon={s.icon} className={`text-2xl ${s.iconColor}`} />
            <p className="text-2xl font-bold text-[#1B3A5C] mt-1" style={{ fontFamily: 'var(--font-mono)' }}>{s.value}</p>
            <p className="text-xs text-[#6B7280] font-semibold mt-0.5">{s.label}</p>
            <p className="text-[10px] text-[#9CA3AF]">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* ── Top / Bottom Performers ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Top Performers */}
        <div className="bg-white rounded-xl p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <FontAwesomeIcon icon={faTrophy} className="text-yellow-500" />
            <h3 className="section-header" style={{ borderLeft: 'none', paddingLeft: 0 }}>{t.topPerformers}</h3>
          </div>
          <div className="space-y-3">
            {topPerformers.map((w, i) => (
              <div key={w.ward} className="flex items-center gap-3 p-2 rounded-lg bg-emerald-50/50">
                <RankBadge rank={i + 1} />
                <WardChip ward={w.ward} />
                <div className="flex-1">
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${w.compositeScore}%` }} />
                  </div>
                </div>
                <span className="font-mono font-bold text-sm text-emerald-700">{w.compositeScore}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Performers */}
        <div className="bg-white rounded-xl p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <FontAwesomeIcon icon={faExclamationTriangle} className="text-red-500" />
            <h3 className="section-header" style={{ borderLeft: 'none', paddingLeft: 0 }}>{t.needsImp}</h3>
          </div>
          <div className="space-y-3">
            {bottomPerformers.map((w, i) => (
              <div key={w.ward} className="flex items-center gap-3 p-2 rounded-lg bg-red-50/50">
                <span className="text-xs font-mono font-bold text-red-400">#{wardPerformance.length - i}</span>
                <WardChip ward={w.ward} />
                <div className="flex-1">
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-red-400" style={{ width: `${w.compositeScore}%` }} />
                  </div>
                </div>
                <span className="font-mono font-bold text-sm text-red-600">{w.compositeScore}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Full Leaderboard Table ── */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100">
          <h3 className="section-header">{t.leaderboard}</h3>
        </div>
        <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[700px]">
          <thead className="bg-gray-50 text-gray-400 text-xs uppercase tracking-wider">
            <tr>
              <th className="text-left px-4 py-3 font-medium w-10">{t.rank}</th>
              <th className="text-left px-4 py-3 font-medium">{t.ward}</th>
              <th className="text-left px-4 py-3 font-medium">{t.resRate}</th>
              <th className="text-left px-4 py-3 font-medium">{t.avgRespTable}</th>
              <th className="text-left px-4 py-3 font-medium">{t.satisfaction}</th>
              <th className="text-left px-4 py-3 font-medium">{t.complaints}</th>
              <th className="text-left px-4 py-3 font-medium">{t.trend}</th>
              <th className="text-left px-4 py-3 font-medium">{t.scoreTable}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {wardPerformance.map((w, i) => {
              const trend = TREND_ICONS_LOC[w.trend]
              return (
                <tr key={w.ward} className={`hover:bg-gray-50 transition ${i < 3 ? 'bg-emerald-50/30' : i >= wardPerformance.length - 3 ? 'bg-red-50/20' : ''}`}>
                  <td className="px-4 py-3 text-center">
                    <RankBadge rank={i + 1} />
                  </td>
                  <td className="px-4 py-3"><WardChip ward={w.ward} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${w.resolutionRate}%`,
                            background: w.resolutionRate > 80 ? '#2D6A4F' : w.resolutionRate > 60 ? '#C9A000' : '#D62828',
                          }}
                        />
                      </div>
                      <span className="font-mono text-xs font-bold">{w.resolutionRate}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`font-mono text-xs font-bold ${w.avgResponseHrs <= 8 ? 'text-emerald-700' : w.avgResponseHrs <= 16 ? 'text-orange-600' : 'text-red-600'}`}>
                      {w.avgResponseHrs}{lang === 'mr' ? ' ता' : 'h'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <StarRating value={w.satisfaction} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-xs">
                      <span className="font-bold text-[#1B3A5C]">{w.totalComplaints}</span>
                      <span className="text-[#9CA3AF]"> ({w.resolved} {t.resolved} <FontAwesomeIcon icon={faChartLine} style={{ fontSize: '0.5rem' }} />)</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${trend.bg}`} style={{ color: trend.color }}>
                      <FontAwesomeIcon icon={trend.icon} style={{ fontSize: '0.55rem' }} /> {trend.label}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`font-mono font-bold text-sm ${i < 3 ? 'text-emerald-700' : i >= wardPerformance.length - 3 ? 'text-red-600' : 'text-[#1B3A5C]'}`}>
                      {w.compositeScore}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  )
}
