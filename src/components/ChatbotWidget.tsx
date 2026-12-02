import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  link?: { label: string; to: string };
}

const QUICK_QUESTIONS = [
  'Quels sont vos tarifs ?',
  'Location avec chauffeur ?',
  'Conditions et caution ?',
  'Contacter une agence',
];

function getBotReply(input: string): { text: string; link?: { label: string; to: string } } {
  const q = input.toLowerCase();

  if (q.includes('tarif') || q.includes('prix') || q.includes('combien') || q.includes('coût')) {
    return {
      text:
        'Nos tarifs journaliers démarrent à 35 000 FCFA (Toyota Corolla), 70 000 FCFA (Ford Ranger 4x4), 85 000 FCFA (Mercedes Classe C AMG), 95 000 FCFA (Toyota Prado TXL) et 140 000 FCFA (Bus Toyota Coaster 30 places).',
      link: { label: 'Voir le catalogue complet', to: '/catalogue' },
    };
  }

  if (q.includes('chauffeur') || q.includes('conducteur')) {
    return {
      text:
        'Tous nos véhicules sont disponibles avec chauffeur professionnel en supplément (+15 000 à +20 000 FCFA/jour selon la catégorie). Le chauffeur est inclus d’office pour le Toyota Coaster 30 places.',
      link: { label: 'Découvrir nos services', to: '/services' },
    };
  }

  if (q.includes('caution') || q.includes('condition') || q.includes('permis') || q.includes('document')) {
    return {
      text:
        'Pour louer sans chauffeur, prévoyez une pièce d’identité ou passeport valide, un permis de conduire en cours de validité et le dépôt de caution (de 150 000 à 500 000 FCFA selon le modèle).',
      link: { label: 'Créer un compte client', to: '/inscription' },
    };
  }

  if (q.includes('réserv') || q.includes('louer') || q.includes('disponib')) {
    return {
      text:
        'Choisissez un véhicule dans le catalogue, sélectionnez vos dates et l’option chauffeur, puis validez votre demande depuis votre espace client.',
      link: { label: 'Choisir un véhicule', to: '/catalogue' },
    };
  }

  if (q.includes('contact') || q.includes('agence') || q.includes('téléphone') || q.includes('adresse')) {
    return {
      text:
        'Notre équipe est joignable 7j/7 pour les devis entreprises, transferts aéroport et événements.',
      link: { label: 'Accéder à la page Contact', to: '/contact' },
    };
  }

  return {
    text:
      'Je peux vous renseigner sur nos véhicules (Berlines, SUV 4x4, Pick-up, Bus), les tarifs journaliers, l’option chauffeur ou les conditions de réservation.',
    link: { label: 'Explorer la flotte', to: '/catalogue' },
  };
}

export const ChatbotWidget: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: 'Bonjour ! Je suis l’assistant AutoFleet. Comment puis-je vous aider pour votre location de véhicule ?',
    },
  ]);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  const sendMessage = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };

    const reply = getBotReply(trimmed);
    const botMsg: ChatMessage = {
      id: `b-${Date.now() + 1}`,
      sender: 'bot',
      text: reply.text,
      link: reply.link,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {isOpen && (
        <div className="mb-3 flex h-[430px] w-[340px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          {/* En-tête */}
          <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white">
            <div>
              <p className="text-sm font-semibold">Assistant AutoFleet</p>
              <p className="text-xs text-slate-300">Réponse immédiate • Flotte & Tarifs</p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Fermer le chat"
              className="rounded-lg p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              ✕
            </button>
          </div>

          {/* Zone de messages */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3 text-sm">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-800 shadow-sm'
                  }`}
                >
                  <p>{msg.text}</p>
                  {msg.link && (
                    <Link
                      to={msg.link.to}
                      onClick={() => setIsOpen(false)}
                      className="mt-2 inline-block text-xs font-semibold text-blue-600 underline hover:text-blue-800"
                    >
                      {msg.link.label} →
                    </Link>
                  )}
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          {/* Suggestions rapides */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-slate-100 bg-white px-3 py-2">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Saisie */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Posez votre question..."
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
            />
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Envoyer
            </button>
          </form>
        </div>
      )}

      {/* Bouton flottant */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Ouvrir l'assistant AutoFleet"
        className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition hover:scale-105 hover:bg-slate-800"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-6 w-6"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      </button>
    </div>
  );
};

export default ChatbotWidget;
