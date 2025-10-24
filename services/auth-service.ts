// Mock de serviço de autenticação
export interface User {
  id: string;
  name: string;
  email: string;
  token: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

// Credenciais mock
const MOCK_CREDENTIALS = {
  email: "tomas.hugo@gmail.com",
  password: "lalala123",
};

// Usuário mock
const MOCK_USER: User = {
  id: "1",
  name: "Tomas Hugo",
  email: "tomas.hugo@gmail.com",
  token: "mock-jwt-token-123456789",
};

// Simular delay de rede
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const authService = {
  /**
   * Realiza login com credenciais mock
   */
  async login(credentials: LoginCredentials): Promise<User> {
    // Simular delay de rede
    await delay(1000);

    // Validar credenciais
    if (
      credentials.email === MOCK_CREDENTIALS.email &&
      credentials.password === MOCK_CREDENTIALS.password
    ) {
      return MOCK_USER;
    }

    throw new Error("Email ou senha inválidos");
  },

  /**
   * Realiza logout
   */
  async logout(): Promise<void> {
    // Simular delay de rede
    await delay(500);
    // Em um cenário real, aqui faria a chamada para invalidar o token no backend
  },

  /**
   * Valida token (mock)
   */
  async validateToken(token: string): Promise<boolean> {
    await delay(300);
    return token === MOCK_USER.token;
  },
};
