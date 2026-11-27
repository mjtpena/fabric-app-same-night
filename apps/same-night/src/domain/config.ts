export const SLOT_STEP_MIN = 15;
export const SEARCH_HALF_WINDOW_HOURS = 12;
export const REPEAT_OFFSET_HOURS = 8;
export const LEAD_BUSINESS_DAYS = 3;
export const DEFAULT_WINDOW_START_MIN = 17 * 60; // 17:00 local
export const DEFAULT_WINDOW_END_MIN = 22 * 60; // 22:00 local
export const DEFAULT_DURATION_MIN = 120;

export interface GeoCoord {
  lat: number;
  lon: number;
}

export const CITY_COORDS: Record<string, GeoCoord> = {
  Sydney: { lat: -33.8688, lon: 151.2093 },
  Singapore: { lat: 1.3521, lon: 103.8198 },
  Bengaluru: { lat: 12.9716, lon: 77.5946 },
  London: { lat: 51.5074, lon: -0.1278 },
  Toronto: { lat: 43.6532, lon: -79.3832 },
  Tokyo: { lat: 35.6762, lon: 139.6503 },
  'New York': { lat: 40.7128, lon: -74.006 },
  'San Francisco': { lat: 37.7749, lon: -122.4194 },
  Dublin: { lat: 53.3498, lon: -6.2603 },
};

export interface HandoverItem {
  id: string;
  label: string;
  timing: string;
  detail: string;
}

export const HANDOVER_CHECKLIST: HandoverItem[] = [
  { id: 'av', label: 'Speakers & room audio', timing: 'T−30 min', detail: 'Test wireless mic, main speakers, and echo cancellation on the shared bridge.' },
  { id: 'music', label: 'Arrival playlist', timing: 'T−15 min', detail: 'Queue warm instrumental playlist at −18 dB before remote guests join.' },
  { id: 'welcome', label: 'Global toast & welcome', timing: 'T+00 min', detail: 'Host opens local room and waves on the live global mosaic.' },
  { id: 'raffle', label: 'Raffle draw & voucher codes', timing: 'T+45 min', detail: 'Draw local & remote winners; post digital voucher codes in chat.' },
  { id: 'handover', label: 'Baton pass to next zone', timing: 'T+90 min', detail: 'Hand live spotlight to the next evening hub and log any missed parcels.' },
];

export const CEREMONY_SEGMENTS = [
  { offsetMin: -15, title: 'Doors & audio check', note: 'Local host opens room and tests bridge feed.' },
  { offsetMin: 0, title: 'Global toast', note: 'Synchronised welcome across all lit hubs.' },
  { offsetMin: 20, title: 'Year-in-moments reel', note: 'Short team highlights with live captions.' },
  { offsetMin: 45, title: 'Quiz & raffle draw', note: 'Shared trivia round; remote guests eligible for all prizes.' },
  { offsetMin: 80, title: 'Local social & food', note: 'Deliveries arrive; regional breakouts open.' },
  { offsetMin: 110, title: 'Closing toast & handover', note: 'Pass baton to repeat session if scheduled.' },
];
