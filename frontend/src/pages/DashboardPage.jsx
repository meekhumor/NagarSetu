import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapContainer, TileLayer, CircleMarker, Popup, GeoJSON, Marker, useMap } from 'react-leaflet'
import L from 'leaflet'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
    faClipboardList, faCamera, faMap, faTrophy, faSignOutAlt,
    faBuilding, faCrosshairs, faChevronRight, faSync,
    faChevronDown, faExclamationCircle, faTrashAlt, faLocationArrow,
    faFilter, faChartBar, faFire
} from '@fortawesome/free-solid-svg-icons'
import { useAuth } from '../contexts/AuthContext.jsx'
import { supabase } from '../supabaseClient.js'
import IssueCard from '../components/IssueCard.jsx'
import IssueDrawer from '../components/IssueDrawer.jsx'
import SkeletonCard from '../components/SkeletonCard.jsx'
import EmptyState from '../components/EmptyState.jsx'
import WardChip from '../components/WardChip.jsx'
import PriorityBadge from '../components/PriorityBadge.jsx'
import FilterSheet from '../components/FilterSheet.jsx'
import api from '../api.js'

/* ── i18n ── */
const T = {
    en: {
        appSub: 'BMC Mumbai',
        feed: 'Reports',
        map: 'Map',
        report: 'Report',
        leaderboard: 'Ranks',
        allStatus: 'All Status',
        allTier: 'All Priority',
        allWard: 'All Wards',
        allType: 'All Types',
        refresh: 'Refresh',
        noIssues: "Mumbai's looking clean!",
        noIssueSub: 'No issues match your filters.',
        clusters: 'Clusters',
        noData: 'No data yet.',
        noDataSub: 'Check back after submitting a few reports.',
        issuesOnMap: 'issues on map',
        ward: 'Ward',
        offices: 'Offices',
        wards: 'Wards',
        priority: 'Priority',
        status: 'Status',
        type: 'Type',
        filters: 'Filters',
        lbTitle: 'Citizen Leaderboard',
        lbSub: 'Top contributors ranked by reports and verifications.',
        lbLoading: 'Loading scoreboard...',
        lbEmpty: 'No heroes yet.',
        lbEmptySub: 'Start reporting to climb the ranks!',
        lbPoints: 'Points',
        active: 'Active',
        clear: 'Clear',
        officeSuffix: 'Office',
        viewDetails: 'View Details',
        cluster: 'Cluster',
        avgRisk: 'Avg risk',
        apply: 'Apply Filters',
        reset: 'Reset All',
        mixed: 'Mixed',
        statusNames: { DETECTED: 'Detected', VERIFIED: 'Verified', ROUTED: 'Dispatched', BEING_SOLVED: 'In Progress', RESOLVED: 'Resolved' },
        typeNames: { 'Pothole': 'Pothole', 'Road Damage': 'Road Damage', 'Garbage / Waste': 'Garbage' },
        tierNames: { 'Critical': 'Critical', 'High': 'High', 'Standard': 'Standard', 'Low': 'Low' }
    },
    mr: {
        appSub: 'बृहन्मुंबई महानगरपालिका',
        feed: 'तक्रारी',
        map: 'नकाशा',
        report: 'नोंदवा',
        leaderboard: 'क्रमवारी',
        allStatus: 'सर्व स्थिती',
        allTier: 'सर्व प्राधान्य',
        allWard: 'सर्व वार्ड',
        allType: 'सर्व प्रकार',
        refresh: 'ताजे करा',
        noIssues: 'मुंबई स्वच्छ दिसतेय!',
        noIssueSub: 'तुमच्या फिल्टरला कोणतीही तक्रार नाही.',
        clusters: 'संकुले',
        noData: 'अद्याप डेटा नाही.',
        noDataSub: 'काही तक्रारी नोंदवल्यानंतर पुन्हा पाहा.',
        issuesOnMap: 'तक्रारी नकाशावर',
        ward: 'वार्ड',
        offices: 'कार्यालये',
        wards: 'वार्ड सीमा',
        priority: 'प्राधान्य',
        status: 'स्थिती',
        type: 'प्रकार',
        filters: 'फिल्टर',
        lbTitle: 'नागरिक क्रमवारी',
        lbSub: 'तक्रारी आणि पडताळणीवर आधारित अव्वल योगदानकर्ते.',
        lbLoading: 'स्कोअरबोर्ड लोड होत आहे...',
        lbEmpty: 'अद्याप कोणीही नाही.',
        lbEmptySub: 'क्रमवारीत वर येण्यासाठी तक्रार नोंदवणे सुरू करा!',
        lbPoints: 'गुण',
        active: 'सक्रिय',
        clear: 'सर्व पुसा',
        officeSuffix: 'कार्यालय',
        viewDetails: 'तपशील पहा',
        cluster: 'संकुल',
        avgRisk: 'सरासरी धोका',
        apply: 'फिल्टर लागू करा',
        reset: 'सर्व पुसा',
        mixed: 'मिश्र',
        statusNames: { DETECTED: 'तपासले', VERIFIED: 'पडताळले', ROUTED: 'रवाना केले', BEING_SOLVED: 'काम सुरू', RESOLVED: 'निराकरण' },
        typeNames: { 'Pothole': 'खड्डा', 'Road Damage': 'रस्त्याचे नुकसान', 'Garbage / Waste': 'कचरा' },
        tierNames: { 'Critical': 'गंभीर', 'High': 'उच्च', 'Standard': 'सामान्य', 'Low': 'कमी' }
    },
}

