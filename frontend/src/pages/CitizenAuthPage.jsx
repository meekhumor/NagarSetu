import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext.jsx'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { 
  faArchway, faCamera, faBolt, faClipboardList, 
  faArrowLeft, faArrowRight 
} from '@fortawesome/free-solid-svg-icons'
import api from '../api.js'

const toE164 = (num) => `+91${num.replace(/\D/g, '')}`

/* ── Warli SVG art as inline component ── */
function WarliPattern() {
  return (
    <svg
      viewBox="0 0 320 480"
      className="absolute inset-0 w-full h-full"
      style={{ opacity: 0.12 }}
      preserveAspectRatio="xMidYMid slice"
    >
      {[
        [40,  60], [140, 60], [240,  60],
        [90, 200], [190,200],
        [40, 340], [140,340], [240, 340],
      ].map(([cx, cy], i) => (
        <g key={i} fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round">
          <circle cx={cx} cy={cy} r="10" fill="white" stroke="none" />
          <line x1={cx} y1={cy + 10} x2={cx} y2={cy + 44} />
          <line x1={cx} y1={cy + 24} x2={cx - 16} y2={cy + 38} />
          <line x1={cx} y1={cy + 24} x2={cx + 16} y2={cy + 38} />
          <line x1={cx} y1={cy + 44} x2={cx - 12} y2={cy + 62} />
          <line x1={cx} y1={cy + 44} x2={cx + 12} y2={cy + 62} />
        </g>
      ))}
      {/* decorative dots */}
      {[60,180,300].map(x => [100,240,390].map(y => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="2.5" fill="white" opacity="0.6" />
      )))}
    </svg>
  )
}

