import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button, StatusIndicator } from '../../design-system/primitives';
import { ThemeToggle } from '../../components/ThemeToggle';
import { DriverNotificationsBanner } from '../../components/DriverNotificationsBanner';

export type DriverMissionStatus =
  | 'SCHEDULED'
  | 'CONFIRMED'
  | 'DRIVER_EN_ROUTE'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export interface DriverMission {
  id: string;
  bookingId?: string;
  vehicleName: string;
  clientName: string;
  clientPhone?: string;
  pickupLocation: string;
  startDate: string;
  endDate: string;
  status: DriverMissionStatus;
  clientMessage?: string;
}

interface DriverWorkspaceProps {
  missions: DriverMission[];
  onToggleAvailability: (available: boolean) => Promise<void>;
  onUpdateMissionStatus: (missionId: string, status: DriverMissionStatus) => Promise<void>;
}

const STATUS_LABELS: Record<DriverMissionStatus, string> = {
  SCHEDULED: 'Planifiée',
  CONFIRMED: 'Confirmée',
  DRIVER_EN_ROUTE: 'En approche',
  IN_PROGRESS: 'Course en cours',
  COMPLETED: 'Terminée',
  CANCELLED: 'Annulée',
};

export const DriverWorkspace: React.FC<DriverWorkspaceProps> = ({
  missions,
  onToggleAvailability,
  onUpdateMissionStatus,
}) => {
  const { user, logout } = useAuth();
  const initialAvailability =
    (user as { available?: boolean } | null)?.available !== false;

  const [isAvailable, setIsAvailable] = useState<boolean>(initialAvailability);
  const [updatingAvailability, setUpdatingAvailability] = useState(false);
  const [updatingMissionId, setUpdatingMissionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAvailabilityChange = async () => {
    const nextValue = !isAvailable;
    setError(null);
    setUpdatingAvailability(true);
    try {
      await onToggleAvailability(nextValue);
      setIsAvailable(nextValue);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de mettre à jour votre disponibilité.'
      );
    } finally {
      setUpdatingAvailability(false);
    }
  };

  const handleStatusStep = async (missionId: string, nextStatus: DriverMissionStatus) => {
    setError(null);
    setUpdatingMissionId(missionId);
    try {
      await onUpdateMissionStatus(missionId, nextStatus);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de mettre à jour le statut de la mission.'
      );
    } finally {
      setUpdatingMissionId(null);
    }
  };

  const activeMissions = missions.filter(
    (m) => m.status !== 'COMPLETED' && m.status !== 'CANCELLED'
  );
  const pastMissions = missions.filter(
    (m) => m.status === 'COMPLETED' || m.status === 'CANCELLED'
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#09090B]">
      {/* En-tête Espace Chauffeur */}
      <header className="sticky top-0 z-40 h-16 bg-white border-b border-[#E4E4E7]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/" className="text-base font-semibold tracking-tight text-[#09090B]">
              AUTO<span className="text-[#0F4C81]">FLEET</span>
            </Link>
            <span className="text-xs text-[#71717A]">· Espace Chauffeur</span>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link to="/">
              <Button variant="ghost" size="sm">
                Site public
              </Button>
            </Link>
            <Button variant="secondary" size="sm" onClick={logout}>
              Déconnexion
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Bandeau d'accueil & statut de disponibilité */}
        <section className="bg-white border border-[#E4E4E7] rounded-[8px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
              Tableau de bord conducteur
            </span>
            <h1 className="mt-1 text-xl font-semibold text-[#09090B]">
              Bonjour{user?.firstName ? `, ${user.firstName}` : ''}
            </h1>
            <p className="text-xs text-[#52525B] mt-0.5">
              Consultez vos messages clients, gérez votre disponibilité et suivez vos courses attribuées.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            <StatusIndicator
              tone={isAvailable ? 'success' : 'neutral'}
              label={isAvailable ? 'Disponible' : 'Indisponible'}
            />
            <Button
              variant="secondary"
              size="sm"
              isLoading={updatingAvailability}
              onClick={handleAvailabilityChange}
            >
              {isAvailable ? 'Passer indisponible' : 'Me rendre disponible'}
            </Button>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="p-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-[6px]"
          >
            {error}
          </div>
        )}

        {/* Messages & notifications reçus lors des réservations */}
        <DriverNotificationsBanner />

        {/* Missions en cours et à venir */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#09090B]">
              Missions actives ({activeMissions.length})
            </h2>
          </div>

          {activeMissions.length === 0 ? (
            <div className="bg-white border border-[#E4E4E7] rounded-[8px] p-8 text-center text-xs text-[#52525B]">
              Aucune mission active pour le moment. Dès qu&apos;un client vous sélectionne lors d&apos;une réservation, la course apparaîtra ici.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeMissions.map((mission) => {
                const isBusy = updatingMissionId === mission.id;
                return (
                  <article
                    key={mission.id}
                    className="bg-white border border-[#E4E4E7] rounded-[8px] p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="font-mono text-[11px] text-[#71717A]">
                            #{mission.id}
                          </span>
                          <h3 className="text-sm font-semibold text-[#09090B]">
                            {mission.vehicleName}
                          </h3>
                        </div>
                        <StatusIndicator
                          tone={mission.status === 'IN_PROGRESS' ? 'success' : 'neutral'}
                          label={STATUS_LABELS[mission.status] || mission.status}
                        />
                      </div>

                      <dl className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E4E4E7] text-xs">
                        <div>
                          <dt className="text-[#71717A]">Client</dt>
                          <dd className="font-medium text-[#09090B]">{mission.clientName}</dd>
                        </div>
                        <div>
                          <dt className="text-[#71717A]">Téléphone</dt>
                          <dd className="font-medium text-[#09090B] tabular-nums">
                            {mission.clientPhone || 'Non renseigné'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#71717A]">Période</dt>
                          <dd className="font-medium text-[#09090B] tabular-nums">
                            {mission.startDate} → {mission.endDate}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#71717A]">Prise en charge</dt>
                          <dd className="font-medium text-[#09090B]">{mission.pickupLocation}</dd>
                        </div>
                      </dl>

                      {mission.clientMessage && (
                        <div className="p-2.5 rounded-[6px] bg-[#FAFAFA] border border-[#E4E4E7] text-xs text-[#09090B]">
                          <span className="font-semibold">Note du client : </span>
                          {mission.clientMessage}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#E4E4E7] flex flex-wrap gap-2">
                      {(mission.status === 'SCHEDULED' || mission.status === 'CONFIRMED') && (
                        <Button
                          size="sm"
                          variant="secondary"
                          isLoading={isBusy}
                          onClick={() => handleStatusStep(mission.id, 'DRIVER_EN_ROUTE')}
                        >
                          Démarrer l&apos;approche
                        </Button>
                      )}
                      {mission.status === 'DRIVER_EN_ROUTE' && (
                        <Button
                          size="sm"
                          variant="primary"
                          isLoading={isBusy}
                          onClick={() => handleStatusStep(mission.id, 'IN_PROGRESS')}
                        >
                          Démarrer la course
                        </Button>
                      )}
                      {mission.status === 'IN_PROGRESS' && (
                        <Button
                          size="sm"
                          variant="primary"
                          isLoading={isBusy}
                          onClick={() => handleStatusStep(mission.id, 'COMPLETED')}
                        >
                          Terminer la mission
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Historique des missions terminées */}
        {pastMissions.length > 0 && (
          <section className="space-y-3 pt-2">
            <h2 className="text-sm font-semibold text-[#09090B]">
              Historique ({pastMissions.length})
            </h2>
            <div className="bg-white border border-[#E4E4E7] rounded-[8px] divide-y divide-[#E4E4E7]">
              {pastMissions.map((mission) => (
                <div
                  key={mission.id}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-medium text-[#09090B]">{mission.vehicleName}</span>
                    <span className="text-[#71717A]">
                      {' '}
                      · {mission.clientName} ({mission.startDate} → {mission.endDate})
                    </span>
                  </div>
                  <StatusIndicator
                    tone="neutral"
                    label={STATUS_LABELS[mission.status] || mission.status}
                  />
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
