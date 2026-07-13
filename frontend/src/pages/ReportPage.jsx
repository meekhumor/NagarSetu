import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { 
  faCamera, faImage, faMapPin, faCheckCircle, 
  faRocket, faMedal, faArrowLeft, faCheck,
  faMobileAlt, faBrain, faRobot
} from '@fortawesome/free-solid-svg-icons'
import api from '../api.js'

const MUMBAI = [19.076, 72.8777]
const BMC_BOUNDS = [[18.85, 72.75], [19.30, 73.00]]

// Inline SVG pin icon — visible without external FA CSS
const pinIcon = L.divIcon({
  className: '',
  html: `<div style="width:22px;height:22px;background:#E8792D;border:3px solid white;
    border-radius:50%;box-shadow:0 3px 10px rgba(0,0,0,.45);position:relative">
    <div style="position:absolute;bottom:-8px;left:50%;transform:translateX(-50%);
    width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;
    border-top:9px solid #E8792D"></div></div>`,
  iconSize: [22, 30],
  iconAnchor: [11, 30],
})

function PinPicker({ onSelect }) {
  const [pos, setPos] = useState(null)
  useMapEvents({
    click(e) {
      setPos(e.latlng)
      onSelect(e.latlng.lat, e.latlng.lng)
    }
  })
  return pos ? <Marker position={pos} icon={pinIcon} /> : null
}

// Phase-aware loading messages (no hardcoded Gemma references)
const LOAD_PHASES = [
  { duration: 2500, en: 'Uploading photo securely...', mr: 'फोटो सुरक्षितपणे अपलोड करत आहे...' },
  { duration: 3000, en: 'Running local AI classifier...',  mr: 'स्थानिक AI वर्गीकरण चालवत आहे...' },
  { duration: 5000, en: 'Analyzing issue details...',      mr: 'समस्येचे तपशील विश्लेषण करत आहे...' },
  { duration: 3000, en: 'Computing severity score...',     mr: 'तीव्रता गुण मोजत आहे...' },
  { duration: 1000, en: 'Saving your report...',           mr: 'तुमची तक्रार जतन करत आहे...' },
]

const T_REPORT = {
  en: {
    submitted:   'Report Submitted!',
    duplicate:   'Duplicate Confirmed!',
    civicPoints: 'CivicPoints Earned',
    badgeUnlock: 'Badge Unlocked!',
    viewDash:    'View Dashboard',
    classifiedAs: 'Classified as',
    localAI:     'Local AI classifier',
    gemma:       'Classified by Gemma 4',
    confident:   'confident',
  },
  mr: {
    submitted:   'तक्रार नोंदवली!',
    duplicate:   'डुप्लिकेट नोंद झाली!',
    civicPoints: 'नागरिक गुण मिळाले',
    badgeUnlock: 'बॅज मिळाला!',
    viewDash:    'डॅशबोर्ड पाहा',
    classifiedAs: 'वर्गीकृत:',
    localAI:     'स्थानिक AI वर्गीकरण',
    gemma:       'Gemma 4 ने वर्गीकृत',
    confident:   'विश्वस्तता',
  },
}

