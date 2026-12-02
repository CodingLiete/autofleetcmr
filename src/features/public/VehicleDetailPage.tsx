import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, InputField, StatusIndicator } from '../../design-system/primitives';
import { useAuth } from '../auth/AuthContext';
import { apiRequest } from '../../services/apiClient';

export interface VehicleItem {
  id: string;
  slug: string;
  name: string;
  category: string;
  transmission: string;
  seats: number;
  fuel: string;
  dailyRate: number;
  imageUrl: string;
  available: boolean;
  driverIncludedOption: boolean;
}

export interface DetailedVehicle extends VehicleItem {
  plateNumber: string;
  year: number;
  mileageKm: number;
  driverDailySupplement: number;
  depositAmount: number;
  features: string[];
}

interface ApprovedDriverOption {
  id: string;
  fullName: string;
  phone: string;
  specialty: string;
  available: boolean;
}

export const VehicleDetailPage: React.FC<{
  vehicles: DetailedVehicle[];
  onBookingCreated?: () => Promise<void> | void;
}> = ({ vehicles, onBookingCreated }) => {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const vehicle = vehicles.find((v) => v.slug === slug);

  const isDriverMandatory = Boolean(
    vehicle && vehicle.driverIncludedOption && vehicle.driverDailySupplement === 0
  );

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [withDriver, setWithDriver] = useState(false);
  const [pickupLocation, setPickupLocation] = useState('Agence Centrale Yaoundé');

  // Chauffeurs enregistrés & validés
  const [drivers, setDrivers] = useState<ApprovedDriverOption[]>([]);
  const [loadingDrivers, setLoadingDrivers] = useState(false);
  const [selectedDriverId, setSelectedDriverId] = useState<string>('');
  const [clientMessage, setClientMessage] = useState<string>('');

  const [submitting, setSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const effectiveWithDriver = isDriverMandatory || withDriver;

  useEffect(() => {
    let cancelled = false;

    const fetchDrivers = async () => {
      if (!effectiveWithDriver) return;
      setLoadingDrivers(true);
      try {
        const list = await apiRequest<ApprovedDriverOption[]>('/api/drivers/available');
        if (!cancelled && Array.isArray(list)) {
          setDrivers(list);
          if (!selectedDriverId && list.length > 0) {
            const firstAvailable = list.find((d) => d.available) ?? list[0];
            setSelectedDriverId(firstAvailable.id);
          }
        }
      } catch {
        if (!cancelled) setDrivers([]);
      } finally {
        if (!cancelled) setLoadingDrivers(false);
      }
    };

    fetchDrivers();
    return () => {
      cancelled = true;
    };
  }, [effectiveWithDriver, selectedDriverId]);

  const daysCount = useMemo(() => {
    if (!startDate || !endDate) return 1;
    const start = new Date(startDate).getTime();
    const end = new Date(endDate).getTime();
    const diff = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 1;
  }, [startDate, endDate]);

  if (!vehicle) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-lg font-semibold text-[#09090B]">Véhicule introuvable</h1>
        <p className="mt-1 text-sm text-[#52525B]">
          Ce véhicule n&apos;est plus disponible dans notre catalogue public.
        </p>
        <Link to="/catalogue" className="inline-block mt-4">
          <Button variant="secondary">Retour au catalogue</Button>
        </Link>
      </main>
    );
  }

  const baseCost = vehicle.dailyRate * daysCount;
  const driverCost = effectiveWithDriver ? vehicle.driverDailySupplement * daysCount : 0;
  const totalEstimate = baseCost + driverCost;
  const chosenDriver = drivers.find((d) => d.id === selectedDriverId);

  const handleReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);

    if (!user) {
      navigate('/connexion', { state: { from: `/vehicules/${vehicle.slug}` } });
      return;
    }

    if (user.role !== 'CLIENT') {
      setFeedbackError('Connectez-vous avec un compte client pour effectuer une réservation.');
      return;
    }

    if (!startDate || !endDate) {
      setFeedbackError('Veuillez sélectionner les dates de début et de fin.');
      return;
    }

    if (effectiveWithDriver && drivers.length > 0 && !selectedDriverId) {
      setFeedbackError('Veuillez sélectionner un chauffeur dans la liste.');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          vehicleImage: vehicle.imageUrl,
          startDate,
          endDate,
          withDriver: effectiveWithDriver,
          assignedDriverId: effectiveWithDriver ? selectedDriverId || null : null,
          clientMessage: effectiveWithDriver ? clientMessage.trim() : '',
          pickupLocation,
          totalAmount: totalEstimate,
        }),
      });
      await onBookingCreated?.();
      navigate('/client/reservations');
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Impossible de créer la réservation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <nav aria-label="Fil d'Ariane" className="mb-6 text-xs text-[#52525B]">
        <Link to="/catalogue" className="hover:text-[#09090B]">
          Catalogue
        </Link>
        <span className="mx-2">/</span>
        <span className="text-[#09090B] font-medium">{vehicle.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Colonne gauche (7 cols) : Visuel + Spécifications unifiées */}
        <div className="lg:col-span-7 space-y-8">
          <div className="aspect-[16/10] bg-[#F4F4F5] border border-[#E4E4E7] rounded-[8px] overflow-hidden">
            <img
              src={vehicle.imageUrl}
              alt={vehicle.name}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="pb-6 border-b border-[#E4E4E7] flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="text-xs font-medium uppercase tracking-wider text-[#71717A]">
                {vehicle.category} · Millésime {vehicle.year}
              </span>
              <h1 className="mt-1 text-2xl font-semibold text-[#09090B]">{vehicle.name}</h1>
            </div>
            <StatusIndicator
              tone={vehicle.available ? 'success' : 'neutral'}
              label={vehicle.available ? 'Confirmation immédiate' : 'Actuellement loué'}
            />
          </div>

          {/* Bloc unique des caractéristiques techniques */}
          <section aria-labelledby="specs-heading">
            <h2 id="specs-heading" className="text-sm font-semibold text-[#09090B] mb-4">
              Fiche technique &amp; dotation
            </h2>
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-y-4 gap-x-6 py-4 border-y border-[#E4E4E7] text-xs">
              <div>
                <dt className="text-[#71717A]">Transmission</dt>
                <dd className="mt-0.5 font-medium text-[#09090B]">{vehicle.transmission}</dd>
              </div>
              <div>
                <dt className="text-[#71717A]">Capacité</dt>
                <dd className="mt-0.5 font-medium text-[#09090B]">{vehicle.seats} places</dd>
              </div>
              <div>
                <dt className="text-[#71717A]">Motorisation</dt>
                <dd className="mt-0.5 font-medium text-[#09090B]">{vehicle.fuel}</dd>
              </div>
              <div>
                <dt className="text-[#71717A]">Kilométrage relevé</dt>
                <dd className="mt-0.5 font-medium text-[#09090B] tabular-nums">
                  {vehicle.mileageKm.toLocaleString('fr-FR')} km
                </dd>
              </div>
              <div>
                <dt className="text-[#71717A]">Caution requise</dt>
                <dd className="mt-0.5 font-medium text-[#09090B] tabular-nums">
                  {vehicle.depositAmount.toLocaleString('fr-FR')} FCFA
                </dd>
              </div>
              <div>
                <dt className="text-[#71717A]">Service chauffeur</dt>
                <dd className="mt-0.5 font-medium text-[#09090B]">
                  {isDriverMandatory
                    ? 'Inclus d’office'
                    : vehicle.driverIncludedOption
                    ? 'Disponible en option'
                    : 'Conduite libre'}
                </dd>
              </div>
            </dl>

            {vehicle.features.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2">
                {vehicle.features.map((feat) => (
                  <li
                    key={feat}
                    className="px-2.5 py-1 text-xs text-[#52525B] bg-white border border-[#E4E4E7] rounded-[6px]"
                  >
                    {feat}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Colonne droite (5 cols) : Module de réservation sticky */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E4E4E7] rounded-[8px] p-6">
          <div className="pb-4 border-b border-[#E4E4E7] flex items-baseline justify-between">
            <span className="text-xl font-semibold text-[#09090B] tabular-nums">
              {vehicle.dailyRate.toLocaleString('fr-FR')} FCFA
            </span>
            <span className="text-xs text-[#71717A]">par jour</span>
          </div>

          <form onSubmit={handleReserve} className="mt-5 space-y-4">
            {feedbackError && (
              <div className="p-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-[6px]">
                {feedbackError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="Prise en charge"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
              <InputField
                label="Restitution"
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>

            <InputField
              label="Lieu de mise à disposition"
              value={pickupLocation}
              onChange={(e) => setPickupLocation(e.target.value)}
            />

            {vehicle.driverIncludedOption && (
              <div className="space-y-3">
                <label className="flex items-center justify-between p-3 border border-[#E4E4E7] rounded-[6px] cursor-pointer">
                  <div>
                    <span className="block text-xs font-medium text-[#09090B]">
                      {isDriverMandatory ? 'Chauffeur dédié inclus' : 'Ajouter un chauffeur dédié'}
                    </span>
                    <span className="text-[11px] text-[#71717A] tabular-nums">
                      {isDriverMandatory
                        ? 'Inclus dans le tarif journalier'
                        : `+${vehicle.driverDailySupplement.toLocaleString('fr-FR')} FCFA / jour`}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={effectiveWithDriver}
                    disabled={isDriverMandatory}
                    onChange={(e) => setWithDriver(e.target.checked)}
                    className="h-4 w-4 rounded border-[#D4D4D8] accent-[#0F4C81]"
                  />
                </label>

                {effectiveWithDriver && (
                  <div className="p-3.5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-[6px] space-y-3">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-[#09090B]">
                        Choisir votre chauffeur agréé
                      </label>
                      {loadingDrivers ? (
                        <p className="text-xs text-[#71717A]">
                          Chargement des chauffeurs disponibles...
                        </p>
                      ) : drivers.length === 0 ? (
                        <p className="text-xs text-[#52525B]">
                          Aucun chauffeur approuvé pour le moment — un chauffeur sera affecté automatiquement dès validation de son dossier.
                        </p>
                      ) : (
                        <select
                          value={selectedDriverId}
                          onChange={(e) => setSelectedDriverId(e.target.value)}
                          className="h-9 px-3 text-xs bg-white border border-[#E4E4E7] rounded-[6px] text-[#09090B] focus:outline-none focus:border-[#09090B]"
                        >
                          {drivers.map((driver) => (
                            <option key={driver.id} value={driver.id}>
                              {driver.fullName} — {driver.specialty}{' '}
                              {driver.available ? '(Disponible)' : '(En course)'}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {chosenDriver && (
                      <p className="text-[11px] text-[#52525B]">
                        Contact direct :{' '}
                        <strong className="text-[#09090B]">{chosenDriver.phone || 'Via messagerie AutoFleet'}</strong> · Notification immédiate à la réservation.
                      </p>
                    )}

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-[#09090B]">
                        Message au chauffeur (optionnel)
                      </label>
                      <textarea
                        rows={2}
                        value={clientMessage}
                        onChange={(e) => setClientMessage(e.target.value)}
                        placeholder="Ex : Arrivée vol Air France 21h15, pancarte à mon nom..."
                        className="p-2.5 text-xs bg-white border border-[#E4E4E7] rounded-[6px] text-[#09090B] focus:outline-none focus:border-[#09090B]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Décompte chiffré */}
            <div className="pt-3 border-t border-[#E4E4E7] space-y-2 text-xs tabular-nums">
              <div className="flex justify-between text-[#52525B]">
                <span>
                  Location ({daysCount} jour{daysCount > 1 ? 's' : ''})
                </span>
                <span>{baseCost.toLocaleString('fr-FR')} FCFA</span>
              </div>
              {effectiveWithDriver && (
                <div className="flex justify-between text-[#52525B]">
                  <span>
                    Prestation chauffeur{chosenDriver ? ` (${chosenDriver.fullName})` : ''}
                  </span>
                  <span>
                    {isDriverMandatory ? 'Inclus' : `${driverCost.toLocaleString('fr-FR')} FCFA`}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-[#E4E4E7] flex justify-between text-sm font-semibold text-[#09090B]">
                <span>Total estimé</span>
                <span>{totalEstimate.toLocaleString('fr-FR')} FCFA</span>
              </div>
            </div>

            <Button
              type="submit"
              disabled={!vehicle.available}
              isLoading={submitting}
              className="w-full"
            >
              {vehicle.available
                ? 'Réserver maintenant (Confirmation immédiate)'
                : 'Indisponible actuellement'}
            </Button>
          </form>
        </aside>
      </div>
    </main>
  );
};
