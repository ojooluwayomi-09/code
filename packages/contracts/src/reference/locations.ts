/** Nigeria's 36 states + FCT. `enabled` is controlled at runtime by the `cities.<code>` flag. */
export const STATES = [
  { code: 'AB', name: 'Abia' }, { code: 'AD', name: 'Adamawa' }, { code: 'AK', name: 'Akwa Ibom' },
  { code: 'AN', name: 'Anambra' }, { code: 'BA', name: 'Bauchi' }, { code: 'BY', name: 'Bayelsa' },
  { code: 'BE', name: 'Benue' }, { code: 'BO', name: 'Borno' }, { code: 'CR', name: 'Cross River' },
  { code: 'DE', name: 'Delta' }, { code: 'EB', name: 'Ebonyi' }, { code: 'ED', name: 'Edo' },
  { code: 'EK', name: 'Ekiti' }, { code: 'EN', name: 'Enugu' }, { code: 'FC', name: 'FCT – Abuja' },
  { code: 'GO', name: 'Gombe' }, { code: 'IM', name: 'Imo' }, { code: 'JI', name: 'Jigawa' },
  { code: 'KD', name: 'Kaduna' }, { code: 'KN', name: 'Kano' }, { code: 'KT', name: 'Katsina' },
  { code: 'KE', name: 'Kebbi' }, { code: 'KO', name: 'Kogi' }, { code: 'KW', name: 'Kwara' },
  { code: 'LA', name: 'Lagos' }, { code: 'NA', name: 'Nasarawa' }, { code: 'NI', name: 'Niger' },
  { code: 'OG', name: 'Ogun' }, { code: 'ON', name: 'Ondo' }, { code: 'OS', name: 'Osun' },
  { code: 'OY', name: 'Oyo' }, { code: 'PL', name: 'Plateau' }, { code: 'RI', name: 'Rivers' },
  { code: 'SO', name: 'Sokoto' }, { code: 'TA', name: 'Taraba' }, { code: 'YO', name: 'Yobe' },
  { code: 'ZA', name: 'Zamfara' },
] as const;
export type StateCode = (typeof STATES)[number]['code'];

/** Launch state. LGAs for other states are added when their city flag is switched on. */
export const LAUNCH_STATE: StateCode = 'LA';

export const LGAS: Partial<Record<StateCode, readonly string[]>> = {
  LA: [
    'Agege', 'Ajeromi-Ifelodun', 'Alimosho', 'Amuwo-Odofin', 'Apapa', 'Badagry', 'Epe',
    'Eti-Osa', 'Ibeju-Lekki', 'Ifako-Ijaiye', 'Ikeja', 'Ikorodu', 'Kosofe', 'Lagos Island',
    'Lagos Mainland', 'Mushin', 'Ojo', 'Oshodi-Isolo', 'Shomolu', 'Surulere',
  ],
};

/** A point on the map, in decimal degrees. */
export interface GeoPoint {
  lat: number;
  lng: number;
}

/**
 * Approximate centre of each LGA, used for matching distance (decision 11: we measure LGA centre
 * to LGA centre, so a teacher's home is never pinpointed). Accurate to roughly a kilometre or two,
 * which is all the "about 4 km away" wording needs. Add a state's LGAs here when it launches.
 */
export const LGA_CENTRES: Partial<Record<StateCode, Readonly<Record<string, GeoPoint>>>> = {
  LA: {
    'Agege': { lat: 6.618, lng: 3.321 },
    'Ajeromi-Ifelodun': { lat: 6.455, lng: 3.334 },
    'Alimosho': { lat: 6.61, lng: 3.296 },
    'Amuwo-Odofin': { lat: 6.464, lng: 3.287 },
    'Apapa': { lat: 6.449, lng: 3.359 },
    'Badagry': { lat: 6.432, lng: 2.888 },
    'Epe': { lat: 6.584, lng: 3.983 },
    'Eti-Osa': { lat: 6.459, lng: 3.602 },
    'Ibeju-Lekki': { lat: 6.47, lng: 3.89 },
    'Ifako-Ijaiye': { lat: 6.663, lng: 3.32 },
    'Ikeja': { lat: 6.602, lng: 3.352 },
    'Ikorodu': { lat: 6.619, lng: 3.511 },
    'Kosofe': { lat: 6.594, lng: 3.388 },
    'Lagos Island': { lat: 6.455, lng: 3.395 },
    'Lagos Mainland': { lat: 6.492, lng: 3.377 },
    'Mushin': { lat: 6.533, lng: 3.35 },
    'Ojo': { lat: 6.458, lng: 3.16 },
    'Oshodi-Isolo': { lat: 6.536, lng: 3.309 },
    'Shomolu': { lat: 6.539, lng: 3.384 },
    'Surulere': { lat: 6.5, lng: 3.35 },
  },
};

export const lgaCentre = (stateCode: string, lga: string): GeoPoint | null =>
  LGA_CENTRES[stateCode as StateCode]?.[lga] ?? null;
