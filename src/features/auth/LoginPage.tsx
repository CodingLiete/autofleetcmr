import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, getDefaultRouteForUser } from './AuthContext';
import { Button, InputField } from '../../design-system/primitives';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Veuillez renseigner votre adresse e-mail et votre mot de passe.');
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      navigate(getDefaultRouteForUser(user), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Échec de la connexion.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center px-4 py-12 bg-[#FAFAFA]">
      <div className="w-full max-w-[400px] mx-auto">
        <div className="mb-8">
          <Link to="/" className="text-base font-semibold tracking-tight text-[#09090B]">
            AUTO<span className="text-[#0F4C81]">FLEET</span>
          </Link>
          <h1 className="mt-6 text-xl font-semibold tracking-tight text-[#09090B]">
            Connexion à votre espace
          </h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Accédez à vos réservations, missions ou outils de gestion.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="p-6 bg-white border border-[#E4E4E7] rounded-[8px] space-y-4"
        >
          {error && (
            <div
              role="alert"
              className="p-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-[6px]"
            >
              {error}
            </div>
          )}

          <InputField
            label="Adresse e-mail"
            type="email"
            autoComplete="email"
            placeholder="nom@domaine.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <div>
            <InputField
              label="Mot de passe"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="text-xs font-medium text-[#52525B] hover:text-[#09090B]"
                >
                  {showPassword ? 'Masquer' : 'Afficher'}
                </button>
              }
            />
            <div className="mt-1.5 flex justify-end">
              <Link
                to="/mot-de-passe-oublie"
                className="text-xs text-[#52525B] hover:text-[#09090B]"
              >
                Mot de passe oublié ?
              </Link>
            </div>
          </div>

          <Button type="submit" isLoading={isSubmitting} className="w-full">
            Se connecter
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-[#52525B]">
          Pas encore de compte ?{' '}
          <Link to="/inscription" className="font-medium text-[#09090B] underline">
            Créer un compte
          </Link>
        </p>
      </div>
    </div>
  );
};
