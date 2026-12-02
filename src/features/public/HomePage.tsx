import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../design-system/primitives';
import { DetailedVehicle } from './VehicleDetailPage';
import { InteractiveMap } from '../../components/InteractiveMap';

interface HomePageProps {
  featuredVehicles: DetailedVehicle[];
}

const CATEGORIES = ['Tout', 'Berline', 'SUV & 4x4', 'Pick-up', 'Minibus & Bus'];

const SERVICE_PILLARS = [
  {
    code: '01',
    title: 'Location Libre & Longue Durée',
    description:
      'Véhicules récents révisés avant chaque départ, kilométrage maîtrisé, assurance tous risques et assistance dépannage incluse.',
  },
  {
    code: '02',
    title: 'Chauffeurs Protocolaires & VIP',
    description:
      'Chauffeurs expérimentés, ponctuels et formés aux déplacements diplomatiques, transferts aéroport Nsimalen et délégations.',
  },
  {
    code: '03',
    title: 'Flotte Entreprises & Missions Terrain',
    description:
      '4x4 et pick-up équipés pour les liaisons interurbaines et chantiers, avec facturation centralisée et suivi GPS en temps réel.',
  },
];

const BOOKING_STEPS = [
  {
    step: 'Étape 1',
    title: 'Sélectionnez le véhicule',
    detail: 'Filtrez par catégorie, comparez les tarifs journaliers et choisissez l’option avec ou sans chauffeur.',
  },
  {
    step: 'Étape 2',
    title: 'Validez votre dossier',
    detail: 'Renseignez vos dates et votre point de retrait (agence Bastos, aéroport ou livraison à domicile).',
  },
  {
    step: 'Étape 3',
    title: 'Prenez la route sereinement',
    detail: 'Remise des clés rapide ou suivi en direct de l’approche de votre chauffeur depuis votre espace client.',
  },
];

