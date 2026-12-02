import React, { useState } from 'react';
import {
  Button,
  InputField,
  StatusIndicator,
  EmptyState,
} from '../../design-system/primitives';
import { DetailedVehicle } from '../public/VehicleDetailPage';

export type VehiclePayload = Omit<DetailedVehicle, 'id' | 'slug'> & {
  plateNumber?: string;
};

interface AdminFleetManagerProps {
  vehicles: DetailedVehicle[];
  onCreateVehicle: (data: VehiclePayload) => Promise<void>;
  onUpdateVehicle: (id: string, data: Partial<VehiclePayload>) => Promise<void>;
  onDeleteVehicle: (id: string) => Promise<void>;
  currency?: string;
}

const PRESET_IMAGES = [
  {
    label: 'Toyota Corolla (Berline)',
    url: new URL('../../assets/images/toyota_corolla_berline_1793821292455.jpg', import.meta.url).href,
  },
  {
    label: 'Mercedes Classe C AMG',
    url: new URL('../../assets/images/mercedes_classe_c_amg_1793821314030.jpg', import.meta.url).href,
  },
  {
    label: 'Lexus RX 350 F-Sport',
    url: new URL('../../assets/images/lexus_rx350_fsport_1793821296369.jpg', import.meta.url).href,
  },
  {
    label: 'Toyota Prado TXL',
    url: new URL('../../assets/images/toyota_prado_txl_1793821294558.jpg', import.meta.url).href,
  },
  {
    label: 'Ford Ranger Wildtrak',
    url: new URL('../../assets/images/ford_ranger_wildtrak_1793821300403.jpg', import.meta.url).href,
  },
  {
    label: 'Toyota Hilux 4x4',
    url: new URL('../../assets/images/toyota_hilux_4x4_1793821297338.jpg', import.meta.url).href,
  },
  {
    label: 'Toyota Hiace Minibus',
    url: new URL('../../assets/images/toyota_hiace_minibus_1793821299832.jpg', import.meta.url).href,
  },
  {
    label: 'Toyota Coaster Bus',
    url: new URL('../../assets/images/toyota_coaster_bus_1793821300182.jpg', import.meta.url).href,
  },
];

const EMPTY_FORM: VehiclePayload = {
  name: '',
  category: 'Berline',
  transmission: 'Automatique',
  seats: 5,
  fuel: 'Essence',
  dailyRate: 45000,
  driverDailySupplement: 15000,
  depositAmount: 200000,
  year: 2024,
  mileageKm: 15000,
  features: ['Climatisation', 'Bluetooth', 'GPS'],
  imageUrl: PRESET_IMAGES[0].url,
  available: true,
  driverIncludedOption: true,
  plateNumber: '',
};

