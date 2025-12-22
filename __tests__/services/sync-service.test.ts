import AsyncStorage from "@react-native-async-storage/async-storage";
import { syncService, SYNC_STORAGE_KEYS, PendingSyncItem, PendingLocation } from "../../services/sync-service";
import { bdiService } from "../../services/bdi-service";
import { locationService } from "../../services/location-service";

// Mock AsyncStorage
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  multiRemove: jest.fn(),
}));

// Mock FileSystem
jest.mock("expo-file-system/legacy", () => ({
  documentDirectory: "/mock/documents/",
  getInfoAsync: jest.fn().mockResolvedValue({ exists: false }),
  makeDirectoryAsync: jest.fn().mockResolvedValue(undefined),
  copyAsync: jest.fn().mockResolvedValue(undefined),
  deleteAsync: jest.fn().mockResolvedValue(undefined),
}));

// Mock bdiService
jest.mock("../../services/bdi-service", () => ({
  bdiService: {
    finalizeOrder: jest.fn(),
    notInspectedOrder: jest.fn(),
    createMaterialOrder: jest.fn(),
  },
}));

// Mock locationService
jest.mock("../../services/location-service", () => ({
  locationService: {
    sendLocationToBackend: jest.fn(),
  },
}));

const mockAsyncStorage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;
const mockBdiService = bdiService as jest.Mocked<typeof bdiService>;
const mockLocationService = locationService as jest.Mocked<typeof locationService>;

