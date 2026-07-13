import { predictiveIntel } from '../../data/mockAnalyticsData.js'
import PriorityBadge from '../PriorityBadge.jsx'
import WardChip from '../WardChip.jsx'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faCloudRain, faThermometerHalf, faChartLine, faWater,
  faCalendarAlt, faHardHat, faChartBar, faShieldAlt
} from '@fortawesome/free-solid-svg-icons'

const FACTOR_COLORS = { high: '#D62828', medium: '#E07000', low: '#2D6A4F' }
const RISK_COLORS = ['#2D6A4F', '#6B9F3E', '#C9A000', '#E07000', '#D62828']

const ICON_MAP = {
  cloudRain: faCloudRain,
  thermometer: faThermometerHalf,
  chartLine: faChartLine,
  water: faWater,
  calendar: faCalendarAlt,
  hardHat: faHardHat,
}

export default function PredictiveIntel({ lang = 'en' }) {
  const T_PRED = {
    en: {
      period: 'Forecast Period', total: 'Total Predicted', criticalWards: 'Critical Wards', avgConf: 'Avg Confidence',
      nextMonth: 'Next month', analyzed: 'wards analyzed', attention: 'Require attention', certainty: 'Model certainty',
      factorsTitle: 'Contributing Risk Factors', forecastTitle: 'Ward-Level Predictions',
      heatmapTitle: '30-Day Risk Heatmap — Top 5 Wards', weight: 'Weight',
      ward: 'Ward', predictedIssues: 'Predicted Issues', riskTier: 'Risk Tier',
      dominantType: 'Dominant Type', topFactors: 'Top Factors', confidence: 'Confidence',
      tiers: { 'Low': 'Low', 'Moderate': 'Moderate', 'Elevated': 'Elevated', 'High': 'High', 'Critical': 'Critical' }
    },
    mr: {
      period: 'अंदाज कालावधी', total: 'एकूण भाकीत', criticalWards: 'गंभीर वॉर्ड', avgConf: 'सरासरी आत्मविश्वास',
      nextMonth: 'पुढील महिना', analyzed: 'वॉर्डांचे विश्लेषण', attention: 'लक्ष देणे आवश्यक', certainty: 'मॉडेलची खात्री',
      factorsTitle: 'योगदान देणारे जोखीम घटक', forecastTitle: 'वॉर्ड-स्तरीय अंदाज',
      heatmapTitle: '३०-दिवसीय जोखीम नकाशा — टॉप ५ वॉर्ड', weight: 'वजन',
      ward: 'वॉर्ड', predictedIssues: 'भाकीत प्रकरणे', riskTier: 'जोखीम स्तर',
      dominantType: 'प्रमुख प्रकार', topFactors: 'प्रमुख घटक', confidence: 'खात्री',
      tiers: { 'Low': 'कमी', 'Moderate': 'मध्यम', 'Elevated': 'उन्नत', 'High': 'उच्च', 'Critical': 'गंभीर' }
    }
  }
  const t = T_PRED[lang]
  const { forecastPeriod, riskFactors, wardForecasts, dailyRiskTimeline } = predictiveIntel
  const maxPredicted = Math.max(...wardForecasts.map(w => w.predictedCount))

  return (
    <div className="space-y-5">
      {/* ── Summary Stats ── */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: t.period, value: forecastPeriod, sub: t.nextMonth, borderColor: 'border-[#1B3A5C]', icon: faCalendarAlt, iconColor: 'text-[#1B3A5C]' },
          { label: t.total, value: wardForecasts.reduce((s, w) => s + w.predictedCount, 0), sub: `${wardForecasts.length} ${t.analyzed}`, borderColor: 'border-[#E8792D]', icon: faChartBar, iconColor: 'text-[#E8792D]' },
          { label: t.criticalWards, value: wardForecasts.filter(w => w.predictedTier === 'Critical').length, sub: t.attention, borderColor: 'border-red-500', icon: faShieldAlt, iconColor: 'text-red-500' },
          { label: t.avgConf, value: `${(wardForecasts.reduce((s, w) => s + w.confidence, 0) / wardForecasts.length * 100).toFixed(0)}%`, sub: t.certainty, borderColor: 'border-emerald-500', icon: faChartLine, iconColor: 'text-emerald-500' },
        ].map(s => (
          <div key={s.label} className={`bg-white rounded-xl p-4 border-l-4 ${s.borderColor} shadow-sm`}>
            <FontAwesomeIcon icon={s.icon} className={`text-2xl ${s.iconColor}`} />
            <p className="text-2xl font-bold text-[#1B3A5C] mt-1" style={{ fontFamily: 'var(--font-mono)' }}>{s.value}</p>
            <p className="text-xs text-[#6B7280] font-semibold mt-0.5">{s.label}</p>
            <p className="text-[10px] text-[#9CA3AF]">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* ── Risk Factors ── */}
      <div className="bg-white rounded-xl p-5 shadow-sm">
        <h3 className="section-header mb-4">{t.factorsTitle}</h3>
        <div className="grid grid-cols-3 gap-3">
          {riskFactors.map(f => (
            <div key={f.id} className="border border-gray-100 rounded-xl p-4 hover:shadow-md transition">
              <div className="flex items-center justify-between mb-2">
                <FontAwesomeIcon icon={ICON_MAP[f.icon] || faChartLine} className="text-lg" style={{ color: FACTOR_COLORS[f.level] }} />
                <span
                  className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full"
                  style={{
                    background: FACTOR_COLORS[f.level] + '15',
                    color: FACTOR_COLORS[f.level],
                  }}
                >
                  {t.tiers[f.level] || f.level}
                </span>
              </div>
              <p className="text-xs font-semibold text-[#1B3A5C] mb-0.5">{f.label}</p>
              <p className="text-lg font-bold text-[#0D1B2A]" style={{ fontFamily: 'var(--font-mono)' }}>{f.value}</p>
              <p className="text-[10px] text-[#9CA3AF] mt-1 leading-snug">{f.description}</p>
              {/* Weight bar */}
              <div className="mt-2">
                <div className="flex justify-between text-[9px] text-[#9CA3AF] mb-0.5">
                  <span>{t.weight}</span>
                  <span className="font-bold">{(f.weight * 100).toFixed(0)}%</span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${f.weight * 100 * 3.3}%`, background: FACTOR_COLORS[f.level] }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Ward Forecast Table ── */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100">
          <h3 className="section-header">{t.forecastTitle} — {forecastPeriod}</h3>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-400 text-xs uppercase tracking-wider">
            <tr>
              <th className="text-left px-5 py-3 font-medium">{t.ward}</th>
              <th className="text-left px-5 py-3 font-medium">{t.predictedIssues}</th>
              <th className="text-left px-5 py-3 font-medium">{t.riskTier}</th>
              <th className="text-left px-5 py-3 font-medium">{t.dominantType}</th>
              <th className="text-left px-5 py-3 font-medium">{t.topFactors}</th>
              <th className="text-left px-5 py-3 font-medium">{t.confidence}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {wardForecasts.map(w => (
              <tr key={w.ward} className="hover:bg-gray-50 transition">
                <td className="px-5 py-3"><WardChip ward={w.ward} /></td>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-2">
                    <div className="h-2 bg-gray-100 rounded-full w-20">
                      <div
                        className="h-2 rounded-full"
                        style={{
                          width: `${(w.predictedCount / maxPredicted) * 100}%`,
                          background: w.predictedTier === 'Critical' ? '#D62828' : w.predictedTier === 'High' ? '#E07000' : '#1B3A5C',
                        }}
                      />
                    </div>
                    <span className="font-mono text-sm font-bold text-[#1B3A5C]">{w.predictedCount}</span>
                  </div>
                </td>
                <td className="px-5 py-3"><PriorityBadge tier={w.predictedTier} lang={lang} /></td>
                <td className="px-5 py-3 text-xs text-[#374151]">{w.dominantType}</td>
                <td className="px-5 py-3">
                  <div className="flex gap-1">
                    {w.topFactors.map(fId => {
                      const factor = riskFactors.find(f => f.id === fId)
                      return factor ? (
                        <span key={fId} className="text-xs px-1.5 py-0.5 rounded bg-gray-100 text-[#6B7280]" title={factor.label}>
                          <FontAwesomeIcon icon={ICON_MAP[factor.icon] || faChartLine} style={{ fontSize: '0.65rem' }} />
                        </span>
                      ) : null
                    })}
                  </div>
                </td>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-1.5">
                    <div className="w-10 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${w.confidence * 100}%`,
                          background: w.confidence > 0.8 ? '#2D6A4F' : w.confidence > 0.7 ? '#C9A000' : '#E07000',
                        }}
                      />
                    </div>
                    <span className="text-xs font-mono text-[#6B7280]">{(w.confidence * 100).toFixed(0)}%</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── 30-Day Risk Timeline ── */}
      <div className="bg-white rounded-xl p-5 shadow-sm">
        <h3 className="section-header mb-4">{t.heatmapTitle}</h3>
        <div className="overflow-x-auto">
          <table className="w-full" style={{ borderCollapse: 'separate', borderSpacing: 1 }}>
            <thead>
              <tr>
                <th className="text-left px-2 py-1 text-[9px] text-[#9CA3AF] font-semibold sticky left-0 bg-white w-12">{t.ward}</th>
                {dailyRiskTimeline[0]?.days.map((d, i) => (
                  <th key={i} className="text-center px-0 py-1 text-[8px] text-[#9CA3AF] font-medium" style={{ minWidth: 22 }}>
                    {i + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dailyRiskTimeline.map(row => (
                <tr key={row.ward}>
                  <td className="px-2 py-1 text-[10px] font-bold text-[#1B3A5C] sticky left-0 bg-white">{row.ward}</td>
                  {row.days.map((d, di) => {
                    const level = Math.min(4, Math.floor(d.risk - 1))
                    const color = RISK_COLORS[Math.max(0, level)]
                    return (
                      <td key={di} className="px-0 py-0.5">
                        <div
                          className="w-full h-5 rounded-sm"
                          style={{ background: color, opacity: 0.3 + (d.risk / 5) * 0.7 }}
                          title={`${row.ward} - ${d.day}: Risk ${d.risk}`}
                        />
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Legend */}
        <div className="flex gap-3 mt-3 justify-center">
          {['Low', 'Moderate', 'Elevated', 'High', 'Critical'].map((level, i) => (
            <div key={level} className="flex items-center gap-1">
              <div className="w-3 h-3 rounded-sm" style={{ background: RISK_COLORS[i] }} />
              <span className="text-[9px] text-[#9CA3AF]">{t.tiers[level]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
