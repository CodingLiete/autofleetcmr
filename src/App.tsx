import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  AuthProvider,
  DriverVerificationStatus,
  ProtectedRoute,
  useAuth,
} from './features/auth/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { DriverPendingPage } from './features/auth/DriverPendingPage';
import { PublicLayout } from './features/public/PublicLayout';
import { HomePage } from './features/public/HomePage';
import { CatalogPage } from './features/public/CatalogPage';
import { ServicesPage } from './features/public/ServicesPage';
import { ContactPage } from './features/public/ContactPage';
import { VehicleDetailPage, DetailedVehicle } from './features/public/VehicleDetailPage';
import { ClientWorkspace, ClientBooking } from './features/client/ClientWorkspace';
import { DriverWorkspace, DriverMission } from './features/driver/DriverWorkspace';
import { AdminWorkspace } from './features/admin/AdminWorkspace';
import { VehiclePayload } from './features/admin/AdminFleetManager';
import { BookingStatus } from './features/admin/AdminBookingsManager';
import { DriverApplication } from './features/admin/AdminDriversModeration';
import { resolveVehicleImage } from './services/assetRegistry';
import { apiRequest } from './services/apiClient';

const INITIAL_VEHICLES: DetailedVehicle[] = [
  {
    id: 'veh-1',
    slug: 'toyota-corolla-berline',
    name: 'Toyota Corolla Executive',
    category: 'Berline',
    transmission: 'Automatique',
    seats: 5,
    fuel: 'Essence',
    dailyRate: 35000,
    driverDailySupplement: 15000,
    depositAmount: 150000,
    plateNumber: 'CE-412-AA',
    year: 2023,
    mileageKm: 28400,
    imageUrl: resolveVehicleImage('corolla'),
    available: true,
    driverIncludedOption: true,
    features: ['Climatisation bi-zone', 'Apple CarPlay', 'Caméra de recul'],
  },
  {
    id: 'veh-2',
    slug: 'mercedes-classe-c-amg',
    name: 'Mercedes-Benz Classe C AMG',
    category: 'Berline',
    transmission: 'Automatique',
    seats: 5,
    fuel: 'Essence',
    dailyRate: 85000,
    driverDailySupplement: 20000,
    depositAmount: 400000,
    plateNumber: 'CE-890-VIP',
    year: 2024,
    mileageKm: 14200,
    imageUrl: resolveVehicleImage('mercedes'),
    available: true,
    driverIncludedOption: true,
    features: ['Sellerie cuir', 'Protocole VIP', 'Toit panoramique'],
  },
  {
    id: 'veh-3',
    slug: 'toyota-prado-txl',
    name: 'Toyota Land Cruiser Prado TXL',
    category: 'SUV & 4x4',
    transmission: 'Automatique',
    seats: 7,
    fuel: 'Diesel',
    dailyRate: 95000,
    driverDailySupplement: 20000,
    depositAmount: 450000,
    plateNumber: 'LT-301-TX',
    year: 2023,
    mileageKm: 41000,
    imageUrl: resolveVehicleImage('prado'),
    available: true,
    driverIncludedOption: true,
    features: ['Transmission intégrale 4x4', '7 places', 'Réservoir longue autonomie'],
  },
  {
    id: 'veh-4',
    slug: 'ford-ranger-wildtrak',
    name: 'Ford Ranger Wildtrak',
    category: 'Pick-up',
    transmission: 'Automatique',
    seats: 5,
    fuel: 'Diesel',
    dailyRate: 70000,
    driverDailySupplement: 15000,
    depositAmount: 300000,
    plateNumber: 'CE-774-WK',
    year: 2023,
    mileageKm: 36500,
    imageUrl: resolveVehicleImage('ranger'),
    available: true,
    driverIncludedOption: true,
    features: ['Benne sécurisée', 'Mode tout-terrain', 'Attelage'],
  },
  {
    id: 'veh-5',
    slug: 'toyota-coaster-bus',
    name: 'Toyota Coaster 30 Places',
    category: 'Minibus & Bus',
    transmission: 'Manuelle',
    seats: 30,
    fuel: 'Diesel',
    dailyRate: 140000,
    driverDailySupplement: 0,
    depositAmount: 500000,
    plateNumber: 'CE-109-BS',
    year: 2022,
    mileageKm: 64000,
    imageUrl: resolveVehicleImage('coaster'),
    available: true,
    driverIncludedOption: true,
    features: ['Chauffeur inclus', 'Climatisation intégrale', 'Microphone guide'],
  },
];