describe("sync-service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAsyncStorage.getItem.mockResolvedValue(null);
    mockAsyncStorage.setItem.mockResolvedValue(undefined);
    mockAsyncStorage.removeItem.mockResolvedValue(undefined);
    mockAsyncStorage.multiRemove.mockResolvedValue(undefined);
  });

  describe("getPendingQueue", () => {
    it("should return empty array when no data exists", async () => {
      mockAsyncStorage.getItem.mockResolvedValue(null);

      const result = await syncService.getPendingQueue();

      expect(result).toEqual([]);
      expect(mockAsyncStorage.getItem).toHaveBeenCalledWith(
        SYNC_STORAGE_KEYS.PENDING_SYNC_QUEUE
      );
    });

    it("should return parsed queue when data exists", async () => {
      const mockQueue: PendingSyncItem[] = [
        {
          id: "item-1",
          type: "finalize_order",
          payload: { id: "order-1" },
          accessToken: "token",
          createdAt: new Date().toISOString(),
          retryCount: 0,
          orderId: "order-1",
        },
      ];
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(mockQueue));

      const result = await syncService.getPendingQueue();

      expect(result).toEqual(mockQueue);
    });
  });

  describe("savePendingQueue", () => {
    it("should save queue to storage", async () => {
      const mockQueue: PendingSyncItem[] = [
        {
          id: "item-1",
          type: "finalize_order",
          payload: { id: "order-1" },
          accessToken: "token",
          createdAt: new Date().toISOString(),
          retryCount: 0,
          orderId: "order-1",
        },
      ];

      await syncService.savePendingQueue(mockQueue);

      expect(mockAsyncStorage.setItem).toHaveBeenCalledWith(
        SYNC_STORAGE_KEYS.PENDING_SYNC_QUEUE,
        JSON.stringify(mockQueue)
      );
    });
  });

  describe("getSyncedIds", () => {
    it("should return empty array when no synced IDs exist", async () => {
      mockAsyncStorage.getItem.mockResolvedValue(null);

      const result = await syncService.getSyncedIds();

      expect(result).toEqual([]);
    });

    it("should return parsed synced IDs", async () => {
      const mockIds = ["order-1", "order-2"];
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(mockIds));

      const result = await syncService.getSyncedIds();

      expect(result).toEqual(mockIds);
    });
  });

  describe("addSyncedId", () => {
    it("should add new ID to synced IDs", async () => {
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(["order-1"]));

      await syncService.addSyncedId("order-2");

      expect(mockAsyncStorage.setItem).toHaveBeenCalledWith(
        SYNC_STORAGE_KEYS.SYNCED_IDS,
        JSON.stringify(["order-1", "order-2"])
      );
    });

    it("should not add duplicate ID", async () => {
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(["order-1"]));

      await syncService.addSyncedId("order-1");

      expect(mockAsyncStorage.setItem).not.toHaveBeenCalled();
    });

    it("should trim synced IDs to last 1000", async () => {
      // Criar array com 1001 IDs
      const existingIds = Array.from({ length: 1000 }, (_, i) => `order-${i}`);
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(existingIds));

      await syncService.addSyncedId("order-new");

      // Deve manter os últimos 1000
      expect(mockAsyncStorage.setItem).toHaveBeenCalledWith(
        SYNC_STORAGE_KEYS.SYNCED_IDS,
        expect.any(String)
      );
      const savedIds = JSON.parse(
        (mockAsyncStorage.setItem as jest.Mock).mock.calls[0][1]
      );
      expect(savedIds.length).toBe(1000);
      expect(savedIds).toContain("order-new");
    });
  });

  describe("isAlreadySynced", () => {
    it("should return true if ID is synced", async () => {
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(["order-1"]));

      const result = await syncService.isAlreadySynced("order-1");

      expect(result).toBe(true);
    });

    it("should return false if ID is not synced", async () => {
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(["order-1"]));

      const result = await syncService.isAlreadySynced("order-2");

      expect(result).toBe(false);
    });
  });

  describe("addFinalizeOrderToQueue", () => {
    it("should add finalize order to queue", async () => {
      mockAsyncStorage.getItem.mockResolvedValue(null);

      const payload = {
        id: "order-1",
        note: "Test note",
        workDone: "Work done",
        materials: "",
        timeSpent: 30,
        closedAt: new Date().toISOString(),
        attachments: [],
      };

      const result = await syncService.addFinalizeOrderToQueue(
        "token",
        payload,
        [],
        undefined
      );

      expect(result).toBeDefined();
      expect(mockAsyncStorage.setItem).toHaveBeenCalledWith(
        SYNC_STORAGE_KEYS.PENDING_SYNC_QUEUE,
        expect.stringContaining("finalize_order")
      );
    });

    it("should not add if already synced", async () => {
      // Mock getSyncedIds to return the order ID
      mockAsyncStorage.getItem.mockImplementation(async (key) => {
        if (key === SYNC_STORAGE_KEYS.SYNCED_IDS) {
          return JSON.stringify(["order-1"]);
        }
        return null;
      });

      const payload = {
        id: "order-1",
        note: "Test",
        workDone: "Work",
        materials: "",
        timeSpent: 30,
        closedAt: new Date().toISOString(),
        attachments: [],
      };

      await syncService.addFinalizeOrderToQueue("token", payload);

      // Should not save to queue
      expect(mockAsyncStorage.setItem).not.toHaveBeenCalledWith(
        SYNC_STORAGE_KEYS.PENDING_SYNC_QUEUE,
        expect.anything()
      );
    });

    it("should replace existing pending item for same order", async () => {
      const existingItem: PendingSyncItem = {
        id: "item-old",
        type: "finalize_order",
        payload: { id: "order-1" },
        accessToken: "token",
        createdAt: new Date().toISOString(),
        retryCount: 0,
        orderId: "order-1",
      };

      mockAsyncStorage.getItem.mockImplementation(async (key) => {
        if (key === SYNC_STORAGE_KEYS.PENDING_SYNC_QUEUE) {
          return JSON.stringify([existingItem]);
        }
        return null;
      });

      const payload = {
        id: "order-1",
        note: "New note",
        workDone: "New work",
        materials: "",
        timeSpent: 60,
        closedAt: new Date().toISOString(),
        attachments: [],
      };

      await syncService.addFinalizeOrderToQueue("token", payload);

      // Verify that the queue still has only one item
      const savedQueue = JSON.parse(
        (mockAsyncStorage.setItem as jest.Mock).mock.calls[0][1]
      );
      expect(savedQueue.length).toBe(1);
      expect(savedQueue[0].payload.note).toBe("New note");
    });
  });

  describe("addNotInspectedToQueue", () => {
    it("should add not inspected order to queue", async () => {
      mockAsyncStorage.getItem.mockResolvedValue(null);

      const payload = {
        id: "order-1",
        note: "Client not available",
      };

      const result = await syncService.addNotInspectedToQueue("token", payload);

      expect(result).toBeDefined();
      expect(mockAsyncStorage.setItem).toHaveBeenCalledWith(
        SYNC_STORAGE_KEYS.PENDING_SYNC_QUEUE,
        expect.stringContaining("not_inspected")
      );
    });
  });

  describe("addMaterialOrderToQueue", () => {
    it("should add material order to queue", async () => {
      mockAsyncStorage.getItem.mockResolvedValue(null);

      const payload = {
        quantity: 5,
        materialId: "material-1",
        warehouseId: "warehouse-1",
        orderId: "order-1",
      };

      const result = await syncService.addMaterialOrderToQueue("token", payload);

      expect(result).toBeDefined();
      expect(mockAsyncStorage.setItem).toHaveBeenCalledWith(
        SYNC_STORAGE_KEYS.PENDING_SYNC_QUEUE,
        expect.stringContaining("material_order")
      );
    });
  });

  describe("getPendingLocations", () => {
    it("should return empty array when no locations exist", async () => {
      mockAsyncStorage.getItem.mockResolvedValue(null);

      const result = await syncService.getPendingLocations();

      expect(result).toEqual([]);
    });

    it("should return parsed locations", async () => {
      const mockLocations: PendingLocation[] = [
        {
          id: "loc-1",
          payload: { latitude: -23.5, longitude: -46.6, timestamp: new Date().toISOString() },
          accessToken: "token",
          createdAt: new Date().toISOString(),
          retryCount: 0,
        },
      ];
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(mockLocations));

      const result = await syncService.getPendingLocations();

      expect(result).toEqual(mockLocations);
    });
  });

  describe("addLocationToBuffer", () => {
    it("should add location to buffer", async () => {
      mockAsyncStorage.getItem.mockResolvedValue(null);

      const payload = {
        latitude: -23.5,
        longitude: -46.6,
        timestamp: new Date().toISOString(),
      };

      const result = await syncService.addLocationToBuffer("token", payload);

      expect(result).toBeDefined();
      expect(mockAsyncStorage.setItem).toHaveBeenCalledWith(
        SYNC_STORAGE_KEYS.PENDING_LOCATIONS,
        expect.stringContaining("-23.5")
      );
    });

    it("should limit buffer to 100 locations", async () => {
      const existingLocations = Array.from({ length: 100 }, (_, i) => ({
        id: `loc-${i}`,
        payload: { latitude: i, longitude: i, timestamp: new Date().toISOString() },
        accessToken: "token",
        createdAt: new Date().toISOString(),
        retryCount: 0,
      }));
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(existingLocations));

      const payload = {
        latitude: -23.5,
        longitude: -46.6,
        timestamp: new Date().toISOString(),
      };

      await syncService.addLocationToBuffer("token", payload);

      const savedLocations = JSON.parse(
        (mockAsyncStorage.setItem as jest.Mock).mock.calls[0][1]
      );
      expect(savedLocations.length).toBe(100);
    });
  });

  describe("removeFromQueue", () => {
    it("should remove item from queue", async () => {
      const mockQueue: PendingSyncItem[] = [
        {
          id: "item-1",
          type: "finalize_order",
          payload: { id: "order-1" },
          accessToken: "token",
          createdAt: new Date().toISOString(),
          retryCount: 0,
          orderId: "order-1",
        },
        {
          id: "item-2",
          type: "finalize_order",
          payload: { id: "order-2" },
          accessToken: "token",
          createdAt: new Date().toISOString(),
          retryCount: 0,
          orderId: "order-2",
        },
      ];
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(mockQueue));

      await syncService.removeFromQueue("item-1");

      const savedQueue = JSON.parse(
        (mockAsyncStorage.setItem as jest.Mock).mock.calls[0][1]
      );
      expect(savedQueue.length).toBe(1);
      expect(savedQueue[0].id).toBe("item-2");
    });
  });

  describe("processSyncItem", () => {
    it("should process finalize_order item successfully", async () => {
      mockBdiService.finalizeOrder.mockResolvedValue(undefined);
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([]));

      const item: PendingSyncItem = {
        id: "item-1",
        type: "finalize_order",
        payload: {
          id: "order-1",
          note: "Test",
          workDone: "Work",
          materials: "",
          timeSpent: 30,
          closedAt: new Date().toISOString(),
          attachments: [],
        },
        accessToken: "token",
        createdAt: new Date().toISOString(),
        retryCount: 0,
        orderId: "order-1",
      };

      const result = await syncService.processSyncItem(item);

      expect(result).toBe(true);
      expect(mockBdiService.finalizeOrder).toHaveBeenCalled();
    });

    it("should process not_inspected item successfully", async () => {
      mockBdiService.notInspectedOrder.mockResolvedValue(undefined);
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([]));

      const item: PendingSyncItem = {
        id: "item-1",
        type: "not_inspected",
        payload: {
          id: "order-1",
          note: "Client unavailable",
        },
        accessToken: "token",
        createdAt: new Date().toISOString(),
        retryCount: 0,
        orderId: "order-1",
      };

      const result = await syncService.processSyncItem(item);

      expect(result).toBe(true);
      expect(mockBdiService.notInspectedOrder).toHaveBeenCalled();
    });

    it("should process material_order item successfully", async () => {
      mockBdiService.createMaterialOrder.mockResolvedValue({
        id: "mo-1",
        quantity: 5,
        orderId: "order-1",
        materialId: "material-1",
        warehouseId: "warehouse-1",
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([]));

      const item: PendingSyncItem = {
        id: "item-1",
        type: "material_order",
        payload: {
          quantity: 5,
          materialId: "material-1",
          warehouseId: "warehouse-1",
          orderId: "order-1",
        },
        accessToken: "token",
        createdAt: new Date().toISOString(),
        retryCount: 0,
        orderId: "order-1_material-1",
      };

      const result = await syncService.processSyncItem(item);

      expect(result).toBe(true);
      expect(mockBdiService.createMaterialOrder).toHaveBeenCalled();
    });

    it("should return false and increment retry on failure", async () => {
      mockBdiService.finalizeOrder.mockRejectedValue(new Error("Network error"));
      
      const mockQueue: PendingSyncItem[] = [
        {
          id: "item-1",
          type: "finalize_order",
          payload: { id: "order-1" },
          accessToken: "token",
          createdAt: new Date().toISOString(),
          retryCount: 0,
          orderId: "order-1",
        },
      ];
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(mockQueue));

      const result = await syncService.processSyncItem(mockQueue[0]);

      expect(result).toBe(false);
    });
  });

  describe("processQueue", () => {
    it("should process all items in queue", async () => {
      mockBdiService.finalizeOrder.mockResolvedValue(undefined);
      mockBdiService.notInspectedOrder.mockResolvedValue(undefined);

      const mockQueue: PendingSyncItem[] = [
        {
          id: "item-1",
          type: "finalize_order",
          payload: { id: "order-1" },
          accessToken: "token",
          createdAt: new Date(Date.now() - 1000).toISOString(),
          retryCount: 0,
          orderId: "order-1",
        },
        {
          id: "item-2",
          type: "not_inspected",
          payload: { id: "order-2", note: "Test" },
          accessToken: "token",
          createdAt: new Date().toISOString(),
          retryCount: 0,
          orderId: "order-2",
        },
      ];
      
      // Mock different returns for different calls
      let callCount = 0;
      mockAsyncStorage.getItem.mockImplementation(async () => {
        callCount++;
        if (callCount === 1) {
          return JSON.stringify(mockQueue);
        }
        return JSON.stringify([]);
      });

      const result = await syncService.processQueue();

      expect(result.success).toBe(2);
      expect(result.failed).toBe(0);
    });
  });

  describe("processPendingLocations", () => {
    it("should process all pending locations", async () => {
      mockLocationService.sendLocationToBackend.mockResolvedValue(undefined);

      const mockLocations: PendingLocation[] = [
        {
          id: "loc-1",
          payload: { latitude: -23.5, longitude: -46.6, timestamp: new Date().toISOString() },
          accessToken: "token",
          createdAt: new Date().toISOString(),
          retryCount: 0,
        },
      ];
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(mockLocations));

      const result = await syncService.processPendingLocations("token");

      expect(result.success).toBe(1);
      expect(result.failed).toBe(0);
      expect(mockLocationService.sendLocationToBackend).toHaveBeenCalled();
    });

    it("should handle failed location sync", async () => {
      mockLocationService.sendLocationToBackend.mockRejectedValue(new Error("Network error"));

      const mockLocations: PendingLocation[] = [
        {
          id: "loc-1",
          payload: { latitude: -23.5, longitude: -46.6, timestamp: new Date().toISOString() },
          accessToken: "token",
          createdAt: new Date().toISOString(),
          retryCount: 0,
        },
      ];
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(mockLocations));

      const result = await syncService.processPendingLocations("token");

      expect(result.success).toBe(0);
      expect(result.failed).toBe(1);
    });
  });

  describe("getPendingCount", () => {
    it("should return correct counts", async () => {
      const mockQueue: PendingSyncItem[] = [
        {
          id: "item-1",
          type: "finalize_order",
          payload: {},
          accessToken: "token",
          createdAt: new Date().toISOString(),
          retryCount: 0,
        },
        {
          id: "item-2",
          type: "not_inspected",
          payload: {},
          accessToken: "token",
          createdAt: new Date().toISOString(),
          retryCount: 0,
        },
      ];
      const mockLocations: PendingLocation[] = [
        {
          id: "loc-1",
          payload: { latitude: 0, longitude: 0, timestamp: "" },
          accessToken: "token",
          createdAt: "",
          retryCount: 0,
        },
      ];

      mockAsyncStorage.getItem.mockImplementation(async (key) => {
        if (key === SYNC_STORAGE_KEYS.PENDING_SYNC_QUEUE) {
          return JSON.stringify(mockQueue);
        }
        if (key === SYNC_STORAGE_KEYS.PENDING_LOCATIONS) {
          return JSON.stringify(mockLocations);
        }
        return null;
      });

      const result = await syncService.getPendingCount();

      expect(result.orders).toBe(2);
      expect(result.locations).toBe(1);
    });
  });

  describe("clearAllSyncData", () => {
    it("should clear all sync data", async () => {
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([]));

      await syncService.clearAllSyncData();

      expect(mockAsyncStorage.multiRemove).toHaveBeenCalledWith([
        SYNC_STORAGE_KEYS.PENDING_SYNC_QUEUE,
        SYNC_STORAGE_KEYS.SYNCED_IDS,
        SYNC_STORAGE_KEYS.PENDING_LOCATIONS,
      ]);
    });
  });
});




