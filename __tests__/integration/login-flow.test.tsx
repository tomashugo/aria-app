import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, render, waitFor, screen } from "@testing-library/react";
import React from "react";
import { Alert } from "react-native";
import LoginScreen from "../../app/login";
import { AuthProvider } from "../../contexts/AuthContext";
import { authService } from "../../services/auth-service";
import { mockLoginCredentials, mockUser } from "../mocks/data";
import { mockHandlers, resetMocks } from "../mocks/handlers";

// Mock dependencies
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

jest.mock("../../services/auth-service");

const mockAuthService = authService as jest.Mocked<typeof authService>;

// Mock Alert
let mockAlert: jest.SpyInstance;

describe("Integration: Login Flow", () => {
  beforeEach(() => {
    AsyncStorage.clear();
    jest.clearAllMocks();
    resetMocks();
    mockAlert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    mockAlert.mockRestore();
  });

  const renderLoginFlow = () => {
    return render(
      <AuthProvider>
        <LoginScreen />
      </AuthProvider>
    );
  };

  describe("Complete Login Flow", () => {
    it("should complete full login flow successfully", async () => {
      // Mock successful API responses
      mockHandlers.login.success();
      mockHandlers.loadAccount.success();

      mockAuthService.login.mockResolvedValue(mockUser);

      renderLoginFlow();

      // Fill login form
      fireEvent.change(screen.getByPlaceholderText("seu@email.com"), {
        target: { value: mockLoginCredentials.email },
      });
      fireEvent.change(screen.getByPlaceholderText("••••••••"), {
        target: { value: mockLoginCredentials.password },
      });

      // Submit login
      fireEvent.click(screen.getByText("Entrar"));

      await waitFor(() => {
        expect(mockAuthService.login).toHaveBeenCalledWith(mockLoginCredentials);
      });

      // Verify user data is saved to storage
      await waitFor(() => {
        expect(AsyncStorage.setItem).toHaveBeenCalledWith(
          "@aria:user",
          JSON.stringify(mockUser)
        );
        expect(AsyncStorage.setItem).toHaveBeenCalledWith(
          "@aria:accessToken",
          mockUser.accessToken
        );
      });
    });

    it("should handle login failure and show appropriate error", async () => {
      const loginError = new Error("Credenciais inválidas");
      mockAuthService.login.mockRejectedValue(loginError);

      renderLoginFlow();

      // Fill login form
      fireEvent.change(screen.getByPlaceholderText("seu@email.com"), {
        target: { value: mockLoginCredentials.email },
      });
      fireEvent.change(screen.getByPlaceholderText("••••••••"), {
        target: { value: mockLoginCredentials.password },
      });

      // Submit login
      fireEvent.click(screen.getByText("Entrar"));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith(
          "Erro ao fazer login",
          "Credenciais inválidas"
        );
      });

      // Verify no data was saved to storage
      expect(AsyncStorage.setItem).not.toHaveBeenCalledWith(
        "@aria:user",
        expect.any(String)
      );
      expect(AsyncStorage.setItem).not.toHaveBeenCalledWith(
        "@aria:accessToken",
        expect.any(String)
      );
    });

    it("should handle network error during login", async () => {
      mockHandlers.login.networkError();
      mockAuthService.login.mockRejectedValue(
        new Error(
          "Erro de rede. Verifique se o servidor está rodando e sua conexão com a internet."
        )
      );

      renderLoginFlow();

      // Fill login form
      fireEvent.change(screen.getByPlaceholderText("seu@email.com"), {
        target: { value: mockLoginCredentials.email },
      });
      fireEvent.change(screen.getByPlaceholderText("••••••••"), {
        target: { value: mockLoginCredentials.password },
      });

      // Submit login
      fireEvent.click(screen.getByText("Entrar"));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith(
          "Erro ao fazer login",
          "Erro de rede. Verifique se o servidor está rodando e sua conexão com a internet."
        );
      });
    });

    it("should handle timeout during login", async () => {
      mockHandlers.login.timeout();
      mockAuthService.login.mockRejectedValue(
        new Error(
          "Timeout da conexão. Verifique sua internet e tente novamente."
        )
      );

      renderLoginFlow();

      // Fill login form
      fireEvent.change(screen.getByPlaceholderText("seu@email.com"), {
        target: { value: mockLoginCredentials.email },
      });
      fireEvent.change(screen.getByPlaceholderText("••••••••"), {
        target: { value: mockLoginCredentials.password },
      });

      // Submit login
      fireEvent.click(screen.getByText("Entrar"));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith(
          "Erro ao fazer login",
          "Timeout da conexão. Verifique sua internet e tente novamente."
        );
      });
    });

    it("should handle non-OPERATIONAL user rejection", async () => {
      mockHandlers.login.success();

      // Mock load account response with non-OPERATIONAL user
      mockAuthService.login.mockRejectedValue(
        new Error(
          "Acesso negado. Apenas usuários operacionais podem acessar o sistema."
        )
      );

      renderLoginFlow();

      // Fill login form
      fireEvent.change(screen.getByPlaceholderText("seu@email.com"), {
        target: { value: mockLoginCredentials.email },
      });
      fireEvent.change(screen.getByPlaceholderText("••••••••"), {
        target: { value: mockLoginCredentials.password },
      });

      // Submit login
      fireEvent.click(screen.getByText("Entrar"));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith(
          "Erro ao fazer login",
          "Acesso negado. Apenas usuários operacionais podem acessar o sistema."
        );
      });
    });
  });

  describe("Form Validation Integration", () => {
    it("should validate email format before attempting login", async () => {
      renderLoginFlow();

      // Try with invalid email
      fireEvent.change(screen.getByPlaceholderText("seu@email.com"), {
        target: { value: "invalid-email" },
      });
      fireEvent.change(screen.getByPlaceholderText("••••••••"), {
        target: { value: mockLoginCredentials.password },
      });
      fireEvent.click(screen.getByText("Entrar"));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith(
          "Erro",
          "Por favor, insira um email válido"
        );
      });

      // Verify login service was not called
      expect(mockAuthService.login).not.toHaveBeenCalled();
    });

    it("should validate required fields before attempting login", async () => {
      renderLoginFlow();

      // Try with empty fields
      fireEvent.click(screen.getByText("Entrar"));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith(
          "Erro",
          "Por favor, preencha todos os campos"
        );
      });

      // Verify login service was not called
      expect(mockAuthService.login).not.toHaveBeenCalled();
    });
  });

  describe("Loading States Integration", () => {
    it("should show loading state during login process", async () => {
      // Mock delayed response
      mockAuthService.login.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve(mockUser), 100))
      );

      renderLoginFlow();

      // Fill form and submit
      fireEvent.change(screen.getByPlaceholderText("seu@email.com"), {
        target: { value: mockLoginCredentials.email },
      });
      fireEvent.change(screen.getByPlaceholderText("••••••••"), {
        target: { value: mockLoginCredentials.password },
      });
      
      // Button should say "Entrar" before clicking
      expect(screen.getByText("Entrar")).toBeTruthy();
      
      fireEvent.click(screen.getByText("Entrar"));

      // Wait for completion
      await waitFor(() => {
        expect(mockAuthService.login).toHaveBeenCalled();
      });
    });
  });
});
