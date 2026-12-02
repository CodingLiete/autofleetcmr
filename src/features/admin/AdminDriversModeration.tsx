import React, { useState } from 'react';
import {
  Button,
  StatusIndicator,
  SemanticTone,
} from '../../design-system/primitives';
import { DriverVerificationStatus } from '../auth/AuthContext';

export interface DriverApplication {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  licenseNumber: string;
  specialty: string;
  submittedAt: string;
  status: DriverVerificationStatus;
  documentUrl: string;
}

interface AdminDriversModerationProps {
  applications: DriverApplication[];
  onDecision: (
    driverId: string,
    status: DriverVerificationStatus,
    note?: string
  ) => Promise<void>;
}

const statusMap: Record<
  DriverVerificationStatus,
  { label: string; tone: SemanticTone }
> = {
  PENDING: { label: 'En attente', tone: 'warning' },
  APPROVED: { label: 'Approuvé', tone: 'success' },
  REJECTED: { label: 'Refusé', tone: 'danger' },
  INFO_REQUIRED: { label: 'Complément requis', tone: 'neutral' },
};

export const AdminDriversModeration: React.FC<AdminDriversModerationProps> = ({
  applications,
  onDecision,
}) => {
  const [selectedDriver, setSelectedDriver] =
    useState<DriverApplication | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const handleAction = async (status: DriverVerificationStatus) => {
    if (!selectedDriver) return;
    setProcessingId(selectedDriver.id);
    try {
      await onDecision(
        selectedDriver.id,
        status,
        decisionNote.trim() || undefined
      );
      setSelectedDriver(null);
      setDecisionNote('');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-[#09090B]">
          Validation des chauffeurs
        </h2>
        <p className="text-xs text-[#52525B]">
          Contrôle des permis de conduire et activation des accès à l&apos;espace chauffeur.
        </p>
      </div>

      <div className="bg-white border border-[#E4E4E7] rounded-[8px] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
              <th className="py-3 px-4">Chauffeur</th>
              <th className="py-3 px-4">Spécialité</th>
              <th className="py-3 px-4">N° Permis</th>
              <th className="py-3 px-4">Statut</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E4E7] text-sm">
            {applications.map((driver) => {
              const badge = statusMap[driver.status];
              return (
                <tr key={driver.id} className="hover:bg-[#FAFAFA]">
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-[#09090B]">
                      {driver.fullName}
                    </div>
                    <div className="text-xs text-[#71717A]">{driver.phone}</div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#52525B]">
                    {driver.specialty}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-mono text-[#09090B]">
                    {driver.licenseNumber}
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusIndicator tone={badge.tone} label={badge.label} />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setSelectedDriver(driver)}
                    >
                      Examiner
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selectedDriver && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex justify-end bg-black/30"
        >
          <div className="w-full max-w-md bg-white h-full border-l border-[#E4E4E7] p-6 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-5">
              <div className="pb-4 border-b border-[#E4E4E7] flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#09090B]">
                  Dossier : {selectedDriver.fullName}
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedDriver(null)}
                  className="text-xs text-[#52525B] hover:text-[#09090B]"
                >
                  Fermer
                </button>
              </div>

              <dl className="grid grid-cols-2 gap-y-3 text-xs">
                <dt className="text-[#71717A]">E-mail</dt>
                <dd className="text-[#09090B] font-medium">
                  {selectedDriver.email}
                </dd>
                <dt className="text-[#71717A]">Téléphone</dt>
                <dd className="text-[#09090B] font-medium">
                  {selectedDriver.phone}
                </dd>
                <dt className="text-[#71717A]">Permis</dt>
                <dd className="text-[#09090B] font-mono">
                  {selectedDriver.licenseNumber}
                </dd>
                <dt className="text-[#71717A]">Spécialité</dt>
                <dd className="text-[#09090B]">{selectedDriver.specialty}</dd>
              </dl>

              <div className="pt-3 border-t border-[#E4E4E7]">
                <a
                  href={selectedDriver.documentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-medium text-[#0F4C81] underline"
                >
                  Ouvrir le justificatif de permis numérisé
                </a>
              </div>

              <div className="pt-3 border-t border-[#E4E4E7] flex flex-col gap-1.5">
                <label className="text-xs font-medium text-[#09090B]">
                  Motif / Note administrative
                </label>
                <textarea
                  rows={3}
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder="Ex: Permis lisible et valide, ou merci de fournir le verso..."
                  className="p-2.5 text-xs bg-white border border-[#E4E4E7] rounded-[6px] focus:outline-none focus:border-[#0F4C81]"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#E4E4E7] flex flex-col gap-2">
              <Button
                variant="primary"
                isLoading={processingId === selectedDriver.id}
                onClick={() => handleAction('APPROVED')}
              >
                Approuver et activer le compte
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  isLoading={processingId === selectedDriver.id}
                  onClick={() => handleAction('INFO_REQUIRED')}
                >
                  Demander complément
                </Button>
                <Button
                  variant="danger"
                  isLoading={processingId === selectedDriver.id}
                  onClick={() => handleAction('REJECTED')}
                >
                  Refuser le dossier
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
