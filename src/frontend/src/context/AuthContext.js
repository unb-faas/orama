import PropTypes from 'prop-types';
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import axios from 'axios';

const TOKEN_KEY = 'orama_auth_token';
const USER_KEY = 'orama_auth_user';
const BASIC_AUTH_KEY = 'orama_basic_auth';

const backendBaseUrl = import.meta.env.VITE_BACKEND_URL || '/backend/api/v1';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [basicAuth, setBasicAuth] = useState(() => localStorage.getItem(BASIC_AUTH_KEY));
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(USER_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(
    Boolean(localStorage.getItem(TOKEN_KEY) && localStorage.getItem(BASIC_AUTH_KEY))
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(BASIC_AUTH_KEY);
    setToken(null);
    setBasicAuth(null);
    setUser(null);
  }, []);

  useEffect(() => {
    if (!token || !basicAuth) {
      setLoading(false);
      return;
    }

    axios
      .get(`${backendBaseUrl}/auth/me`, {
        headers: { Authorization: `Basic ${basicAuth}` }
      })
      .then((res) => {
        if (res.data?.user) {
          setUser(res.data.user);
          localStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
        } else {
          logout();
        }
      })
      .catch(() => {
        logout();
      })
      .finally(() => {
        setLoading(false);
      });
  }, [token, basicAuth, logout]);

  const login = async (username, password) => {
    const encoded = btoa(`${username}:${password}`);
    const res = await axios.post(
      `${backendBaseUrl}/auth/login`,
      { username, password },
      { headers: { Authorization: `Basic ${encoded}` } }
    );
    const { token: newToken, user: newUser } = res.data;
    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(newUser));
    localStorage.setItem(BASIC_AUTH_KEY, encoded);
    setToken(newToken);
    setBasicAuth(encoded);
    setUser(newUser);
    return newUser;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && basicAuth && user),
        loading,
        login,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

AuthProvider.propTypes = {
  children: PropTypes.node
};

export function useAuth() {
  return useContext(AuthContext);
}
