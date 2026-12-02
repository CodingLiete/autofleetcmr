import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, DriverVerificationStatus } from '../auth/AuthContext';
import { Button } from '../../design-system/primitives';
import { AdminDriversModeration, DriverApplication } from './AdminDriversModeration';
import { AdminFleetManager, VehiclePayload } from './AdminFleetManager';
import { AdminBookingsManager, BookingStatus } from './AdminBookingsManager';
import { DetailedVehicle } from '../public/VehicleDetailPage';
import { ClientBooking } from '../client/ClientWorkspace';

type AdminSection = 'overview' | 'fleet' | 'drivers' | 'bookings';

interface AdminWorkspaceProps {
  vehicles: DetailedVehicle[];
  bookings: ClientBooking[];
  driverApplications: DriverApplication[];
  onCreateVehicle: (data: VehiclePayload) => Promise<void>;
  onUpdateVehicle: (id: string, data: Partial<VehiclePayload>) => Promise<void>;
  onDeleteVehicle: (id: string) => Promise<void>;
  onDriverDecision: (
    driverId: string,
    status: DriverVerificationStatus,
    note?: string
  ) => Promise<void>;
  onUpdateBooking: (
    bookingId: string,
    patch: { status?: BookingStatus; assignedDriverId?: string | null }
  ) => Promise<void>;
}

export const AdminWorkspace: React.FC<AdminWorkspaceProps> = ({
  vehicles,
  bookings,
  driverApplications,
  onCreateVehicle,
  onUpdateVehicle,
  onDeleteVehicle,
  onDriverDecision,
  onUpdateBooking,
}) => {
  const { user, logout } = useAuth();
  const [section, setSection] = useState<AdminSection>('overview');

  const pendingDriversCount = driverApplications.filter((d) => d.status === 'PENDING').length;
  const approvedDrivers = driverApplications.filter((d) => d.status === 'APPROVED');
  const availableVehiclesCount = vehicles.filter((v) => v.available).length;
  const confirmedRevenue = bookings
    .filter((b) => b.status !== 'CANCELLED')
    .reduce((sum, b) => sum + b.totalPrice, 0);

  const navItems: { id: AdminSection; label: string; count?: number }[] = [
    { id: 'overview', label: 'Vue d’ensemble' },
    { id: 'fleet', label: 'Flotte véhicules', count: vehicles.length },
    { id: 'drivers', label: 'Chauffeurs & KYC', count: pendingDriversCount || undefined },
    { id: 'bookings', label: 'Réservations', count: bookings.length },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FAFAFA]">
      {/* Barre latérale fixe */}
      <aside className="w-full lg:w-60 bg-white border-b lg:border-b-0 lg:border-r border-[#E4E4E7] flex flex-col justify-between shrink-0">
        <div className="p-5">
          <div className="flex items-center justify-between lg:block">
            <Link
              to="/"
              className="text-sm font-bold tracking-[-0.03em] text-[#09090B] uppercase"
            >
              AutoFleet <span className="text-[#71717A] font-normal">/ Admin</span>
            </Link>
          </div>

          <nav className="mt-6 flex lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`px-3 py-2 rounded-[6px] text-[13px] font-medium flex items-center justify-between gap-3 transition-colors whitespace-nowrap cursor-pointer ${
                  section === item.id
                    ? 'bg-[#09090B] text-white'
                    : 'text-[#52525B] hover:text-[#09090B] hover:bg-[#F4F4F5]'
                }`}
              >
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span
                    className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-[4px] ${
                      section === item.id
                        ? 'bg-white/15 text-white'
                        : 'bg-[#F4F4F5] text-[#52525B]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="p-5 border-t border-[#E4E4E7] hidden lg:flex flex-col gap-3">
          <div className="text-xs">
            <div className="font-medium text-[#09090B]">
              {user?.firstName} {user?.lastName}
            </div>
            <div className="text-[#71717A] truncate">{user?.email}</div>
          </div>
          <Button variant="secondary" size="sm" onClick={logout} className="w-full">
            Déconnexion
          </Button>
        </div>
      </aside>

      {/* Contenu principal */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 space-y-8">
        {/* Bandeau de métriques sobre sans cartes empilées */}
        <section className="bg-white border border-[#E4E4E7] rounded-[8px] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E4E4E7]">
          <div className="p-5">
            <span className="text-xs text-[#71717A]">Véhicules disponibles</span>
            <div className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-[#09090B] tabular-nums">
              {availableVehiclesCount}{' '}
              <span className="text-xs font-normal text-[#71717A]">/ {vehicles.length}</span>
            </div>
          </div>

          <div className="p-5">
            <span className="text-xs text-[#71717A]">Dossiers chauffeurs en attente</span>
            <div className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-[#09090B] tabular-nums">
              {pendingDriversCount}
            </div>
          </div>

          <div className="p-5">
            <span className="text-xs text-[#71717A]">Réservations actives</span>
            <div className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-[#09090B] tabular-nums">
              {bookings.length}
            </div>
          </div>

          <div className="p-5">
            <span className="text-xs text-[#71717A]">Volume d&apos;affaires</span>
            <div className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-[#09090B] tabular-nums">
              {confirmedRevenue.toLocaleString('fr-FR')}{' '}
              <span className="text-xs font-normal text-[#71717A]">FCFA</span>
            </div>
          </div>
        </section>

        {/* Vue active */}
        {section === 'overview' && (
          <div className="space-y-10">
            <AdminFleetManager
              vehicles={vehicles}
              onCreateVehicle={onCreateVehicle}
              onUpdateVehicle={onUpdateVehicle}
              onDeleteVehicle={onDeleteVehicle}
            />
            <div className="pt-8 border-t border-[#E4E4E7]">
              <AdminDriversModeration
                applications={driverApplications}
                onDecision={onDriverDecision}
              />
            </div>
          </div>
        )}

        {section === 'fleet' && (
          <AdminFleetManager
            vehicles={vehicles}
            onCreateVehicle={onCreateVehicle}
            onUpdateVehicle={onUpdateVehicle}
            onDeleteVehicle={onDeleteVehicle}
          />
        )}

        {section === 'drivers' && (
          <AdminDriversModeration
            applications={driverApplications}
            onDecision={onDriverDecision}
          />
        )}

        {section === 'bookings' && (
          <AdminBookingsManager
            bookings={bookings}
            approvedDrivers={approvedDrivers}
            onUpdateBooking={onUpdateBooking}
          />
        )}
      </main>
    </div>
  );
};
