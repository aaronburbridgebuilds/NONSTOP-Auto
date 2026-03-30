export const VERTICALS = {
  HVAC: { name: 'HVAC', icon: 'thermometer', color: '#ef4444' },
  ROOFING: { name: 'Roofing', icon: 'home', color: '#f97316' },
  SOLAR: { name: 'Solar', icon: 'sun', color: '#eab308' },
  PLUMBING: { name: 'Plumbing', icon: 'droplets', color: '#3b82f6' },
  ELECTRICAL: { name: 'Electrical', icon: 'zap', color: '#8b5cf6' },
  FENCING: { name: 'Fencing', icon: 'fence', color: '#84cc16' },
  GARAGE: { name: 'Garage Doors', icon: 'warehouse', color: '#6b7280' },
  RESTORATION: { name: 'Restoration', icon: 'hammer', color: '#d97706' },
} as const;

export type Vertical = keyof typeof VERTICALS;

export const DEFAULT_PIPELINE_STAGES = [
  { name: 'New Lead', order: 0, color: '#6366f1' },
  { name: 'Contacted', order: 1, color: '#3b82f6' },
  { name: 'Qualified', order: 2, color: '#0ea5e9' },
  { name: 'Appointment Set', order: 3, color: '#14b8a6' },
  { name: 'Proposal Sent', order: 4, color: '#eab308' },
  { name: 'Won', order: 5, color: '#22c55e' },
  { name: 'Lost', order: 6, color: '#ef4444' },
];

export const LEAD_SOURCES = [
  'website',
  'google_ads',
  'facebook_ads',
  'referral',
  'phone_call',
  'walk_in',
  'home_advisor',
  'angi',
  'thumbtack',
  'yelp',
  'other',
] as const;

export const APPOINTMENT_DURATIONS = [
  { label: '30 minutes', value: 30 },
  { label: '1 hour', value: 60 },
  { label: '1.5 hours', value: 90 },
  { label: '2 hours', value: 120 },
  { label: '3 hours', value: 180 },
  { label: '4 hours', value: 240 },
];

export const SMS_MAX_LENGTH = 1600;
export const DEFAULT_PAGE_SIZE = 25;
