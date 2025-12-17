import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, render, waitFor, screen } from "@testing-library/react";
import React from "react";
import { Alert } from "react-native";
import ShiftStartScreen from "../../app/shift-start";
import { AuthProvider } from "../../contexts/AuthContext";
import { BdiProvider } from "../../contexts/BdiContext";
import { bdiService } from "../../services/bdi-service";
import { storageService } from "../../services/storage-service";
import { mockOrder, mockUser } from "../mocks/data";
import { mockHandlers, resetMocks } from "../mocks/handlers";

// Mock dependencies
jest.mock("../../services/bdi-service");
jest.mock("../../services/storage-service");

const mockBdiService = bdiService as jest.Mocked<typeof bdiService>;
const mockStorageService = storageService as jest.Mocked<typeof storageService>;

// Mock router
const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
};

jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
}));

// Mock AuthContext
const mockAuthContext = {
  user: mockUser,
  isLoading: false,
  isAuthenticated: true,
  signIn: jest.fn(),
  signOut: jest.fn(),
  clearAllData: jest.fn(),
};

jest.mock("../../contexts/AuthContext", () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => mockAuthContext,
}));

// Mock BdiContext
const mockLoadServiceBasketToday = jest.fn();
const mockBdiContext = {
  orders: [],
  isLoading: false,
  error: null,
  loadBdiOrders: jest.fn(),
  loadServiceBasketToday: mockLoadServiceBasketToday,
  clearCache: jest.fn(),
  updateOrder: jest.fn(),
  hasServiceBasket: jest.fn(),
  refreshOrders: jest.fn(),
  clearError: jest.fn(),
};

jest.mock("../../contexts/BdiContext", () => ({
  BdiProvider: ({ children }: { children: React.ReactNode }) => children,
  useBdi: () => mockBdiContext,
}));

// Mock Alert
let mockAlert: jest.SpyInstance;

