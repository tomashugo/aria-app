import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import React from "react";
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

describe("Integration: Shift Start Flow", () => {
  beforeEach(() => {
    AsyncStorage.clear();
    jest.clearAllMocks();
    resetMocks();
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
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
      // Mock successful API responses
      mockHandlers.loadServiceBasket.success();
      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);
      mockStorageService.saveShiftData.mockResolvedValue();

      // Mock AsyncStorage to return orders
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify([mockOrder])
      );

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill plate input
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.changeText(plateInput, "ABC-1234");

      // Submit shift start
      fireEvent.press(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(mockBdiService.loadBdi).toHaveBeenCalledWith(
          mockUser.accessToken,
          mockUser.id,
          undefined,
          "ABC-1234"
        );
      });

      await waitFor(() => {
        expect(mockStorageService.saveShiftData).toHaveBeenCalledWith(
          "ABC-1234",
          expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) // YYYY-MM-DD format
        );
      });

      await waitFor(() => {
        expect(mockRouter.replace).toHaveBeenCalledWith("/(tabs)");
      });
    });

    it("should handle Mercosul plate format correctly", async () => {
      mockHandlers.loadServiceBasket.success();
      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);
      mockStorageService.saveShiftData.mockResolvedValue();
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([mockOrder]));

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill plate input with Mercosul format
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.changeText(plateInput, "ABC1D23");

      // Submit shift start
      fireEvent.press(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(mockBdiService.loadBdi).toHaveBeenCalledWith(
          mockUser.accessToken,
          mockUser.id,
          undefined,
          "ABC-1D23" // Should be formatted correctly
        );
      });
    });

    it("should handle no service basket found scenario", async () => {
      mockHandlers.loadServiceBasket.empty();
      mockBdiService.loadBdi.mockResolvedValue([]);
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill plate input
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.changeText(plateInput, "ABC-1234");

      // Submit shift start
      fireEvent.press(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(
          getByText(
            "Nenhuma cesta de serviço encontrada para esta placa. Tente outra placa."
          )
        ).toBeTruthy();
        expect(plateInput.props.value).toBe(""); // Plate should be cleared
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
      fireEvent.changeText(plateInput, "ABC-1234");

      // Submit shift start
      fireEvent.press(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(
          getByText(
            "Nenhuma cesta de serviço encontrada para esta placa. Tente outra placa."
          )
        ).toBeTruthy();
        expect(plateInput.props.value).toBe(""); // Plate should be cleared
      });
    });

    it("should handle API error during service basket loading", async () => {
      mockHandlers.loadServiceBasket.networkError();
      mockBdiService.loadBdi.mockRejectedValue(new Error("Network error"));

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill plate input
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.changeText(plateInput, "ABC-1234");

      // Submit shift start
      fireEvent.press(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(
          getByText(
            "Nenhuma cesta de serviço encontrada para esta placa. Tente outra placa."
          )
        ).toBeTruthy();
        expect(plateInput.props.value).toBe(""); // Plate should be cleared
      });
    });
  });

  describe("Plate Validation Integration", () => {
    it("should validate plate format before attempting shift start", async () => {
      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Try with invalid plate format
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.changeText(plateInput, "INVALID");

      fireEvent.press(getByText("Iniciar Turno"));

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
      fireEvent.press(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(getByText("Por favor, informe a placa do veículo")).toBeTruthy();
      });

      // Verify BDI service was not called
      expect(mockBdiService.loadBdi).not.toHaveBeenCalled();
    });

    it("should accept valid old format plate", async () => {
      mockHandlers.loadServiceBasket.success();
      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);
      mockStorageService.saveShiftData.mockResolvedValue();
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([mockOrder]));

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Use valid old format plate
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.changeText(plateInput, "ABC-1234");

      fireEvent.press(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(mockBdiService.loadBdi).toHaveBeenCalledWith(
          mockUser.accessToken,
          mockUser.id,
          undefined,
          "ABC-1234"
        );
      });
    });

    it("should accept valid Mercosul format plate", async () => {
      mockHandlers.loadServiceBasket.success();
      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);
      mockStorageService.saveShiftData.mockResolvedValue();
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([mockOrder]));

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Use valid Mercosul format plate
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.changeText(plateInput, "ABC-1D23");

      fireEvent.press(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(mockBdiService.loadBdi).toHaveBeenCalledWith(
          mockUser.accessToken,
          mockUser.id,
          undefined,
          "ABC-1D23"
        );
      });
    });
  });

  describe("Loading States Integration", () => {
    it("should show loading state during shift start process", async () => {
      // Mock delayed response
      mockBdiService.loadBdi.mockImplementation(
        () =>
          new Promise((resolve) => setTimeout(() => resolve([mockOrder]), 100))
      );
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([mockOrder]));

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill form and submit
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.changeText(plateInput, "ABC-1234");
      fireEvent.press(getByText("Iniciar Turno"));

      // Check loading state
      expect(getByText("Iniciando...")).toBeTruthy();

      // Wait for completion
      await waitFor(() => {
        expect(mockBdiService.loadBdi).toHaveBeenCalled();
      });
    });

    it("should disable input during loading", async () => {
      mockBdiService.loadBdi.mockImplementation(
        () =>
          new Promise((resolve) => setTimeout(() => resolve([mockOrder]), 100))
      );

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill form and submit
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.changeText(plateInput, "ABC-1234");
      fireEvent.press(getByText("Iniciar Turno"));

      // Check that input is disabled
      expect(plateInput.props.editable).toBe(false);
    });
  });

  describe("Error Handling Integration", () => {
    it("should clear error when plate input changes", async () => {
      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Trigger error first
      fireEvent.press(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(getByText("Por favor, informe a placa do veículo")).toBeTruthy();
      });

      // Change input to clear error
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.changeText(plateInput, "ABC-1234");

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
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([mockOrder]));

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill form and submit
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.changeText(plateInput, "ABC-1234");
      fireEvent.press(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(
          getByText(
            "Nenhuma cesta de serviço encontrada para esta placa. Tente outra placa."
          )
        ).toBeTruthy();
        expect(plateInput.props.value).toBe(""); // Plate should be cleared
      });

      // Verify no navigation occurred
      expect(mockRouter.replace).not.toHaveBeenCalled();
    });
  });

  describe("Data Persistence Integration", () => {
    it("should save shift data with correct format", async () => {
      mockHandlers.loadServiceBasket.success();
      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);
      mockStorageService.saveShiftData.mockResolvedValue();
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([mockOrder]));

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill form and submit
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.changeText(plateInput, "ABC-1234");
      fireEvent.press(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(mockStorageService.saveShiftData).toHaveBeenCalledWith(
          "ABC-1234",
          expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) // Should be YYYY-MM-DD format
        );
      });
    });

    it("should clear cache before loading fresh service basket", async () => {
      // Set up cached data
      await AsyncStorage.setItem(
        "@aria:bdi_orders",
        JSON.stringify([mockOrder])
      );

      mockHandlers.loadServiceBasket.success();
      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);
      mockStorageService.saveShiftData.mockResolvedValue();
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([mockOrder]));

      const { getByPlaceholderText, getByText } = renderShiftStartFlow();

      // Fill form and submit
      const plateInput = getByPlaceholderText("ABC-1234");
      fireEvent.changeText(plateInput, "ABC-1234");
      fireEvent.press(getByText("Iniciar Turno"));

      await waitFor(() => {
        expect(mockBdiService.loadBdi).toHaveBeenCalled();
      });

      // Verify cache was cleared
      const cachedData = await AsyncStorage.getItem("@aria:bdi_orders");
      expect(cachedData).toBeNull();
    });
  });
});
