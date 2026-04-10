import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Target, Loader2, Check } from 'lucide-react';
import axios from 'axios';

// Fix for default marker icon in Leaflet + React
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

const DefaultIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

interface LocationPickerProps {
  lat: number | null;
  lng: number | null;
  district?: string;
  onChange: (lat: number, lng: number, address?: string) => void;
  className?: string;
  height?: string;
}

// Approximate coordinates for Mumbai Neighborhoods (matching backend)
const DISTRICT_CENTERS: Record<string, [number, number]> = {
  "Andheri": [19.1136, 72.8697],
  "Bandra": [19.0522, 72.8317],
  "Borivali": [19.2307, 72.8567],
  "Chembur": [19.0622, 72.8974],
  "Colaba": [18.9067, 72.8147],
  "Dadar": [19.0178, 72.8478],
  "Ghatkopar": [19.0860, 72.9090],
  "Goregaon": [19.1550, 72.8490],
  "Juhu": [19.1075, 72.8263],
  "Kandivali": [19.2045, 72.8376],
  "Kurla": [19.0722, 72.8845],
  "Lower Parel": [18.9953, 72.8300],
  "Malad": [19.1828, 72.8500],
  "Mulund": [19.1726, 72.9565],
  "Powai": [19.1176, 72.9060],
  "Santa Cruz": [19.0833, 72.8333],
  "Sion": [19.0375, 72.8633],
  "Vicaroli": [19.1090, 72.9270],
  "Vikhroli": [19.1090, 72.9270],
  "Vile Parle": [19.1000, 72.8400],
  "Worli": [19.0160, 72.8170]
};

const DEFAULT_MUMBAI: [number, number] = [19.0760, 72.8777];

// ── Internal Component to handle Map synchronization ────────────────────────
const MapUpdater: React.FC<{ center: [number, number] }> = ({ center }) => {
  const map = useMap();
  useEffect(() => {
    map.setView(center, 15);
  }, [center, map]);
  return null;
};

const LocationPicker: React.FC<LocationPickerProps> = ({ 
  lat, 
  lng, 
  district, 
  onChange, 
  className = "", 
  height = "280px" 
}) => {
  const [isLocating, setIsLocating] = useState(false);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const markerRef = useRef<L.Marker>(null);

  // Initial center based on district or current lat/lng
  const center = useMemo(() => {
    if (lat && lng) return [lat, lng] as [number, number];
    if (district && DISTRICT_CENTERS[district]) return DISTRICT_CENTERS[district];
    return DEFAULT_MUMBAI;
  }, [lat, lng, district]);

  // Handle Reverse Geocoding (Coords -> Address Name)
  const performReverseGeocode = useCallback(async (newLat: number, newLng: number) => {
    setIsReverseGeocoding(true);
    try {
      const resp = await axios.get(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${newLat}&lon=${newLng}&zoom=18&addressdetails=1`);
      if (resp.data && resp.data.display_name) {
        // We pass the display name back to the form
        onChange(newLat, newLng, resp.data.display_name);
      } else {
        onChange(newLat, newLng);
      }
    } catch (err) {
      console.error('Reverse geocode failed', err);
      onChange(newLat, newLng);
    } finally {
      setIsReverseGeocoding(false);
    }
  }, [onChange]);

  // Handle Marker Drag
  const eventHandlers = useMemo(() => ({
    dragend() {
      const marker = markerRef.current;
      if (marker != null) {
        const { lat: newLat, lng: newLng } = marker.getLatLng();
        performReverseGeocode(newLat, newLng);
      }
    },
  }), [performReverseGeocode]);

  // Geolocate User
  const handleLocateMe = () => {
    setIsLocating(true);
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser");
      setIsLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        performReverseGeocode(latitude, longitude);
        setIsLocating(false);
      },
      (err) => {
        console.error(err);
        alert("Failed to get your current location. Please ensure location permissions are enabled.");
        setIsLocating(false);
      },
      { enableHighAccuracy: true }
    );
  };

  return (
    <div className={`relative rounded-2xl overflow-hidden border-2 border-slate-100 group shadow-lg flex flex-col ${className}`}>
      <div 
        style={{ height }}
        className="w-full relative z-0"
      >
        <MapContainer 
          center={center} 
          zoom={15} 
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapUpdater center={center} />
          <Marker 
            draggable={true}
            position={lat && lng ? [lat, lng] : center}
            eventHandlers={eventHandlers}
            ref={markerRef}
            opacity={lat ? 1 : 0.6}
          />
        </MapContainer>

        {/* Dynamic Overlay for uncaptured state */}
        {!lat && !isLocating ? (
           <div className="absolute inset-0 z-[1000] flex items-center justify-center bg-black/5 backdrop-blur-[1px]">
             <button
               type="button"
               onClick={handleLocateMe}
               className="group flex flex-col items-center gap-3 px-8 py-6 bg-neo-yellow border-4 border-black text-black shadow-[8px_8px_0_0_#000] hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all active:scale-95"
             >
               <Target size={32} className="group-hover:rotate-12 transition-transform" />
               <span className="font-black text-lg uppercase tracking-tight">LINK PRECISION GPS</span>
               <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">Followed by manual pin correction</span>
             </button>
           </div>
        ) : isLocating ? (
          <div className="absolute inset-0 z-[1000] flex items-center justify-center bg-white/70 backdrop-blur-sm">
             <div className="flex flex-col items-center gap-4">
               <Loader2 size={48} className="text-turf-600 animate-spin" />
               <span className="font-black text-xs uppercase tracking-widest text-slate-500">Detecting Satellites...</span>
             </div>
          </div>
        ) : null}

        {/* Status Tag */}
        <div className="absolute bottom-4 left-4 z-[1000]">
          <div className={`px-3 py-1.5 backdrop-blur-md rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center gap-2 border shadow-sm ${lat ? 'bg-emerald-500/90 text-white border-white/20' : 'bg-black/60 text-white border-white/10'}`}>
            {lat ? <Check size={12} /> : <MapPin size={12} className="text-turf-400" />}
            {isReverseGeocoding ? 'Syncing...' : (lat ? 'Precision Verified' : 'Waiting for GPS')}
          </div>
        </div>

        {/* Side Controls */}
        <div className="absolute top-4 right-4 z-[1000] flex flex-col gap-2">
          {lat && (
             <button
               type="button"
               onClick={handleLocateMe}
               className="p-3 bg-white hover:bg-slate-50 text-turf-600 rounded-xl shadow-xl border-2 border-slate-100 transition-all flex items-center justify-center group/btn"
               title="Relocate via GPS"
             >
               {isLocating ? <Loader2 size={18} className="animate-spin" /> : <Target size={18} className="group-hover/btn:rotate-45 transition-transform" />}
             </button>
          )}
        </div>
      </div>

      <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-violet-100 flex items-center justify-center shrink-0">
          <MapPin size={16} className="text-violet-600" />
        </div>
        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tight leading-normal">
          {lat ? "Linked! Drag the pin if it needs tiny adjustments to hit your exact door." : "Tap the yellow button or drag the pin to start."}
        </p>
      </div>
    </div>
  );
};

export default LocationPicker;
