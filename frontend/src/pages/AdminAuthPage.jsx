import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext.jsx'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faBuildingColumns, faArrowLeft, faArrowRight } from '@fortawesome/free-solid-svg-icons'
import api from '../api.js'

function BmcSeal() {
  return (
    <div className="flex items-center justify-center w-14 h-14 rounded-full"
      style={{ background: '#E8792D', boxShadow: '0 2px 12px rgba(232,121,45,0.35)' }}>
      <FontAwesomeIcon icon={faBuildingColumns} style={{ fontSize: '1.4rem', color: 'white' }} />
    </div>
  )
}

export default function AdminAuthPage() {
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState('')
  const { login } = useAuth()
  const navigate  = useNavigate()

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await api.post('/auth/admin/login', { email, password })
      login(res.data)
      navigate('/admin')
    } catch (err) {
      setError(err.response?.data?.detail || 'Login failed. Check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6"
      style={{ background: '#F5F0E8', fontFamily: 'var(--font-body)' }}>

      {/* Subtle grid pattern bg */}
      <div className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(27,58,92,0.06) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      {/* Card */}
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden"
        style={{ border: '1px solid #E5E7EB' }}>

        {/* Top accent strip */}
        <div className="h-1.5 w-full" style={{ background: 'linear-gradient(90deg,#1B3A5C,#E8792D,#1D7874)' }} />

        <div className="p-10">
          {/* Header */}
          <div className="flex items-start gap-4 mb-8">
            <BmcSeal />
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest mb-0.5" style={{ color: '#E8792D' }}>
                BMC Admin Portal
              </p>
              <h1 className="text-2xl font-bold leading-tight" style={{ fontFamily: 'var(--font-heading)', color: '#1B3A5C', fontSize: '1.7rem' }}>
                Ward Operations Centre
              </h1>
              <p className="text-xs mt-1" style={{ color: '#6B7280' }}>
                Brihanmumbai Municipal Corporation — NagarSetu
              </p>
            </div>
          </div>

          {/* Divider */}
          <div className="mb-7" style={{ height: 1, background: '#F3F4F6' }} />

          <form onSubmit={handleLogin}>
            <div className="mb-4">
              <label className="block text-xs font-semibold mb-2 uppercase tracking-widest" style={{ color: '#1B3A5C' }}>
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="ns-input"
                autoFocus
                required
              />
            </div>

            <div className="mb-6">
              <label className="block text-xs font-semibold mb-2 uppercase tracking-widest" style={{ color: '#1B3A5C' }}>
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="ns-input"
                required
              />
            </div>

            {error && (
              <div className="mb-5 px-4 py-3 rounded-xl text-sm" style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA' }}>
                {error}
              </div>
            )}

            <button type="submit" className="ns-btn-navy" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign In to Dashboard'}
            </button>
          </form>

          {/* Footer */}
          <div className="mt-7 pt-5 text-center" style={{ borderTop: '1px solid #F3F4F6' }}>
            <a href="/login" className="text-xs font-medium transition-colors"
              style={{ color: '#1D7874' }}
              onMouseOver={e => e.target.style.color = '#1B3A5C'}
              onMouseOut={e => e.target.style.color = '#1D7874'}
            >
              <FontAwesomeIcon icon={faArrowLeft} /> Citizen Login
            </a>
          </div>
        </div>
      </div>

      <p className="absolute bottom-6 text-xs" style={{ color: '#9CA3AF' }}>
        NagarSetu v1.0 · Mumbai Civic Platform
      </p>
    </div>
  )
}
