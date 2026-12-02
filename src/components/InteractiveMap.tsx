import React, { useState } from 'react';
import { Booking, Vehicle } from '../types/fleet';

interface LiveApproachMapProps {
  booking: Booking;
  vehicle: Vehicle;
  driverName: string;
}

export const LiveApproachMap: React.FC<LiveApproachMapProps> = ({
  booking,
  vehicle,
  driverName,
}) => {
  const progress = Math.min(100, Math.max(0, booking.driverApproachProgressPct || 0));
  const carX = Math.round(70 + (260 * progress) / 100);
  const carY = Math.round(155 - (100 * progress) / 100);
  const remainingMinutes = Math.max(1, Math.round(30 * (1 - progress / 100)));

  return (
    <div className="relative rounded-2xl border border-zinc-800 bg-[#0c0c0e] text-white overflow-hidden shadow-2xl shadow-black/60">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#141418] border-b border-zinc-800 text-xs">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#F2B705] animate-pulse" />
          <span className="font-bold text-white uppercase tracking-wider">Live Map Approche Chauffeur</span>
          <span className="text-zinc-600">·</span>
          <span className="font-mono text-[#F2B705] font-bold">{vehicle.gpsTrackerId}</span>
        </div>
        <div className="font-mono text-xs text-[#F2B705] font-bold bg-[#F2B705]/10 px-2.5 py-1 rounded-md border border-[#F2B705]/30">
          {booking.status === 'IN_PROGRESS'
            ? 'Course en cours (Validée PIN/QR)'
            : booking.status === 'DRIVER_EN_ROUTE'
            ? `ETA : ~${remainingMinutes} min (${progress}%)`
            : 'Standby départ (-30 min)'}
        </div>
      </div>

      <svg viewBox="0 0 420 210" className="w-full h-52 block bg-[#09090b]">
        <defs>
          <linearGradient id="routeGlow" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#CC4400" />
            <stop offset="50%" stopColor="#F2B705" />
            <stop offset="100%" stopColor="#FFA040" />
          </linearGradient>
          <radialGradient id="radarPulse" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255, 95, 0, 0.55)" />
            <stop offset="100%" stopColor="rgba(255, 95, 0, 0)" />
          </radialGradient>
        </defs>

        <g stroke="rgba(255, 255, 255, 0.05)" strokeWidth="1">
          <line x1="0" y1="35" x2="420" y2="35" />
          <line x1="0" y1="70" x2="420" y2="70" />
          <line x1="0" y1="105" x2="420" y2="105" />
          <line x1="0" y1="140" x2="420" y2="140" />
          <line x1="0" y1="175" x2="420" y2="175" />
          <line x1="60" y1="0" x2="60" y2="210" />
          <line x1="130" y1="0" x2="130" y2="210" />
          <line x1="200" y1="0" x2="200" y2="210" />
          <line x1="270" y1="0" x2="270" y2="210" />
          <line x1="340" y1="0" x2="340" y2="210" />
        </g>

        <path
          d="M 20 120 Q 150 95 240 135 T 400 90"
          fill="none"
          stroke="rgba(255, 255, 255, 0.08)"
          strokeWidth="2"
        />
        <path
          d="M 110 10 L 165 200 M 265 10 L 220 200"
          fill="none"
          stroke="rgba(255, 255, 255, 0.06)"
          strokeWidth="1.5"
        />

        <path
          d="M 0 185 Q 140 165 250 195 T 420 175 L 420 210 L 0 210 Z"
          fill="rgba(255, 95, 0, 0.05)"
        />

        <ellipse
          cx="210"
          cy="105"
          rx="188"
          ry="84"
          fill="rgba(255, 95, 0, 0.02)"
          stroke="rgba(255, 95, 0, 0.35)"
          strokeDasharray="6 4"
          strokeWidth="1.5"
        />
        <text x="28" y="24" fill="#A1A1AA" fontSize="9" fontFamily="monospace">
          GEOFENCE : {booking.travelZone === 'CITY' ? 'PÉRIMÈTRE URBAIN ACTIF' : 'CORRIDOR HORS-VILLE AUTORISÉ'}
        </text>

        <line
          x1="70"
          y1="155"
          x2="330"
          y2="55"
          stroke="rgba(255, 255, 255, 0.15)"
          strokeWidth="6"
          strokeLinecap="round"
        />

        <line
          x1="70"
          y1="155"
          x2={carX}
          y2={carY}
          stroke="url(#routeGlow)"
          strokeWidth="6"
          strokeLinecap="round"
        />

        <circle cx="70" cy="155" r="7" fill="#0c0c0e" stroke="#71717A" strokeWidth="2.5" />
        <text x="24" y="176" fill="#A1A1AA" fontSize="10" fontWeight="600">
          Hub Central Bonanjo
        </text>

        <circle cx="330" cy="55" r="14" fill="rgba(255, 95, 0, 0.2)" />
        <circle cx="330" cy="55" r="7" fill="#F2B705" stroke="#FFFFFF" strokeWidth="2.5" />
        <text x="218" y="36" fill="#FFFFFF" fontSize="10" fontWeight="700">
          {booking.pickupMode === 'AGENCY' ? 'Retrait Agence' : 'Pickup Client GPS'}
        </text>

        <g transform={`translate(${carX}, ${carY})`}>
          <circle r="22" fill="url(#radarPulse)" />
          <circle r="7.5" fill="#F2B705" stroke="#FFFFFF" strokeWidth="2.5" />
          <rect
            x="-60"
            y="-32"
            width="120"
            height="21"
            rx="6"
            fill="#121214"
            stroke="#F2B705"
            strokeWidth="1.5"
          />
          <text
            x="0"
            y="-18"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9.5"
            fontWeight="800"
            fontFamily="monospace"
          >
            {vehicle.registration} · {vehicle.currentGps.speedKmh || 42}km/h
          </text>
        </g>
      </svg>

      <div className="px-4 py-3 bg-[#141418] border-t border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-300">
        <span>
          Chauffeur : <strong className="text-white">{driverName}</strong>
        </span>
        <span className="truncate max-w-xs">
          Point de rencontre : <strong className="text-[#F2B705]">{booking.pickupAddress}</strong>
        </span>
      </div>
    </div>
  );
};

