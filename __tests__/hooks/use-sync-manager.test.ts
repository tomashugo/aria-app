import { renderHook, act, waitFor } from "@testing-library/react-native";
import { useSyncManager } from "../../hooks/use-sync-manager";
import { syncService } from "../../services/sync-service";
import { useAuth } from "../../contexts/AuthContext";
import { useNetworkStatus } from "../../hooks/use-network-status";

// Mock dependencies
jest.mock("../../contexts/AuthContext", () => ({
  useAuth: jest.fn(),
}));

jest.mock("../../hooks/use-network-status", () => ({
  useNetworkStatus: jest.fn(),
}));

jest.mock("../../services/sync-service", () => ({
  syncService: {
    getPendingCount: jest.fn(),
    processQueue: jest.fn(),
    processPendingLocations: jest.fn(),
  },
}));

const mockUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;
const mockUseNetworkStatus = useNetworkStatus as jest.MockedFunction<typeof useNetworkStatus>;
const mockSyncService = syncService as jest.Mocked<typeof syncService>;

describe("useSyncManager", () => {
  beforeEach(() => {
    jest.clearAllMocks();

    // Default mocks
    mockUseAuth.mockReturnValue({
      user: { accessToken: "test-token", id: "user-1", name: "Test User" },
      isAuthenticated: true,
      isLoading: false,
      login: jest.fn(),
      logout: jest.fn(),
      register: jest.fn(),
    } as any);

    mockUseNetworkStatus.mockReturnValue({
      isOnline: true,
      isConnected: true,
      type: "wifi",
    });

    mockSyncService.getPendingCount.mockResolvedValue({
      orders: 0,
      locations: 0,
    });

    mockSyncService.processQueue.mockResolvedValue({
      success: 0,
      failed: 0,
    });

    mockSyncService.processPendingLocations.mockResolvedValue({
      success: 0,
      failed: 0,
    });
  });

  it("should return initial sync status", () => {
    const { result } = renderHook(() => useSyncManager());

    expect(result.current.syncStatus).toEqual({
      pendingOrders: 0,
      pendingLocations: 0,
      isSyncing: false,
      lastSyncAt: null,
      lastSyncResult: null,
    });
    expect(result.current.isOnline).toBe(true);
  });

  it("should update pending count on mount when authenticated", async () => {
    mockSyncService.getPendingCount.mockResolvedValue({
      orders: 3,
      locations: 5,
    });

    const { result } = renderHook(() => useSyncManager());

    await waitFor(() => {
      expect(result.current.syncStatus.pendingOrders).toBe(3);
      expect(result.current.syncStatus.pendingLocations).toBe(5);
    });
  });

  it("should clear status when not authenticated", () => {
    mockUseAuth.mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: jest.fn(),
      logout: jest.fn(),
      register: jest.fn(),
    } as any);

    const { result } = renderHook(() => useSyncManager());

    expect(result.current.syncStatus.pendingOrders).toBe(0);
    expect(result.current.syncStatus.pendingLocations).toBe(0);
  });

  it("should provide syncNow function that calls processQueue", async () => {
    mockSyncService.processQueue.mockResolvedValue({ success: 2, failed: 0 });
    mockSyncService.processPendingLocations.mockResolvedValue({ success: 1, failed: 0 });
    mockSyncService.getPendingCount.mockResolvedValue({ orders: 0, locations: 0 });

    const { result } = renderHook(() => useSyncManager());

    await act(async () => {
      await result.current.syncNow();
    });

    expect(mockSyncService.processQueue).toHaveBeenCalled();
    expect(mockSyncService.processPendingLocations).toHaveBeenCalledWith("test-token");
  });

  it("should update lastSyncResult after sync", async () => {
    mockSyncService.processQueue.mockResolvedValue({ success: 2, failed: 1 });
    mockSyncService.processPendingLocations.mockResolvedValue({ success: 3, failed: 0 });
    mockSyncService.getPendingCount.mockResolvedValue({ orders: 1, locations: 0 });

    const { result } = renderHook(() => useSyncManager());

    await act(async () => {
      await result.current.syncNow();
    });

    expect(result.current.syncStatus.lastSyncResult).toEqual({
      ordersSuccess: 2,
      ordersFailed: 1,
      locationsSuccess: 3,
      locationsFailed: 0,
    });
  });

  it("should not sync if not authenticated", async () => {
    mockUseAuth.mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: jest.fn(),
      logout: jest.fn(),
      register: jest.fn(),
    } as any);

    const { result } = renderHook(() => useSyncManager());

    await act(async () => {
      await result.current.syncNow();
    });

    expect(mockSyncService.processQueue).not.toHaveBeenCalled();
  });

  it("should return isOnline from network status", () => {
    mockUseNetworkStatus.mockReturnValue({
      isOnline: false,
      isConnected: false,
      type: null,
    });

    const { result } = renderHook(() => useSyncManager());

    expect(result.current.isOnline).toBe(false);
  });

  it("should call getPendingCount on mount", async () => {
    renderHook(() => useSyncManager());

    await waitFor(() => {
      expect(mockSyncService.getPendingCount).toHaveBeenCalled();
    });
  });

  it("should not call getPendingCount when not authenticated", async () => {
    mockUseAuth.mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: jest.fn(),
      logout: jest.fn(),
      register: jest.fn(),
    } as any);

    renderHook(() => useSyncManager());

    // Wait a bit to ensure no call is made
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(mockSyncService.getPendingCount).not.toHaveBeenCalled();
  });

  it("should have syncNow function available", () => {
    const { result } = renderHook(() => useSyncManager());

    expect(typeof result.current.syncNow).toBe("function");
  });
});
