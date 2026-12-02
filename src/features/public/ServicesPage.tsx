import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../design-system/primitives';

const SERVICES = [
  {
    code: '01',
    title: 'Location courte et moyenne durée',
    summary:
      'Mise à disposition de berlines, SUV 4x4 et utilitaires inspectés avant chaque remise de clés, avec kilométrage clair et assurance incluse.',
    details: ['Inspection mécanique 24 points', 'Assurance tous risques incluse', 'Assistance routière 24h/24'],
  },
  {
    code: '02',
    title: 'Mise à disposition avec chauffeur habilité',
    summary:
      'Chauffeurs professionnels vérifiés par notre équipe opérationnelle pour déplacements exécutifs, missions terrain ou transferts aéroport.',
    details: ['Permis et antécédents vérifiés', 'Ponctualité garantie', 'Connaissance des axes interurbains'],
  },
  {
    code: '03',
    title: 'Flotte entreprise & transport collectif',
    summary:
      'Solutions dédiées aux entreprises, ONG et délégations via minibus Hiace et bus Coaster avec facturation centralisée.',
    details: ['Véhicules de 15 à 30 places', 'Facturation mensuelle consolidée', 'Véhicule de remplacement sous 4h'],
  },
];

export const ServicesPage: React.FC = () => {
  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <header className="pb-10 border-b border-[#E4E4E7] max-w-2xl">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
          Prestations & Engagements
        </span>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.025em] text-[#09090B]">
          Des formules adaptées aux exigences terrain et exécutives
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#52525B]">
          Chaque prestation inclut un suivi opérationnel centralisé, des tarifs transparents et une traçabilité complète des réservations.
        </p>
      </header>

      <section className="divide-y divide-[#E4E4E7]">
        {SERVICES.map((service) => (
          <article
            key={service.code}
            className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-start"
          >
            <div className="md:col-span-2 text-xs font-mono text-[#71717A]">
              {service.code}
            </div>
            <div className="md:col-span-6 space-y-2">
              <h2 className="text-lg font-semibold tracking-[-0.015em] text-[#09090B]">
                {service.title}
              </h2>
              <p className="text-[13px] leading-relaxed text-[#52525B]">
                {service.summary}
              </p>
            </div>
            <ul className="md:col-span-4 space-y-1.5 text-xs text-[#3F3F46]">
              {service.details.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span className="w-1 h-1 rounded-full bg-[#09090B]" />
                  {item}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <div className="mt-6 pt-8 border-t border-[#E4E4E7] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-[#09090B]">
            Besoin d&apos;un devis longue durée ou d&apos;un convoi ?
          </h3>
          <p className="text-xs text-[#71717A] mt-0.5">
            Réponse sous 2 heures ouvrées par notre équipe exploitation.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/catalogue">
            <Button variant="secondary">Voir les véhicules</Button>
          </Link>
          <Link to="/contact">
            <Button variant="primary">Demander un devis</Button>
          </Link>
        </div>
      </div>
    </main>
  );
};
