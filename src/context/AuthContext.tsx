import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  updateUser: (user: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const savedUser = localStorage.getItem('healai_user');
    if (savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        if (parsed) {
          if (parsed.full_name === 'Dr. Sarah Connor' || parsed.full_name === 'Sarah Connor') {
            parsed.full_name = 'Patient';
            localStorage.setItem('healai_user', JSON.stringify(parsed));
          } else if (parsed.role !== 'admin' && typeof parsed.full_name === 'string' && /^dr\.?\s+/i.test(parsed.full_name)) {
            parsed.full_name = parsed.full_name.replace(/^dr\.?\s+/i, '').trim() || 'Patient';
            localStorage.setItem('healai_user', JSON.stringify(parsed));
          }
          return parsed;
        }
      } catch (e) {
        return null;
      }
    }
    // Default patient if none stored
    return {
      id: 'usr-demo-001',
      full_name: 'Patient',
      email: 'user@health.ai',
      phone: '+1 555-0192',
      date_of_birth: '1990-05-15',
      gender: 'Female',
      role: 'user',
    };
  });

  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem('healai_token') || 'demo_jwt_token_2026';
  });

  const login = (newToken: string, newUser: User) => {
    const sanitizedUser = { ...newUser };
    if (sanitizedUser.full_name === 'Dr. Sarah Connor' || sanitizedUser.full_name === 'Sarah Connor') {
      sanitizedUser.full_name = 'Patient';
    } else if (sanitizedUser.role !== 'admin' && typeof sanitizedUser.full_name === 'string' && /^dr\.?\s+/i.test(sanitizedUser.full_name)) {
      sanitizedUser.full_name = sanitizedUser.full_name.replace(/^dr\.?\s+/i, '').trim() || 'Patient';
    }
    setToken(newToken);
    setUser(sanitizedUser);
    localStorage.setItem('healai_token', newToken);
    localStorage.setItem('healai_user', JSON.stringify(sanitizedUser));
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('healai_token');
    localStorage.removeItem('healai_user');
  };

  const updateUser = (updated: Partial<User>) => {
    if (user) {
      const newUser = { ...user, ...updated };
      if (newUser.role !== 'admin' && typeof newUser.full_name === 'string' && /^dr\.?\s+/i.test(newUser.full_name)) {
        newUser.full_name = newUser.full_name.replace(/^dr\.?\s+/i, '').trim() || 'Patient';
      }
      setUser(newUser);
      localStorage.setItem('healai_user', JSON.stringify(newUser));
    }
  };

  const isAdmin = Boolean(user?.role === 'admin' || user?.email?.includes('admin'));

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        isAdmin,
        login,
        logout,
        updateUser,
      }}
    >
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
