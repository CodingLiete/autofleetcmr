import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { Button, InputField } from '../../design-system/primitives';

type RegistrationRole = 'CLIENT' | 'DRIVER';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshSession } = useAuth();
  const [role, setRole] = useState<RegistrationRole>('CLIENT');
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    licenseNumber: '',
    licenseCategory: 'B',
    experienceYears: '3',
    specialty: 'VIP / Berline',
    acceptTerms: false,
  });
  const [licenseFile, setLicenseFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!form.firstName.trim()) nextErrors.firstName = 'Prénom requis.';
    if (!form.lastName.trim()) nextErrors.lastName = 'Nom requis.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      nextErrors.email = 'Adresse e-mail invalide.';
    }
    if (!form.phone.trim()) nextErrors.phone = 'Numéro de téléphone requis.';
    if (form.password.length < 8) {
      nextErrors.password = 'Minimum 8 caractères requis.';
    }
    if (form.password !== form.confirmPassword) {
      nextErrors.confirmPassword = 'Les mots de passe ne correspondent pas.';
    }
    if (!form.acceptTerms) {
      nextErrors.acceptTerms = 'Vous devez accepter les conditions générales.';
    }

    if (role === 'DRIVER') {
      if (!form.licenseNumber.trim()) {
        nextErrors.licenseNumber = 'Numéro de permis de conduire requis.';
      }
      if (!licenseFile) {
        nextErrors.licenseFile = 'Copie du permis de conduire obligatoire (PDF, JPG, PNG).';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const payload = new FormData();
      payload.append('role', role);
      payload.append('firstName', form.firstName.trim());
      payload.append('lastName', form.lastName.trim());
      payload.append('email', form.email.trim());
      payload.append('phone', form.phone.trim());
      payload.append('password', form.password);

      if (role === 'DRIVER' && licenseFile) {
        payload.append('licenseNumber', form.licenseNumber.trim());
        payload.append('licenseCategory', form.licenseCategory);
        payload.append('experienceYears', form.experienceYears);
        payload.append('specialty', form.specialty);
        payload.append('licenseDocument', licenseFile);
      }

      const res = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'include',
        body: payload,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Erreur lors de la création du compte.");
      }

      await refreshSession();
      navigate(role === 'DRIVER' ? '/statut-candidature' : '/client/reservations', {
        replace: true,
      });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Erreur serveur.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center px-4 py-12 bg-[#FAFAFA]">
      <div className="w-full max-w-[480px] mx-auto">
        <div className="mb-6">
          <Link to="/" className="text-base font-semibold tracking-tight text-[#09090B]">
            AUTO<span className="text-[#0F4C81]">FLEET</span>
          </Link>
          <h1 className="mt-5 text-xl font-semibold tracking-tight text-[#09090B]">
            Créer un compte
          </h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Sélectionnez votre profil pour adapter le formulaire d'inscription.
          </p>
        </div>

        {/* Sélecteur de profil segmenté (Client / Chauffeur uniquement) */}
        <div
          role="tablist"
          aria-label="Type de compte"
          className="grid grid-cols-2 p-1 mb-6 bg-[#F4F4F5] border border-[#E4E4E7] rounded-[6px]"
        >
          {(
            [
              { id: 'CLIENT', label: 'Client / Locataire' },
              { id: 'DRIVER', label: 'Chauffeur professionnel' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={role === tab.id}
              onClick={() => {
                setRole(tab.id);
                setErrors({});
              }}
              className={`h-9 text-xs font-medium rounded-[4px] transition-colors ${
                role === tab.id
                  ? 'bg-white text-[#09090B] border border-[#E4E4E7]'
                  : 'text-[#52525B] hover:text-[#09090B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="p-6 bg-white border border-[#E4E4E7] rounded-[8px] space-y-4"
        >
          {serverError && (
            <div
              role="alert"
              className="p-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-[6px]"
            >
              {serverError}
            </div>
          )}

          {/* Bloc 1 : Identité */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InputField
              label="Prénom"
              value={form.firstName}
              error={errors.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
            />
            <InputField
              label="Nom"
              value={form.lastName}
              error={errors.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InputField
              label="Adresse e-mail"
              type="email"
              value={form.email}
              error={errors.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <InputField
              label="Téléphone"
              type="tel"
              placeholder="+237 6XX XXX XXX"
              value={form.phone}
              error={errors.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>

          {/* Bloc 2 : Parcours conditionnel Chauffeur */}
          {role === 'DRIVER' && (
            <div className="pt-4 border-t border-[#E4E4E7] space-y-4">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                  Dossier professionnel & habilitation
                </h2>
                <p className="text-xs text-[#71717A] mt-0.5">
                  Votre dossier sera vérifié par un administrateur avant l'activation de vos missions.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <InputField
                  label="N° de permis de conduire"
                  value={form.licenseNumber}
                  error={errors.licenseNumber}
                  onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                />
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-[#09090B]">
                    Catégorie & Spécialité
                  </label>
                  <select
                    value={form.specialty}
                    onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                    className="h-10 px-3 text-sm bg-white border border-[#E4E4E7] rounded-[6px] focus:outline-none focus:border-[#0F4C81]"
                  >
                    <option value="VIP / Berline">Permis B — Berline & VIP</option>
                    <option value="4x4 / Tout-terrain">Permis B — 4x4 & Tout-terrain</option>
                    <option value="Transport Collectif">Permis D — Minibus & Coaster</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-[#09090B]">
                  Justificatif de permis (Recto/Verso)
                </label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setLicenseFile(e.target.files?.[0] || null)}
                  className="text-xs text-[#52525B] file:mr-3 file:py-2 file:px-3 file:rounded-[6px] file:border file:border-[#E4E4E7] file:text-xs file:font-medium file:bg-[#FAFAFA] file:text-[#09090B] hover:file:bg-[#F4F4F5]"
                />
                {errors.licenseFile && (
                  <p className="text-xs text-[#B91C1C]">{errors.licenseFile}</p>
                )}
              </div>
            </div>
          )}

          {/* Bloc 3 : Sécurité */}
          <div className="pt-4 border-t border-[#E4E4E7] grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InputField
              label="Mot de passe"
              type="password"
              hint="8 caractères minimum"
              value={form.password}
              error={errors.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <InputField
              label="Confirmation"
              type="password"
              value={form.confirmPassword}
              error={errors.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
            />
          </div>

          <div className="pt-2">
            <label className="flex items-start gap-2.5 text-xs text-[#52525B] cursor-pointer">
              <input
                type="checkbox"
                checked={form.acceptTerms}
                onChange={(e) => setForm({ ...form, acceptTerms: e.target.checked })}
                className="mt-0.5 rounded border-[#D4D4D8]"
              />
              <span>
                J'accepte les conditions générales d'utilisation et la politique de confidentialité.
              </span>
            </label>
            {errors.acceptTerms && (
              <p className="mt-1 text-xs text-[#B91C1C]">{errors.acceptTerms}</p>
            )}
          </div>

          <Button type="submit" isLoading={isSubmitting} className="w-full">
            {role === 'DRIVER' ? 'Soumettre ma candidature' : 'Créer mon compte client'}
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-[#52525B]">
          Déjà inscrit ?{' '}
          <Link to="/connexion" className="font-medium text-[#09090B] underline">
            Se connecter
          </Link>
        </p>
      </div>
    </div>
  );
};
