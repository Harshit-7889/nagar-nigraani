import axios from "axios";

import { isWithinPune } from "@nagar/contracts/pune";

function formatAddressFromNominatim(data) {
  const addr = data?.address || {};
  const locality = addr.suburb || addr.neighbourhood || addr.city_district || addr.city || "Pune";
  const road = addr.road || addr.amenity || addr.building || "";
  return road ? `${road}, ${locality}, Pune` : `${locality}, Pune`;
}

export const identifyLocation = async () => {
  try {
    const position = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      });
    });

    const lat = Number(position.coords.latitude);
    const lng = Number(position.coords.longitude);

    if (!isWithinPune(lat, lng)) {
      throw new Error("Location outside Pune is currently not supported.");
    }

    let locationName = "Pune";
    try {
      const nominatim = await axios.get(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`, { timeout: 3000 }
      );
      locationName = formatAddressFromNominatim(nominatim.data);
    } catch (_error) {
      locationName = "Pune";
    }

    return {
      name: locationName,
      lat,
      lng,
      city: "Pune",
      accuracy: position.coords.accuracy || null,
    };
  } catch (err) {
    throw new Error(err.message);
  }
};
