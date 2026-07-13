import { complaintHistory } from '../../data/mockAnalyticsData.js'

const COLORS = {
  'Pothole': '#D62828',
  'Road Damage': '#E07000',
  'Garbage / Waste': '#1D7874',
}

export default function ComplaintHistory({ lang = 'en' }) {
  const T_INTEL = {
    en: {
      total: 'Total Complaints', resolved: 'Resolved', avgRes: 'Avg Resolution', peak: 'Peak Month',
      last12: 'Last 12 months', avgDays: 'Average days', highest: 'Highest volume', rate: 'rate',
      trendTitle: 'Monthly Complaint Trends', typeTitle: 'Type Distribution', statusTitle: 'Status Breakdown',
      resTimeTitle: 'Avg Resolution Time (Days)', densityTitle: 'Ward × Month Complaint Density',
      ward: 'Ward', monthNames: ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'],
      pothole: 'Pothole', road: 'Road Damage', garbage: 'Garbage / Waste',
      days: 'days', less5: '< 5 days', five7: '5-7 days', more7: '> 7 days'
    },
    mr: {
      total: 'एकूण तक्रारी', resolved: 'निकाली', avgRes: 'सरासरी वेळ', peak: 'पीक महिना',
      last12: 'मागील १२ महिने', avgDays: 'सरासरी दिवस', highest: 'सर्वात जास्त', rate: 'दर',
      trendTitle: 'मासिक तक्रार कल', typeTitle: 'प्रकार वितरण', statusTitle: 'स्थिती तपशील',
      resTimeTitle: 'सरासरी निवारण वेळ (दिवस)', densityTitle: 'वॉर्ड × महिना तक्रार घनता',
      ward: 'वॉर्ड', monthNames: ['एप्रिल', 'मे', 'जून', 'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर', 'जानेवारी', 'फेब्रुवारी', 'मार्च'],
      pothole: 'खड्डा', road: 'रस्त्याचे नुकसान', garbage: 'कचरा / टाकाऊ पदार्थ',
      days: 'दिवस', less5: '< ५ दिवस', five7: '५-७ दिवस', more7: '> ७ दिवस'
    }
  }
  const t = T_INTEL[lang]
  const { monthlyTrends, statusBreakdown, resolutionTimeline, wardHeatmap, typeDistribution } = complaintHistory
  const maxTotal = Math.max(...monthlyTrends.map(m => m['Pothole'] + m['Road Damage'] + m['Garbage / Waste']))
  const totalComplaints = typeDistribution.reduce((s, t) => s + t.count, 0)
  const maxResolution = Math.max(...resolutionTimeline.map(r => r.avgDays))
  const maxHeatVal = Math.max(...wardHeatmap.flatMap(w => w.months))

  return (
    <div className="space-y-5">
      {/* ── Summary Stats ── */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: t.total, value: totalComplaints, sub: t.last12, borderColor: 'border-[#1B3A5C]' },
          { label: t.resolved, value: statusBreakdown.find(s => s.status === 'RESOLVED')?.count || 0, sub: `${((statusBreakdown.find(s => s.status === 'RESOLVED')?.count || 0) / totalComplaints * 100).toFixed(0)}% ${t.rate}`, borderColor: 'border-emerald-500' },
          { label: t.avgRes, value: `${(resolutionTimeline.reduce((s, r) => s + r.avgDays, 0) / resolutionTimeline.length).toFixed(1)}${lang === 'mr' ? ' दि' : 'd'}`, sub: t.avgDays, borderColor: 'border-[#E8792D]' },
          { label: t.peak, value: (() => { const peak = monthlyTrends.reduce((max, m, i) => { const t = m['Pothole'] + m['Road Damage'] + m['Garbage / Waste']; return t > max.v ? { v: t, i } : max }, { v: 0, i: 0 }); return t.monthNames[peak.i] })(), sub: t.highest, borderColor: 'border-red-500' },
        ].map(s => (
          <div key={s.label} className={`bg-white rounded-xl p-4 border-l-4 ${s.borderColor} shadow-sm`}>
            <p className="text-2xl font-bold text-[#1B3A5C]" style={{ fontFamily: 'var(--font-mono)' }}>{s.value}</p>
            <p className="text-xs text-[#6B7280] mt-0.5 font-semibold">{s.label}</p>
            <p className="text-[10px] text-[#9CA3AF] mt-0.5">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* ── Monthly Trend Chart ── */}
      <div className="bg-white rounded-xl p-5 shadow-sm">
        <h3 className="section-header mb-4">{t.trendTitle}</h3>
        <div className="flex items-end gap-1.5" style={{ height: 200 }}>
          {monthlyTrends.map((m, i) => {
            const pothole = m['Pothole']
            const road = m['Road Damage']
            const garbage = m['Garbage / Waste']
            const total = pothole + road + garbage
            const scale = 180 / maxTotal
            return (
              <div key={i} className="flex-1 flex flex-col items-center gap-1 group relative">
                {/* Tooltip */}
                <div className="hidden group-hover:block absolute -top-16 left-1/2 -translate-x-1/2 bg-[#0D1B2A] text-white text-[10px] px-3 py-2 rounded-lg shadow-lg z-10 whitespace-nowrap">
                  <p className="font-bold mb-0.5">{t.monthNames[i]}</p>
                  <p style={{ color: '#D62828' }}>{t.pothole}: {pothole}</p>
                  <p style={{ color: '#E07000' }}>{t.road}: {road}</p>
                  <p style={{ color: '#1D7874' }}>{t.garbage}: {garbage}</p>
                </div>
                {/* Stacked bar */}
                <div className="w-full flex flex-col-reverse rounded-t-md overflow-hidden transition-all hover:opacity-90" style={{ height: total * scale }}>
                  <div style={{ height: pothole * scale, background: COLORS['Pothole'] }} />
                  <div style={{ height: road * scale, background: COLORS['Road Damage'] }} />
                  <div style={{ height: garbage * scale, background: COLORS['Garbage / Waste'] }} />
                </div>
                <span className="text-[9px] text-[#9CA3AF] font-medium">{t.monthNames[i]}</span>
              </div>
            )
          })}
        </div>
        {/* Legend */}
        <div className="flex gap-4 mt-3 justify-center">
          {[
            { key: 'pothole', color: COLORS['Pothole'] },
            { key: 'road', color: COLORS['Road Damage'] },
            { key: 'garbage', color: COLORS['Garbage / Waste'] }
          ].map(l => (
            <div key={l.key} className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-sm" style={{ background: l.color }} />
              <span className="text-[10px] text-[#6B7280] font-medium">{t[l.key]}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* ── Type Distribution ── */}
        <div className="bg-white rounded-xl p-5 shadow-sm">
          <h3 className="section-header mb-4">{t.typeTitle}</h3>
          <div className="space-y-3">
            {typeDistribution.map(td => (
              <div key={td.type}>
                <div className="flex justify-between mb-1">
                  <span className="text-xs text-[#374151] font-semibold">
                    {td.type === 'Pothole' ? t.pothole : td.type === 'Road Damage' ? t.road : t.garbage}
                  </span>
                  <span className="text-xs font-mono font-bold" style={{ color: t.color }}>{t.count} <span className="text-[#9CA3AF] font-normal">({(t.count / totalComplaints * 100).toFixed(0)}%)</span></span>
                </div>
                <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${(t.count / totalComplaints * 100)}%`, background: t.color }}
                  />
                </div>
              </div>
            ))}
          </div>
          {/* Stacked total bar */}
          <div className="mt-4 flex h-5 rounded-full overflow-hidden">
            {typeDistribution.map(td => (
              <div key={td.type} style={{ width: `${(td.count / totalComplaints * 100)}%`, background: td.color }} title={`${td.type}: ${td.count}`} />
            ))}
          </div>
        </div>

        {/* ── Status Breakdown ── */}
        <div className="bg-white rounded-xl p-5 shadow-sm">
          <h3 className="section-header mb-4">{t.statusTitle}</h3>
          <div className="space-y-2">
            {statusBreakdown.map(s => {
              const totalStatus = statusBreakdown.reduce((sum, x) => sum + x.count, 0)
              return (
                <div key={s.status} className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: s.color }} />
                  <span className="text-xs text-[#374151] font-medium flex-1">{s.status.replace(/_/g, ' ')}</span>
                  <div className="w-24 h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${(s.count / totalStatus * 100)}%`, background: s.color }} />
                  </div>
                  <span className="text-xs font-mono font-bold w-8 text-right" style={{ color: s.color }}>{s.count}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* ── Resolution Timeline ── */}
      <div className="bg-white rounded-xl p-5 shadow-sm">
        <h3 className="section-header mb-4">{t.resTimeTitle}</h3>
        <div className="flex items-end gap-2" style={{ height: 120 }}>
          {resolutionTimeline.map((r, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-1 group relative">
              <div className="hidden group-hover:block absolute -top-8 left-1/2 -translate-x-1/2 bg-[#0D1B2A] text-white text-[10px] px-2 py-1 rounded z-10 whitespace-nowrap">
                {r.avgDays} {t.days}
              </div>
              <div
                className="w-full rounded-t transition-all hover:opacity-80"
                style={{
                  height: (r.avgDays / maxResolution) * 100,
                  background: r.avgDays > 7 ? '#D62828' : r.avgDays > 5 ? '#E07000' : '#2D6A4F',
                }}
              />
              <span className="text-[9px] text-[#9CA3AF] font-medium">{t.monthNames[i]}</span>
            </div>
          ))}
        </div>
        <div className="flex gap-4 mt-2 justify-center">
          {[
            { label: t.less5, color: '#2D6A4F' },
            { label: t.five7, color: '#E07000' },
            { label: t.more7, color: '#D62828' }
          ].map(l => (
            <div key={l.label} className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-sm" style={{ background: l.color }} />
              <span className="text-[9px] text-[#9CA3AF]">{l.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Ward Heatmap ── */}
      <div className="bg-white rounded-xl p-5 shadow-sm overflow-x-auto">
        <h3 className="section-header mb-4">{t.densityTitle}</h3>
        <table className="w-full text-[10px]" style={{ borderCollapse: 'separate', borderSpacing: 2 }}>
          <thead>
            <tr>
              <th className="text-left px-2 py-1 text-[#9CA3AF] font-semibold sticky left-0 bg-white">{t.ward}</th>
              {t.monthNames.map(m => (
                <th key={m} className="text-center px-1 py-1 text-[#9CA3AF] font-semibold">{m}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {wardHeatmap.map(row => (
              <tr key={row.ward}>
                <td className="px-2 py-1 font-bold text-[#1B3A5C] sticky left-0 bg-white">{row.ward}</td>
                {row.months.map((val, mi) => {
                  const intensity = val / maxHeatVal
                  const bg = intensity > 0.7 ? '#D62828' : intensity > 0.4 ? '#E07000' : intensity > 0.2 ? '#C9A000' : '#2D6A4F'
                  const opacity = 0.2 + intensity * 0.8
                  return (
                    <td key={mi} className="text-center py-1">
                      <div
                        className="mx-auto w-7 h-6 rounded flex items-center justify-center text-white font-bold"
                        style={{ background: bg, opacity }}
                        title={`${row.ward} / ${t.monthNames[mi]}: ${val}`}
                      >
                        {val}
                      </div>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
