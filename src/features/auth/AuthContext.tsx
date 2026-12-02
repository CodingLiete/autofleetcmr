import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

export type UserRole = 'CLIENT' | 'DRIVER' | 'ADMIN';
export type DriverVerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'INFO_REQUIRED';

export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: UserRole;
  driverStatus?: DriverVerificationStatus;
  rejectionReason?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      if (!res.ok) {
        setUser(null);
        return;
      }
      const data: AuthUser = await res.json();
      setUser(data);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const login = async (email: string, password: string): Promise<AuthUser> => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Identifiants invalides.');
    }

    const authenticatedUser: AuthUser = await res.json();
    setUser(authenticatedUser);
    return authenticatedUser;
  };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, refreshSession }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
};

export const getDefaultRouteForUser = (user: AuthUser): string => {
  if (user.role === 'ADMIN') return '/admin';
  if (user.role === 'DRIVER') {
    return user.driverStatus === 'APPROVED' ? '/chauffeur' : '/statut-candidature';
  }
  return '/client/reservations';
};

export const ProtectedRoute: React.FC<{
  allowedRoles: UserRole[];
  requireApprovedDriver?: boolean;
  children: React.ReactNode;
}> = ({ allowedRoles, requireApprovedDriver = true, children }) => {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[#52525B]">
        Vérification de la session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/connexion" state={{ from: location.pathname }} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getDefaultRouteForUser(user)} replace />;
  }

  if (
    user.role === 'DRIVER' &&
    requireApprovedDriver &&
    user.driverStatus !== 'APPROVED'
  ) {
    return <Navigate to="/statut-candidature" replace />;
  }

  return <>{children}</>;
};
