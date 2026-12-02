import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button, EmptyState, StatusIndicator } from '../../design-system/primitives';
import { QrCodeSvg } from '../../components/QrCodeSvg';

export interface ClientBooking {
  id: string;
  reference: string;
  vehicleName: string;
  startDate: string;
  endDate: string;
  totalPrice: number;
  withDriver: boolean;
  driverName?: string;
  totalAmount: number;
  status: 'CONFIRMED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
}

export const ClientWorkspace: React.FC<{ bookings: ClientBooking[] }> = ({ bookings }) => {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'active' | 'history' | 'profile'>('active');
  const [qrBooking, setQrBooking] = useState<ClientBooking | null>(null);

  const activeBookings = bookings.filter((b) =>
    ['CONFIRMED', 'ACTIVE'].includes(b.status)
  );
  const pastBookings = bookings.filter((b) =>
    ['COMPLETED', 'CANCELLED'].includes(b.status)
  );

  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      <header className="bg-white border-b border-[#E4E4E7]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link to="/" className="text-base font-semibold text-[#09090B]">
              AUTO<span className="text-[#0F4C81]">FLEET</span>
            </Link>
            <span className="text-xs text-[#71717A] hidden sm:inline">Espace Client</span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/catalogue">
              <Button variant="secondary" size="sm">
                Nouvelle réservation
              </Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={logout}>
              Déconnexion
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-[#09090B]">
            Bonjour, {user?.firstName}
          </h1>
          <p className="text-xs text-[#52525B] mt-0.5">
            Gérez vos locations en cours, vos reçus et vos coordonnées.
          </p>
        </div>

        {/* Navigation par onglets sobres */}
        <div className="border-b border-[#E4E4E7] flex gap-6 mb-6">
          {(
            [
              { id: 'active', label: `En cours (${activeBookings.length})` },
              { id: 'history', label: `Historique (${pastBookings.length})` },
              { id: 'profile', label: 'Informations du compte' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`pb-3 text-xs font-medium border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-[#09090B] text-[#09090B]'
                  : 'border-transparent text-[#52525B] hover:text-[#09090B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'active' && (
          <div className="space-y-4">
            {activeBookings.length === 0 ? (
              <EmptyState
                title="Aucune réservation en cours"
                description="Consultez notre flotte disponible pour planifier votre prochain déplacement."
                action={
                  <Link to="/catalogue">
                    <Button size="sm">Parcourir le catalogue</Button>
                  </Link>
                }
              />
            ) : (
              activeBookings.map((booking) => (
                <div
                  key={booking.id}
                  className="bg-white border border-[#E4E4E7] rounded-[8px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-mono text-[#71717A]">
                        #{booking.reference}
                      </span>
                      <StatusIndicator
                        tone="success"
                        label={booking.status === 'ACTIVE' ? 'En cours' : 'Confirmée'}
                      />
                    </div>
                    <h2 className="text-base font-semibold text-[#09090B]">
                      {booking.vehicleName}
                    </h2>
                    <p className="text-xs text-[#52525B]">
                      Du {booking.startDate} au {booking.endDate} ·{' '}
                      {booking.withDriver
                        ? `Avec chauffeur (${booking.driverName || 'Assignation en cours'})`
                        : 'Conduite libre'}
                    </p>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3">
                    <span className="text-sm font-semibold text-[#09090B] tabular-nums">
                      {booking.totalAmount.toLocaleString('fr-FR')} FCFA
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setQrBooking(booking)}
                    >
                      Bon de retrait QR
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div className="bg-white border border-[#E4E4E7] rounded-[8px] overflow-x-auto">
            {pastBookings.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#52525B]">
                Aucune prestation passée enregistrée.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B] uppercase">
                    <th className="py-3 px-4">Référence</th>
                    <th className="py-3 px-4">Véhicule</th>
                    <th className="py-3 px-4">Période</th>
                    <th className="py-3 px-4">Montant</th>
                    <th className="py-3 px-4">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7]">
                  {pastBookings.map((b) => (
                    <tr key={b.id}>
                      <td className="py-3 px-4 font-mono">{b.reference}</td>
                      <td className="py-3 px-4 font-medium text-[#09090B]">{b.vehicleName}</td>
                      <td className="py-3 px-4 text-[#52525B]">
                        {b.startDate} → {b.endDate}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-medium">
                        {b.totalAmount.toLocaleString('fr-FR')} FCFA
                      </td>
                      <td className="py-3 px-4">
                        <StatusIndicator
                          tone={b.status === 'COMPLETED' ? 'neutral' : 'danger'}
                          label={b.status === 'COMPLETED' ? 'Terminée' : 'Annulée'}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === 'profile' && user && (
          <div className="bg-white border border-[#E4E4E7] rounded-[8px] p-6 max-w-xl">
            <h2 className="text-sm font-semibold text-[#09090B] mb-4">
              Coordonnées enregistrées
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <dt className="text-[#71717A]">Nom complet</dt>
                <dd className="mt-1 font-medium text-[#09090B]">
                  {user.firstName} {user.lastName}
                </dd>
              </div>
              <div>
                <dt className="text-[#71717A]">Adresse e-mail</dt>
                <dd className="mt-1 font-medium text-[#09090B]">{user.email}</dd>
              </div>
              <div>
                <dt className="text-[#71717A]">Téléphone</dt>
                <dd className="mt-1 font-medium text-[#09090B]">{user.phone}</dd>
              </div>
            </dl>
          </div>
        )}
      </main>

      {/* Modale légère pour le QR code de prise en charge */}
      {qrBooking && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="bg-white border border-[#E4E4E7] rounded-[8px] p-6 max-w-xs w-full text-center space-y-4">
            <h3 className="text-sm font-semibold text-[#09090B]">
              Bon de retrait #{qrBooking.reference}
            </h3>
            <div className="flex justify-center py-2">
              <QrCodeSvg value={`AUTOFLEET:${qrBooking.reference}:${qrBooking.id}`} size={160} />
            </div>
            <p className="text-xs text-[#52525B]">
              Présentez ce code à l'agent de parc lors de la remise des clés.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={() => setQrBooking(null)}
            >
              Fermer
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
