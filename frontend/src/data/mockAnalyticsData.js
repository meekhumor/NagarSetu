// ─── Mock Analytics Data for Intelligence Hub ───
// All data is synthetic for demonstration purposes.

const WARDS = ['A', 'B', 'C', 'D', 'E', 'F/N', 'F/S', 'G/N', 'G/S', 'H/E', 'H/W', 'K/E', 'K/W', 'L', 'M/E', 'M/W', 'N', 'P/N', 'P/S', 'R/N', 'R/S', 'R/C', 'S', 'T']
const MONTHS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar']
const TYPES = ['Pothole', 'Road Damage', 'Garbage / Waste']

// ══════════════════════════════════════
//  1. COMPLAINT HISTORY
// ══════════════════════════════════════
export const complaintHistory = {
  // Monthly complaint counts by type (last 12 months)
  monthlyTrends: MONTHS.map((month, i) => {
    const monsoonBoost = (i >= 2 && i <= 5) ? 1.6 : 1
    return {
      month,
      'Pothole':         Math.round((30 + Math.random() * 40) * monsoonBoost),
      'Road Damage':     Math.round((15 + Math.random() * 25) * monsoonBoost),
      'Garbage / Waste': Math.round((40 + Math.random() * 30) * (i >= 8 ? 1.3 : 1)),
    }
  }),

  // Status breakdown
  statusBreakdown: [
    { status: 'RESOLVED',           count: 482, color: '#2D6A4F' },
    { status: 'BEING_SOLVED',       count: 127, color: '#1D7874' },
    { status: 'ROUTED',             count: 89,  color: '#1B3A5C' },
    { status: 'VERIFIED',           count: 56,  color: '#E07000' },
    { status: 'DETECTED',           count: 34,  color: '#9CA3AF' },
    { status: 'PENDING_VALIDATION', count: 22,  color: '#C9A000' },
  ],

  // Average resolution time by month (in days)
  resolutionTimeline: MONTHS.map((month, i) => ({
    month,
    avgDays: +(5.2 + Math.random() * 4 - (i * 0.15)).toFixed(1),
  })),

  // Ward-wise complaint density (ward x month heatmap)
  wardHeatmap: WARDS.slice(0, 12).map(ward => ({
    ward,
    months: MONTHS.map((_, i) => {
      const base = 8 + Math.random() * 20
      const monsoon = (i >= 2 && i <= 5) ? base * 1.5 : base
      return Math.round(monsoon)
    }),
  })),

  // Type distribution totals
  typeDistribution: [
    { type: 'Pothole',         count: 347, color: '#D62828' },
    { type: 'Road Damage',     count: 198, color: '#E07000' },
    { type: 'Garbage / Waste', count: 265, color: '#1D7874' },
  ],
}

// ══════════════════════════════════════
//  2. PREDICTIVE INTELLIGENCE (Next Month)
// ══════════════════════════════════════
export const predictiveIntel = {
  forecastPeriod: 'May 2026',

  // Risk factors with global weights
  riskFactors: [
    { id: 'rainfall',      label: 'Rainfall Forecast',    icon: 'cloudRain',    value: '220 mm',   weight: 0.30, level: 'high',   description: 'Heavy rainfall expected — pre-monsoon showers' },
    { id: 'temperature',   label: 'Avg Temperature',      icon: 'thermometer',  value: '34°C',     weight: 0.10, level: 'medium', description: 'Above-average temps accelerate road wear' },
    { id: 'history',       label: 'Historical Density',   icon: 'chartLine',    value: '812/month', weight: 0.25, level: 'high',   description: 'Based on last 3 years May data' },
    { id: 'monsoon',       label: 'Monsoon Proximity',    icon: 'water',        value: '6 weeks',   weight: 0.20, level: 'medium', description: 'Pre-monsoon period — infrastructure stress begins' },
    { id: 'events',        label: 'Festivals / Events',   icon: 'calendar',     value: '3 events',  weight: 0.08, level: 'low',    description: 'Buddha Purnima, local fairs — crowd-related waste' },
    { id: 'construction',  label: 'Active Construction',  icon: 'hardHat',      value: '14 sites',  weight: 0.07, level: 'low',    description: 'Metro Phase 3 & coastal road works' },
  ],

  // Per-ward forecast
  wardForecasts: WARDS.slice(0, 15).map((ward, i) => {
    const predicted = Math.round(18 + Math.random() * 45)
    const tiers = ['Critical', 'High', 'Standard', 'Low']
    const tier = predicted > 50 ? tiers[0] : predicted > 35 ? tiers[1] : predicted > 20 ? tiers[2] : tiers[3]
    return {
      ward,
      predictedCount: predicted,
      predictedTier: tier,
      confidence: +(0.68 + Math.random() * 0.25).toFixed(2),
      topFactors: ['rainfall', 'history', 'monsoon', 'temperature', 'events', 'construction']
        .sort(() => Math.random() - 0.5)
        .slice(0, 3),
      dominantType: TYPES[Math.floor(Math.random() * TYPES.length)],
    }
  }).sort((a, b) => b.predictedCount - a.predictedCount),

  // 30-day risk timeline for top 5 wards
  dailyRiskTimeline: (() => {
    const topWards = ['K/E', 'L', 'H/W', 'M/E', 'G/S']
    const days = Array.from({ length: 30 }, (_, i) => `May ${i + 1}`)
    return topWards.map(ward => ({
      ward,
      days: days.map((day, i) => {
        const base = 2 + Math.random() * 3
        const weekendBoost = (i % 7 === 5 || i % 7 === 6) ? 0.8 : 0
        const rainSpike = (i >= 12 && i <= 18) ? 1.5 : 0
        return {
          day,
          risk: Math.min(5, +(base + weekendBoost + rainSpike).toFixed(1)),
        }
      }),
    }))
  })(),
}