export default function CitizenAuthPage() {
  const [step, setStep] = useState('phone') // 'phone' | 'otp'
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSendOtp = async (e) => {
    e.preventDefault()
    setError('')
    const digits = phone.replace(/\D/g, '')
    if (digits.length !== 10) {
      setError('Please enter a valid 10-digit mobile number')
      return
    }
    setLoading(true)
    try {
      await api.post('/auth/otp/send', { phone: toE164(phone) })
      setStep('otp')
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to send OTP. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await api.post('/auth/otp/verify', { phone: toE164(phone), token: otp })
      login(res.data)
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.detail || 'Incorrect OTP. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex" style={{ background: '#F5F0E8', fontFamily: 'var(--font-body)' }}>

      {/* ── Left brand panel (desktop only) ── */}
      <div
        className="hidden lg:flex flex-col justify-between w-[420px] flex-shrink-0 relative overflow-hidden p-10"
        style={{ background: '#1B3A5C' }}
      >
        <WarliPattern />

        {/* Top logo */}
        <div className="relative z-10">
          <div className="text-5xl mb-4 text-[#E8792D]">
            <FontAwesomeIcon icon={faArchway} />
          </div>
          <h1
            className="text-white text-5xl font-bold leading-tight"
            style={{ fontFamily: 'var(--font-heading)', letterSpacing: '0.02em' }}
          >
            Nagar<br />
            <span style={{ color: '#E8792D' }}>Setu</span>
          </h1>
          <p className="text-blue-200 mt-2 text-lg" style={{ fontFamily: 'Noto Sans Devanagari, sans-serif' }}>
            नगरसेतु
          </p>
        </div>

        {/* Bottom tagline */}
        <div className="relative z-10 space-y-4">
          {[
            [faCamera, 'One photo'],
            [faBolt, 'AI classifies instantly'],
            [faClipboardList, 'Complaint auto-drafted'],
          ].map(([icon, text]) => (
            <div key={text} className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center text-base flex-shrink-0"
                style={{ background: 'rgba(232,121,45,0.2)' }}>
                <FontAwesomeIcon icon={icon} className="text-[#E8792D]" />
              </div>
              <span className="text-blue-100 text-sm font-medium">{text}</span>
            </div>
          ))}
          <p className="text-blue-300 text-xs pt-2 leading-relaxed">
            Mumbai's civic reporting platform — built for citizens, powered by AI.
          </p>
        </div>
      </div>

      {/* ── Right form panel ── */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-16">
        <div className="w-full max-w-md">

          {/* Mobile header (logo shown only on small screens) */}
          <div className="lg:hidden text-center mb-8">
            <div className="text-5xl mb-2 text-[#E8792D]">
              <FontAwesomeIcon icon={faArchway} />
            </div>
            <h1 className="text-3xl font-bold" style={{ fontFamily: 'var(--font-heading)', color: '#1B3A5C' }}>
              NagarSetu
            </h1>
            <p className="text-sm mt-1" style={{ color: '#6B7280', fontFamily: 'Noto Sans Devanagari, sans-serif' }}>
              नगरसेतु
            </p>
          </div>

          {/* Card */}
          <div className="bg-white rounded-2xl shadow-lg p-8 lg:p-10" style={{ border: '1px solid #E5E7EB' }}>

            {step === 'phone' ? (
              <>
                <div className="mb-8">
                  <h2 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-heading)', color: '#1B3A5C' }}>
                    Citizen Login
                  </h2>
                  <p className="text-sm mt-1.5" style={{ color: '#6B7280' }}>
                    Enter your mobile number to receive a one-time password
                  </p>
                </div>

                <form onSubmit={handleSendOtp}>
                  <div className="mb-5">
                    <label className="block text-xs font-semibold mb-2 uppercase tracking-widest" style={{ color: '#1B3A5C' }}>
                      Mobile Number
                    </label>
                    <div className="flex">
                      <span className="flex items-center px-4 border border-r-0 rounded-l-[10px] text-sm select-none"
                        style={{ background: '#F5F0E8', borderColor: '#D1D5DB', color: '#374151' }}>
                        +91
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={phone}
                        onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="9876543210"
                        className="ns-input"
                        style={{ borderRadius: '0 10px 10px 0', borderLeft: 'none' }}
                        autoFocus
                        required
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="mb-4 px-4 py-3 rounded-xl text-sm" style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA' }}>
                      {error}
                    </div>
                  )}

                  <button type="submit" className="ns-btn-primary" disabled={loading}>
                    {loading ? 'Sending OTP…' : <>Send OTP <FontAwesomeIcon icon={faArrowRight} /></>}
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="mb-8">
                  <h2 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-heading)', color: '#1B3A5C' }}>
                    Enter OTP
                  </h2>
                  <p className="text-sm mt-1.5" style={{ color: '#6B7280' }}>
                    We sent a 6-digit code to <strong style={{ color: '#1B3A5C' }}>{toE164(phone)}</strong>
                  </p>
                </div>

                <form onSubmit={handleVerifyOtp}>
                  <div className="mb-5">
                    <label className="block text-xs font-semibold mb-2 uppercase tracking-widest" style={{ color: '#1B3A5C' }}>
                      Verification Code
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={e => setOtp(e.target.value)}
                      placeholder="● ● ● ● ● ●"
                      className="ns-input text-center"
                      style={{ fontSize: '1.5rem', letterSpacing: '0.4em', fontFamily: 'var(--font-mono)' }}
                      autoFocus
                      required
                    />
                  </div>

                  {error && (
                    <div className="mb-4 px-4 py-3 rounded-xl text-sm" style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA' }}>
                      {error}
                    </div>
                  )}

                  <button type="submit" className="ns-btn-primary" disabled={loading}>
                    {loading ? 'Verifying…' : <>Verify & Continue <FontAwesomeIcon icon={faArrowRight} /></>}
                  </button>

                  <button
                    type="button"
                    onClick={() => { setStep('phone'); setOtp(''); setError('') }}
                    className="w-full mt-3 py-2.5 text-sm rounded-xl transition-colors"
                    style={{ color: '#6B7280', background: 'transparent', border: '1.5px solid #E5E7EB' }}
                    onMouseOver={e => e.target.style.borderColor = '#1B3A5C'}
                    onMouseOut={e => e.target.style.borderColor = '#E5E7EB'}
                  >
                    <FontAwesomeIcon icon={faArrowLeft} /> Change number
                  </button>
                </form>
              </>
            )}

            {/* Footer link */}
            <div className="mt-8 pt-6 text-center" style={{ borderTop: '1px solid #F3F4F6' }}>
              <a href="/admin/login" className="text-xs font-medium transition-colors"
                style={{ color: '#1D7874' }}
                onMouseOver={e => e.target.style.color = '#1B3A5C'}
                onMouseOut={e => e.target.style.color = '#1D7874'}
              >
                BMC Admin? Sign in here <FontAwesomeIcon icon={faArrowRight} />
              </a>
            </div>
          </div>

          <p className="text-center text-xs mt-6" style={{ color: '#9CA3AF' }}>
            Brihanmumbai Municipal Corporation · NagarSetu v1.0
          </p>
        </div>
      </div>
    </div>
  )
}
