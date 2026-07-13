import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faMapPin } from '@fortawesome/free-solid-svg-icons'

export default function WardChip({ ward }) {
  if (!ward) return null
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded text-xs border border-[#1B3A5C] text-[#1B3A5C] bg-white"
      style={{ fontFamily: 'var(--font-mono)' }}
    >
      <FontAwesomeIcon icon={faMapPin} className="mr-1 opacity-60" /> {ward}
    </span>
  )
}
