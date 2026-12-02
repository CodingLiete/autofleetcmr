import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth, getDefaultRouteForUser } from '../auth/AuthContext';
import { Button } from '../../design-system/primitives';
import { ChatbotWidget } from '../../components/ChatbotWidget';
import { ThemeToggle } from '../../components/ThemeToggle';

export const PublicLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm transition-colors ${
      isActive ? 'font-medium text-[#09090B]' : 'text-[#52525B] hover:text-[#09090B]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#09090B]">
      <header className="sticky top-0 z-40 h-16 bg-white border-b border-[#E4E4E7]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-10">
            <Link to="/" className="text-base font-semibold tracking-tight text-[#09090B]">
              AUTO<span className="text-[#0F4C81]">FLEET</span>
            </Link>

            <nav aria-label="Navigation principale" className="hidden md:flex items-center gap-7">
              <NavLink to="/catalogue" className={navLinkClass}>
                Catalogue
              </NavLink>
              <NavLink to="/services" className={navLinkClass}>
                Services &amp; Chauffeurs
              </NavLink>
              <NavLink to="/contact" className={navLinkClass}>
                Contact
              </NavLink>
            </nav>
          </div>

          <div className="hidden md:flex items-center gap-3">
            <ThemeToggle />
            {user ? (
              <>
                <Link to={getDefaultRouteForUser(user)}>
                  <Button variant="secondary" size="sm">
                    Mon espace ({user.firstName})
                  </Button>
                </Link>
                <Button variant="ghost" size="sm" onClick={logout}>
                  Déconnexion
                </Button>
              </>
            ) : (
              <>
                <Link to="/connexion">
                  <Button variant="ghost" size="sm">
                    Connexion
                  </Button>
                </Link>
                <Link to="/inscription">
                  <Button variant="primary" size="sm">
                    Créer un compte
                  </Button>
                </Link>
              </>
            )}
          </div>

          <div className="flex md:hidden items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              aria-label="Ouvrir le menu"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="h-9 px-3 text-xs font-medium border border-[#E4E4E7] rounded-[6px]"
            >
              {mobileMenuOpen ? 'Fermer' : 'Menu'}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-[#E4E4E7] px-4 py-4 space-y-3">
            <nav className="flex flex-col gap-2.5">
              <NavLink
                to="/catalogue"
                onClick={() => setMobileMenuOpen(false)}
                className={navLinkClass}
              >
                Catalogue
              </NavLink>
              <NavLink
                to="/services"
                onClick={() => setMobileMenuOpen(false)}
                className={navLinkClass}
              >
                Services &amp; Chauffeurs
              </NavLink>
              <NavLink
                to="/contact"
                onClick={() => setMobileMenuOpen(false)}
                className={navLinkClass}
              >
                Contact
              </NavLink>
            </nav>
            <div className="pt-3 border-t border-[#E4E4E7] flex flex-col gap-2">
              {user ? (
                <>
                  <Link
                    to={getDefaultRouteForUser(user)}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Button variant="secondary" className="w-full">
                      Mon espace ({user.firstName})
                    </Button>
                  </Link>
                  <Button
                    variant="ghost"
                    className="w-full"
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                    }}
                  >
                    Déconnexion
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/connexion" onClick={() => setMobileMenuOpen(false)}>
                    <Button variant="secondary" className="w-full">
                      Connexion
                    </Button>
                  </Link>
                  <Link to="/inscription" onClick={() => setMobileMenuOpen(false)}>
                    <Button variant="primary" className="w-full">
                      Créer un compte
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <div className="flex-1">
        <Outlet />
      </div>

      <footer className="bg-white border-t border-[#E4E4E7] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row justify-between gap-6 text-xs text-[#52525B]">
          <div>
            <span className="font-semibold text-[#09090B]">AUTOFLEET</span>
            <p className="mt-1">Location de véhicules professionnels et transport avec chauffeur.</p>
          </div>
          <div className="flex flex-wrap gap-6">
            <Link to="/catalogue" className="hover:text-[#09090B]">
              Flotte disponible
            </Link>
            <Link to="/services" className="hover:text-[#09090B]">
              Conditions de location
            </Link>
            <Link to="/contact" className="hover:text-[#09090B]">
              Assistance &amp; Agence
            </Link>
          </div>
        </div>
      </footer>

      <ChatbotWidget />
    </div>
  );
};
