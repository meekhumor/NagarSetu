const TIER_CONFIG = {
  Critical: { bg: 'bg-red-700', text: 'text-white', pulse: true },
  High: { bg: 'bg-orange-600', text: 'text-white', pulse: false },
  Standard: { bg: 'bg-yellow-500', text: 'text-gray-900', pulse: false },
  Low: { bg: 'bg-gray-400', text: 'text-white', pulse: false },
  Resolved: { bg: 'bg-emerald-700', text: 'text-white', pulse: false },
}

export default function PriorityBadge({ tier, lang = 'en' }) {
  const TIER_NAMES = {
    en: { Critical: 'Critical', High: 'High', Standard: 'Standard', Low: 'Low', Resolved: 'Resolved' },
    mr: { Critical: 'गंभीर', High: 'उच्च', Standard: 'सामान्य', Low: 'कमी', Resolved: 'निराकरण' }
  }
  const config = TIER_CONFIG[tier] || TIER_CONFIG.Low
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold tracking-wider uppercase ${config.bg} ${config.text} ${config.pulse ? 'pulse-critical' : ''}`}
      style={{ fontFamily: 'var(--font-heading)', fontSize: '0.7rem' }}
    >
      {TIER_NAMES[lang]?.[tier] || tier}
    </span>
  )
}