export const AdminFleetManager: React.FC<AdminFleetManagerProps> = ({
  vehicles,
  onCreateVehicle,
  onUpdateVehicle,
  onDeleteVehicle,
  currency = 'FCFA',
}) => {
  const [search, setSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<DetailedVehicle | null>(null);
  const [form, setForm] = useState<VehiclePayload>(EMPTY_FORM);
  const [featuresText, setFeaturesText] = useState(EMPTY_FORM.features.join(', '));
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = vehicles.filter(
    (v) =>
      v.name.toLowerCase().includes(search.toLowerCase()) ||
      v.category.toLowerCase().includes(search.toLowerCase())
  );

  const openCreateDrawer = () => {
    setEditingVehicle(null);
    setForm(EMPTY_FORM);
    setFeaturesText(EMPTY_FORM.features.join(', '));
    setError(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (vehicle: DetailedVehicle) => {
    setEditingVehicle(vehicle);
    const currentFeatures = vehicle.features || [];
    setForm({
      name: vehicle.name,
      category: vehicle.category,
      transmission: vehicle.transmission,
      seats: vehicle.seats,
      fuel: vehicle.fuel,
      dailyRate: vehicle.dailyRate,
      driverDailySupplement: vehicle.driverDailySupplement ?? 15000,
      depositAmount: vehicle.depositAmount ?? 200000,
      year: vehicle.year ?? 2024,
      mileageKm: vehicle.mileageKm ?? 0,
      features: currentFeatures,
      imageUrl: vehicle.imageUrl,
      available: vehicle.available,
      driverIncludedOption: vehicle.driverIncludedOption,
      plateNumber: (vehicle as DetailedVehicle & { plateNumber?: string }).plateNumber || '',
    });
    setFeaturesText(currentFeatures.join(', '));
    setError(null);
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!form.name.trim()) {
      setError('Le modèle du véhicule est obligatoire.');
      return;
    }
    if (form.dailyRate <= 0 || Number.isNaN(form.dailyRate)) {
      setError('Le tarif journalier doit être supérieur à 0.');
      return;
    }

    const payload: VehiclePayload = {
      ...form,
      features: featuresText
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    };

    setIsSaving(true);
    try {
      if (editingVehicle) {
        await onUpdateVehicle(editingVehicle.id, payload);
      } else {
        await onCreateVehicle(payload);
      }
      setDrawerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de l’enregistrement.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleAvailability = async (vehicle: DetailedVehicle) => {
    setBusyId(vehicle.id);
    try {
      await onUpdateVehicle(vehicle.id, { available: !vehicle.available });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (vehicle: DetailedVehicle) => {
    if (!window.confirm(`Supprimer définitivement « ${vehicle.name} » de la flotte ?`)) {
      return;
    }
    setBusyId(vehicle.id);
    try {
      await onDeleteVehicle(vehicle.id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#09090B]">
            Gestion de la flotte ({vehicles.length})
          </h2>
          <p className="text-xs text-[#71717A]">
            Ajoutez des véhicules, ajustez les tarifs et gérez la disponibilité en temps réel.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un modèle..."
            className="h-9 px-3 text-xs bg-white border border-[#E4E4E7] rounded-[6px] w-48 sm:w-60 focus:outline-none focus:border-[#09090B]"
          />
          <Button variant="primary" size="md" onClick={openCreateDrawer}>
            + Ajouter un véhicule
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Aucun véhicule trouvé"
          description="Aucun véhicule ne correspond à votre recherche ou la flotte est vide."
          action={
            <Button variant="primary" onClick={openCreateDrawer}>
              Ajouter le premier véhicule
            </Button>
          }
        />
      ) : (
        <div className="bg-white border border-[#E4E4E7] rounded-[8px] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                <th className="py-3 px-4">Véhicule</th>
                <th className="py-3 px-4">Configuration</th>
                <th className="py-3 px-4">Tarif / Jour</th>
                <th className="py-3 px-4">Statut</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7] text-[13px]">
              {filtered.map((vehicle) => (
                <tr key={vehicle.id} className="hover:bg-[#FAFAFA] transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={vehicle.imageUrl}
                        alt={vehicle.name}
                        className="w-14 h-10 object-cover rounded-[4px] border border-[#E4E4E7] bg-[#F4F4F5] shrink-0"
                      />
                      <div>
                        <div className="font-medium text-[#09090B]">{vehicle.name}</div>
                        <div className="text-xs text-[#71717A]">
                          {vehicle.category} · {vehicle.year}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#52525B]">
                    {vehicle.transmission} · {vehicle.seats} places · {vehicle.fuel}
                  </td>
                  <td className="py-3 px-4 font-medium text-[#09090B] tabular-nums">
                    {vehicle.dailyRate.toLocaleString('fr-FR')} {currency}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      disabled={busyId === vehicle.id}
                      onClick={() => handleToggleAvailability(vehicle)}
                      title="Cliquer pour basculer la disponibilité"
                      className="cursor-pointer hover:opacity-80 disabled:opacity-50"
                    >
                      <StatusIndicator
                        tone={vehicle.available ? 'success' : 'neutral'}
                        label={vehicle.available ? 'Disponible' : 'Indisponible'}
                      />
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openEditDrawer(vehicle)}
                      >
                        Modifier
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busyId === vehicle.id}
                        onClick={() => handleDelete(vehicle)}
                        className="text-[#B91C1C] hover:bg-[#FEF2F2]"
                      >
                        Supprimer
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex justify-end bg-black/35"
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg bg-white h-full border-l border-[#E4E4E7] flex flex-col justify-between overflow-y-auto"
          >
            <div className="p-6 space-y-5">
              <div className="pb-4 border-b border-[#E4E4E7] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-[#09090B]">
                    {editingVehicle ? `Modifier : ${editingVehicle.name}` : 'Nouveau véhicule'}
                  </h3>
                  <p className="text-xs text-[#71717A] mt-0.5">
                    Les modifications sont immédiatement visibles dans le catalogue public.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="text-xs font-medium text-[#52525B] hover:text-[#09090B]"
                >
                  Fermer
                </button>
              </div>

              {error && (
                <div className="p-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-[6px]">
                  {error}
                </div>
              )}

              <InputField
                label="Modèle et finition"
                placeholder="Ex: Toyota Land Cruiser Prado TXL"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-medium text-[#09090B]">Catégorie</label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        category: e.target.value as VehiclePayload['category'],
                      })
                    }
                    className="h-10 px-3 text-[13px] bg-white border border-[#E4E4E7] rounded-[6px]"
                  >
                    <option value="Berline">Berline</option>
                    <option value="SUV & 4x4">SUV & 4x4</option>
                    <option value="Pick-up">Pick-up</option>
                    <option value="Minibus & Bus">Minibus & Bus</option>
                  </select>
                </div>

                <InputField
                  label={`Tarif journalier (${currency})`}
                  type="number"
                  min={1000}
                  step={500}
                  value={form.dailyRate}
                  onChange={(e) => setForm({ ...form, dailyRate: Number(e.target.value) })}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <InputField
                  label={`Supplément chauffeur / jour (${currency})`}
                  type="number"
                  min={0}
                  step={500}
                  value={form.driverDailySupplement}
                  onChange={(e) =>
                    setForm({ ...form, driverDailySupplement: Number(e.target.value) })
                  }
                />

                <InputField
                  label={`Caution (${currency})`}
                  type="number"
                  min={0}
                  step={5000}
                  value={form.depositAmount}
                  onChange={(e) => setForm({ ...form, depositAmount: Number(e.target.value) })}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <InputField
                  label="Année"
                  type="number"
                  min={2005}
                  max={2030}
                  value={form.year}
                  onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
                />

                <InputField
                  label="Kilométrage (km)"
                  type="number"
                  min={0}
                  step={500}
                  value={form.mileageKm}
                  onChange={(e) => setForm({ ...form, mileageKm: Number(e.target.value) })}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-medium text-[#09090B]">Boîte</label>
                  <select
                    value={form.transmission}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        transmission: e.target.value as 'Automatique' | 'Manuelle',
                      })
                    }
                    className="h-10 px-2.5 text-[13px] bg-white border border-[#E4E4E7] rounded-[6px]"
                  >
                    <option value="Automatique">Automatique</option>
                    <option value="Manuelle">Manuelle</option>
                  </select>
                </div>

                <InputField
                  label="Places"
                  type="number"
                  min={2}
                  max={60}
                  value={form.seats}
                  onChange={(e) => setForm({ ...form, seats: Number(e.target.value) })}
                />

                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-medium text-[#09090B]">Motorisation</label>
                  <select
                    value={form.fuel}
                    onChange={(e) => setForm({ ...form, fuel: e.target.value })}
                    className="h-10 px-2.5 text-[13px] bg-white border border-[#E4E4E7] rounded-[6px]"
                  >
                    <option value="Essence">Essence</option>
                    <option value="Diesel">Diesel</option>
                    <option value="Hybride">Hybride</option>
                  </select>
                </div>
              </div>

              <InputField
                label="Équipements inclus (séparés par des virgules)"
                placeholder="Climatisation, GPS, Caméra de recul, Cuir"
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
              />

              <div className="pt-3 border-t border-[#E4E4E7] space-y-2">
                <label className="text-[13px] font-medium text-[#09090B]">
                  Visuel du véhicule
                </label>
                <select
                  value={
                    PRESET_IMAGES.some((p) => p.url === form.imageUrl) ? form.imageUrl : 'CUSTOM'
                  }
                  onChange={(e) => {
                    if (e.target.value !== 'CUSTOM') {
                      setForm({ ...form, imageUrl: e.target.value });
                    }
                  }}
                  className="w-full h-10 px-3 text-[13px] bg-white border border-[#E4E4E7] rounded-[6px]"
                >
                  {PRESET_IMAGES.map((img) => (
                    <option key={img.label} value={img.url}>
                      {img.label}
                    </option>
                  ))}
                  <option value="CUSTOM">URL externe personnalisée</option>
                </select>

                <InputField
                  label="URL de l'image"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                />
              </div>

              <div className="pt-3 border-t border-[#E4E4E7] space-y-2.5">
                <label className="flex items-center gap-2.5 text-xs text-[#09090B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.available}
                    onChange={(e) => setForm({ ...form, available: e.target.checked })}
                    className="rounded border-[#D4D4D8]"
                  />
                  Disponible immédiatement à la réservation
                </label>

                <label className="flex items-center gap-2.5 text-xs text-[#09090B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.driverIncludedOption}
                    onChange={(e) =>
                      setForm({ ...form, driverIncludedOption: e.target.checked })
                    }
                    className="rounded border-[#D4D4D8]"
                  />
                  Éligible à l&apos;option mise à disposition avec chauffeur
                </label>
              </div>
            </div>

            <div className="p-6 border-t border-[#E4E4E7] bg-[#FAFAFA] flex items-center justify-end gap-3">
              <Button type="button" variant="secondary" onClick={() => setDrawerOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" variant="primary" isLoading={isSaving}>
                {editingVehicle ? 'Enregistrer les modifications' : 'Ajouter à la flotte'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
