import { PUNE_CENTER } from "@nagar/contracts/pune";

export function getZoneByCoordinates(lng, lat) {
  const [centerLat, centerLng] = PUNE_CENTER;
  if (lat >= centerLat && lng >= centerLng) return "North-East";
  if (lat >= centerLat && lng < centerLng) return "North-West";
  if (lat < centerLat && lng >= centerLng) return "South-East";
  return "South-West";
}