interface AgencyPoint {
  id: string;
  name: string;
  district: string;
  hours: string;
  fleetCount: number;
  x: number;
  y: number;
  lat: number;
  lng: number;
}

const AGENCIES: AgencyPoint[] = [
  {
    id: 'bastos',
    name: 'Siège AutoFleet Bastos',
    district: 'Rue 1.795, Quartier Bastos, Yaoundé',
    hours: '07h30 – 20h00 · Astreinte 24h/24',
    fleetCount: 18,
    x: 220,
    y: 95,
    lat: 3.8936,
    lng: 11.5126,
  },
  {
    id: 'nsimalen',
    name: 'Comptoir Aéroport Nsimalen',
    district: 'Terminal Arrivées Internationales, Yaoundé',
    hours: '06h00 – 23h30 · Accueil VIP vols',
    fleetCount: 9,
    x: 285,
    y: 175,
    lat: 3.7226,
    lng: 11.5533,
  },
  {
    id: 'bonanjo',
    name: 'Hub Régional Douala Bonanjo',
    district: 'Boulevard de la Liberté, Douala',
    hours: '07h30 – 19h30 · Livraison port & hôtel',
    fleetCount: 14,
    x: 95,
    y: 135,
    lat: 4.0483,
    lng: 9.7043,
  },
];

