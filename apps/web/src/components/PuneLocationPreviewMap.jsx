import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import { PUNE_CENTER, PUNE_BOUNDS } from "@nagar/contracts/pune";
import { markerIcon } from "../utils/leafletMarker";

const PuneLocationPreviewMap = ({ location }) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const geofenceRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      zoomControl: true,
      attributionControl: true,
    }).setView(PUNE_CENTER, 12);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    geofenceRef.current = L.rectangle(PUNE_BOUNDS, {
      color: "#0E7490",
      weight: 1,
      fillOpacity: 0.04,
      dashArray: "5,4",
    }).addTo(map);

    markerRef.current = L.marker(PUNE_CENTER, { icon: markerIcon }).addTo(map).bindPopup("Select your exact Pune location");
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current || !location?.lat || !location?.lng) return;

    const latLng = [Number(location.lat), Number(location.lng)];
    markerRef.current.setLatLng(latLng);
    markerRef.current.bindPopup(location.name || "Detected location");
    mapRef.current.setView(latLng, 15, { animate: true });
  }, [location]);

  return (
    <div className="frost-panel p-3 mt-3">
      <p className="text-sm text-slate-600 mb-2">Detected Pune location preview</p>
      <div ref={containerRef} style={{ height: 240, width: "100%", borderRadius: 12, overflow: "hidden" }} />
    </div>
  );
};

export default PuneLocationPreviewMap;
