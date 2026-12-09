import React, { createContext, useContext, useState, useEffect } from 'react';
import type { User } from '../types';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  updateUserProfile: (data: Partial<User>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const u = localStorage.getItem('vibe_user');
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState<string | null>(localStorage.getItem('vibe_token'));
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchCurrentUser();
  }, [token]);

  const fetchCurrentUser = async () => {
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`,
      };
      const res = await fetch('/api/auth/me', { headers });
      if (res.ok) {
        const data = await res.json();
        const rawUser = data.user;
        if (rawUser && (!rawUser.avatarUrl || rawUser.avatarUrl.includes('1534528741775'))) {
          rawUser.avatarUrl = '/minecraft-avatar.jpg';
        }
        setUser(rawUser);
        try {
          localStorage.setItem('vibe_user', JSON.stringify(rawUser));
        } catch {}
      } else if (res.status === 401 || res.status === 403 || res.status === 404) {
        setUser(null);
        setToken(null);
        localStorage.removeItem('vibe_user');
        localStorage.removeItem('vibe_token');
      }
    } catch (err) {
      console.error('Failed to fetch user me (keeping cached session):', err);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (idOrEmail: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: idOrEmail, email: idOrEmail, password }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.message || 'Login failed');
    }

    const data = await res.json();
    localStorage.setItem('vibe_token', data.token);
    try {
      localStorage.setItem('vibe_user', JSON.stringify(data.user));
    } catch {}
    setToken(data.token);
    setUser(data.user);
    window.dispatchEvent(new CustomEvent('vibe_auth_login', { detail: { user: data.user } }));
  };

  const register = async (name: string, email: string, password: string) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.message || 'Registration failed');
    }

    const data = await res.json();
    localStorage.setItem('vibe_token', data.token);
    try {
      localStorage.setItem('vibe_user', JSON.stringify(data.user));
    } catch {}
    setToken(data.token);
    setUser(data.user);
    window.dispatchEvent(new CustomEvent('vibe_auth_login', { detail: { user: data.user } }));
  };

  const logout = () => {
    localStorage.removeItem('vibe_token');
    localStorage.removeItem('vibe_user');
    localStorage.removeItem('vibe_liked_song_ids');
    setToken(null);
    setUser(null);
    window.dispatchEvent(new CustomEvent('vibe_auth_logout'));
  };

  const updateUserProfile = async (data: Partial<User>) => {
    const res = await fetch('/api/profile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      throw new Error('Failed to update profile');
    }

    const updated = await res.json();
    setUser(prev => prev ? { ...prev, ...updated } : updated);
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, register, logout, updateUserProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
