import React, { useState } from 'react';
import { useAuth } from './AuthContext';
import { Button, StatusIndicator, SemanticTone } from '../../design-system/primitives';
import { apiRequest } from '../../services/apiClient';

export const DriverPendingPage: React.FC = () => {
  const { user, logout, refreshSession } = useAuth();
  const [newDocument, setNewDocument] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!user) return null;

  const statusConfig: Record<
    string,
    { title: string; description: string; tone: SemanticTone; badge: string }
  > = {
    PENDING: {
      title: 'Votre dossier est en cours de vérification',
      description:
        "Notre équipe contrôle l'authenticité de votre permis de conduire et vos habilitations. Vous recevrez une notification dès validation.",
      tone: 'warning',
      badge: 'En attente de validation',
    },
    INFO_REQUIRED: {
      title: 'Documents complémentaires requis',
      description:
        user.rejectionReason ||
        'Merci de téléverser une copie plus lisible de votre permis de conduire.',
      tone: 'neutral',
      badge: 'Complément requis',
    },
    REJECTED: {
      title: 'Candidature non retenue',
      description:
        user.rejectionReason ||
        "Votre dossier ne répond pas aux critères d'habilitation actuels de la flotte.",
      tone: 'danger',
      badge: 'Dossier refusé',
    },
  };

  const current = statusConfig[user.driverStatus || 'PENDING'] || statusConfig.PENDING;

  const handleReupload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocument) return;
    setUploading(true);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append('licenseDocument', newDocument);
      await apiRequest('/api/driver/resubmit-document', {
        method: 'POST',
        body: formData,
      });
      await refreshSession();
      setMessage('Document transmis. Votre dossier est repassé en cours de vérification.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erreur lors du téléversement.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col justify-center px-4 py-12">
      <div className="max-w-lg mx-auto w-full bg-white border border-[#E4E4E7] rounded-[8px] p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold tracking-tight text-[#09090B]">
            AUTO<span className="text-[#0F4C81]">FLEET</span>
          </span>
          <StatusIndicator tone={current.tone} label={current.badge} />
        </div>

        <div>
          <h1 className="text-lg font-semibold text-[#09090B]">{current.title}</h1>
          <p className="mt-2 text-sm text-[#52525B] leading-relaxed">{current.description}</p>
        </div>

        {user.driverStatus === 'INFO_REQUIRED' && (
          <form
            onSubmit={handleReupload}
            className="pt-4 border-t border-[#E4E4E7] space-y-3"
          >
            <label className="block text-xs font-medium text-[#09090B]">
              Nouveau justificatif (PDF, JPG, PNG)
            </label>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setNewDocument(e.target.files?.[0] || null)}
              className="block w-full text-xs text-[#52525B]"
            />
            {message && <p className="text-xs text-[#0F4C81]">{message}</p>}
            <Button type="submit" size="sm" isLoading={uploading} disabled={!newDocument}>
              Envoyer le document
            </Button>
          </form>
        )}

        <div className="pt-4 border-t border-[#E4E4E7] flex items-center justify-between">
          <Button variant="secondary" size="sm" onClick={refreshSession}>
            Actualiser le statut
          </Button>
          <Button variant="ghost" size="sm" onClick={logout}>
            Se déconnecter
          </Button>
        </div>
      </div>
    </div>
  );
};
