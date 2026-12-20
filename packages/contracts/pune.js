export const PUNE_CENTER = [18.5204, 73.8567];
export const PUNE_BOUNDS = [
  [18.36, 73.68],
  [18.68, 74.02],
];

export function isWithinPune(lat, lng) {
  const [[minLat, minLng], [maxLat, maxLng]] = PUNE_BOUNDS;
  return lat >= minLat && lat <= maxLat && lng >= minLng && lng <= maxLng;
}