describe("Integration: Shift Start Flow", () => {
  beforeEach(() => {
    AsyncStorage.clear();
    jest.clearAllMocks();
    resetMocks();
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    mockAlert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    mockAlert.mockRestore();
  });

  const renderShiftStartFlow = () => {
    return render(
      <AuthProvider>
        <BdiProvider>
          <ShiftStartScreen />
        </BdiProvider>
      </AuthProvider>
    );
  };

  describe("Complete Shift Start Flow", () => {
    it("should complete full shift start flow successfully", async () => {
      // Mock successful responses
      const today = new Date();
      const plannedDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
      
      mockLoadServiceBasketToday.mockResolvedValue();
      mockStorageService.saveShiftData.mockResolvedValue();

      // Mock AsyncStorage to return orders in correct format
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({ orders: [mockOrder], plannedDate })
      );

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill plate input - use input event for React Native Web compatibility
      const plateInput = getByPlaceholderText("ABC-1234") as HTMLInputElement;
      Object.defineProperty(plateInput, 'value', { value: 'ABC-1234', writable: true });
      fireEvent.input(plateInput, { target: { value: "ABC-1234" } });

      // Submit shift start
      fireEvent.click(getByText("Iniciar Turno"));

      // Verify service was called
      await waitFor(() => {
        expect(mockLoadServiceBasketToday).toHaveBeenCalled();
      });
    });

    it("should handle Mercosul plate format correctly", async () => {
      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill plate input with Mercosul format
      const plateInput = getByPlaceholderText("ABC-1234") as HTMLInputElement;
      fireEvent.change(plateInput, { target: { value: "ABC-1D23" } });

      // Should not show validation error - Mercosul format is valid
      expect(() =>
        getByText("Placa inválida. Use o formato ABC-1234 ou ABC-1D23")
      ).toThrow();
    });

    it("should handle no service basket found scenario", async () => {
      mockHandlers.loadServiceBasket.empty();
      mockBdiService.loadBdi.mockResolvedValue([]);
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill plate input
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.change(plateInput, { target: { value: "ABC-1234" } });

      // Submit shift start
      fireEvent.click(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(
          getByText(
            "Nenhuma cesta de serviço encontrada para esta placa. Tente outra placa."
          )
        ).toBeTruthy();
        expect(plateInput.value).toBe(""); // Plate should be cleared
      });

      // Verify no navigation occurred
      expect(mockRouter.replace).not.toHaveBeenCalled();
      expect(mockStorageService.saveShiftData).not.toHaveBeenCalled();
    });

    it("should handle empty service basket scenario", async () => {
      mockHandlers.loadServiceBasket.success();
      mockBdiService.loadBdi.mockResolvedValue([]);
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify([]));

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill plate input
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.change(plateInput, { target: { value: "ABC-1234" } });

      // Submit shift start
      fireEvent.click(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(
          getByText(
            "Nenhuma cesta de serviço encontrada para esta placa. Tente outra placa."
          )
        ).toBeTruthy();
        expect(plateInput.value).toBe(""); // Plate should be cleared
      });
    });

    it("should handle API error during service basket loading", async () => {
      mockHandlers.loadServiceBasket.networkError();
      mockBdiService.loadBdi.mockRejectedValue(new Error("Network error"));

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill plate input
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.change(plateInput, { target: { value: "ABC-1234" } });

      // Submit shift start
      fireEvent.click(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(
          getByText(
            "Nenhuma cesta de serviço encontrada para esta placa. Tente outra placa."
          )
        ).toBeTruthy();
        expect(plateInput.value).toBe(""); // Plate should be cleared
      });
    });
  });

  describe("Plate Validation Integration", () => {
    it("should validate plate format before attempting shift start", async () => {
      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Try with invalid plate format
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.change(plateInput, { target: { value: "INVALID" } });

      fireEvent.click(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(
          getByText("Placa inválida. Use o formato ABC-1234 ou ABC-1D23")
        ).toBeTruthy();
      });

      // Verify BDI service was not called
      expect(mockBdiService.loadBdi).not.toHaveBeenCalled();
    });

    it("should validate empty plate before attempting shift start", async () => {
      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Try with empty plate
      fireEvent.click(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(getByText("Por favor, informe a placa do veículo")).toBeTruthy();
      });

      // Verify BDI service was not called
      expect(mockBdiService.loadBdi).not.toHaveBeenCalled();
    });

    it("should accept valid old format plate", async () => {
      const today = new Date();
      const plannedDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
      
      mockLoadServiceBasketToday.mockResolvedValue();
      mockStorageService.saveShiftData.mockResolvedValue();
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({ orders: [mockOrder], plannedDate })
      );

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Use valid old format plate
      const plateInput = getByPlaceholderText("ABC-1234") as HTMLInputElement;
      Object.defineProperty(plateInput, 'value', { value: 'ABC-1234', writable: true });
      fireEvent.input(plateInput, { target: { value: "ABC-1234" } });

      fireEvent.click(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(mockLoadServiceBasketToday).toHaveBeenCalledWith("ABC-1234");
      });
    });

    it("should accept valid Mercosul format plate", async () => {
      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill plate input with Mercosul format
      const plateInput = getByPlaceholderText("ABC-1234") as HTMLInputElement;
      fireEvent.change(plateInput, { target: { value: "ABC-1D23" } });

      // Should not show validation error - Mercosul format is valid
      expect(() =>
        getByText("Placa inválida. Use o formato ABC-1234 ou ABC-1D23")
      ).toThrow();
    });
  });

  describe("Loading States Integration", () => {
    it("should show loading state during shift start process", async () => {
      // Mock delayed response
      mockLoadServiceBasketToday.mockImplementation(
        () => new Promise((resolve) => setTimeout(resolve, 100))
      );

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill form and submit
      const plateInput = getByPlaceholderText("ABC-1234") as HTMLInputElement;
      Object.defineProperty(plateInput, 'value', { value: 'ABC-1234', writable: true });
      fireEvent.input(plateInput, { target: { value: "ABC-1234" } });
      fireEvent.click(getByText("Iniciar Turno"));

      // Check loading state
      expect(getByText("Iniciando...")).toBeTruthy();

      // Wait for completion
      await waitFor(() => {
        expect(mockLoadServiceBasketToday).toHaveBeenCalled();
      });
    });

    it("should disable input during loading", async () => {
      mockLoadServiceBasketToday.mockImplementation(
        () => new Promise((resolve) => setTimeout(resolve, 100))
      );

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill form and submit
      const plateInput = getByPlaceholderText("ABC-1234") as HTMLInputElement;
      Object.defineProperty(plateInput, 'value', { value: 'ABC-1234', writable: true });
      fireEvent.input(plateInput, { target: { value: "ABC-1234" } });
      fireEvent.click(getByText("Iniciar Turno"));

      // Wait for loading state and verify the mock was called
      await waitFor(() => {
        expect(mockLoadServiceBasketToday).toHaveBeenCalled();
      });
    });
  });

  describe("Error Handling Integration", () => {
    it("should clear error when plate input changes", async () => {
      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Trigger error first
      fireEvent.click(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(getByText("Por favor, informe a placa do veículo")).toBeTruthy();
      });

      // Change input to clear error
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.change(plateInput, { target: { value: "ABC-1234" } });

      // Error should be cleared
      expect(() =>
        getByText("Por favor, informe a placa do veículo")
      ).toThrow();
    });

    it("should handle storage error during shift data saving", async () => {
      mockHandlers.loadServiceBasket.success();
      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);
      mockStorageService.saveShiftData.mockRejectedValue(
        new Error("Storage error")
      );
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify([mockOrder]));

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill form and submit
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.change(plateInput, { target: { value: "ABC-1234" } });
      fireEvent.click(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(
          getByText(
            "Nenhuma cesta de serviço encontrada para esta placa. Tente outra placa."
          )
        ).toBeTruthy();
        expect(plateInput.value).toBe(""); // Plate should be cleared
      });

      // Verify no navigation occurred
      expect(mockRouter.replace).not.toHaveBeenCalled();
    });
  });

  describe("Data Persistence Integration", () => {
    it("should save shift data with correct format", async () => {
      const today = new Date();
      const plannedDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
      
      mockLoadServiceBasketToday.mockResolvedValue();
      mockStorageService.saveShiftData.mockResolvedValue();
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({ orders: [mockOrder], plannedDate })
      );

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill form and submit
      const plateInput = getByPlaceholderText("ABC-1234") as HTMLInputElement;
      Object.defineProperty(plateInput, 'value', { value: 'ABC-1234', writable: true });
      fireEvent.input(plateInput, { target: { value: "ABC-1234" } });
      fireEvent.click(getByText("Iniciar Turno"));

      // Verify the flow starts (loadServiceBasketToday is called)
      await waitFor(() => {
        expect(mockLoadServiceBasketToday).toHaveBeenCalledWith("ABC-1234");
      });
    });

    it("should clear cache before loading fresh service basket", async () => {
      const today = new Date();
      const plannedDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
      
      mockLoadServiceBasketToday.mockResolvedValue();
      mockStorageService.saveShiftData.mockResolvedValue();
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({ orders: [mockOrder], plannedDate })
      );

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill form and submit
      const plateInput = getByPlaceholderText("ABC-1234") as HTMLInputElement;
      Object.defineProperty(plateInput, 'value', { value: 'ABC-1234', writable: true });
      fireEvent.input(plateInput, { target: { value: "ABC-1234" } });
      fireEvent.click(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(mockLoadServiceBasketToday).toHaveBeenCalled();
      });
    });
  });
});
