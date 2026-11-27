export const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000'

export const BLOOD_GROUPS = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+']
export const URGENCY_LEVELS = ['Emergency', 'Urgent', 'Routine']
export const REQUEST_TIMES = ['Morning', 'Afternoon', 'Evening']
export const PREFERRED_CONTACT_OPTIONS = ['Anytime', 'Morning', 'Afternoon', 'Evening']
export const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export const HOSPITALS = [
  { id: 'gen', name: 'General City Hospital', location: 'Downtown', distance_km: 5.2 },
  { id: 'north', name: 'Northside General Hospital', location: 'North District', distance_km: 8.7 },
  { id: 'central', name: 'Central Medical Center', location: 'Central Plaza', distance_km: 3.1 },
  { id: 'west', name: 'West County Hospital', location: 'West End', distance_km: 12.4 },
  { id: 'east', name: 'Eastside Community Hospital', location: 'East Village', distance_km: 6.9 },
  { id: 'mercy', name: 'Mercy General Hospital', location: 'Midtown', distance_km: 4.3 },
]

export const DEFAULT_COMPATIBILITY = {
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'A+', 'B+', 'AB+'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'A+': ['A+', 'AB+'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'B+': ['B+', 'AB+'],
  'AB-': ['AB-', 'AB+'],
  'AB+': ['AB+'],
}

export function getCompatibleDonorGroups(bloodGroupRequired, compatibilityMap = DEFAULT_COMPATIBILITY) {
  const map = compatibilityMap || DEFAULT_COMPATIBILITY
  return Object.entries(map)
    .filter(([, recipients]) => recipients.includes(bloodGroupRequired))
    .map(([donorGroup]) => donorGroup)
}

export function isBloodCompatible(donorGroup, requiredGroup, compatibilityMap = DEFAULT_COMPATIBILITY) {
  const map = compatibilityMap || DEFAULT_COMPATIBILITY
  const recipients = map[donorGroup] || []
  return recipients.includes(requiredGroup)
}

export function computeContactDuringPreferredHours(preferredHours, requestTime) {
  return preferredHours === 'Anytime' || preferredHours === requestTime ? 'Yes' : 'No'
}

export function createInitialRankForm(distanceKm = 5.2) {
  return {
    'Blood Group Required': 'O+',
    'Units Required': 2,
    Urgency: 'Urgent',
    'Request Time': 'Evening',
    'Day of Week': 'Monday',
    'Distance to Hospital (km)': distanceKm,
  }
}

export function createInitialSingleForm(distanceKm = 5.2) {
  return {
    ...createInitialRankForm(distanceKm),
    'Donor Blood Group': 'O-',
    'Preferred Travel Radius (km)': 15,
    'Days Since Last Donation': 45,
    'Total Previous Donations': 12,
    'Previous Requests Received': 8,
    'Previous Requests Accepted': 6,
    'Previous Response Rate': 0.75,
    'Average Response Time (min)': 60,
    'Preferred Contact Hours': 'Anytime',
    'Days Since Last Contact': 10,
  }
}

export const RANK_EXAMPLES = [
  {
    name: 'Emergency O- Trauma',
    values: {
      'Blood Group Required': 'O-',
      'Units Required': 4,
      Urgency: 'Emergency',
      'Request Time': 'Morning',
      'Day of Week': 'Friday',
    },
  },
  {
    name: 'Urgent A+ Surgery',
    values: {
      'Blood Group Required': 'A+',
      'Units Required': 2,
      Urgency: 'Urgent',
      'Request Time': 'Afternoon',
      'Day of Week': 'Wednesday',
    },
  },
  {
    name: 'Routine AB+ Scheduled',
    values: {
      'Blood Group Required': 'AB+',
      'Units Required': 1,
      Urgency: 'Routine',
      'Request Time': 'Evening',
      'Day of Week': 'Sunday',
    },
  },
]

export const SINGLE_EXAMPLES = [
  {
    name: 'High-Response Regular Donor',
    values: {
      'Donor Blood Group': 'O-',
      'Preferred Travel Radius (km)': 25,
      'Days Since Last Donation': 120,
      'Total Previous Donations': 14,
      'Previous Requests Received': 10,
      'Previous Requests Accepted': 9,
      'Previous Response Rate': 0.9,
      'Average Response Time (min)': 18,
      'Preferred Contact Hours': 'Anytime',
      'Days Since Last Contact': 14,
      'Blood Group Required': 'O+',
      'Units Required': 2,
      Urgency: 'Emergency',
      'Request Time': 'Morning',
      'Day of Week': 'Monday',
    },
  },
  {
    name: 'Low-Response Distant Donor',
    values: {
      'Donor Blood Group': 'B+',
      'Preferred Travel Radius (km)': 5,
      'Days Since Last Donation': 800,
      'Total Previous Donations': 1,
      'Previous Requests Received': 8,
      'Previous Requests Accepted': 0,
      'Previous Response Rate': 0.0,
      'Average Response Time (min)': '',
      'Preferred Contact Hours': 'Morning',
      'Days Since Last Contact': 180,
      'Blood Group Required': 'AB+',
      'Units Required': 1,
      Urgency: 'Routine',
      'Request Time': 'Evening',
      'Day of Week': 'Saturday',
    },
  },
]

export function getProbabilityTier(pct) {
  if (pct >= 75) {
    return {
      label: 'High',
      badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      bar: 'bg-emerald-500',
      text: 'text-emerald-700',
    }
  }
  if (pct >= 50) {
    return {
      label: 'Moderate-High',
      badge: 'bg-sky-50 text-sky-700 border-sky-200',
      bar: 'bg-sky-500',
      text: 'text-sky-700',
    }
  }
  if (pct >= 30) {
    return {
      label: 'Moderate-Low',
      badge: 'bg-amber-50 text-amber-700 border-amber-200',
      bar: 'bg-amber-500',
      text: 'text-amber-700',
    }
  }
  return {
    label: 'Low',
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
    bar: 'bg-slate-400',
    text: 'text-slate-600',
  }
}