export const InteractiveMap: React.FC = () => {
  const [selectedId, setSelectedId] = useState<string>('bastos');
  const [zoom, setZoom] = useState<number>(1);

  const selected = AGENCIES.find((a) => a.id === selectedId) ?? AGENCIES[0];

  return (
    <div className="bg-white border border-[#E4E4E7] rounded-[8px] overflow-hidden">
      <div className="px-5 py-3.5 border-b border-[#E4E4E7] flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
            Carte interactive · Réseau Cameroun
          </span>
          <h2 className="text-sm font-semibold text-[#09090B]">
            Points de retrait et hubs d&apos;exploitation
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {AGENCIES.map((agency) => (
            <button
              key={agency.id}
              type="button"
              onClick={() => setSelectedId(agency.id)}
              className={`px-3 py-1.5 text-xs rounded-[6px] border transition-colors ${
                agency.id === selected.id
                  ? 'bg-[#09090B] text-white border-[#09090B] font-medium'
                  : 'bg-[#FAFAFA] text-[#52525B] border-[#E4E4E7] hover:text-[#09090B]'
              }`}
            >
              {agency.id === 'bastos'
                ? 'Yaoundé Bastos'
                : agency.id === 'nsimalen'
                ? 'Aéroport Nsimalen'
                : 'Douala Bonanjo'}
            </button>
          ))}
        </div>
      </div>

      <div className="relative bg-[#F4F4F5]">
        <svg viewBox="0 0 420 220" className="w-full h-64 block">
          <g
            transform={`translate(${210 * (1 - zoom)}, ${110 * (1 - zoom)}) scale(${zoom})`}
          >
            {/* Grille cartographique */}
            <g stroke="#E4E4E7" strokeWidth="1">
              <line x1="0" y1="44" x2="420" y2="44" />
              <line x1="0" y1="88" x2="420" y2="88" />
              <line x1="0" y1="132" x2="420" y2="132" />
              <line x1="0" y1="176" x2="420" y2="176" />
              <line x1="84" y1="0" x2="84" y2="220" />
              <line x1="168" y1="0" x2="168" y2="220" />
              <line x1="252" y1="0" x2="252" y2="220" />
              <line x1="336" y1="0" x2="336" y2="220" />
            </g>

            {/* Axe routier N3 Douala - Yaoundé & rocade Nsimalen */}
            <path
              d="M 95 135 Q 155 110 220 95 L 285 175"
              fill="none"
              stroke="#0F4C81"
              strokeWidth="2.5"
              strokeDasharray="5 4"
              opacity="0.55"
            />

            {AGENCIES.map((agency) => {
              const isSelected = agency.id === selected.id;
              return (
                <g
                  key={agency.id}
                  transform={`translate(${agency.x}, ${agency.y})`}
                  onClick={() => setSelectedId(agency.id)}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <circle r="18" fill="#0F4C81" opacity="0.16" />
                  )}
                  <circle
                    r={isSelected ? 8 : 6}
                    fill={isSelected ? '#0F4C81' : '#FFFFFF'}
                    stroke="#09090B"
                    strokeWidth="2"
                  />
                  <text
                    x="0"
                    y="-12"
                    textAnchor="middle"
                    fill="#09090B"
                    fontSize="10"
                    fontWeight={isSelected ? '700' : '500'}
                  >
                    {agency.name}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Contrôles de zoom */}
        <div className="absolute top-3 right-3 flex flex-col bg-white border border-[#E4E4E7] rounded-[6px] overflow-hidden shadow-sm">
          <button
            type="button"
            aria-label="Zoomer"
            onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.25).toFixed(2)))}
            className="w-8 h-8 text-sm font-medium text-[#09090B] hover:bg-[#FAFAFA] border-b border-[#E4E4E7]"
          >
            +
          </button>
          <button
            type="button"
            aria-label="Dézoomer"
            onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
            className="w-8 h-8 text-sm font-medium text-[#09090B] hover:bg-[#FAFAFA]"
          >
            −
          </button>
        </div>
      </div>

      <div className="px-5 py-4 border-t border-[#E4E4E7] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div>
          <p className="font-semibold text-[#09090B]">{selected.name}</p>
          <p className="text-[#52525B] mt-0.5">
            {selected.district} · {selected.hours}
          </p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <span className="px-2.5 py-1 rounded bg-[#FAFAFA] border border-[#E4E4E7] font-medium text-[#09090B] tabular-nums">
            {selected.fleetCount} véhicules sur site
          </span>
          <a
            href={`https://www.openstreetmap.org/?mlat=${selected.lat}&mlon=${selected.lng}#map=15/${selected.lat}/${selected.lng}`}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-[#0F4C81] underline hover:opacity-80"
          >
            Ouvrir GPS →
          </a>
        </div>
      </div>
    </div>
  );
};
