import { authService } from "../../services/auth-service";
import {
  mockLoadAccountResponse,
  mockLoginCredentials,
  mockUser,
} from "../mocks/data";
import { mockHandlers, resetMocks } from "../mocks/handlers";

// Mock fetch
jest.mock("../../config/api", () => ({
  API_BASE_URL: "http://localhost:3000/api",
  API_TIMEOUT: 10000,
  DEFAULT_HEADERS: {
    "Content-Type": "application/json",
  },
}));

describe("auth-service", () => {
  beforeEach(() => {
    resetMocks();
  });

  describe("login", () => {
    it("should login successfully with valid credentials", async () => {
      // Mock successful login and load account responses
      mockHandlers.login.success();
      mockHandlers.loadAccount.success();

      const result = await authService.login(mockLoginCredentials);

      expect(result).toEqual(mockUser);
      expect(fetch).toHaveBeenCalledTimes(2);
    });

    it("should throw error for invalid credentials", async () => {
      mockHandlers.login.error(401);

      await expect(authService.login(mockLoginCredentials)).rejects.toThrow(
        "Erro ao fazer login"
      );
    });

    it("should throw error for non-OPERATIONAL user", async () => {
      mockHandlers.login.success();

      // Mock load account response with non-OPERATIONAL user
      const nonOperationalResponse = {
        ...mockLoadAccountResponse,
        userType: "ADMIN",
      };

      fetchMock.mockResponseOnce(JSON.stringify(nonOperationalResponse));

      await expect(authService.login(mockLoginCredentials)).rejects.toThrow(
        "Acesso negado. Apenas usuários operacionais podem acessar o sistema."
      );
    });

    it("should throw error for network failure", async () => {
      mockHandlers.login.networkError();

      await expect(authService.login(mockLoginCredentials)).rejects.toThrow(
        "Erro de rede. Verifique se o servidor está rodando e sua conexão com a internet."
      );
    });

    it("should throw error for timeout", async () => {
      mockHandlers.login.timeout();

      await expect(authService.login(mockLoginCredentials)).rejects.toThrow(
        "Timeout da conexão. Verifique sua internet e tente novamente."
      );
    });

    it("should throw error when load account fails after successful login", async () => {
      mockHandlers.login.success();
      mockHandlers.loadAccount.error(500);

      await expect(authService.login(mockLoginCredentials)).rejects.toThrow(
        "Erro ao carregar dados da conta"
      );
    });
  });

  describe("loadAccount", () => {
    it("should load account successfully with valid token", async () => {
      mockHandlers.loadAccount.success();

      const result = await authService.loadAccount("valid-token");

      expect(result).toEqual({
        ...mockUser,
        accessToken: "valid-token",
      });
      expect(fetch).toHaveBeenCalledTimes(1);
    });

    it("should throw error for invalid token", async () => {
      mockHandlers.loadAccount.error(401);

      await expect(authService.loadAccount("invalid-token")).rejects.toThrow(
        "Token inválido ou expirado"
      );
    });

    it("should throw error for network failure", async () => {
      mockHandlers.loadAccount.networkError();

      await expect(authService.loadAccount("valid-token")).rejects.toThrow(
        "Erro de rede. Verifique se o servidor está rodando e sua conexão com a internet."
      );
    });

    it("should throw error for timeout", async () => {
      mockHandlers.loadAccount.timeout();

      await expect(authService.loadAccount("valid-token")).rejects.toThrow(
        "Timeout da conexão. Verifique sua internet e tente novamente."
      );
    });
  });

  describe("logout", () => {
    it("should logout without errors", async () => {
      await expect(authService.logout()).resolves.toBeUndefined();
    });
  });

  describe("validateToken", () => {
    it("should return true for valid token", async () => {
      mockHandlers.loadAccount.success();

      const result = await authService.validateToken("valid-token");

      expect(result).toBe(true);
    });

    it("should return false for invalid token", async () => {
      mockHandlers.loadAccount.error(401);

      const result = await authService.validateToken("invalid-token");

      expect(result).toBe(false);
    });

    it("should return false for network error", async () => {
      mockHandlers.loadAccount.networkError();

      const result = await authService.validateToken("valid-token");

      expect(result).toBe(false);
    });

    it("should return false for timeout", async () => {
      mockHandlers.loadAccount.timeout();

      const result = await authService.validateToken("valid-token");

      expect(result).toBe(false);
    });
  });
});
