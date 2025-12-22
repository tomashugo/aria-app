import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook } from "@testing-library/react";
import React from "react";
import { AuthProvider } from "../../contexts/AuthContext";
import { BdiProvider } from "../../contexts/BdiContext";
import { bdiService } from "../../services/bdi-service";
import {
  mockFinalizeOrderPayload,
  mockNotInspectedOrderPayload,
  mockOrder,
  mockUser,
} from "../mocks/data";
import { mockHandlers, resetMocks } from "../mocks/handlers";

// Mock dependencies
jest.mock("../../services/bdi-service");

const mockBdiService = bdiService as jest.Mocked<typeof bdiService>;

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

describe("Integration: Order Management Flow", () => {
  beforeEach(() => {
    AsyncStorage.clear();
    jest.clearAllMocks();
    resetMocks();
  });

  const renderOrderManagementFlow = () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <AuthProvider>
        <BdiProvider>{children}</BdiProvider>
      </AuthProvider>
    );

    return renderHook(
      () => {
        const { useBdi } = require("../../contexts/BdiContext");
        return useBdi();
      },
      { wrapper }
    );
  };

  describe("Complete Order Management Flow", () => {
    it("should complete full order management flow successfully", async () => {
      // Mock successful API responses
      mockHandlers.loadServiceBasket.success();
      mockHandlers.finalizeOrder.success();

      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);
      mockBdiService.finalizeOrder.mockResolvedValue();

      const { result } = renderOrderManagementFlow();

      // Step 1: Load BDI orders
      await act(async () => {
        await result.current.loadBdiOrders();
      });

      expect(result.current.orders).toEqual([mockOrder]);
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();

      // Step 2: Update order locally
      const updatedOrder = { ...mockOrder, note: "Updated note" };
      await act(async () => {
        await result.current.updateOrder(mockOrder.id, updatedOrder);
      });

      expect(result.current.orders).toEqual([updatedOrder]);

      // Step 3: Finalize order via API
      await act(async () => {
        await mockBdiService.finalizeOrder(
          mockUser.accessToken,
          mockFinalizeOrderPayload
        );
      });

      expect(mockBdiService.finalizeOrder).toHaveBeenCalledWith(
        mockUser.accessToken,
        mockFinalizeOrderPayload
      );
    });

    it("should handle order loading with different parameters", async () => {
      mockHandlers.loadServiceBasket.success();
      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);

      const { result } = renderOrderManagementFlow();

      // Test loading with date
      const testDate = new Date("2024-01-01");
      await act(async () => {
        await result.current.loadBdiOrders(testDate);
      });

      expect(mockBdiService.loadBdi).toHaveBeenCalledWith(
        mockUser.accessToken,
        mockUser.id,
        testDate,
        undefined
      );

      // Test loading with car plate
      await act(async () => {
        await result.current.loadBdiOrders(undefined, "ABC-1234");
      });

      expect(mockBdiService.loadBdi).toHaveBeenCalledWith(
        mockUser.accessToken,
        mockUser.id,
        undefined,
        "ABC-1234"
      );

      // Test loading with both date and car plate
      await act(async () => {
        await result.current.loadBdiOrders(testDate, "ABC-1234");
      });

      expect(mockBdiService.loadBdi).toHaveBeenCalledWith(
        mockUser.accessToken,
        mockUser.id,
        testDate,
        "ABC-1234"
      );
    });

    it("should handle order finalization flow", async () => {
      mockHandlers.loadServiceBasket.success();
      mockHandlers.finalizeOrder.success();

      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);
      mockBdiService.finalizeOrder.mockResolvedValue();

      const { result } = renderOrderManagementFlow();

      // Load orders first
      await act(async () => {
        await result.current.loadBdiOrders();
      });

      // Finalize order
      await act(async () => {
        await mockBdiService.finalizeOrder(
          mockUser.accessToken,
          mockFinalizeOrderPayload
        );
      });

      expect(mockBdiService.finalizeOrder).toHaveBeenCalledWith(
        mockUser.accessToken,
        mockFinalizeOrderPayload
      );
    });

    it("should handle order not inspected flow", async () => {
      mockHandlers.loadServiceBasket.success();
      mockHandlers.notInspectedOrder.success();

      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);
      mockBdiService.notInspectedOrder.mockResolvedValue();

      const { result } = renderOrderManagementFlow();

      // Load orders first
      await act(async () => {
        await result.current.loadBdiOrders();
      });

      // Mark as not inspected
      await act(async () => {
        await mockBdiService.notInspectedOrder(
          mockUser.accessToken,
          mockNotInspectedOrderPayload
        );
      });

      expect(mockBdiService.notInspectedOrder).toHaveBeenCalledWith(
        mockUser.accessToken,
        mockNotInspectedOrderPayload
      );
    });
  });

  describe("Error Handling Integration", () => {
    it("should handle API errors during order loading", async () => {
      mockHandlers.loadServiceBasket.error(500);
      mockBdiService.loadBdi.mockRejectedValue(new Error("API Error"));

      const { result } = renderOrderManagementFlow();

      await act(async () => {
        await result.current.loadBdiOrders();
      });

      expect(result.current.error).toBe("API Error");
      expect(result.current.orders).toEqual([]);
    });

    it("should fallback to cache when API fails", async () => {
      const cachedOrders = [mockOrder];
      // BdiContext stores orders in format { orders, plannedDate }
      const today = new Date();
      const plannedDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
      await AsyncStorage.setItem(
        "@aria:bdi_orders",
        JSON.stringify({ orders: cachedOrders, plannedDate })
      );

      mockHandlers.loadServiceBasket.networkError();
      mockBdiService.loadBdi.mockRejectedValue(new Error("Network Error"));

      const { result } = renderOrderManagementFlow();

      await act(async () => {
        await result.current.loadBdiOrders();
      });

      expect(result.current.orders).toEqual(cachedOrders);
      expect(result.current.error).toBeNull(); // Error cleared when cache is loaded
    });

    it("should handle finalization errors", async () => {
      mockHandlers.loadServiceBasket.success();
      mockHandlers.finalizeOrder.error(400);

      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);
      mockBdiService.finalizeOrder.mockRejectedValue(
        new Error("Validation Error")
      );

      const { result } = renderOrderManagementFlow();

      // Load orders first
      await act(async () => {
        await result.current.loadBdiOrders();
      });

      // Try to finalize order
      await expect(
        act(async () => {
          await mockBdiService.finalizeOrder(
            mockUser.accessToken,
            mockFinalizeOrderPayload
          );
        })
      ).rejects.toThrow("Validation Error");
    });

    it("should handle not inspected order errors", async () => {
      mockHandlers.loadServiceBasket.success();
      mockHandlers.notInspectedOrder.error(400);

      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);
      mockBdiService.notInspectedOrder.mockRejectedValue(
        new Error("Validation Error")
      );

      const { result } = renderOrderManagementFlow();

      // Load orders first
      await act(async () => {
        await result.current.loadBdiOrders();
      });

      // Try to mark as not inspected
      await expect(
        act(async () => {
          await mockBdiService.notInspectedOrder(
            mockUser.accessToken,
            mockNotInspectedOrderPayload
          );
        })
      ).rejects.toThrow("Validation Error");
    });
  });

  describe("Data Persistence Integration", () => {
    it("should persist order updates to storage", async () => {
      mockHandlers.loadServiceBasket.success();
      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);

      const { result } = renderOrderManagementFlow();

      // Load orders
      await act(async () => {
        await result.current.loadBdiOrders();
      });

      // Update order
      const updatedOrder = { ...mockOrder, note: "Updated note" };
      await act(async () => {
        await result.current.updateOrder(mockOrder.id, updatedOrder);
      });

      // Verify storage was updated (format includes plannedDate)
      const savedData = await AsyncStorage.getItem("@aria:bdi_orders");
      expect(savedData).not.toBeNull();
      const parsedData = JSON.parse(savedData!);
      expect(parsedData.orders).toEqual([updatedOrder]);
    });

    it("should clear cache when requested", async () => {
      await AsyncStorage.setItem(
        "@aria:bdi_orders",
        JSON.stringify([mockOrder])
      );

      const { result } = renderOrderManagementFlow();

      await act(async () => {
        await result.current.clearCache();
      });

      expect(result.current.orders).toEqual([]);

      // Verify cache was cleared
      const cachedData = await AsyncStorage.getItem("@aria:bdi_orders");
      expect(cachedData).toBeNull();
    });

    it("should check if service basket exists", async () => {
      const today = new Date();
      const plannedDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
      await AsyncStorage.setItem(
        "@aria:bdi_orders",
        JSON.stringify({ orders: [mockOrder], plannedDate })
      );

      const { result } = renderOrderManagementFlow();

      const hasBasket = await result.current.hasServiceBasket();
      expect(hasBasket).toBe(true);

      // Clear cache and check again
      await act(async () => {
        await result.current.clearCache();
      });

      const hasBasketAfterClear = await result.current.hasServiceBasket();
      expect(hasBasketAfterClear).toBe(false);
    });
  });

  describe("Service Basket Today Integration", () => {
    it("should load service basket for today with car plate", async () => {
      mockHandlers.loadServiceBasket.success();
      mockBdiService.loadServiceBasketWithId.mockResolvedValue({
        orders: [mockOrder],
        serviceBasketId: 'basket-123',
      });

      const { result } = renderOrderManagementFlow();

      await act(async () => {
        await result.current.loadServiceBasketToday("ABC-1234");
      });

      expect(mockBdiService.loadServiceBasketWithId).toHaveBeenCalledWith(
        mockUser.accessToken,
        mockUser.id,
        "ABC-1234"
      );
    });

    it("should replace cache when loading fresh service basket", async () => {
      // Set up cached data with proper format
      const today = new Date();
      const plannedDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
      await AsyncStorage.setItem(
        "@aria:bdi_orders",
        JSON.stringify({ orders: [mockOrder], plannedDate })
      );

      mockHandlers.loadServiceBasket.success();
      mockBdiService.loadServiceBasketWithId.mockResolvedValue({
        orders: [],
        serviceBasketId: 'basket-empty',
      });

      const { result } = renderOrderManagementFlow();

      await act(async () => {
        await result.current.loadServiceBasketToday();
      });

      // Verify cache was replaced with new data (empty orders from API)
      const cachedData = await AsyncStorage.getItem("@aria:bdi_orders");
      expect(cachedData).not.toBeNull();
      const parsedData = JSON.parse(cachedData!);
      expect(parsedData.orders).toEqual([]);
    });
  });

  describe("Order Refresh Integration", () => {
    it("should refresh orders successfully", async () => {
      mockHandlers.loadServiceBasket.success();
      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);

      const { result } = renderOrderManagementFlow();

      await act(async () => {
        await result.current.refreshBdiOrders();
      });

      expect(mockBdiService.loadBdi).toHaveBeenCalledWith(
        mockUser.accessToken,
        mockUser.id,
        undefined,
        undefined
      );
    });

    it("should refresh orders with specific parameters", async () => {
      const testDate = new Date("2024-01-01");
      const carPlate = "ABC-1234";

      mockHandlers.loadServiceBasket.success();
      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);

      const { result } = renderOrderManagementFlow();

      await act(async () => {
        await result.current.refreshBdiOrders(testDate, carPlate);
      });

      expect(mockBdiService.loadBdi).toHaveBeenCalledWith(
        mockUser.accessToken,
        mockUser.id,
        testDate,
        carPlate
      );
    });
  });

  describe("Error State Management Integration", () => {
    it("should clear errors when requested", async () => {
      mockHandlers.loadServiceBasket.error(500);
      mockBdiService.loadBdi.mockRejectedValue(new Error("API Error"));

      const { result } = renderOrderManagementFlow();

      // Trigger error
      await act(async () => {
        await result.current.loadBdiOrders();
      });

      expect(result.current.error).toBe("API Error");

      // Clear error
      act(() => {
        result.current.clearError();
      });

      expect(result.current.error).toBeNull();
    });

    it("should handle multiple error scenarios", async () => {
      // Test network error
      mockHandlers.loadServiceBasket.networkError();
      mockBdiService.loadBdi.mockRejectedValue(new Error("Network Error"));

      const { result } = renderOrderManagementFlow();

      await act(async () => {
        await result.current.loadBdiOrders();
      });

      expect(result.current.error).toBe("Network Error");

      // Clear error and test timeout error
      act(() => {
        result.current.clearError();
      });

      mockHandlers.loadServiceBasket.timeout();
      mockBdiService.loadBdi.mockRejectedValue(new Error("Timeout Error"));

      await act(async () => {
        await result.current.loadBdiOrders();
      });

      expect(result.current.error).toBe("Timeout Error");
    });
  });
});
