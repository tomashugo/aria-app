import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import React from "react";
import LoginScreen from "../../app/login";
import { AuthProvider } from "../../contexts/AuthContext";
import { authService } from "../../services/auth-service";
import { storageService } from "../../services/storage-service";
import { mockLoginCredentials, mockUser } from "../mocks/data";
import { mockHandlers, resetMocks } from "../mocks/handlers";

// Mock dependencies
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

jest.mock("../../services/auth-service");
jest.mock("../../services/storage-service");

const mockAuthService = authService as jest.Mocked<typeof authService>;
const mockStorageService = storageService as jest.Mocked<typeof storageService>;

// Mock Alert
const mockAlert = require("react-native").Alert
  .alert as jest.MockedFunction<any>;

describe("Integration: Login Flow", () => {
  beforeEach(() => {
    AsyncStorage.clear();
    jest.clearAllMocks();
    resetMocks();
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

      const { getByPlaceholderText, getByText } = renderLoginFlow();

      // Fill login form
      fireEvent.changeText(
        getByPlaceholderText("seu@email.com"),
        mockLoginCredentials.email
      );
      fireEvent.changeText(
        getByPlaceholderText("••••••••"),
        mockLoginCredentials.password
      );

      // Submit login
      fireEvent.press(getByText("Entrar"));

      await waitFor(() => {
        expect(mockAuthService.login).toHaveBeenCalledWith(
          mockLoginCredentials
        );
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

      const { getByPlaceholderText, getByText } = renderLoginFlow();

      // Fill login form
      fireEvent.changeText(
        getByPlaceholderText("seu@email.com"),
        mockLoginCredentials.email
      );
      fireEvent.changeText(
        getByPlaceholderText("••••••••"),
        mockLoginCredentials.password
      );

      // Submit login
      fireEvent.press(getByText("Entrar"));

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

      const { getByPlaceholderText, getByText } = renderLoginFlow();

      // Fill login form
      fireEvent.changeText(
        getByPlaceholderText("seu@email.com"),
        mockLoginCredentials.email
      );
      fireEvent.changeText(
        getByPlaceholderText("••••••••"),
        mockLoginCredentials.password
      );

      // Submit login
      fireEvent.press(getByText("Entrar"));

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

      const { getByPlaceholderText, getByText } = renderLoginFlow();

      // Fill login form
      fireEvent.changeText(
        getByPlaceholderText("seu@email.com"),
        mockLoginCredentials.email
      );
      fireEvent.changeText(
        getByPlaceholderText("••••••••"),
        mockLoginCredentials.password
      );

      // Submit login
      fireEvent.press(getByText("Entrar"));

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
      const nonOperationalUser = { ...mockUser, userType: "ADMIN" };
      mockAuthService.login.mockRejectedValue(
        new Error(
          "Acesso negado. Apenas usuários operacionais podem acessar o sistema."
        )
      );

      const { getByPlaceholderText, getByText } = renderLoginFlow();

      // Fill login form
      fireEvent.changeText(
        getByPlaceholderText("seu@email.com"),
        mockLoginCredentials.email
      );
      fireEvent.changeText(
        getByPlaceholderText("••••••••"),
        mockLoginCredentials.password
      );

      // Submit login
      fireEvent.press(getByText("Entrar"));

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
      const { getByPlaceholderText, getByText } = renderLoginFlow();

      // Try with invalid email
      fireEvent.changeText(
        getByPlaceholderText("seu@email.com"),
        "invalid-email"
      );
      fireEvent.changeText(
        getByPlaceholderText("••••••••"),
        mockLoginCredentials.password
      );
      fireEvent.press(getByText("Entrar"));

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
      const { getByPlaceholderText, getByText } = renderLoginFlow();

      // Try with empty fields
      fireEvent.press(getByText("Entrar"));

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

  describe("Clear Data Integration", () => {
    it("should clear all app data when confirmed", async () => {
      mockStorageService.clearAllData.mockResolvedValue();

      const { getByText } = renderLoginFlow();

      // Press clear data button
      fireEvent.press(getByText("🗑️ Limpar Dados do App"));

      // Confirm in dialog
      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith(
          "Limpar Dados",
          "Isso irá apagar todos os dados armazenados no app (login, BDI, formulários, etc.). Deseja continuar?",
          expect.arrayContaining([
            expect.objectContaining({ text: "Cancelar", style: "cancel" }),
            expect.objectContaining({ text: "Limpar", style: "destructive" }),
          ])
        );
      });

      // Simulate pressing "Limpar" button
      const alertCall = mockAlert.mock.calls[0];
      const clearButton = alertCall[2]?.find(
        (button: any) => button.text === "Limpar"
      );

      if (clearButton?.onPress) {
        await clearButton.onPress();
      }

      await waitFor(() => {
        expect(mockStorageService.clearAllData).toHaveBeenCalled();
        expect(mockAlert).toHaveBeenCalledWith(
          "Sucesso",
          "Todos os dados foram limpos com sucesso!"
        );
      });
    });

    it("should handle clear data failure gracefully", async () => {
      mockStorageService.clearAllData.mockRejectedValue(
        new Error("Storage error")
      );

      const { getByText } = renderLoginFlow();

      // Press clear data button
      fireEvent.press(getByText("🗑️ Limpar Dados do App"));

      // Simulate pressing "Limpar" button
      const alertCall = mockAlert.mock.calls[0];
      const clearButton = alertCall[2]?.find(
        (button: any) => button.text === "Limpar"
      );

      if (clearButton?.onPress) {
        await clearButton.onPress();
      }

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith(
          "Erro",
          "Erro ao limpar dados do app"
        );
      });
    });
  });

  describe("Loading States Integration", () => {
    it("should show loading state during login process", async () => {
      // Mock delayed response
      mockAuthService.login.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve(mockUser), 100))
      );

      const { getByPlaceholderText, getByText } = renderLoginFlow();

      // Fill form and submit
      fireEvent.changeText(
        getByPlaceholderText("seu@email.com"),
        mockLoginCredentials.email
      );
      fireEvent.changeText(
        getByPlaceholderText("••••••••"),
        mockLoginCredentials.password
      );
      fireEvent.press(getByText("Entrar"));

      // Check loading state
      expect(getByText("Entrar")).toBeTruthy(); // Button should show loading indicator

      // Wait for completion
      await waitFor(() => {
        expect(mockAuthService.login).toHaveBeenCalled();
      });
    });

    it("should disable form inputs during loading", async () => {
      mockAuthService.login.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve(mockUser), 100))
      );

      const { getByPlaceholderText, getByText } = renderLoginFlow();

      // Fill form and submit
      fireEvent.changeText(
        getByPlaceholderText("seu@email.com"),
        mockLoginCredentials.email
      );
      fireEvent.changeText(
        getByPlaceholderText("••••••••"),
        mockLoginCredentials.password
      );
      fireEvent.press(getByText("Entrar"));

      // Check that inputs are disabled
      const emailInput = getByPlaceholderText("seu@email.com");
      const passwordInput = getByPlaceholderText("••••••••");

      expect(emailInput.props.editable).toBe(false);
      expect(passwordInput.props.editable).toBe(false);
    });
  });
});
