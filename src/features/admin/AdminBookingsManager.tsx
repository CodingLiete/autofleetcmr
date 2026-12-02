import React, { useState } from 'react';
import {
  Button,
  StatusIndicator,
  SemanticTone,
  EmptyState,
} from '../../design-system/primitives';
import { ClientBooking } from '../client/ClientWorkspace';
import { DriverApplication } from './AdminDriversModeration';

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

interface AdminBookingsManagerProps {
  bookings: ClientBooking[];
  approvedDrivers: DriverApplication[];
  onUpdateBooking: (
    bookingId: string,
    patch: { status?: BookingStatus; assignedDriverId?: string | null }
  ) => Promise<void>;
  currency?: string;
}

const bookingStatusStyle: Record<string, { label: string; tone: SemanticTone }> = {
  PENDING: { label: 'En attente', tone: 'warning' },
  CONFIRMED: { label: 'Confirmée', tone: 'success' },
  IN_PROGRESS: { label: 'En cours', tone: 'success' },
  COMPLETED: { label: 'Terminée', tone: 'neutral' },
  CANCELLED: { label: 'Annulée', tone: 'danger' },
};

export const AdminBookingsManager: React.FC<AdminBookingsManagerProps> = ({
  bookings,
  approvedDrivers,
  onUpdateBooking,
  currency = 'FCFA',
}) => {
  const [selectedBooking, setSelectedBooking] = useState<ClientBooking | null>(null);
  const [nextStatus, setNextStatus] = useState<BookingStatus>('CONFIRMED');
  const [driverId, setDriverId] = useState<string>('');
  const [isUpdating, setIsUpdating] = useState(false);

  const openManageDrawer = (booking: ClientBooking) => {
    setSelectedBooking(booking);
    setNextStatus((booking.status as BookingStatus) || 'PENDING');
    setDriverId(
      (booking as ClientBooking & { assignedDriverId?: string }).assignedDriverId || ''
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBooking) return;
    setIsUpdating(true);
    try {
      await onUpdateBooking(selectedBooking.id, {
        status: nextStatus,
        assignedDriverId: driverId || null,
      });
      setSelectedBooking(null);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#09090B]">
          Réservations & Exploitation ({bookings.length})
        </h2>
        <p className="text-xs text-[#71717A]">
          Validez les réservations clients, affectez les chauffeurs habilités et suivez l&apos;état des départs.
        </p>
      </div>

      {bookings.length === 0 ? (
        <EmptyState
          title="Aucune réservation enregistrée"
          description="Les réservations effectuées depuis le catalogue apparaîtront ici."
        />
      ) : (
        <div className="bg-white border border-[#E4E4E7] rounded-[8px] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                <th className="py-3 px-4">Référence</th>
                <th className="py-3 px-4">Véhicule</th>
                <th className="py-3 px-4">Période</th>
                <th className="py-3 px-4">Montant</th>
                <th className="py-3 px-4">Statut</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7] text-[13px]">
              {bookings.map((booking) => {
                const badge =
                  bookingStatusStyle[booking.status] || {
                    label: booking.status,
                    tone: 'neutral' as SemanticTone,
                  };
                return (
                  <tr key={booking.id} className="hover:bg-[#FAFAFA]">
                    <td className="py-3.5 px-4 font-mono text-xs text-[#09090B]">
                      #{booking.id.slice(0, 8)}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#09090B]">
                      {booking.vehicleName}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#52525B] tabular-nums">
                      {booking.startDate} → {booking.endDate}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#09090B] tabular-nums">
                      {booking.totalPrice.toLocaleString('fr-FR')} {currency}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusIndicator tone={badge.tone} label={badge.label} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openManageDrawer(booking)}
                      >
                        Gérer
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selectedBooking && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex justify-end bg-black/35"
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-md bg-white h-full border-l border-[#E4E4E7] flex flex-col justify-between overflow-y-auto"
          >
            <div className="p-6 space-y-5">
              <div className="pb-4 border-b border-[#E4E4E7] flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#09090B]">
                  Réservation #{selectedBooking.id.slice(0, 8)}
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedBooking(null)}
                  className="text-xs text-[#52525B] hover:text-[#09090B]"
                >
                  Fermer
                </button>
              </div>

              <dl className="grid grid-cols-2 gap-y-3 text-xs">
                <dt className="text-[#71717A]">Véhicule</dt>
                <dd className="font-medium text-[#09090B]">{selectedBooking.vehicleName}</dd>
                <dt className="text-[#71717A]">Période</dt>
                <dd className="text-[#09090B] tabular-nums">
                  {selectedBooking.startDate} au {selectedBooking.endDate}
                </dd>
                <dt className="text-[#71717A]">Total facturé</dt>
                <dd className="font-semibold text-[#09090B] tabular-nums">
                  {selectedBooking.totalPrice.toLocaleString('fr-FR')} {currency}
                </dd>
              </dl>

              <div className="pt-4 border-t border-[#E4E4E7] space-y-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-medium text-[#09090B]">
                    Statut de la réservation
                  </label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as BookingStatus)}
                    className="h-10 px-3 text-[13px] bg-white border border-[#E4E4E7] rounded-[6px]"
                  >
                    <option value="PENDING">En attente de validation</option>
                    <option value="CONFIRMED">Confirmée</option>
                    <option value="IN_PROGRESS">En cours (véhicule remis)</option>
                    <option value="COMPLETED">Terminée (véhicule restitué)</option>
                    <option value="CANCELLED">Annulée</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-medium text-[#09090B]">
                    Chauffeur affecté (chauffeurs approuvés uniquement)
                  </label>
                  <select
                    value={driverId}
                    onChange={(e) => setDriverId(e.target.value)}
                    className="h-10 px-3 text-[13px] bg-white border border-[#E4E4E7] rounded-[6px]"
                  >
                    <option value="">Aucun chauffeur (Location libre)</option>
                    {approvedDrivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.fullName} — {d.specialty}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-[#E4E4E7] bg-[#FAFAFA] flex justify-end gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setSelectedBooking(null)}
              >
                Annuler
              </Button>
              <Button type="submit" variant="primary" isLoading={isUpdating}>
                Mettre à jour
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
