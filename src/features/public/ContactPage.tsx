import React, { useState } from 'react';
import { Button, InputField } from '../../design-system/primitives';
import { InteractiveMap } from '../../components/InteractiveMap';

export const ContactPage: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('Demande de devis entreprise');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim() || !message.trim()) {
      setError('Veuillez compléter votre nom, votre e-mail et votre message.');
      return;
    }
    setSent(true);
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <section className="lg:col-span-5 space-y-6">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
              Contact & Exploitation
            </span>
            <h1 className="mt-2 text-2xl font-semibold tracking-[-0.025em] text-[#09090B]">
              Échanger avec notre équipe
            </h1>
            <p className="mt-2 text-[13px] leading-relaxed text-[#52525B]">
              Pour toute réservation spécifique, mise à disposition de flotte ou assistance sur un dossier en cours.
            </p>
          </div>

          <dl className="pt-6 border-t border-[#E4E4E7] space-y-4 text-xs">
            <div>
              <dt className="text-[#71717A]">Agence principale</dt>
              <dd className="mt-0.5 font-medium text-[#09090B]">
                Quartier Bastos, Yaoundé — Cameroun
              </dd>
            </div>
            <div>
              <dt className="text-[#71717A]">Ligne directe exploitation</dt>
              <dd className="mt-0.5 font-medium text-[#09090B] tabular-nums">
                +237 689 56 84 81
              </dd>
            </div>
            <div>
              <dt className="text-[#71717A]">Messagerie</dt>
              <dd className="mt-0.5 font-medium text-[#09090B]">
                contact@autofleet.cm
              </dd>
            </div>
            <div>
              <dt className="text-[#71717A]">Horaires d&apos;accueil</dt>
              <dd className="mt-0.5 text-[#52525B]">
                Lundi – Samedi : 07h30 à 20h00 (Astreinte 24h/24 pour réservations actives)
              </dd>
            </div>
          </dl>
        </section>

        <section className="lg:col-span-7">
          {sent ? (
            <div className="p-8 bg-white border border-[#E4E4E7] rounded-[8px] space-y-3">
              <h2 className="text-base font-semibold text-[#09090B]">
                Message transmis à notre équipe
              </h2>
              <p className="text-[13px] text-[#52525B]">
                Nous avons bien reçu votre demande concernant « {subject} ». Un responsable vous répondra à l&apos;adresse <span className="font-medium text-[#09090B]">{email}</span>.
              </p>
              <div className="pt-2">
                <Button variant="secondary" size="sm" onClick={() => setSent(false)}>
                  Envoyer un autre message
                </Button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="p-6 sm:p-8 bg-white border border-[#E4E4E7] rounded-[8px] space-y-4"
            >
              {error && (
                <div
                  role="alert"
                  className="p-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-[6px]"
                >
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <InputField
                  label="Nom complet ou société"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
                <InputField
                  label="Adresse e-mail"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-[#09090B]">
                  Objet de la demande
                </label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="h-10 px-3 text-[13px] bg-white border border-[#E4E4E7] rounded-[6px] focus:outline-none focus:border-[#09090B]"
                >
                  <option value="Demande de devis entreprise">Demande de devis entreprise</option>
                  <option value="Location avec chauffeur">Location avec chauffeur</option>
                  <option value="Suivi d'une réservation">Suivi d&apos;une réservation</option>
                  <option value="Partenariat chauffeur">Partenariat chauffeur</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-[#09090B]">
                  Message
                </label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Précisez les dates souhaitées, le type de véhicule ou vos contraintes..."
                  className="p-3 text-[13px] bg-white border border-[#E4E4E7] rounded-[6px] focus:outline-none focus:border-[#09090B]"
                  required
                />
              </div>

              <Button type="submit" className="w-full sm:w-auto">
                Envoyer la demande
              </Button>
            </form>
          )}
        </section>
      </div>

      <InteractiveMap />
    </main>
  );
};
