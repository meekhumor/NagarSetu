import { useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faTimes, faCheck, faClipboard } from '@fortawesome/free-solid-svg-icons'

export default function DispatchTeamModal({ dispatchResult, onClose }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(JSON.stringify(dispatchResult, null, 2))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!dispatchResult) return null

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-[120]" onClick={onClose} />
      <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl w-full max-w-md flex flex-col overflow-hidden">
          {/* Header */}
          <div className="border-b border-gray-100 p-5 bg-gray-50/50">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-[#1B3A5C]" style={{ fontFamily: 'var(--font-heading)' }}>
                Municipal Dispatch Order
              </h2>
              <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-6 space-y-4">
            <div className="flex flex-col items-center text-center pb-2">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl mb-3">
                <FontAwesomeIcon icon={faCheck} />
              </div>
              <p className="text-sm font-bold text-[#1B3A5C]">Personnel Dispatched Successfully</p>
              <p className="text-xs text-gray-400 mt-1">A work order has been issued to the following personnel:</p>
            </div>

            <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
              <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Assigned Personnel</p>
              <p className="text-sm font-bold text-[#1B3A5C]">{dispatchResult.dispatched_to}</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Order ID</p>
                <p className="text-xs font-mono font-bold text-[#1B3A5C]">BMC-{dispatchResult.issue_id?.slice(0, 6).toUpperCase()}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Status</p>
                <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider">{dispatchResult.status}</p>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="border-t border-gray-100 p-4 flex gap-2">
            <button
              onClick={handleCopy}
              className="px-4 py-2 border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50 transition"
            >
              {copied ? 'Copied!' : 'Copy JSON'}
            </button>
            <button 
              onClick={onClose} 
              className="flex-1 bg-[#1B3A5C] text-white rounded-lg py-2 text-xs font-bold hover:bg-[#0D2A4C] transition"
            >
              ACKNOWLEDGE
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
