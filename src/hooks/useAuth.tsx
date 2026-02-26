import { useState, useEffect, createContext, useContext, ReactNode } from "react";
import { io } from "socket.io-client";
import api from "@/lib/api";

export interface User {
  id: string;
  email: string;
  full_name?: string;
  role?: "customer" | "chef" | "cashier" | "admin";
}

export interface Session {
  access_token: string;
  user: User;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  role: User["role"] | null;
  loading: boolean;
  signUp: (email: string, password: string, fullName: string, role?: string) => Promise<{ error: any, user?: User }>;
  signIn: (email: string, password: string) => Promise<{ error: any, user?: User }>;
  signOut: () => Promise<void>;
  updateProfile: (data: { full_name?: string, email?: string, password?: string }) => Promise<{ error: any, user?: User }>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem("token");
      if (token) {
        try {
          const res = await api.get("/auth/me");
          const userData = res.data;
          setUser(userData);
          setSession({ access_token: token, user: userData });
        } catch (error) {
          console.error("Failed to fetch user", error);
          localStorage.removeItem("token");
        }
      }
      setLoading(false);
    };
    initAuth();
  }, []);

  useEffect(() => {
    if (!user) return;

    const token = localStorage.getItem("token");
    const socket = io(import.meta.env.VITE_API_URL?.replace('/api', '') || window.location.origin, {
      auth: { token }
    });

    socket.on("force_logout", (data: { reason: string }) => {
      alert(`Session Ended: ${data.reason}`);
      signOut();
      window.location.href = "/auth";
    });

    return () => {
      socket.disconnect();
    };
  }, [user?.id]);

  const signUp = async (email: string, password: string, fullName: string, role: string = 'customer') => {
    try {
      const res = await api.post("/auth/register", { email, password, full_name: fullName, role });
      const { token, user } = res.data;
      localStorage.setItem("token", token);
      setUser(user);
      setSession({ access_token: token, user });
      return { error: null, user };
    } catch (error: any) {
      return { error: error.response?.data?.error || "Registration failed" };
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const res = await api.post("/auth/login", { email, password });
      const { token, user } = res.data;
      localStorage.setItem("token", token);
      setUser(user);
      setSession({ access_token: token, user });
      return { error: null, user };
    } catch (error: any) {
      return { error: error.response?.data?.error || "Login failed" };
    }
  };

  const signOut = async () => {
    localStorage.removeItem("token");
    setUser(null);
    setSession(null);
  };

  const updateProfile = async (data: { full_name?: string, email?: string, password?: string }) => {
    try {
      const res = await api.put("/auth/profile", data);
      const updatedUser = res.data;
      setUser(updatedUser);
      if (session) {
        setSession({ ...session, user: updatedUser });
      }
      return { error: null, user: updatedUser };
    } catch (error: any) {
      return { error: error.response?.data?.error || "Update failed" };
    }
  };

  return (
    <AuthContext.Provider value={{ user, session, role: user?.role || null, loading, signUp, signIn, signOut, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
