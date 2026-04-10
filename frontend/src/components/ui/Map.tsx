import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';

// Fix for default Leaflet icon issues in React/Vite
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

const UserIcon = L.icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

interface MapProps {
    center: [number, number];
    zoom?: number;
    userLocation?: [number, number];
    markers?: Array<{
        position: [number, number];
        label?: string;
    }>;
    className?: string;
}

// Component to handle dynamic center updates
const ChangeView = ({ center, zoom }: { center: [number, number], zoom: number }) => {
    const map = useMap();
    useEffect(() => {
        map.setView(center, zoom);
    }, [center, zoom, map]);
    return null;
};

const Map: React.FC<MapProps> = ({ center, zoom = 13, markers = [], userLocation, className = "h-full w-full" }) => {
    return (
        <div className={`${className} neo-border neo-shadow overflow-hidden relative z-0`}>
            <MapContainer 
                center={center} 
                zoom={zoom} 
                scrollWheelZoom={false}
                style={{ height: '100%', width: '100%' }}
            >
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                
                <ChangeView center={center} zoom={zoom} />

                {userLocation && (
                    <Marker position={userLocation} icon={UserIcon}>
                        <Popup>
                            <span className="font-bold text-red-500">Your Location</span>
                        </Popup>
                    </Marker>
                )}

                {markers.map((marker, idx) => (
                    <Marker key={idx} position={marker.position}>
                        {marker.label && (
                            <Popup>
                                <span className="font-bold">{marker.label}</span>
                            </Popup>
                        )}
                    </Marker>
                ))}
            </MapContainer>
        </div>
    );
};

export default Map;
