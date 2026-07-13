import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faTimes, faFilter, faCheck } from '@fortawesome/free-solid-svg-icons'

const STATUSES = ['All','DETECTED','VERIFIED','ROUTED','BEING_SOLVED','RESOLVED']
const TIERS    = ['All','Critical','High','Standard','Low']
const TYPES    = ['All','Pothole','Road Damage','Garbage / Waste']
const WARDS    = ['All','A','B','C','D','E','F/N','F/S','G/N','G/S','H/E','H/W','K/E','K/W','L','M/E','M/W','N','P/N','P/S','R/N','R/S','R/C','S','T']

function Pill({ active, onClick, children }) {
  return (
    <button onClick={onClick} style={{
      padding:'6px 14px', borderRadius:20, fontSize:'0.75rem', fontWeight:600,
      background: active ? '#1B3A5C' : '#F3F4F6',
      color:      active ? 'white'   : '#6B7280',
      border:'none', cursor:'pointer', whiteSpace:'nowrap', transition:'all .12s',
      flexShrink:0,
    }}>{children}</button>
  )
}

function SectionLabel({ children }) {
  return (
    <p style={{
      fontFamily:'var(--font-heading)', fontWeight:800, color:'#1B3A5C',
      textTransform:'uppercase', letterSpacing:'.08em', fontSize:'.7rem',
      marginBottom:12, marginTop:20, display:'flex', alignItems:'center', gap:8
    }}>
      <span style={{width:4, height:4, borderRadius:'50%', background:'#E8792D'}} />
      {children}
    </p>
  )
}

export default function FilterSheet({ isOpen, onClose, filters, setFilters, t, lang }) {
  if (!isOpen) return null

  const devFont = lang === 'mr' ? 'Noto Sans Devanagari, sans-serif' : 'var(--font-body)'

  return (
    <div style={{
      position:'fixed', inset:0, zIndex:2000, 
      display:'flex', flexDirection:'column', justifyContent:'flex-end',
      background:'rgba(0,0,0,0.4)', backdropFilter:'blur(4px)',
      transition:'all 0.3s ease-out'
    }} onClick={onClose}>
      
      <div style={{
        background:'white', width:'100%', borderTopLeftRadius:24, borderTopRightRadius:24,
        padding:'24px 20px 40px', maxHeight:'85vh', overflowY:'auto',
        boxShadow:'0 -8px 24px rgba(0,0,0,0.12)',
        fontFamily: devFont
      }} onClick={e => e.stopPropagation()}>
        
        {/* Header */}
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10}}>
          <h2 style={{fontFamily:'var(--font-heading)', fontSize:'1.3rem', fontWeight:800, color:'#1B3A5C', margin:0}}>
            <FontAwesomeIcon icon={faFilter} style={{marginRight:10, fontSize:'1.1rem'}}/> {t.filters}
          </h2>
          <button onClick={onClose} style={{background:'#F3F4F6', border:'none', width:36, height:36, borderRadius:'50%', cursor:'pointer', color:'#1B3A5C'}}>
            <FontAwesomeIcon icon={faTimes} />
          </button>
        </div>

        {/* Ward */}
        <SectionLabel>{t.ward}</SectionLabel>
        <div style={{display:'grid', gridTemplateColumns:'repeat(5, 1fr)', gap:8}}>
          {WARDS.map(w => (
            <button key={w} 
              onClick={() => setFilters(f => ({...f, ward: w}))}
              style={{
                height:38, borderRadius:10, border:'none', fontSize:'0.75rem', fontWeight:700,
                background: filters.ward === w ? '#E8792D' : '#F9FAFB',
                color: filters.ward === w ? 'white' : '#1B3A5C',
                cursor:'pointer', transition:'all 0.2s'
              }}>
              {w}
            </button>
          ))}
        </div>

        {/* Priority */}
        <SectionLabel>{t.priority}</SectionLabel>
        <div style={{display:'flex', gap:8, overflowX:'auto', paddingBottom:4, scrollbarWidth:'none'}}>
          {TIERS.map(tier => (
            <Pill key={tier} active={filters.tier === tier} onClick={() => setFilters(f => ({...f, tier}))}>
              {tier === 'All' ? t.allTier : (t.tierNames?.[tier] || tier)}
            </Pill>
          ))}
        </div>

        {/* Status */}
        <SectionLabel>{t.status}</SectionLabel>
        <div style={{display:'flex', gap:8, overflowX:'auto', paddingBottom:4, scrollbarWidth:'none'}}>
          {STATUSES.map(s => (
            <Pill key={s} active={filters.status === s} onClick={() => setFilters(f => ({...f, status: s}))}>
              {s === 'All' ? t.allStatus : (t.statusNames?.[s] || s.replace('_',' '))}
            </Pill>
          ))}
        </div>

        {/* Type */}
        <SectionLabel>{t.type}</SectionLabel>
        <div style={{display:'flex', flexWrap:'wrap', gap:8}}>
          {TYPES.map(type => (
            <Pill key={type} active={filters.type === type} onClick={() => setFilters(f => ({...f, type}))}>
              {type === 'All' ? t.allType : (t.typeNames?.[type] || type)}
            </Pill>
          ))}
        </div>

        {/* Apply Button */}
        <button onClick={onClose} style={{
          width:'100%', height:52, background:'#1B3A5C', color:'white', border:'none', borderRadius:16,
          marginTop:32, fontSize:'1rem', fontWeight:800, cursor:'pointer', letterSpacing:'0.02em',
          display:'flex', alignItems:'center', justifyContent:'center', gap:10,
          boxShadow:'0 4px 12px rgba(27,58,92,0.3)'
        }}>
          {t.apply} <FontAwesomeIcon icon={faCheck} />
        </button>

        <button onClick={() => { setFilters({ward:'All', status:'All', tier:'All', type:'All'}); onClose(); }} 
          style={{width:'100%', background:'transparent', border:'none', color:'#9CA3AF', fontSize:'0.85rem', fontWeight:600, marginTop:16, cursor:'pointer'}}>
          {t.reset}
        </button>

      </div>
    </div>
  )
}