/* ── Data constants ── */
const TIER_COLORS = {
    Critical: '#D62828', High: '#E07000',
    Standard: '#C9A000', Low: '#6B7280', Resolved: '#2D6A4F',
}
const BMC_BOUNDS = [[18.85, 72.75], [19.30, 73.00]]
const WARDS = ['All', 'A', 'B', 'C', 'D', 'E', 'F/N', 'F/S', 'G/N', 'G/S', 'H/E', 'H/W', 'K/E', 'K/W', 'L', 'M/E', 'M/W', 'N', 'P/N', 'P/S', 'R/N', 'R/S', 'R/C', 'S', 'T']
const STATUSES = ['All', 'DETECTED', 'VERIFIED', 'ROUTED', 'BEING_SOLVED', 'RESOLVED']
const TIERS = ['All', 'Critical', 'High', 'Standard', 'Low']
const TYPES = ['All', 'Pothole', 'Road Damage', 'Garbage / Waste']

const BOUNDARY_STYLE = { color: '#1B3A5C', weight: 1.5, fillColor: '#1B3A5C', fillOpacity: 0.03, dashArray: '5 4' }
const BOUNDARY_HOVER = { color: '#E8792D', weight: 2.5, fillOpacity: 0.09 }

const officeIcon = L.divIcon({
    className: '',
    html: `<div style="width:24px;height:24px;background:#1D7874;border:2px solid #fff;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,.3)">
    <svg viewBox="0 0 24 24" fill="white" width="13" height="13"><path d="M4 7v13h16V7H4zm7 9H9v-2h2v2zm0-4H9v-2h2v2zm4 4h-2v-2h2v2zm0-4h-2v-2h2v2zM2 5h20V3H2v2z"/></svg>
  </div>`,
    iconSize: [24, 24], iconAnchor: [12, 12],
})

