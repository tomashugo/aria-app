import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { authService, LoginCredentials, User } from "../services/auth-service";
import { storageService } from "../services/storage-service";

interface AuthContextData {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (credentials: LoginCredentials) => Promise<void>;
  signOut: () => Promise<void>;
  clearAllData: () => Promise<void>;
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

const USER_STORAGE_KEY = "@aria:user";
const TOKEN_STORAGE_KEY = "@aria:accessToken";

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Carregar usuário do storage ao inicializar
  useEffect(() => {
    loadStoredUser();
  }, []);

  async function loadStoredUser() {
    try {
      setIsLoading(true);
      const storedUser = await AsyncStorage.getItem(USER_STORAGE_KEY);
      const storedToken = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);

      if (storedUser && storedToken) {
        // Validar token e carregar dados atualizados
        try {
          const userData = await authService.loadAccount(storedToken);
          setUser(userData);

          // Atualizar dados do usuário no storage
          await AsyncStorage.setItem(
            USER_STORAGE_KEY,
            JSON.stringify(userData)
          );
        } catch (error) {
          // Token inválido ou expirado, limpar storage
          await AsyncStorage.multiRemove([USER_STORAGE_KEY, TOKEN_STORAGE_KEY]);
        }
      }
    } catch (error) {
      await AsyncStorage.multiRemove([USER_STORAGE_KEY, TOKEN_STORAGE_KEY]);
    } finally {
      setIsLoading(false);
    }
  }

  async function signIn(credentials: LoginCredentials) {
    try {
      const userData = await authService.login(credentials);

      // Salvar no storage
      await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
      await AsyncStorage.setItem(TOKEN_STORAGE_KEY, userData.accessToken);

      setUser(userData);
    } catch (error) {
      throw error;
    }
  }

  async function signOut() {
    try {
      await authService.logout();

      // CRITICAL: Clear ALL user data before clearing auth tokens
      // This prevents data leakage between different users
      await storageService.clearAllData();

      // Clear auth tokens
      await AsyncStorage.multiRemove([USER_STORAGE_KEY, TOKEN_STORAGE_KEY]);

      setUser(null);
    } catch (error) {
      // Even if logout fails, clear ALL user data for security
      await storageService.clearAllData();
      await AsyncStorage.multiRemove([USER_STORAGE_KEY, TOKEN_STORAGE_KEY]);
      setUser(null);
    }
  }

  async function clearAllData() {
    try {
      await storageService.clearAllData();
      setUser(null);
    } catch (error) {
      throw error;
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        signIn,
        signOut,
        clearAllData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  return context;
}
