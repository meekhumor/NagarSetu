import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faSmile } from '@fortawesome/free-solid-svg-icons'

export default function EmptyState({ message = 'Nothing here yet.', sub = '' }) {
  return (
    <div style={{ textAlign: 'center', padding: '48px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <FontAwesomeIcon icon={faSmile} style={{ fontSize: '3rem', color: '#D1D5DB' }} />
      <p style={{ fontFamily: 'var(--font-heading)', fontSize: '1.05rem', fontWeight: 700, color: '#1B3A5C' }}>{message}</p>
      {sub && <p style={{ fontSize: '0.8rem', color: '#9CA3AF' }}>{sub}</p>}
    </div>
  )
}