export default function ReportPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [lat, setLat] = useState(null)
  const [lon, setLon] = useState(null)
  const [manualPin, setManualPin] = useState(null)  // LOC-03: explicit pin-drop coords
  const [locationSource, setLocationSource] = useState(null)
  const [aiPhrase, setAiPhrase]   = useState(0)
  const [loading, setLoading]     = useState(false)
  const [result, setResult]       = useState(null)
  const [error, setError]         = useState('')
  const [points, setPoints]       = useState(null)
  const [description, setDescription] = useState('')
  const [lang, setLang]           = useState('en')
  const tr = T_REPORT[lang]
  const fileRef = useRef()

  const handleFile = (file) => {
    if (!file) return
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))

    // Try to get device GPS
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLat(pos.coords.latitude)
          setLon(pos.coords.longitude)
          setLocationSource('device')
        },
        () => setLocationSource(null)
      )
    }
    setStep(2)
  }

  const handleSubmit = async () => {
    setLoading(true)
    setError('')
    setAiPhrase(0)

    // Phase-based message advancement
    let phaseIdx = 0
    const advance = () => {
      phaseIdx++
      if (phaseIdx < LOAD_PHASES.length) {
        setAiPhrase(phaseIdx)
        phaseTimer = setTimeout(advance, LOAD_PHASES[phaseIdx].duration)
      }
    }
    let phaseTimer = setTimeout(advance, LOAD_PHASES[0].duration)

    try {
      const form = new FormData()
      form.append('image', imageFile)
      // LOC-03: send manual pin as highest-priority override
      if (manualPin) {
        form.append('manual_lat', manualPin.lat)
        form.append('manual_lon', manualPin.lon)
      } else {
        if (lat) form.append('device_lat', lat)
        if (lon) form.append('device_lon', lon)
      }
      if (description) form.append('description', description)

      const res = await api.post('/issues', form, { headers: { 'Content-Type': 'multipart/form-data' } })
      setResult(res.data)
      setPoints(res.data.points_earned)
      setStep(3)
    } catch (e) {
      setError(e.response?.data?.detail || 'Submission failed. Try again.')
    } finally {
      clearTimeout(phaseTimer)
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F0E8]">
      {/* Header */}
      <header className="bg-[#1B3A5C] text-white px-4 py-3 flex items-center gap-3">
        <button onClick={() => step > 1 && !loading ? setStep(s => s - 1) : navigate('/')} className="text-white/70 hover:text-white flex items-center justify-center">
          <FontAwesomeIcon icon={faArrowLeft} />
        </button>
        <h2 className="font-bold" style={{ fontFamily: 'var(--font-heading)', fontSize: '1.1rem' }}>
          Report an Issue
        </h2>
        {/* Progress */}
        <div className="ml-auto flex gap-1">
          {[1, 2, 3].map(n => (
            <div key={n} className={`h-1.5 w-8 rounded-full transition-all ${n <= step ? 'bg-[#E8792D]' : 'bg-white/20'}`} />
          ))}
        </div>
      </header>

      <div className="max-w-lg mx-auto p-4">
        {/* Step 1 — Photo */}
        {step === 1 && (
          <div>
            <p className="text-center text-[#6B7280] text-sm my-4">Your photo is the complaint. Make it clear.</p>
            <div
              onClick={() => fileRef.current.click()}
              className="border-2 border-dashed border-[#1B3A5C]/30 rounded-2xl h-64 flex flex-col items-center justify-center cursor-pointer bg-white hover:border-[#E8792D] hover:bg-orange-50 transition-all"
            >
                <FontAwesomeIcon icon={faCamera} className="text-5xl mb-3 text-[#1B3A5C]/40" />
              <p className="font-semibold text-[#1B3A5C]" style={{ fontFamily: 'var(--font-heading)', fontSize: '1.1rem' }}>
                Take Photo or Upload
              </p>
              <p className="text-xs text-[#6B7280] mt-1">फोटो घ्या किंवा अपलोड करा</p>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={e => handleFile(e.target.files[0])}
              />
            </div>
            <div className="flex gap-3 mt-4">
              <button
                onClick={() => { fileRef.current.setAttribute('capture', 'environment'); fileRef.current.click() }}
                className="flex-1 py-3 bg-[#1B3A5C] text-white rounded-xl font-semibold flex items-center justify-center gap-2"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                <FontAwesomeIcon icon={faCamera} /> Camera
              </button>
              <button
                onClick={() => { fileRef.current.removeAttribute('capture'); fileRef.current.click() }}
                className="flex-1 py-3 border-2 border-[#1B3A5C] text-[#1B3A5C] rounded-xl font-semibold flex items-center justify-center gap-2"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                <FontAwesomeIcon icon={faImage} /> Gallery
              </button>
            </div>
          </div>
        )}

        {/* Step 2 — Location */}
        {step === 2 && (
          <div className="space-y-4">
            {imagePreview && (
              <img src={imagePreview} alt="preview" className="w-full h-44 object-cover rounded-2xl shadow-md" />
            )}

            {/* LOC-04: Location source indicator */}
            <div className="bg-white rounded-xl p-3 shadow-sm">
              <p className="text-xs font-bold text-[#1B3A5C] uppercase tracking-wider mb-2">Location Source</p>
              <div className="flex gap-2 flex-wrap">
                <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                  manualPin ? 'bg-[#E8792D]/10 border-[#E8792D] text-[#E8792D]' : 'bg-gray-50 border-gray-200 text-gray-400'
                }`}>
                  <FontAwesomeIcon icon={faMapPin} className="text-[0.7rem]" />
                  Manual pin {manualPin ? `(${manualPin.lat.toFixed(4)}, ${manualPin.lon.toFixed(4)})` : '— click map'}
                </div>
                {locationSource === 'device' && !manualPin && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border bg-[#1D7874]/10 border-[#1D7874] text-[#1D7874]">
                    <FontAwesomeIcon icon={faMobileAlt} className="text-[0.7rem]" />
                    Device GPS active
                  </div>
                )}
              </div>
              {manualPin && (
                <button
                  onClick={() => { setManualPin(null) }}
                  className="mt-2 text-xs text-gray-400 underline hover:text-gray-600"
                >Clear manual pin (use device GPS instead)</button>
              )}
            </div>

            {/* Always show map for pin drop */}
            <div className="space-y-1">
              <p className="text-xs text-[#6B7280]">
                {manualPin ? 'Pin placed — move it to adjust' : 'Tap map to drop a pin and override GPS'}
              </p>
              <div className="h-56 rounded-2xl overflow-hidden shadow-md">
                <MapContainer
                  center={MUMBAI} zoom={12}
                  maxBounds={BMC_BOUNDS}
                  maxBoundsViscosity={1.0}
                  minZoom={11}
                >
                  <TileLayer url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" />
                  <PinPicker onSelect={(la, lo) => {
                    setManualPin({ lat: la, lon: lo })
                    setLat(la)
                    setLon(lo)
                    setLocationSource('manual')
                  }} />
                </MapContainer>
              </div>
            </div>

            <button
              onClick={() => setStep(3)}
              className="w-full py-3 bg-[#E8792D] text-white rounded-xl font-bold hover:bg-[#D4691F] transition"
              style={{ fontFamily: 'var(--font-heading)', fontSize: '1.05rem' }}
            >
              Review & Submit <FontAwesomeIcon icon={faArrowLeft} className="rotate-180" />
            </button>
          </div>
        )}

        {/* Step 3 — Review & Submit */}
        {step === 3 && !result && (
          <div className="space-y-4">
            {imagePreview && (
              <img src={imagePreview} alt="preview" className="w-full h-44 object-cover rounded-2xl shadow-md" />
            )}

            <div className="bg-white rounded-xl p-4 shadow-sm space-y-2">
              <p className="section-header">Ready to submit</p>
              <div className="flex items-center gap-2 text-sm text-gray-600 mb-3">
                <span className="flex items-center gap-2"><FontAwesomeIcon icon={faMapPin} /> {lat ? `${lat.toFixed(4)}, ${lon.toFixed(4)}` : 'No location'}</span>
              </div>
              
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#1B3A5C] uppercase tracking-wider">Additional Details (Optional)</label>
                <textarea 
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="e.g. Near the bus stop, very deep..."
                  className="w-full bg-[#F5F0E8] border-none rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#E8792D] outline-none"
                  rows={3}
                />
              </div>
              <p className="text-[10px] text-gray-400 mt-2">AI will improve this description and classify the issue automatically.</p>
            </div>

            {error && <p className="text-red-500 text-sm bg-red-50 px-3 py-2 rounded-xl">{error}</p>}

            {loading ? (
              <div className="text-center py-8">
                <div className="w-12 h-12 border-4 border-[#E8792D] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                <p className="text-[#1B3A5C] font-semibold" style={{ fontFamily: 'var(--font-heading)', fontSize: '1.1rem' }}>
                  {LOAD_PHASES[aiPhrase]?.[lang] || LOAD_PHASES[0][lang]}
                </p>
                <div className="flex gap-1.5 justify-center mt-3">
                  {LOAD_PHASES.map((_, i) => (
                    <div key={i} className={`h-1 rounded-full transition-all duration-700 ${
                      i === aiPhrase ? 'w-6 bg-[#E8792D]' : i < aiPhrase ? 'w-2 bg-[#E8792D]/50' : 'w-2 bg-gray-200'
                    }`} />
                  ))}
                </div>
              </div>
            ) : (
              <button
                onClick={handleSubmit}
                className="w-full py-3.5 bg-[#E8792D] text-white rounded-xl font-bold hover:bg-[#D4691F] transition"
                style={{ fontFamily: 'var(--font-heading)', fontSize: '1.1rem' }}
              >
                Submit Report <FontAwesomeIcon icon={faRocket} />
              </button>
            )}
          </div>
        )}

        {/* Success */}
        {result && (
          <div className="text-center py-8 space-y-4">
            <div className="text-6xl animate-bounce text-[#E8792D]">
              <FontAwesomeIcon icon={faCheckCircle} />
            </div>
            <h3 className="text-2xl font-bold text-[#1B3A5C]" style={{ fontFamily: 'var(--font-heading)' }}>
              {result.duplicate ? tr.duplicate : tr.submitted}
            </h3>
            {points != null && (
              <div className="bg-[#E8792D] text-white rounded-2xl px-6 py-4 inline-block shadow-lg">
                <p className="text-3xl font-bold" style={{ fontFamily: 'var(--font-heading)' }}>+{points}</p>
                <p className="text-sm opacity-90">{tr.civicPoints}</p>
              </div>
            )}
            {result.badges_unlocked?.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                <p className="text-sm font-semibold text-amber-700 flex items-center justify-center gap-2">
                  <FontAwesomeIcon icon={faMedal} /> {tr.badgeUnlock}
                </p>
                <p className="text-xs text-amber-600">{result.badges_unlocked.join(', ')}</p>
              </div>
            )}
            {result.level1 && (
              <div className="space-y-1">
                <p className="text-sm text-gray-500">
                  {tr.classifiedAs} <strong>{result.level1}</strong>
                  {result.level2 && <span className="text-gray-400"> › {result.level2}</span>}
                  {result.priority_tier && <span> · {result.priority_tier}</span>}
                </p>
              </div>
            )}
            <button
              onClick={() => navigate('/')}
              className="w-full py-3 bg-[#1B3A5C] text-white rounded-xl font-bold"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {tr.viewDash} <FontAwesomeIcon icon={faArrowLeft} className="rotate-180" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