function formatFcfa(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} FCFA`;
}

export const HomePage: React.FC<HomePageProps> = ({ featuredVehicles }) => {
  const navigate = useNavigate();

  // États du module de recherche rapide
  const [pickupLocation, setPickupLocation] = useState('Yaoundé — Agence Bastos');
  const [selectedCategory, setSelectedCategory] = useState('Tout');
  const [withDriver, setWithDriver] = useState('with-driver');
  const [pickupDate, setPickupDate] = useState('');

  // Filtre de la vitrine flotte
  const [activeTab, setActiveTab] = useState('Tout');

  const spotlightVehicle = featuredVehicles[1] ?? featuredVehicles[0];

  const visibleVehicles =
    activeTab === 'Tout'
      ? featuredVehicles
      : featuredVehicles.filter((v) => v.category === activeTab);

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (pickupLocation) params.set('agency', pickupLocation);
    if (selectedCategory !== 'Tout') params.set('category', selectedCategory);
    if (withDriver) params.set('driver', withDriver);
    if (pickupDate) params.set('date', pickupDate);
    navigate(`/catalogue?${params.toString()}`);
  };

  return (
    <main className="space-y-20 pb-8">
      {/* 1. HERO SECTION + RECHERCHE RAPIDE */}
      <section className="bg-white border-b border-[#E4E4E7]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Colonne gauche : Proposition de valeur */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAFAFA] border border-[#E4E4E7] text-[11px] font-medium text-[#52525B]">
                <span className="w-2 h-2 rounded-full bg-[#0F4C81]" />
                Yaoundé · Aéroport Nsimalen · Douala
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-[-0.03em] leading-[1.12] text-[#09090B]">
                La mobilité professionnelle et exécutive, sans compromis.
              </h1>

              <p className="text-sm sm:text-[15px] leading-relaxed text-[#52525B] max-w-2xl">
                Louez une berline, un SUV 4x4 ou un minibus avec chauffeur certifié. Tarification transparente en FCFA, disponibilité immédiate et suivi opérationnel 24h/24.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/catalogue">
                  <Button variant="primary">Explorer toute la flotte</Button>
                </Link>
                <Link to="/contact">
                  <Button variant="secondary">Demander un devis entreprise</Button>
                </Link>
              </div>

              {/* Indicateurs clés */}
              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-[#E4E4E7] max-w-xl">
                <div>
                  <p className="text-lg sm:text-xl font-semibold text-[#09090B] tabular-nums">
                    35 000 <span className="text-xs font-normal text-[#71717A]">FCFA</span>
                  </p>
                  <p className="text-xs text-[#52525B] mt-0.5">Tarif journalier dès</p>
                </div>
                <div>
                  <p className="text-lg sm:text-xl font-semibold text-[#09090B] tabular-nums">
                    &lt; 30 min
                  </p>
                  <p className="text-xs text-[#52525B] mt-0.5">Mise à disposition</p>
                </div>
                <div>
                  <p className="text-lg sm:text-xl font-semibold text-[#09090B] tabular-nums">
                    24h/24
                  </p>
                  <p className="text-xs text-[#52525B] mt-0.5">Astreinte & support</p>
                </div>
              </div>
            </div>

            {/* Colonne droite : Véhicule mis en avant */}
            {spotlightVehicle && (
              <div className="lg:col-span-5">
                <div className="bg-[#FAFAFA] border border-[#E4E4E7] rounded-[10px] overflow-hidden shadow-sm">
                  <div className="relative aspect-[16/10] bg-[#E4E4E7] overflow-hidden">
                    <img
                      src={spotlightVehicle.imageUrl}
                      alt={spotlightVehicle.name}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#09090B]/90 text-white text-[11px] font-medium">
                      Sélection Exécutive · {spotlightVehicle.category}
                    </span>
                  </div>
                  <div className="p-5 bg-white space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h2 className="text-base font-semibold text-[#09090B]">
                          {spotlightVehicle.name}
                        </h2>
                        <p className="text-xs text-[#52525B] mt-0.5">
                          {spotlightVehicle.transmission} · {spotlightVehicle.fuel} ·{' '}
                          {spotlightVehicle.seats} places
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-semibold text-[#0F4C81] tabular-nums">
                          {formatFcfa(spotlightVehicle.dailyRate)}
                        </p>
                        <p className="text-[11px] text-[#71717A]">par jour</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[#E4E4E7]">
                      <span className="text-xs text-[#52525B]">
                        Option chauffeur :{' '}
                        <strong className="text-[#09090B] tabular-nums">
                          +{formatFcfa(spotlightVehicle.driverDailySupplement)}/j
                        </strong>
                      </span>
                      <Link
                        to={`/vehicules/${spotlightVehicle.slug}`}
                        className="text-xs font-medium text-[#09090B] hover:text-[#0F4C81] underline"
                      >
                        Réserver ce modèle →
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Barre de recherche rapide */}
          <form
            onSubmit={handleQuickSearch}
            className="mt-10 p-4 sm:p-5 bg-[#FAFAFA] border border-[#E4E4E7] rounded-[8px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#71717A]">
                Lieu de prise en charge
              </label>
              <select
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                className="h-10 px-3 text-xs bg-white border border-[#E4E4E7] rounded-[6px] text-[#09090B] focus:outline-none focus:border-[#09090B]"
              >
                <option value="Yaoundé — Agence Bastos">Yaoundé — Agence Bastos</option>
                <option value="Aéroport International Nsimalen">Aéroport Nsimalen</option>
                <option value="Douala — Hub Bonanjo">Douala — Hub Bonanjo</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#71717A]">
                Catégorie
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="h-10 px-3 text-xs bg-white border border-[#E4E4E7] rounded-[6px] text-[#09090B] focus:outline-none focus:border-[#09090B]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'Tout' ? 'Toutes les catégories' : cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#71717A]">
                Formule
              </label>
              <select
                value={withDriver}
                onChange={(e) => setWithDriver(e.target.value)}
                className="h-10 px-3 text-xs bg-white border border-[#E4E4E7] rounded-[6px] text-[#09090B] focus:outline-none focus:border-[#09090B]"
              >
                <option value="with-driver">Avec chauffeur professionnel</option>
                <option value="self-drive">Conduite libre (sans chauffeur)</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#71717A]">
                Date de départ
              </label>
              <input
                type="date"
                value={pickupDate}
                onChange={(e) => setPickupDate(e.target.value)}
                className="h-10 px-3 text-xs bg-white border border-[#E4E4E7] rounded-[6px] text-[#09090B] focus:outline-none focus:border-[#09090B]"
              />
            </div>

            <Button type="submit" variant="primary" className="w-full h-10">
              Voir les disponibilités
            </Button>
          </form>
        </div>
      </section>

      {/* 2. VITRINE DE LA FLOTTE FILTRABLE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
              Flotte Disponible
            </span>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-[#09090B]">
              Des véhicules adaptés à chaque mission
            </h2>
          </div>

          {/* Onglets de catégories */}
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setActiveTab(category)}
                className={`px-3.5 py-1.5 text-xs rounded-[6px] border transition-colors ${
                  activeTab === category
                    ? 'bg-[#09090B] text-white border-[#09090B] font-medium'
                    : 'bg-white text-[#52525B] border-[#E4E4E7] hover:text-[#09090B]'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleVehicles.map((vehicle) => (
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
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-white/95 border border-[#E4E4E7] text-[11px] font-medium text-[#09090B]">
                      {vehicle.category}
                    </span>
                    {vehicle.available && (
                      <span className="px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] font-medium text-[#065F46]">
                        Disponible
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-5 space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-[#09090B]">
                        {vehicle.name}
                      </h3>
                      <span className="text-xs text-[#71717A] tabular-nums">
                        {vehicle.year}
                      </span>
                    </div>
                    <p className="text-xs text-[#52525B] mt-1">
                      {vehicle.transmission} · {vehicle.fuel} · {vehicle.seats} places
                    </p>
                  </div>

                  {vehicle.features && vehicle.features.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {vehicle.features.slice(0, 3).map((feat) => (
                        <span
                          key={feat}
                          className="px-2 py-0.5 rounded bg-[#FAFAFA] border border-[#E4E4E7] text-[11px] text-[#52525B]"
                        >
                          {feat}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="px-5 py-4 bg-[#FAFAFA] border-t border-[#E4E4E7] flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#09090B] tabular-nums">
                    {formatFcfa(vehicle.dailyRate)}
                    <span className="text-xs font-normal text-[#71717A]"> / jour</span>
                  </p>
                  <p className="text-[11px] text-[#52525B] tabular-nums">
                    {vehicle.driverDailySupplement === 0
                      ? 'Chauffeur inclus'
                      : `Chauffeur : +${formatFcfa(vehicle.driverDailySupplement)}/j`}
                  </p>
                </div>

                <Link to={`/vehicules/${vehicle.slug}`}>
                  <Button variant="secondary" size="sm">
                    Détails
                  </Button>
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. ENGAGEMENTS & SERVICES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-[#E4E4E7] rounded-[8px] p-6 sm:p-10 space-y-8">
          <div className="max-w-2xl">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
              Standards d&apos;exploitation
            </span>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-[#09090B]">
              Conçu pour les exigences des entreprises et voyageurs
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-2">
            {SERVICE_PILLARS.map((item) => (
              <div key={item.code} className="space-y-2.5">
                <span className="inline-block font-mono text-xs font-semibold text-[#0F4C81]">
                  {item.code}
                </span>
                <h3 className="text-sm font-semibold text-[#09090B]">{item.title}</h3>
                <p className="text-xs leading-relaxed text-[#52525B]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          {/* Parcours en 3 étapes */}
          <div className="pt-8 border-t border-[#E4E4E7] grid grid-cols-1 md:grid-cols-3 gap-6">
            {BOOKING_STEPS.map((s) => (
              <div
                key={s.step}
                className="p-4 rounded-[6px] bg-[#FAFAFA] border border-[#E4E4E7] space-y-1.5"
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0F4C81]">
                  {s.step}
                </span>
                <h4 className="text-xs font-semibold text-[#09090B]">{s.title}</h4>
                <p className="text-xs leading-relaxed text-[#52525B]">{s.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. CARTE INTERACTIVE DU RÉSEAU */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <InteractiveMap />
      </section>

      {/* 5. BANNIÈRE D'APPEL À L'ACTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#09090B] text-white rounded-[10px] p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A1A1AA]">
              Compte Client & Chauffeur Partenaire
            </p>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em]">
              Prêt à planifier votre prochain déplacement ?
            </h2>
            <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
              Créez votre espace personnel pour réserver en quelques clics, suivre l’arrivée de votre chauffeur en direct ou rejoindre notre réseau de conducteurs agréés.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <Link to="/inscription">
              <Button variant="secondary">Créer un compte</Button>
            </Link>
            <Link to="/catalogue">
              <Button variant="primary">Voir les véhicules</Button>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
};
