import { useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faTimes, faCheck, faClipboard, faEnvelope } from '@fortawesome/free-solid-svg-icons'

export default function ComplaintModal({ complaint, onClose }) {
  const [tab, setTab] = useState('en')
  const [copied, setCopied] = useState(false)

  const getContent = () => {
    if (tab === 'en') return complaint.complaint_body_english || ''
    if (tab === 'mr') return complaint.complaint_body_marathi || ''
    return JSON.stringify(complaint, null, 2)
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(getContent())
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!complaint) return null

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-[120]" onClick={onClose} />
      <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col scale-in-center overflow-hidden">
          {/* Header */}
          <div className="border-b border-gray-100 p-5 bg-gray-50/50">
            <div className="flex justify-between items-start">
              <div>
                <h2 className="text-xl font-bold text-[#1B3A5C]" style={{ fontFamily: 'var(--font-heading)' }}>
                  Drafted BMC Complaint
                </h2>
                <p className="text-sm text-gray-500 mt-1">
                  Department: {complaint.department} · Ward {complaint.ward || ''}
                </p>
              </div>
              <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-gray-100 bg-white">
            {[['en', 'English'], ['mr', 'मराठी'], ['json', 'JSON']].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`px-6 py-3 text-sm font-bold transition-all ${
                  tab === key
                    ? 'border-b-2 border-[#E8792D] text-[#E8792D] bg-[#E8792D]/5'
                    : 'text-gray-400 hover:text-gray-600'
                }`}
                style={{ fontFamily: tab === 'mr' && key === 'mr' ? 'Noto Sans Devanagari, sans-serif' : undefined }}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto p-6 bg-white">
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-[#1B3A5C] to-[#1D7874] rounded-xl blur opacity-5 group-hover:opacity-10 transition duration-1000"></div>
              <pre
                className="relative text-sm text-gray-700 whitespace-pre-wrap leading-relaxed p-6 bg-gray-50/80 rounded-xl border border-gray-100"
                style={{ fontFamily: tab === 'mr' ? 'Noto Sans Devanagari, sans-serif' : 'var(--font-body)', fontSize: '0.9rem' }}
              >
                {getContent()}
              </pre>
            </div>
          </div>

          {/* Actions */}
          <div className="border-t border-gray-100 p-5 bg-gray-50/50 flex gap-3">
            <button
              onClick={handleCopy}
              className="flex items-center gap-2 px-6 py-2.5 bg-[#1B3A5C] text-white rounded-xl text-sm font-bold hover:bg-[#0D2A4C] transition shadow-lg shadow-blue-900/10"
            >
              {copied ? <><FontAwesomeIcon icon={faCheck} /> Copied!</> : <><FontAwesomeIcon icon={faClipboard} /> Copy Text</>}
            </button>
            {complaint.complaint_body_english && (
              <a
                href={`mailto:?subject=${encodeURIComponent(complaint.subject_line || 'BMC Civic Report')}&body=${encodeURIComponent(complaint.complaint_body_english)}`}
                className="flex items-center gap-2 px-6 py-2.5 border-2 border-[#1B3A5C] text-[#1B3A5C] rounded-xl text-sm font-bold hover:bg-white transition"
              >
                <FontAwesomeIcon icon={faEnvelope} /> Email Ward Officer
              </a>
            )}
            <button onClick={onClose} className="ml-auto px-6 py-2.5 text-sm font-bold text-gray-400 hover:text-gray-600 transition">
              DISMISS
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
