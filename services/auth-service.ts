// Real authentication service
export interface User {
  id: string;
  name: string;
  email: string;
  accessToken: string;
  tokenVersion: number;
  root: boolean;
  userType: string;
  contractId: string;
  createdAt: string;
  updatedAt: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

import { API_BASE_URL, API_TIMEOUT, DEFAULT_HEADERS } from "../config/api";

interface LoginResponse {
  accessToken: string;
}

interface LoadAccountResponse {
  id: string;
  name: string;
  email: string;
  tokenVersion: number;
  accessToken: null;
  root: boolean;
  userType: string;
  contractId: string;
  createdAt: string;
  updatedAt: string;
}

export const authService = {
  /**
   * Realiza login com credenciais reais
   */
  async login(credentials: LoginCredentials): Promise<User> {
    try {
      // 1. Fazer login para obter o access token
      const loginController = new AbortController();
      const loginTimeout = setTimeout(
        () => loginController.abort(),
        API_TIMEOUT
      );

      const loginResponse = await fetch(`${API_BASE_URL}/login`, {
        method: "POST",
        headers: DEFAULT_HEADERS,
        body: JSON.stringify(credentials),
        signal: loginController.signal,
      });

      clearTimeout(loginTimeout);

      if (!loginResponse.ok) {
        let errorMessage = "Erro ao fazer login";
        
        // Tentar obter mensagem de erro do servidor
        try {
          const errorData = await loginResponse.json();
          errorMessage = errorData.message || errorData.error || errorMessage;
        } catch {
          // Se não conseguir fazer parse do JSON, usar mensagem baseada no status
          if (loginResponse.status === 401) {
            errorMessage = "Credenciais inválidas. Verifique seu email e senha.";
          } else if (loginResponse.status === 404) {
            errorMessage = "Servidor não encontrado. Verifique se o servidor está rodando.";
          } else if (loginResponse.status >= 500) {
            errorMessage = "Erro no servidor. Tente novamente mais tarde.";
          } else {
            errorMessage = `Erro ao fazer login (${loginResponse.status})`;
          }
        }
        
        throw new Error(errorMessage);
      }

      const loginData: LoginResponse = await loginResponse.json();

      // 2. Carregar dados da conta usando o access token
      const accountController = new AbortController();
      const accountTimeout = setTimeout(
        () => accountController.abort(),
        API_TIMEOUT
      );

      const accountResponse = await fetch(`${API_BASE_URL}/load-account`, {
        method: "GET",
        headers: {
          ...DEFAULT_HEADERS,
          Authorization: `Bearer ${loginData.accessToken}`,
        },
        signal: accountController.signal,
      });

      clearTimeout(accountTimeout);

      if (!accountResponse.ok) {
        throw new Error("Erro ao carregar dados da conta");
      }

      const accountData: LoadAccountResponse = await accountResponse.json();

      // 3. Validar se o usuário é OPERATIONAL
      if (accountData.userType !== "OPERATIONAL") {
        throw new Error(
          "Acesso negado. Apenas usuários operacionais podem acessar o sistema."
        );
      }

      // 4. Retornar dados do usuário com o access token
      return {
        id: accountData.id,
        name: accountData.name,
        email: accountData.email,
        accessToken: loginData.accessToken,
        tokenVersion: accountData.tokenVersion,
        root: accountData.root,
        userType: accountData.userType,
        contractId: accountData.contractId,
        createdAt: accountData.createdAt,
        updatedAt: accountData.updatedAt,
      };
    } catch (error) {
      if (error instanceof Error) {
        // Se já é um erro tratado (lançado acima), apenas repassa
        if (error.message && !error.message.includes("Erro ao fazer login") && !error.message.includes("Erro ao carregar")) {
          throw error;
        }
        
        if (error.name === "AbortError") {
          throw new Error(
            "Timeout da conexão. Verifique sua internet e tente novamente."
          );
        }
        if (error.message.includes("Network request failed") || error.message.includes("Failed to connect")) {
          throw new Error(
            `Erro de rede. Não foi possível conectar ao servidor em ${API_BASE_URL}. Verifique se o servidor está rodando e sua conexão com a internet.`
          );
        }
        if (error.message.includes("JSON")) {
          throw new Error(
            "Erro ao processar resposta do servidor. Verifique se o servidor está funcionando corretamente."
          );
        }
        throw error;
      }
      throw new Error(
        "Erro de conexão. Verifique sua internet e tente novamente."
      );
    }
  },

  /**
   * Carrega dados da conta usando o access token
   */
  async loadAccount(accessToken: string): Promise<User> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);

      const response = await fetch(`${API_BASE_URL}/load-account`, {
        method: "GET",
        headers: {
          ...DEFAULT_HEADERS,
          Authorization: `Bearer ${accessToken}`,
        },
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        throw new Error("Token inválido ou expirado");
      }

      const accountData: LoadAccountResponse = await response.json();

      return {
        id: accountData.id,
        name: accountData.name,
        email: accountData.email,
        accessToken: accessToken,
        tokenVersion: accountData.tokenVersion,
        root: accountData.root,
        userType: accountData.userType,
        contractId: accountData.contractId,
        createdAt: accountData.createdAt,
        updatedAt: accountData.updatedAt,
      };
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === "AbortError") {
          throw new Error(
            "Timeout da conexão. Verifique sua internet e tente novamente."
          );
        }
        if (error.message.includes("Network request failed")) {
          throw new Error(
            "Erro de rede. Verifique se o servidor está rodando e sua conexão com a internet."
          );
        }
        throw error;
      }
      throw new Error("Erro ao carregar dados da conta");
    }
  },

  /**
   * Realiza logout
   */
  async logout(): Promise<void> {
    // Em um cenário real, aqui faria a chamada para invalidar o token no backend
    // Por enquanto, apenas limpa o token local
  },

  /**
   * Valida token verificando com o backend
   */
  async validateToken(token: string): Promise<boolean> {
    try {
      await this.loadAccount(token);
      return true;
    } catch (error) {
      return false;
    }
  },
};
