import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { 
  faClock, faUsers, faCheckCircle, 
  faExclamationCircle, faTrashAlt, faMapMarkerAlt,
  faRoadBarrier, faSignHanging, faCarSide, faSprayCanSparkles,
  faPepperHot, faWater, faWeightScale
} from '@fortawesome/free-solid-svg-icons'
import PriorityBadge from './PriorityBadge.jsx'
import WardChip from './WardChip.jsx'

function timeAgo(dateStr, lang = 'en') {
  if (!dateStr) return ''
  const diff = Date.now() - new Date(dateStr).getTime()
  const m = Math.floor(diff / 60000)
  if (lang === 'mr') {
    if (m < 60) return `${m}मिनिटांपूर्वी`
    const h = Math.floor(m / 60)
    if (h < 24) return `${h}तासांपूर्वी`
    return `${Math.floor(h / 24)}दिवसांपूर्वी`
  }
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

function IssueIcon({ level1 }) {
  const icon = level1 === 'Pothole' ? faExclamationCircle : (level1 === 'Garbage / Waste' ? faTrashAlt : faMapMarkerAlt)
  return <FontAwesomeIcon icon={icon} style={{ color: '#9CA3AF', fontSize: '1.2rem' }} />
}

const LEVEL2_ICONS = {
  'pothole':                      { icon: faExclamationCircle, color: '#D62828' },
  'alligator_crack':              { icon: faRoadBarrier,       color: '#E07A2F' },
  'longitudinal_crack':           { icon: faRoadBarrier,       color: '#D4A017' },
  'Broken Road Sign Issues':      { icon: faSignHanging,       color: '#5E60CE' },
  'Damaged Road issues':          { icon: faRoadBarrier,       color: '#E07A2F' },
  'Illegal Parking Issues':       { icon: faCarSide,           color: '#6B7280' },
  'Vandalism Issues':             { icon: faSprayCanSparkles,  color: '#888' },
  'overflow':                     { icon: faWater,             color: '#2196a8' },
  'pileup':                       { icon: faTrashAlt,          color: '#5D4037' },
}

function Level2Badge({ level2 }) {
  const meta = LEVEL2_ICONS[level2]
  return (
    <span style={{
      display: 'flex', alignItems: 'center', gap: 4,
      fontSize: '0.68rem', color: meta?.color || '#6B7280',
      background: `${meta?.color || '#6B7280'}18`,
      padding: '1px 6px', borderRadius: 5, fontWeight: 500,
    }}>
      {meta && <FontAwesomeIcon icon={meta.icon} style={{ fontSize: '0.62rem' }} />}
      {level2.replace(' Issues', '').replace('_', ' ')}
    </span>
  )
}

export default function IssueCard({ issue, onClick, lang = 'en' }) {
  const resolved = issue.status === 'RESOLVED'
  const STATUS_MAP = {
    en: { DETECTED: 'Detected', VERIFIED: 'Verified', ROUTED: 'Dispatched', BEING_SOLVED: 'In Progress', RESOLVED: 'Resolved' },
    mr: { DETECTED: 'तपासले', VERIFIED: 'पडताळले', ROUTED: 'रवाना केले', BEING_SOLVED: 'काम सुरू', RESOLVED: 'निराकरण' }
  }
  const TYPE_MAP = {
    en: { 'Pothole': 'Pothole', 'Road Damage': 'Road Damage', 'Garbage / Waste': 'Garbage' },
    mr: { 'Pothole': 'खड्डा', 'Road Damage': 'रस्त्याचे नुकसान', 'Garbage / Waste': 'कचरा' }
  }

  return (
    <div
      onClick={() => onClick(issue)}
      style={{
        background: 'white',
        borderRadius: 14,
        padding: '12px',
        width: '100%',
        boxSizing: 'border-box',
        cursor: 'pointer',
        boxShadow: '0 1px 4px rgba(0,0,0,.06)',
        border: '1px solid #F3F4F6',
        transition: 'box-shadow .15s, border-color .15s',
      }}
      onMouseOver={e => { e.currentTarget.style.boxShadow = '0 3px 10px rgba(0,0,0,.1)'; e.currentTarget.style.borderColor = '#E8792D' }}
      onMouseOut={e  => { e.currentTarget.style.boxShadow = '0 1px 4px rgba(0,0,0,.06)'; e.currentTarget.style.borderColor = '#F3F4F6' }}
    >
      {/* Row 1: Image + Info */}
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        {/* Thumbnail */}
        {issue.image_url ? (
          <img src={issue.image_url} alt="issue"
            style={{ width: 56, height: 56, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }} />
        ) : (
          <div style={{ width: 56, height: 56, borderRadius: 10, background: '#F5F0E8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <IssueIcon level1={issue.level1} />
          </div>
        )}

        {/* Content */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* Priority + Type */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 3 }}>
            <PriorityBadge tier={issue.priority_tier} lang={lang} />
            {issue.level1 && (
              <span style={{ fontSize: '0.72rem', color: '#1B3A5C', background: '#EEF3F9', padding: '2px 7px', borderRadius: 6, fontWeight: 600 }}>
                {TYPE_MAP[lang]?.[issue.level1] || issue.level1}
              </span>
            )}
          </div>
          {/* Sub-type */}
          {issue.level2 && (
            <div style={{ marginBottom: 3 }}>
              <Level2Badge level2={issue.level2} />
            </div>
          )}
          {/* Ward + Confirmations */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <WardChip ward={issue.ward} />
            {issue.confirmation_count > 0 && (
              <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: '0.72rem', color: '#6B7280' }}>
                <FontAwesomeIcon icon={faUsers} style={{ fontSize: '0.7rem' }} />
                {issue.confirmation_count}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: AI Description */}
      {issue.ai_description && (
        <p style={{ fontSize: '0.75rem', color: '#6B7280', margin: '8px 0 0', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {issue.ai_description}
        </p>
      )}

      {/* Row 3: Time + Status footer — always bottom-aligned */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, paddingTop: 6, borderTop: '1px solid #F9FAFB' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.7rem', color: '#9CA3AF' }}>
          <FontAwesomeIcon icon={faClock} style={{ fontSize: '0.6rem' }} />
          {timeAgo(issue.created_at, lang)}
        </span>
        {resolved ? (
          <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: '0.7rem', color: '#2D6A4F', fontWeight: 600 }}>
            <FontAwesomeIcon icon={faCheckCircle} /> {STATUS_MAP[lang]?.RESOLVED}
          </span>
        ) : (
          <span style={{ fontSize: '0.68rem', color: '#6B7280', fontWeight: 500 }}>{STATUS_MAP[lang]?.[issue.status] || issue.status.replace(/_/g, ' ')}</span>
        )}
      </div>
    </div>
  )
}