function LocateMe() {
    const map = useMap()
    return (
        <button onClick={() => map.locate({ setView: true, maxZoom: 15 })}
            style={{ position: 'absolute', bottom: 80, right: 12, zIndex: 500, background: 'white', border: '1px solid #E5E7EB', borderRadius: 10, width: 38, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,.12)', cursor: 'pointer' }}>
            <FontAwesomeIcon icon={faCrosshairs} style={{ fontSize: '1.2rem', color: '#1B3A5C' }} />
        </button>
    )
}

/* ── Filter pill helper ── */
function Pill({ active, onClick, children }) {
    return (
        <button onClick={onClick} style={{
            padding: '4px 12px', borderRadius: 20, fontSize: '0.72rem', fontWeight: 600,
            background: active ? '#1B3A5C' : '#F3F4F6',
            color: active ? 'white' : '#6B7280',
            border: 'none', cursor: 'pointer', whiteSpace: 'nowrap', transition: 'all .12s',
            flexShrink: 0,
        }}>{children}</button>
    )
}

/* ── Section label ── */
function SLabel({ children }) {
    return (
        <p style={{
            fontFamily: 'var(--font-heading)', fontWeight: 700, color: '#1B3A5C',
            textTransform: 'uppercase', letterSpacing: '.08em', borderLeft: '3px solid #E8792D',
            paddingLeft: 10, fontSize: '.76rem', marginBottom: 10,
        }}>{children}</p>
    )
}

/* ══════════════════════════════
   Dashboard
══════════════════════════════ */
export default function DashboardPage() {
    const { logout } = useAuth()
    const navigate = useNavigate()
    const [lang, setLang] = useState('en')
    const t = T[lang]
    const devFont = lang === 'mr' ? 'Noto Sans Devanagari, sans-serif' : 'var(--font-body)'

    /* data */
    const [issues, setIssues] = useState([])
    const [clusters, setClusters] = useState([])
    const [predictions, setPredictions] = useState([])
    const [leaderboard, setLeaderboard] = useState([])
    const [lbLoading, setLbLoading] = useState(false)
    const [wardGeo, setWardGeo] = useState(null)
    const [officesGeo, setOfficesGeo] = useState(null)
    const [loading, setLoading] = useState(true)
    const [unreadCount, setUnreadCount] = useState(0)

    /* UI */
    const [activeTab, setActiveTab] = useState('feed')   // default = feed
    const [selectedIssue, setSelectedIssue] = useState(null)

    /* filters */
    const [filters, setFilters] = useState({
        status: 'All',
        tier: 'All',
        type: 'All',
        ward: 'All',
        user_id: null,
    })
    const [isFilterOpen, setIsFilterOpen] = useState(false)

    const fStatus = filters.status
    const fTier = filters.tier
    const fType = filters.type
    const fWard = filters.ward
    const fUserId = filters.user_id

    const setFStatus = (s) => setFilters(f => ({ ...f, status: s }))
    const setFTier = (t) => setFilters(f => ({ ...f, tier: t }))
    const setFType = (t) => setFilters(f => ({ ...f, type: t }))
    const setFWard = (w) => setFilters(f => ({ ...f, ward: typeof w === 'function' ? w(f.ward) : w }))

    /* map layers */
    const [showBounds, setShowBounds] = useState(true)
    const [showOffices, setShowOffices] = useState(false)

    const fetchIssues = useCallback(async () => {
        setLoading(true)
        try {
            const p = { limit: 100 }
            if (fStatus !== 'All') p.status = fStatus
            if (fWard !== 'All') p.ward = fWard
            if (fTier !== 'All') p.min_tier = fTier
            if (fType !== 'All') p.level1 = fType
            if (fUserId) p.user_id = fUserId
            setIssues((await api.get('/issues', { params: p })).data)
        } catch (e) { console.error(e) }
        finally { setLoading(false) }
    }, [fStatus, fWard, fTier, fType, fUserId])

    useEffect(() => { fetchIssues() }, [fetchIssues])

    useEffect(() => {
        // ── Supabase Realtime ──
        const channel = supabase
            .channel('public:issues')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'issues' }, payload => {
                if (payload.eventType === 'INSERT') {
                    const newIssue = payload.new
                    // Apply basic client-side filter check
                    const matchesStatus = fStatus === 'All' || newIssue.status === fStatus
                    const matchesWard = fWard === 'All' || newIssue.ward === fWard
                    const matchesType = fType === 'All' || newIssue.level1 === fType
                    const matchesTier = fTier === 'All' || newIssue.priority_tier === fTier

                    if (matchesStatus && matchesWard && matchesType && matchesTier && (!fUserId || newIssue.user_id === fUserId)) {
                        setIssues(current => [newIssue, ...current])
                        if (activeTab !== 'feed') setUnreadCount(p => p + 1)
                    }
                } else if (payload.eventType === 'UPDATE') {
                    setIssues(current => current.map(item =>
                        item.id === payload.new.id ? { ...item, ...payload.new } : item
                    ))
                }
            })
            .subscribe()

        return () => { supabase.removeChannel(channel) }
    }, [fStatus, fWard, fType, fTier, fUserId, activeTab])

    useEffect(() => {
        api.get('/geo/wards/boundaries').then(r => setWardGeo(r.data)).catch(console.error)
        api.get('/geo/wards/offices').then(r => setOfficesGeo(r.data)).catch(console.error)
    }, [])

    useEffect(() => {
        if (activeTab === 'data') {
            api.get('/clusters').then(r => {
                if (r.data && r.data.length > 0) {
                    setClusters(r.data);
                } else {
                    // Demo fallback clusters
                    setClusters([
                        { cluster_label: 'HOT-102', issue_count: 12, dominant_type: 'Pothole Heavy Cluster', aggregate_score: 8.4 },
                        { cluster_label: 'CL-091', issue_count: 8, dominant_type: 'Garbage Accumulation', aggregate_score: 6.2 },
                        { cluster_label: 'Z-222', issue_count: 5, dominant_type: 'Broken Drainage', aggregate_score: 4.8 }
                    ]);
                }
            }).catch(console.error)
        }
        if (activeTab === 'leaderboard') {
            setLbLoading(true)
            api.get('/leaderboard', { params: { limit: 20 } })
                .then(r => setLeaderboard(r.data))
                .catch(console.error)
                .finally(() => setLbLoading(false))
        }
    }, [activeTab])

    const mappable = issues.filter(i => i.lat && i.lon)

    const onEachWard = (feature, layer) => {
        const name = feature.properties?.NAME || feature.properties?.name || feature.properties?.ward || ''
        if (!name) return
        layer.bindTooltip(name, { permanent: true, direction: 'center', className: 'ward-tooltip' })
        layer.on({
            mouseover(e) { e.target.setStyle(BOUNDARY_HOVER) },
            mouseout(e) { e.target.setStyle(BOUNDARY_STYLE) },
            click() { setFWard(p => p === name ? 'All' : name) },
        })
    }

    /* ── Tab config: Feed | Map | Data | Leaderboard ── */
    const TABS = [
        { key: 'feed', Icon: faClipboardList, label: t.feed },
        { key: 'map', Icon: faMap, label: t.map },
        { key: 'data', Icon: faChartBar, label: t.clusters },
        { key: 'leaderboard', Icon: faTrophy, label: t.leaderboard },
    ]

    /* ── shared inline styles ── */
    const S = {
        root: { height: '100dvh', display: 'flex', flexDirection: 'column', background: '#F5F0E8', overflow: 'hidden', fontFamily: devFont, overscrollBehavior: 'none' },
        header: { background: '#1B3A5C', flexShrink: 0, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10, boxShadow: '0 2px 8px rgba(0,0,0,.2)', position: 'sticky', top: 0, zIndex: 1000 },
        content: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' },
        nav: { background: '#1B3A5C', flexShrink: 0, display: 'flex', alignItems: 'center', borderTop: '1px solid rgba(255,255,255,.1)', paddingBottom: 'env(safe-area-inset-bottom)', position: 'sticky', bottom: 0, zIndex: 1000 },
        scroll: { flex: 1, overflowY: 'auto', WebkitOverflowScrolling: 'touch' },
    }

    return (
        <div style={S.root}>

            {/* ── Header ── */}
            <header style={S.header}>
                <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.2rem', color: 'white', letterSpacing: '.02em' }}>
                        NagarSetu
                    </div>
                    <div style={{ fontSize: '.6rem', color: '#93C5FD', fontFamily: 'Noto Sans Devanagari, sans-serif' }}>
                        {t.appSub}
                    </div>
                </div>

                {/* Ward quick filter */}
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <select value={fWard} onChange={e => setFWard(e.target.value)}
                        style={{ background: 'rgba(255,255,255,.12)', border: '1px solid rgba(255,255,255,.2)', color: 'white', borderRadius: 8, padding: '5px 28px 5px 8px', fontSize: '.78rem', appearance: 'none', cursor: 'pointer' }}>
                        {WARDS.map(w => <option key={w} value={w} style={{ color: '#000' }}>{w === 'All' ? t.allWard : `Ward ${w}`}</option>)}
                    </select>
                    <FontAwesomeIcon icon={faChevronDown} style={{ position: 'absolute', right: 8, pointerEvents: 'none', fontSize: '0.8rem', color: 'rgba(255,255,255,.6)' }} />
                </div>

                {/* Language toggle */}
                <button onClick={() => setLang(l => l === 'en' ? 'mr' : 'en')}
                    style={{ background: 'rgba(232,121,45,.25)', border: '1.5px solid #E8792D', color: 'white', borderRadius: 8, padding: '5px 10px', fontSize: '.75rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Noto Sans Devanagari, sans-serif', whiteSpace: 'nowrap' }}>
                    {lang === 'en' ? 'मराठी' : 'EN'}
                </button>

                <button onClick={logout} title="Logout"
                    style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,.5)', display: 'flex', alignItems: 'center', marginLeft: 2 }}>
                    <FontAwesomeIcon icon={faSignOutAlt} style={{ fontSize: '1.2rem' }} />
                </button>
            </header>

            {/* Filter Summary Strip (Visible when filters active) */}
            {(fStatus !== 'All' || fTier !== 'All' || fType !== 'All' || fWard !== 'All') && (
                <div style={{ background: '#FFF7ED', borderBottom: '1px solid #FFEDD5', padding: '6px 14px', display: 'flex', alignItems: 'center', gap: 8, overflowX: 'auto', scrollbarWidth: 'none' }}>
                    <span style={{ fontSize: 10, fontWeight: 800, color: '#E8792D', textTransform: 'uppercase' }}>{t.active}:</span>
                    {[
                        fWard !== 'All' && `Ward ${fWard}`,
                        fStatus !== 'All' && fStatus,
                        fTier !== 'All' && fTier,
                        fType !== 'All' && fType,
                        fUserId && `User: ${leaderboard.find(l => l.user_id === fUserId)?.display_name || fUserId.slice(0, 8)}`
                    ].filter(Boolean).map(val => (
                        <span key={val} style={{ background: '#FFEDD5', color: '#9A3412', padding: '2px 8px', borderRadius: 20, fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap' }}>
                            {val}
                        </span>
                    ))}
                    <button onClick={() => setFilters({ status: 'All', tier: 'All', type: 'All', ward: 'All', user_id: null })} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#9A3412', fontSize: 10, fontWeight: 700, cursor: 'pointer' }}>Clear</button>
                </div>
            )}

            {/* ── Content ── */}
            <div style={S.content}>

                {/* ════ FEED (default) ════ */}
                {activeTab === 'feed' && (
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, position: 'relative' }}>

                        {/* Float Filter FAB */}
                        {!selectedIssue && (
                            <button
                                onClick={() => setIsFilterOpen(true)}
                                style={{
                                    position: 'absolute', bottom: 16, right: 16, zIndex: 100,
                                    background: '#1B3A5C', color: 'white', border: 'none', borderRadius: 30,
                                    padding: '10px 18px', display: 'flex', alignItems: 'center', gap: 10,
                                    boxShadow: '0 4px 12px rgba(27,58,92,0.35)', cursor: 'pointer',
                                    fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '0.8rem'
                                }}
                            >
                                <FontAwesomeIcon icon={faFilter} /> {t.filters}
                                {(fStatus !== 'All' || fTier !== 'All' || fType !== 'All' || fWard !== 'All') && (
                                    <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#E8792D' }} />
                                )}
                            </button>
                        )}

                        {/* Issue list with top padding if filter strip is missing */}
                        <div style={{ ...S.scroll, padding: '12px 12px 0' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, padding: '0 4px' }}>
                                <h3 style={{ margin: 0, fontFamily: 'var(--font-heading)', fontSize: '0.9rem', color: '#1B3A5C', fontWeight: 800 }}>{t.feed}</h3>
                                <button onClick={fetchIssues}
                                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#1D7874', display: 'flex', alignItems: 'center', gap: 5, fontSize: '.72rem', fontWeight: 700 }}>
                                    <FontAwesomeIcon icon={faSync} style={{ fontSize: '0.9rem' }} />{t.refresh}
                                </button>
                            </div>
                            {loading
                                ? [...Array(5)].map((_, i) => <SkeletonCard key={i} />)
                                : issues.length === 0
                                   ? <EmptyState message={t.noIssues} sub={t.noIssueSub} />
                                   : <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '4px 0 140px' }}>
                                    {issues.map(issue => (
                                        <IssueCard key={issue.id} issue={issue} onClick={setSelectedIssue} lang={lang} />
                                    ))}
                                </div>
                            }
                        </div>
                    </div>
                )}

                {/* ════ MAP ════ */}
                {activeTab === 'map' && (
                    <div style={{ flex: 1, position: 'relative', minHeight: 0 }}>
                        <MapContainer
                            center={[19.076, 72.8777]} zoom={12}
                            style={{ height: '100%', width: '100%' }}
                            zoomControl={false}
                            maxBounds={BMC_BOUNDS}
                            maxBoundsViscosity={1.0}
                            minZoom={11}
                        >
                            <TileLayer
                                url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                                attribution='&copy; CARTO' maxZoom={19}
                            />
                            {showBounds && wardGeo && (
                                <GeoJSON
                                    key={`wd-${fWard}`}
                                    data={wardGeo}
                                    style={f => ({ ...BOUNDARY_STYLE, ...(f.properties?.NAME === fWard ? { fillOpacity: .12, color: '#E8792D', weight: 2.5 } : {}) })}
                                    onEachFeature={onEachWard}
                                />
                            )}
                            {showOffices && officesGeo?.features.map(feat => {
                                const [lon, lat] = feat.geometry.coordinates
                                const p = feat.properties
                                return (
                                    <Marker key={p.WARD_NAME} position={[lat, lon]} icon={officeIcon}>
                                        <Popup>
                                            <div style={{ fontSize: 12, minWidth: 180 }}>
                                                <strong style={{ color: '#1B3A5C', fontFamily: 'var(--font-heading)', display: 'block', marginBottom: 4 }}>{t.ward} {p.WARD_NAME} {t.officeSuffix}</strong>
                                                <p style={{ color: '#6B7280', lineHeight: 1.4 }}>{p.LOCATION}</p>
                                                {p.BRD_LINE_N && <p style={{ color: '#1D7874', marginTop: 4 }}>☎ {p.BRD_LINE_N}</p>}
                                            </div>
                                        </Popup>
                                    </Marker>
                                )
                            })}
                            {mappable.map(issue => (
                                <CircleMarker key={issue.id} center={[issue.lat, issue.lon]}
                                    radius={isMobile ? 12 : (issue.priority_tier === 'Critical' ? 9 : 6)}
                                    bubblingMouseEvents={false}
                                    pathOptions={{ 
                                        color: TIER_COLORS[issue.priority_tier] || '#6B7280', 
                                        fillColor: TIER_COLORS[issue.priority_tier], 
                                        fillOpacity: .85, 
                                        weight: isMobile ? 10 : 2,
                                        opacity: isMobile ? 0 : 1 // Use high weight but transparent border on mobile for large hit area
                                    }}>
                                    <Popup maxWidth={200}>
                                        <div style={{ fontSize: 12, minWidth: 150 }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                                                <div style={{ width: 10, height: 10, borderRadius: '50%', background: TIER_COLORS[issue.priority_tier], flexShrink: 0 }} />
                                                <strong style={{ color: '#1B3A5C' }}>{issue.level1 || 'Issue'}</strong>
                                            </div>
                                            <div style={{ display: 'flex', gap: 4, marginBottom: 8, flexWrap: 'wrap' }}>
                                                <span style={{ background: '#EEF3F9', color: '#1B3A5C', padding: '2px 6px', borderRadius: 5, fontSize: 11, fontWeight: 600 }}>Ward {issue.ward}</span>
                                                <span style={{ background: `${TIER_COLORS[issue.priority_tier]}22`, color: TIER_COLORS[issue.priority_tier], padding: '2px 6px', borderRadius: 5, fontSize: 11, fontWeight: 600 }}>{issue.priority_tier}</span>
                                            </div>
                                            <button onClick={() => setSelectedIssue(issue)}
                                                style={{ width: '100%', background: '#E8792D', color: 'white', border: 'none', borderRadius: 8, padding: '6px 0', fontSize: 11, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                                                {t.viewDetails} <FontAwesomeIcon icon={faChevronRight} style={{ fontSize: '0.7rem' }} />
                                            </button>
                                        </div>
                                    </Popup>
                                </CircleMarker>
                            ))}
                            <LocateMe />
                        </MapContainer>

                        {/* Top-right: layer toggles */}
                        <div style={{ position: 'absolute', top: 10, right: 10, zIndex: 500, display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {[
                                { label: t.wards, flag: showBounds, set: setShowBounds, Icon: faMap },
                                { label: t.offices, flag: showOffices, set: setShowOffices, Icon: faBuilding },
                            ].map(({ label, flag, set, Icon }) => (
                                <button key={label} onClick={() => set(f => !f)}
                                    style={{
                                        display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderRadius: 10, fontSize: 11, fontWeight: 700, boxShadow: '0 2px 6px rgba(0,0,0,.12)', border: '1px solid', cursor: 'pointer', transition: 'all .12s',
                                        background: flag ? '#1B3A5C' : 'white', color: flag ? 'white' : '#374151', borderColor: flag ? '#1B3A5C' : '#E5E7EB'
                                    }}>
                                    <FontAwesomeIcon icon={Icon} style={{ fontSize: '0.8rem' }} />{label}
                                </button>
                            ))}
                        </div>

                        {/* Bottom-left: legend */}
                        <div style={{ position: 'absolute', bottom: 16, left: 10, zIndex: 500, background: 'rgba(255,255,255,.92)', backdropFilter: 'blur(6px)', borderRadius: 12, padding: '8px 12px', boxShadow: '0 2px 8px rgba(0,0,0,.1)', border: '1px solid #E5E7EB' }}>
                            <p style={{ fontSize: 10, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6 }}>{t.priority}</p>
                            {Object.entries(TIER_COLORS).filter(([k]) => k !== 'Resolved').map(([tier, color]) => (
                                <div key={tier} style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
                                    <div style={{ width: 10, height: 10, borderRadius: '50%', background: color, flexShrink: 0 }} />
                                    <span style={{ fontSize: 10, color: '#374151', fontWeight: 600 }}>{t.tierNames?.[tier] || tier}</span>
                                </div>
                            ))}
                        </div>

                        {/* Issue count badge */}
                        <div style={{ position: 'absolute', top: 10, left: '50%', transform: 'translateX(-50%)', zIndex: 500, background: 'rgba(27,58,92,.8)', backdropFilter: 'blur(4px)', color: 'white', fontSize: 12, fontWeight: 600, padding: '5px 14px', borderRadius: 20, pointerEvents: 'none' }}>
                            {mappable.length} {t.issuesOnMap}
                            {fWard !== 'All' && <span style={{ color: '#E8792D', marginLeft: 6 }}>· {t.ward} {fWard}</span>}
                        </div>
                    </div>
                )}

                {/* ════ DATA ════ */}
                {activeTab === 'data' && (
                    <div style={{ ...S.scroll, padding: '14px 14px 140px' }}>
                        <SLabel>{t.clusters}</SLabel>
                        {clusters.length === 0
                            ? <EmptyState message={t.noData} sub={t.noDataSub} />
                            : clusters.map((c, i) => (
                                <div key={i} style={{
                                    background: 'white',
                                    borderRadius: 14,
                                    padding: '12px',
                                    width: '100%',
                                    boxSizing: 'border-box',
                                    cursor: 'pointer',
                                    boxShadow: '0 1px 4px rgba(0,0,0,.06)',
                                    border: '1px solid #F3F4F6',
                                    transition: 'box-shadow .15s, border-color .15s',
                                    marginBottom: 10
                                }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#9CA3AF' }}>{t.cluster.toUpperCase()} #{c.cluster_label}</span>
                                        <span style={{ background: '#1B3A5C', color: 'white', borderRadius: 20, padding: '2px 10px', fontSize: 11, fontWeight: 700 }}>{c.issue_count} {t.feed.toLowerCase()}</span>
                                    </div>
                                    <p style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: '#1B3A5C', fontSize: '1rem' }}>{t.typeNames?.[c.dominant_type] || c.dominant_type || t.mixed}</p>
                                </div>
                            ))
                        }
                    </div>
                )}

                {/* ════ LEADERBOARD ════ */}
                {activeTab === 'leaderboard' && (
                    <div style={{ ...S.scroll, padding: '14px 14px 140px' }}>
                        <SLabel>{t.lbTitle}</SLabel>
                        <p style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 16, fontFamily: devFont }}>{t.lbSub}</p>

                        {lbLoading ? (
                            <div style={{ textAlign: 'center', padding: 32 }}>
                                <div style={{ width: 32, height: 32, border: '3px solid #E8792D', borderTopColor: 'transparent', borderRadius: '50%', margin: '0 auto 12px', animation: 'spin 1s linear infinite' }} />
                                <p style={{ fontSize: 13, color: '#9CA3AF', fontFamily: devFont }}>{t.lbLoading}</p>
                            </div>
                        ) : leaderboard.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: 40 }}>
                                <FontAwesomeIcon icon={faTrophy} style={{ fontSize: '3rem', color: '#E5E7EB', marginBottom: 12 }} />
                                <p style={{ fontFamily: 'var(--font-heading)', color: '#1B3A5C', fontWeight: 700, fontSize: '1.1rem' }}>{t.lbEmpty}</p>
                                <p style={{ fontSize: 12, color: '#9CA3AF', fontFamily: devFont }}>{t.lbEmptySub}</p>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                {leaderboard.map((entry, idx) => (
                                    <div key={entry.user_id} 
                                        onClick={() => {
                                            setFilters(f => ({ ...f, user_id: entry.user_id }));
                                            setActiveTab('feed');
                                        }}
                                        style={{
                                            background: 'white', borderRadius: 14, padding: '10px 14px',
                                            display: 'flex', alignItems: 'center', gap: 12,
                                            boxShadow: '0 1px 4px rgba(0,0,0,.06)',
                                            border: '1px solid #F3F4F6',
                                            cursor: 'pointer',
                                            transition: 'transform 0.1s',
                                        }}
                                        onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
                                        onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
                                    >
                                        {/* Rank medal */}
                                        <div style={{
                                            width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            background: '#1B3A5C',
                                            fontFamily: 'var(--font-heading)', fontWeight: 900,
                                            color: '#fff',
                                            fontSize: '0.9rem',
                                            boxShadow: '0 2px 5px rgba(27,58,92,0.2)'
                                        }}>
                                            {idx + 1}
                                        </div>

                                        {/* Name + badges */}
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <p style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: '#1B3A5C', fontSize: '0.88rem', marginBottom: 2 }}>
                                                {entry.display_name}
                                            </p>
                                            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                                {entry.top_badges.map(b => (
                                                    <span key={b} style={{ fontSize: 10, background: '#EEF3F9', color: '#1B3A5C', padding: '1px 6px', borderRadius: 4, fontWeight: 600 }}>
                                                        {b.replace('_', ' ')}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Points */}
                                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                            <p style={{ fontFamily: 'var(--font-heading)', fontWeight: 900, fontSize: '1.1rem', color: '#1B3A5C' }}>
                                                {entry.total_points}
                                            </p>
                                            <p style={{ fontSize: 10, color: '#9CA3AF', fontWeight: 600 }}>{t.lbPoints}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* ── Bottom Nav ── */}
            <nav style={S.nav}>
                {/* Left Side: Feed & Map */}
                {TABS.slice(0, 2).map(({ key, Icon, label }) => (
                    <button key={key} onClick={() => { setActiveTab(key); if (key === 'feed') setUnreadCount(0) }}
                        style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '10px 0', background: 'transparent', border: 'none', cursor: 'pointer', color: activeTab === key ? '#E8792D' : 'rgba(255,255,255,.5)', transition: 'color .15s', gap: 2, position: 'relative' }}>
                        <FontAwesomeIcon icon={Icon} style={{ fontSize: '1.4rem' }} />
                        <span style={{ fontSize: '.62rem', fontFamily: devFont, fontWeight: 600 }}>{label}</span>
                        {key === 'feed' && unreadCount > 0 && (
                            <div style={{ position: 'absolute', top: 8, right: '25%', background: '#D62828', color: 'white', fontSize: 9, fontWeight: 900, borderRadius: 10, minWidth: 14, height: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 4px rgba(0,0,0,.2)' }}>{unreadCount}</div>
                        )}
                        {activeTab === key && <div style={{ width: 4, height: 4, borderRadius: '50%', background: '#E8792D', position: 'absolute', bottom: 4 }} />}
                    </button>
                ))}

                {/* Center: Report FAB */}
                <button onClick={() => navigate('/report')}
                    style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 0, background: 'transparent', border: 'none', cursor: 'pointer', gap: 4 }}>
                    <div style={{ width: 58, height: 58, background: '#E8792D', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: -24, border: '4px solid #1B3A5C', boxShadow: '0 4px 14px rgba(232,121,45,.6)', transition: 'transform .1s' }}
                        onMouseOver={e => e.currentTarget.style.transform = 'scale(1.08)'}
                        onMouseOut={e => e.currentTarget.style.transform = 'scale(1)'}>
                        <FontAwesomeIcon icon={faCamera} style={{ fontSize: '1.6rem', color: 'white' }} />
                    </div>
                    <span style={{ fontSize: '.62rem', fontFamily: devFont, fontWeight: 600, color: 'rgba(255,255,255,.6)' }}>{t.report}</span>
                </button>

                {/* Right Side: Data & Leaderboard */}
                {TABS.slice(2).map(({ key, Icon, label }) => (
                    <button key={key} onClick={() => setActiveTab(key)}
                        style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '10px 0', background: 'transparent', border: 'none', cursor: 'pointer', color: activeTab === key ? '#E8792D' : 'rgba(255,255,255,.5)', transition: 'color .15s', gap: 2, position: 'relative' }}>
                        <FontAwesomeIcon icon={Icon} style={{ fontSize: '1.4rem' }} />
                        <span style={{ fontSize: '.62rem', fontFamily: devFont, fontWeight: 600 }}>{label}</span>
                        {activeTab === key && <div style={{ width: 4, height: 4, borderRadius: '50%', background: '#E8792D', position: 'absolute', bottom: 4 }} />}
                    </button>
                ))}
            </nav>

            {/* Issue Drawer */}
            {selectedIssue && <IssueDrawer issue={selectedIssue} onClose={() => setSelectedIssue(null)} onUpdate={fetchIssues} lang={lang} />}

            {/* Filter Sheet */}
            <FilterSheet
                isOpen={isFilterOpen}
                onClose={() => setIsFilterOpen(false)}
                filters={filters}
                setFilters={setFilters}
                t={t}
                lang={lang}
            />
        </div>
    )
}
