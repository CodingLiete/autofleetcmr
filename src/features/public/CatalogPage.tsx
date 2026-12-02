import React, { useState, useMemo, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../../design-system/primitives';
export type { VehicleItem } from './VehicleDetailPage';
import { DetailedVehicle } from './VehicleDetailPage';

interface CatalogPageProps {
  vehicles: DetailedVehicle[];
}

type SortOption = 'default' | 'price-asc' | 'price-desc' | 'seats-desc';
type DriverMode = 'with-driver' | 'self-drive';
type ViewMode = 'grid' | 'compare';

function formatFcfa(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} FCFA`;
}

export const CatalogPage: React.FC<CatalogPageProps> = ({ vehicles }) => {
  const [searchParams, setSearchParams] = useSearchParams();

  // Initialisation depuis les paramètres d'URL (provenant de la recherche rapide HomePage)
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(
    searchParams.get('category') || 'Tout'
  );
  const [transmissionFilter, setTransmissionFilter] = useState<string>('Toutes');
  const [fuelFilter, setFuelFilter] = useState<string>('Tous');
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Simulateur de devis intégré au catalogue
  const [rentalDays, setRentalDays] = useState<number>(3);
  const [driverMode, setDriverMode] = useState<DriverMode>(
    searchParams.get('driver') === 'self-drive' ? 'self-drive' : 'with-driver'
  );

  const selectedAgency = searchParams.get('agency');
  const selectedDate = searchParams.get('date');

  // Synchronise les filtres si l'URL change (navigation retour/avant)
  useEffect(() => {
    const urlCategory = searchParams.get('category');
    const urlDriver = searchParams.get('driver');
    if (urlCategory) setSelectedCategory(urlCategory);
    if (urlDriver === 'self-drive' || urlDriver === 'with-driver') {
      setDriverMode(urlDriver);
    }
  }, [searchParams]);

  // Liste dynamique des catégories (inclut d'éventuels nouveaux véhicules ajoutés par l'admin)
  const categories = useMemo(() => {
    const base = ['Berline', 'SUV & 4x4', 'Pick-up', 'Minibus & Bus'];
    const dynamic = vehicles.map((v) => v.category);
    return ['Tout', ...Array.from(new Set([...base, ...dynamic]))];
  }, [vehicles]);

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const result = vehicles.filter((vehicle) => {
      if (selectedCategory !== 'Tout' && vehicle.category !== selectedCategory) {
        return false;
      }
      if (transmissionFilter !== 'Toutes' && vehicle.transmission !== transmissionFilter) {
        return false;
      }
      if (fuelFilter !== 'Tous' && vehicle.fuel !== fuelFilter) {
        return false;
      }
      if (onlyAvailable && !vehicle.available) {
        return false;
      }
      if (q) {
        const haystack = [
          vehicle.name,
          vehicle.category,
          vehicle.fuel,
          vehicle.transmission,
          ...(vehicle.features || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...result].sort((a, b) => a.dailyRate - b.dailyRate);
    }
    if (sortBy === 'price-desc') {
      return [...result].sort((a, b) => b.dailyRate - a.dailyRate);
    }
    if (sortBy === 'seats-desc') {
      return [...result].sort((a, b) => b.seats - a.seats);
    }
    return result;
  }, [
    vehicles,
    searchQuery,
    selectedCategory,
    transmissionFilter,
    fuelFilter,
    onlyAvailable,
    sortBy,
  ]);

  const activeFiltersCount = [
    selectedCategory !== 'Tout',
    transmissionFilter !== 'Toutes',
    fuelFilter !== 'Tous',
    onlyAvailable,
    searchQuery.trim() !== '',
  ].filter(Boolean).length;

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('Tout');
    setTransmissionFilter('Toutes');
    setFuelFilter('Tous');
    setOnlyAvailable(false);
    setSortBy('default');
    setSearchParams({});
  };

  const computeEstimatedTotal = (vehicle: DetailedVehicle) => {
    const safeDays = Math.max(1, rentalDays);
    const driverCost =
      driverMode === 'with-driver' ? vehicle.driverDailySupplement * safeDays : 0;
    return vehicle.dailyRate * safeDays + driverCost;
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      {/* 1. EN-TÊTE & CONTEXTE DE RECHERCHE */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#E4E4E7]">
        <div className="space-y-2 max-w-2xl">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
            Catalogue & Tarification Transparente
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#09090B]">
            Flotte disponible à la location
          </h1>
          <p className="text-[13px] leading-relaxed text-[#52525B]">
            Comparez nos berlines, SUV 4x4, pick-up et minibus. Simulez votre budget selon la durée et l&apos;option chauffeur avant de réserver.
          </p>
        </div>

        {/* Sélecteur de vue Grille / Comparatif */}
        <div className="flex items-center gap-2 self-start lg:self-end">
          <span className="text-xs text-[#71717A] mr-1">Affichage :</span>
          <div className="inline-flex rounded-[6px] border border-[#E4E4E7] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1.5 text-xs rounded-[4px] transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#09090B] text-white font-medium'
                  : 'text-[#52525B] hover:text-[#09090B]'
              }`}
            >
              Cartes
            </button>
            <button
              type="button"
              onClick={() => setViewMode('compare')}
              className={`px-3 py-1.5 text-xs rounded-[4px] transition-colors ${
                viewMode === 'compare'
                  ? 'bg-[#09090B] text-white font-medium'
                  : 'text-[#52525B] hover:text-[#09090B]'
              }`}
            >
              Tableau comparatif
            </button>
          </div>
        </div>
      </header>

      {/* Bandeau contextuel si recherche transmise depuis l'accueil */}
      {(selectedAgency || selectedDate) && (
        <div className="px-4 py-3 bg-white border border-[#0F4C81]/30 rounded-[8px] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-[#09090B]">
            <span className="px-2 py-0.5 rounded bg-[#0F4C81]/10 text-[#0F4C81] font-semibold">
              Critères sélectionnés
            </span>
            {selectedAgency && (
              <span>
                Agence : <strong>{selectedAgency}</strong>
              </span>
            )}
            {selectedAgency && selectedDate && <span className="text-[#71717A]">·</span>}
            {selectedDate && (
              <span>
                Départ souhaité : <strong>{selectedDate}</strong>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className="text-[#52525B] hover:text-[#09090B] underline"
          >
            Effacer ces paramètres
          </button>
        </div>
      )}

      {/* 2. SIMULATEUR DE BUDGET + BARRE DE FILTRES */}
      <section className="bg-white border border-[#E4E4E7] rounded-[8px] p-4 sm:p-5 space-y-4">
        {/* Ligne supérieure : Simulateur de durée et formule */}
        <div className="pb-4 border-b border-[#E4E4E7] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <label
                htmlFor="rental-days"
                className="text-xs font-medium text-[#09090B]"
              >
                Durée estimée :
              </label>
              <div className="inline-flex items-center border border-[#E4E4E7] rounded-[6px] bg-[#FAFAFA]">
                <button
                  type="button"
                  aria-label="Réduire d'un jour"
                  onClick={() => setRentalDays((d) => Math.max(1, d - 1))}
                  className="w-8 h-8 text-xs font-semibold text-[#09090B] hover:bg-[#E4E4E7]/50"
                >
                  −
                </button>
                <input
                  id="rental-days"
                  type="number"
                  min={1}
                  max={90}
                  value={rentalDays}
                  onChange={(e) =>
                    setRentalDays(Math.max(1, Math.min(90, Number(e.target.value) || 1)))
                  }
                  className="w-12 h-8 text-center text-xs font-semibold bg-white border-x border-[#E4E4E7] tabular-nums focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="Ajouter un jour"
                  onClick={() => setRentalDays((d) => Math.min(90, d + 1))}
                  className="w-8 h-8 text-xs font-semibold text-[#09090B] hover:bg-[#E4E4E7]/50"
                >
                  +
                </button>
              </div>
              <span className="text-xs text-[#71717A]">
                {rentalDays > 1 ? 'jours' : 'jour'}
              </span>
            </div>

            <div className="inline-flex rounded-[6px] border border-[#E4E4E7] bg-[#FAFAFA] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setDriverMode('with-driver')}
                className={`px-3 py-1.5 rounded-[4px] transition-colors ${
                  driverMode === 'with-driver'
                    ? 'bg-[#0F4C81] text-white font-medium'
                    : 'text-[#52525B] hover:text-[#09090B]'
                }`}
              >
                Avec chauffeur
              </button>
              <button
                type="button"
                onClick={() => setDriverMode('self-drive')}
                className={`px-3 py-1.5 rounded-[4px] transition-colors ${
                  driverMode === 'self-drive'
                    ? 'bg-[#0F4C81] text-white font-medium'
                    : 'text-[#52525B] hover:text-[#09090B]'
                }`}
              >
                Sans chauffeur
              </button>
            </div>
          </div>

          <p className="text-xs text-[#52525B]">
            Les totaux affichés ci-dessous incluent la durée ({rentalDays}j) et votre formule.
          </p>
        </div>

        {/* Onglets de catégories */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`px-3 py-1.5 text-xs rounded-[6px] border transition-colors ${
                  selectedCategory === category
                    ? 'bg-[#09090B] text-white border-[#09090B] font-medium'
                    : 'bg-[#FAFAFA] text-[#52525B] border-[#E4E4E7] hover:text-[#09090B]'
                }`}
              >
                {category}
              </button>
            ))}
          </div>

          <span className="text-xs font-medium text-[#52525B] tabular-nums">
            {filteredVehicles.length}{' '}
            {filteredVehicles.length > 1 ? 'véhicules affichés' : 'véhicule affiché'}
          </span>
        </div>

        {/* Filtres secondaires */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher modèle, option..."
            className="h-9 px-3 text-xs bg-[#FAFAFA] border border-[#E4E4E7] rounded-[6px] text-[#09090B] focus:bg-white focus:border-[#09090B] focus:outline-none"
          />

          <select
            aria-label="Filtrer par transmission"
            value={transmissionFilter}
            onChange={(e) => setTransmissionFilter(e.target.value)}
            className="h-9 px-3 text-xs bg-[#FAFAFA] border border-[#E4E4E7] rounded-[6px] text-[#09090B] focus:bg-white focus:border-[#09090B] focus:outline-none"
          >
            <option value="Toutes">Transmission : Toutes</option>
            <option value="Automatique">Automatique</option>
            <option value="Manuelle">Manuelle</option>
          </select>

          <select
            aria-label="Filtrer par carburant"
            value={fuelFilter}
            onChange={(e) => setFuelFilter(e.target.value)}
            className="h-9 px-3 text-xs bg-[#FAFAFA] border border-[#E4E4E7] rounded-[6px] text-[#09090B] focus:bg-white focus:border-[#09090B] focus:outline-none"
          >
            <option value="Tous">Carburant : Tous</option>
            <option value="Essence">Essence</option>
            <option value="Diesel">Diesel</option>
          </select>

          <select
            aria-label="Trier les véhicules"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="h-9 px-3 text-xs bg-[#FAFAFA] border border-[#E4E4E7] rounded-[6px] text-[#09090B] focus:bg-white focus:border-[#09090B] focus:outline-none"
          >
            <option value="default">Tri : Par défaut</option>
            <option value="price-asc">Prix journalier croissant</option>
            <option value="price-desc">Prix journalier décroissant</option>
            <option value="seats-desc">Nombre de places</option>
          </select>

          <label className="h-9 px-3 flex items-center gap-2 text-xs text-[#09090B] bg-[#FAFAFA] border border-[#E4E4E7] rounded-[6px] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
              className="rounded border-[#E4E4E7] accent-[#0F4C81]"
            />
            Disponibles uniquement
          </label>
        </div>

        {activeFiltersCount > 0 && (
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-xs font-medium text-[#0F4C81] hover:underline"
            >
              Réinitialiser les filtres ({activeFiltersCount})
            </button>
          </div>
        )}
      </section>

      {/* 3. RÉSULTATS : ÉTAT VIDE, GRILLE OU TABLEAU COMPARATIF */}
      {filteredVehicles.length === 0 ? (
        <section className="p-12 bg-white border border-[#E4E4E7] rounded-[8px] text-center space-y-3">
          <h2 className="text-base font-semibold text-[#09090B]">
            Aucun véhicule ne correspond à ces critères
          </h2>
          <p className="text-xs text-[#52525B] max-w-md mx-auto">
            Essayez d&apos;élargir votre recherche ou réinitialisez les filtres actifs pour afficher l&apos;ensemble de la flotte.
          </p>
          <div className="pt-2">
            <Button variant="secondary" size="sm" onClick={resetAllFilters}>
              Afficher toute la flotte
            </Button>
          </div>
        </section>
      ) : viewMode === 'grid' ? (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredVehicles.map((vehicle) => {
            const estimatedTotal = computeEstimatedTotal(vehicle);
            const mandatoryDriver = vehicle.driverDailySupplement === 0;

            return (
              <article
                key={vehicle.id}
                className="group bg-white border border-[#E4E4E7] rounded-[8px] overflow-hidden flex flex-col justify-between transition hover:border-[#09090B]/40"
              >
                <div>
                  <div className="relative aspect-[16/10] bg-[#F4F4F5] overflow-hidden">
                    <img
                      src={vehicle.imageUrl}
                      alt={vehicle.name}
                      className="w-full h-full object-cover transition duration-300 group-hover:scale-[1.02]"
                    />
                    <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-white/95 border border-[#E4E4E7] text-[11px] font-medium text-[#09090B]">
                        {vehicle.category}
                      </span>
                      {vehicle.available ? (
                        <span className="px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] font-medium text-[#065F46]">
                          Disponible
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-[#FEF2F2] border border-[#FECACA] text-[11px] font-medium text-[#B91C1C]">
                          En mission
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-5 space-y-3.5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-base font-semibold text-[#09090B]">
                          {vehicle.name}
                        </h2>
                        <span className="text-xs text-[#71717A] tabular-nums shrink-0">
                          {vehicle.year}
                        </span>
                      </div>
                      <p className="text-xs text-[#52525B] mt-1">
                        {vehicle.transmission} · {vehicle.fuel} · {vehicle.seats} places
                      </p>
                    </div>

                    {vehicle.features && vehicle.features.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {vehicle.features.map((feat) => (
                          <span
                            key={feat}
                            className="px-2 py-0.5 rounded bg-[#FAFAFA] border border-[#E4E4E7] text-[11px] text-[#52525B]"
                          >
                            {feat}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="pt-2 border-t border-[#E4E4E7] flex items-center justify-between text-[11px] text-[#52525B]">
                      <span>
                        Caution :{' '}
                        <strong className="text-[#09090B] tabular-nums">
                          {formatFcfa(vehicle.depositAmount)}
                        </strong>
                      </span>
                      <span className="tabular-nums">
                        {new Intl.NumberFormat('fr-FR').format(vehicle.mileageKm)} km
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-5 py-4 bg-[#FAFAFA] border-t border-[#E4E4E7] space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <p className="text-xs text-[#71717A]">Tarif de base</p>
                      <p className="text-sm font-semibold text-[#09090B] tabular-nums">
                        {formatFcfa(vehicle.dailyRate)}
                        <span className="text-xs font-normal text-[#71717A]"> / jour</span>
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-[11px] text-[#71717A]">
                        Total {rentalDays}j (
                        {mandatoryDriver || driverMode === 'with-driver'
                          ? 'avec chauffeur'
                          : 'sans chauffeur'}
                        )
                      </p>
                      <p className="text-sm font-semibold text-[#0F4C81] tabular-nums">
                        {formatFcfa(estimatedTotal)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-[#52525B] tabular-nums">
                      {mandatoryDriver
                        ? 'Chauffeur inclus d’office'
                        : `Option chauffeur : +${formatFcfa(vehicle.driverDailySupplement)}/j`}
                    </span>

                    <Link to={`/vehicules/${vehicle.slug}`}>
                      <Button variant="primary" size="sm">
                        Configurer →
                      </Button>
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        /* Vue Tableau Comparatif */
        <section className="bg-white border border-[#E4E4E7] rounded-[8px] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[11px] uppercase tracking-[0.06em] text-[#71717A]">
                <th className="py-3.5 px-4 font-semibold">Véhicule</th>
                <th className="py-3.5 px-4 font-semibold">Catégorie</th>
                <th className="py-3.5 px-4 font-semibold">Spécifications</th>
                <th className="py-3.5 px-4 font-semibold text-right">Tarif / jour</th>
                <th className="py-3.5 px-4 font-semibold text-right">Caution</th>
                <th className="py-3.5 px-4 font-semibold text-right">
                  Total ({rentalDays}j)
                </th>
                <th className="py-3.5 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {filteredVehicles.map((vehicle) => (
                <tr key={vehicle.id} className="hover:bg-[#FAFAFA]">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={vehicle.imageUrl}
                        alt={vehicle.name}
                        className="w-14 h-10 rounded object-cover bg-[#F4F4F5] shrink-0"
                      />
                      <div>
                        <p className="font-semibold text-[#09090B]">{vehicle.name}</p>
                        <p className="text-[11px] text-[#71717A] tabular-nums">
                          {vehicle.year} ·{' '}
                          {vehicle.available ? 'Disponible' : 'Indisponible'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-[#52525B]">{vehicle.category}</td>
                  <td className="py-3.5 px-4 text-[#52525B]">
                    {vehicle.seats} places · {vehicle.transmission} · {vehicle.fuel}
                  </td>
                  <td className="py-3.5 px-4 text-right font-medium text-[#09090B] tabular-nums">
                    {formatFcfa(vehicle.dailyRate)}
                  </td>
                  <td className="py-3.5 px-4 text-right text-[#52525B] tabular-nums">
                    {formatFcfa(vehicle.depositAmount)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-semibold text-[#0F4C81] tabular-nums">
                    {formatFcfa(computeEstimatedTotal(vehicle))}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <Link to={`/vehicules/${vehicle.slug}`}>
                      <Button variant="secondary" size="sm">
                        Choisir
                      </Button>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </main>
  );
};