const AppContent: React.FC = () => {
  const { user } = useAuth();
  const [vehicles, setVehicles] = useState<DetailedVehicle[]>(INITIAL_VEHICLES);
  const [bookings, setBookings] = useState<ClientBooking[]>([]);
  const [missions, setMissions] = useState<DriverMission[]>([]);
  const [driverApplications, setDriverApplications] = useState<DriverApplication[]>([]);

  const refreshBookings = useCallback(async () => {
    if (!user) return;
    try {
      const endpoint = user.role === 'ADMIN' ? '/api/admin/bookings' : '/api/bookings';
      const raw = await apiRequest<ClientBooking[] | { bookings?: ClientBooking[] }>(endpoint);
      const list = Array.isArray(raw) ? raw : raw?.bookings ?? [];
      setBookings(list);
    } catch {
      // Conservation de l'état courant en cas d'erreur réseau transitoire
    }
  }, [user]);

  const refreshMissions = useCallback(async () => {
    if (user?.role !== 'DRIVER') return;
    try {
      const list = await apiRequest<DriverMission[]>('/api/driver/missions');
      if (Array.isArray(list)) {
        setMissions(list);
      }
    } catch {
      // Conservation de l'état courant
    }
  }, [user]);

  useEffect(() => {
    let cancelled = false;

    const syncWorkspaceData = async () => {
      // Chargement éventuel des véhicules personnalisés créés côté serveur
      try {
        const rawVehicles = await apiRequest<
          DetailedVehicle[] | { vehicles?: DetailedVehicle[] }
        >('/api/vehicles');
        const serverVehicles = Array.isArray(rawVehicles)
          ? rawVehicles
          : rawVehicles?.vehicles ?? [];
        if (!cancelled && serverVehicles.length > 0) {
          setVehicles(serverVehicles);
        }
      } catch {
        // Repli sur INITIAL_VEHICLES
      }

      if (!user) {
        if (!cancelled) {
          setBookings([]);
          setMissions([]);
          setDriverApplications([]);
        }
        return;
      }

      if (user.role === 'CLIENT') {
        await refreshBookings();
      } else if (user.role === 'DRIVER') {
        await refreshMissions();
      } else if (user.role === 'ADMIN') {
        await refreshBookings();
        try {
          const rawDrivers = await apiRequest<
            DriverApplication[] | { drivers?: DriverApplication[] }
          >('/api/admin/drivers');
          if (!cancelled) {
            setDriverApplications(
              Array.isArray(rawDrivers) ? rawDrivers : rawDrivers?.drivers ?? []
            );
          }
        } catch {
          // Conservation de l'état courant
        }
      }
    };

    syncWorkspaceData();
    return () => {
      cancelled = true;
    };
  }, [user, refreshBookings, refreshMissions]);

  const handleDriverDecision = async (
    driverId: string,
    status: DriverVerificationStatus,
    note?: string
  ) => {
    await apiRequest(`/api/admin/drivers/${driverId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    });
    setDriverApplications((prev) =>
      prev.map((d) => (d.id === driverId ? { ...d, status } : d))
    );
  };

  const handleCreateVehicle = async (data: VehiclePayload) => {
    const res = await fetch('/api/admin/vehicles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Impossible d’ajouter le véhicule.');
    }
    const created = await res.json();
    setVehicles((prev) => [created, ...prev]);
  };

  const handleUpdateVehicle = async (id: string, patch: Partial<VehiclePayload>) => {
    const res = await fetch(`/api/admin/vehicles/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Impossible de modifier le véhicule.');
    }
    const updated = await res.json();
    setVehicles((prev) => prev.map((v) => (v.id === id ? { ...v, ...updated } : v)));
  };

  const handleDeleteVehicle = async (id: string) => {
    const res = await fetch(`/api/admin/vehicles/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Impossible de supprimer le véhicule.');
    }
    setVehicles((prev) => prev.filter((v) => v.id !== id));
  };

  const handleUpdateBooking = async (
    bookingId: string,
    patch: { status?: BookingStatus; assignedDriverId?: string | null }
  ) => {
    const res = await fetch(`/api/admin/bookings/${bookingId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Impossible de mettre à jour la réservation.');
    }
    const updated = await res.json();
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, ...updated } : b))
    );
  };

  return (
    <BrowserRouter>
      <Routes>
        {/* Espace Public */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage featuredVehicles={vehicles} />} />
          <Route path="/catalogue" element={<CatalogPage vehicles={vehicles} />} />
          <Route
            path="/vehicules/:slug"
            element={
              <VehicleDetailPage
                vehicles={vehicles}
                onBookingCreated={refreshBookings}
              />
            }
          />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/service" element={<Navigate to="/services" replace />} />
          <Route path="/contact" element={<ContactPage />} />
        </Route>

        {/* Authentification Multi-Rôles */}
        <Route path="/connexion" element={<LoginPage />} />
        <Route path="/inscription" element={<RegisterPage />} />

        {/* Sas de validation chauffeur */}
        <Route
          path="/statut-candidature"
          element={
            <ProtectedRoute allowedRoles={['DRIVER']} requireApprovedDriver={false}>
              <DriverPendingPage />
            </ProtectedRoute>
          }
        />

        {/* Espace Client */}
        <Route
          path="/client/*"
          element={
            <ProtectedRoute allowedRoles={['CLIENT']}>
              <ClientWorkspace bookings={bookings} />
            </ProtectedRoute>
          }
        />

        {/* Espace Chauffeur (Strictement réservé aux dossiers APPROVED) */}
        <Route
          path="/chauffeur/*"
          element={
            <ProtectedRoute allowedRoles={['DRIVER']} requireApprovedDriver={true}>
              <DriverWorkspace
                missions={missions}
                onToggleAvailability={async (available) => {
                  await apiRequest('/api/driver/availability', {
                    method: 'PATCH',
                    body: JSON.stringify({ available }),
                  });
                }}
                onUpdateMissionStatus={async (missionId, status) => {
                  await apiRequest(`/api/driver/missions/${missionId}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ status }),
                  });
                  setMissions((prev) =>
                    prev.map((m) => (m.id === missionId ? { ...m, status } : m))
                  );
                }}
              />
            </ProtectedRoute>
          }
        />

        {/* Espace Administration */}
        <Route
          path="/admin/*"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminWorkspace
                vehicles={vehicles}
                bookings={bookings}
                driverApplications={driverApplications}
                onDriverDecision={handleDriverDecision}
                onCreateVehicle={handleCreateVehicle}
                onUpdateVehicle={handleUpdateVehicle}
                onDeleteVehicle={handleDeleteVehicle}
                onUpdateBooking={handleUpdateBooking}
              />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