// ══════════════════════════════════════
//  3. EMERGENCY PANEL
// ══════════════════════════════════════
export const emergencyData = {
  activeEmergencies: [
    {
      id: 'EMR-001',
      type: 'Pothole',
      subtype: 'Deep pothole on arterial road',
      ward: 'K/E',
      location: 'Andheri-Kurla Road, near Metro Station',
      lat: 19.1136, lng: 72.8697,
      severityScore: 9.2,
      priorityTier: 'Critical',
      slaRemaining: '1h 45m',
      slaHours: 1.75,
      reportedAt: '2026-04-12T01:30:00Z',
      confirmations: 12,
      affectedPopulation: '~15,000 commuters/day',
      requiredResources: ['Road crew', 'Barricades', 'Asphalt mixer'],
      status: 'ROUTED',
      assignedTo: 'K/E Ward Office — Road Div.',
    },
    {
      id: 'EMR-002',
      type: 'Road Damage',
      subtype: 'Road cave-in near drainage',
      ward: 'H/W',
      location: 'Bandra Reclamation, near Lilavati Hospital',
      lat: 19.0544, lng: 72.8264,
      severityScore: 8.8,
      priorityTier: 'Critical',
      slaRemaining: '3h 20m',
      slaHours: 3.33,
      reportedAt: '2026-04-12T00:15:00Z',
      confirmations: 8,
      affectedPopulation: '~8,000 residents',
      requiredResources: ['Emergency crew', 'Excavator', 'Traffic police'],
      status: 'BEING_SOLVED',
      assignedTo: 'H/W Ward Office — Emergency Cell',
    },
    {
      id: 'EMR-003',
      type: 'Garbage / Waste',
      subtype: 'Hazardous waste dumping near school',
      ward: 'L',
      location: 'Kurla West, adjacent to Municipal School No. 4',
      lat: 19.0726, lng: 72.8793,
      severityScore: 8.5,
      priorityTier: 'Critical',
      slaRemaining: '5h 10m',
      slaHours: 5.17,
      reportedAt: '2026-04-11T22:00:00Z',
      confirmations: 6,
      affectedPopulation: '~1,200 students + residents',
      requiredResources: ['Hazmat team', 'Waste transport', 'Sanitization crew'],
      status: 'VERIFIED',
      assignedTo: 'Pending assignment',
    },
    {
      id: 'EMR-004',
      type: 'Pothole',
      subtype: 'Cluster of potholes on highway approach',
      ward: 'T',
      location: 'Mulund Goregaon Link Road, Mulund East',
      lat: 19.1726, lng: 72.9570,
      severityScore: 7.9,
      priorityTier: 'High',
      slaRemaining: '8h 30m',
      slaHours: 8.5,
      reportedAt: '2026-04-11T19:30:00Z',
      confirmations: 4,
      affectedPopulation: '~22,000 vehicles/day',
      requiredResources: ['Road crew', 'Cold-patch material'],
      status: 'ROUTED',
      assignedTo: 'T Ward Office — Road Maintenance',
    },
    {
      id: 'EMR-005',
      type: 'Road Damage',
      subtype: 'Waterlogging due to broken drain cover',
      ward: 'F/S',
      location: 'SV Road, near Parel Station',
      lat: 19.0082, lng: 72.8424,
      severityScore: 7.6,
      priorityTier: 'High',
      slaRemaining: '11h 15m',
      slaHours: 11.25,
      reportedAt: '2026-04-11T17:00:00Z',
      confirmations: 3,
      affectedPopulation: '~5,000 commuters',
      requiredResources: ['Drain crew', 'Pump unit'],
      status: 'VERIFIED',
      assignedTo: 'Pending assignment',
    },
  ],
  summary: {
    totalActive: 5,
    critical: 3,
    high: 2,
    avgSlaRemaining: '5h 58m',
    overdue: 0,
  },
}

// ══════════════════════════════════════
//  4. WARD PERFORMANCE SCORECARDS
// ══════════════════════════════════════
export const wardPerformance = WARDS.slice(0, 15).map((ward, i) => {
  const resolutionRate = +(65 + Math.random() * 30).toFixed(1)
  const avgResponseHrs = +(4 + Math.random() * 20).toFixed(1)
  const satisfaction = +(3.0 + Math.random() * 1.8).toFixed(1)
  const totalComplaints = Math.round(40 + Math.random() * 80)
  const resolved = Math.round(totalComplaints * resolutionRate / 100)
  const trends = ['up', 'down', 'stable']
  return {
    ward,
    resolutionRate,
    avgResponseHrs,
    satisfaction: Math.min(5, satisfaction),
    totalComplaints,
    resolved,
    pending: totalComplaints - resolved,
    trend: trends[Math.floor(Math.random() * trends.length)],
    compositeScore: +(resolutionRate * 0.4 + (100 - avgResponseHrs * 2) * 0.3 + satisfaction * 10 * 0.3).toFixed(1),
  }
}).sort((a, b) => b.compositeScore - a.compositeScore)
