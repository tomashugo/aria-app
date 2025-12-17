import { renderHook, act, waitFor } from "@testing-library/react-native";
import NetInfo from "@react-native-community/netinfo";
import { useNetworkStatus, useIsOnline } from "../../hooks/use-network-status";

// Mock NetInfo
jest.mock("@react-native-community/netinfo", () => ({
  fetch: jest.fn(),
  addEventListener: jest.fn(),
}));

const mockNetInfo = NetInfo as jest.Mocked<typeof NetInfo>;

describe("useNetworkStatus", () => {
  let mockUnsubscribe: jest.Mock;
  let mockEventListener: ((state: any) => void) | null = null;

  beforeEach(() => {
    jest.clearAllMocks();
    mockUnsubscribe = jest.fn();
    mockEventListener = null;

    // Mock addEventListener to capture the listener
    mockNetInfo.addEventListener.mockImplementation((listener) => {
      mockEventListener = listener;
      return mockUnsubscribe;
    });

    // Default mock for fetch
    mockNetInfo.fetch.mockResolvedValue({
      isConnected: true,
      isInternetReachable: true,
      type: "wifi",
      details: null,
    } as any);
  });

  it("should return initial online status", async () => {
    const { result } = renderHook(() => useNetworkStatus());

    await waitFor(() => {
      expect(result.current.isOnline).toBe(true);
    });

    expect(result.current.isConnected).toBe(true);
    // Type might be null initially if fetch hasn't completed
    expect(result.current.type === "wifi" || result.current.type === null).toBe(true);
  });

  it("should fetch initial state on mount", async () => {
    renderHook(() => useNetworkStatus());

    await waitFor(() => {
      expect(mockNetInfo.fetch).toHaveBeenCalled();
    });
  });

  it("should subscribe to network changes", async () => {
    renderHook(() => useNetworkStatus());

    await waitFor(() => {
      expect(mockNetInfo.addEventListener).toHaveBeenCalled();
    });
  });

  it("should unsubscribe on unmount", async () => {
    const { unmount } = renderHook(() => useNetworkStatus());

    await waitFor(() => {
      expect(mockNetInfo.addEventListener).toHaveBeenCalled();
    });

    unmount();

    expect(mockUnsubscribe).toHaveBeenCalled();
  });

  it("should update status when network changes", async () => {
    const { result } = renderHook(() => useNetworkStatus());

    await waitFor(() => {
      expect(result.current.isOnline).toBe(true);
    });

    // Simulate network change to offline
    act(() => {
      if (mockEventListener) {
        mockEventListener({
          isConnected: false,
          isInternetReachable: false,
          type: "none",
          details: null,
        });
      }
    });

    expect(result.current.isOnline).toBe(false);
    expect(result.current.isConnected).toBe(false);
    expect(result.current.type).toBe("none");
  });

  it("should call onReconnect callback when coming back online", async () => {
    const onReconnect = jest.fn();

    // Start offline
    mockNetInfo.fetch.mockResolvedValue({
      isConnected: false,
      isInternetReachable: false,
      type: "none",
      details: null,
    } as any);

    const { result } = renderHook(() => useNetworkStatus({ onReconnect }));

    await waitFor(() => {
      expect(result.current.isOnline).toBe(false);
    });

    // Simulate coming back online
    act(() => {
      if (mockEventListener) {
        mockEventListener({
          isConnected: true,
          isInternetReachable: true,
          type: "wifi",
          details: null,
        });
      }
    });

    expect(result.current.isOnline).toBe(true);
    expect(onReconnect).toHaveBeenCalled();
  });

  it("should not call onReconnect if already online", async () => {
    const onReconnect = jest.fn();

    const { result } = renderHook(() => useNetworkStatus({ onReconnect }));

    await waitFor(() => {
      expect(result.current.isOnline).toBe(true);
    });

    // Simulate staying online (should not trigger reconnect)
    act(() => {
      if (mockEventListener) {
        mockEventListener({
          isConnected: true,
          isInternetReachable: true,
          type: "cellular",
          details: null,
        });
      }
    });

    expect(onReconnect).not.toHaveBeenCalled();
  });

  it("should handle null values in network state", async () => {
    mockNetInfo.fetch.mockResolvedValue({
      isConnected: null,
      isInternetReachable: null,
      type: "unknown",
      details: null,
    } as any);

    const { result } = renderHook(() => useNetworkStatus());

    await waitFor(() => {
      expect(result.current.isConnected).toBe(false);
    });

    expect(result.current.isOnline).toBe(false);
  });
});

describe("useIsOnline", () => {
  beforeEach(() => {
    jest.clearAllMocks();

    (NetInfo.addEventListener as jest.Mock).mockImplementation(() => jest.fn());
    (NetInfo.fetch as jest.Mock).mockResolvedValue({
      isConnected: true,
      isInternetReachable: true,
      type: "wifi",
      details: null,
    } as any);
  });

  it("should return boolean online status", async () => {
    const { result } = renderHook(() => useIsOnline());

    await waitFor(() => {
      expect(result.current).toBe(true);
    });
  });

  it("should return false when offline", async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValue({
      isConnected: false,
      isInternetReachable: false,
      type: "none",
      details: null,
    } as any);

    const { result } = renderHook(() => useIsOnline());

    await waitFor(() => {
      expect(result.current).toBe(false);
    });
  });
});

