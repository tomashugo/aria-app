import { locationService } from "../../services/location-service";
import { syncService } from "../../services/sync-service";

// Mock config/api
jest.mock("../../config/api", () => ({
  API_BASE_URL: "http://localhost:3000/api",
  API_TIMEOUT: 10000,
  DEFAULT_HEADERS: {
    "Content-Type": "application/json",
  },
}));

// Mock syncService
jest.mock("../../services/sync-service", () => ({
  syncService: {
    addLocationToBuffer: jest.fn(),
  },
}));

const mockSyncService = syncService as jest.Mocked<typeof syncService>;

// Mock fetch
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe("locationService - Offline Support", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetch.mockReset();
  });

  describe("sendLocationToBackend", () => {
    const accessToken = "valid-token";
    const mockLocation = {
      coords: {
        latitude: -23.5505,
        longitude: -46.6333,
        altitude: null,
        accuracy: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
    };

    it("should send location successfully when online", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      await expect(
        locationService.sendLocationToBackend(accessToken, mockLocation as any)
      ).resolves.toBeUndefined();

      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:3000/api/app/team-location",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            Authorization: `Bearer ${accessToken}`,
          }),
        })
      );
    });

    it("should throw error on network failure", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network request failed"));

      await expect(
        locationService.sendLocationToBackend(accessToken, mockLocation as any)
      ).rejects.toThrow("Erro de rede");
    });

    it("should throw error on timeout", async () => {
      const abortError = new Error("AbortError");
      abortError.name = "AbortError";
      mockFetch.mockRejectedValueOnce(abortError);

      await expect(
        locationService.sendLocationToBackend(accessToken, mockLocation as any)
      ).rejects.toThrow("Timeout");
    });

    it("should throw error on API error", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({ message: "Erro do servidor" }),
      });

      await expect(
        locationService.sendLocationToBackend(accessToken, mockLocation as any)
      ).rejects.toThrow("Erro do servidor");
    });
  });

  describe("sendLocationWithOfflineSupport", () => {
    const accessToken = "valid-token";
    const mockLocation = {
      coords: {
        latitude: -23.5505,
        longitude: -46.6333,
        altitude: null,
        accuracy: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
    };

    it("should send location online and return sent: true", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      const result = await locationService.sendLocationWithOfflineSupport(
        accessToken,
        mockLocation as any
      );

      expect(result).toEqual({ sent: true, buffered: false });
      expect(mockFetch).toHaveBeenCalled();
      expect(mockSyncService.addLocationToBuffer).not.toHaveBeenCalled();
    });

    it("should buffer location when network fails and return buffered: true", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network request failed"));
      mockSyncService.addLocationToBuffer.mockResolvedValueOnce("loc-123");

      const result = await locationService.sendLocationWithOfflineSupport(
        accessToken,
        mockLocation as any
      );

      expect(result).toEqual({ sent: false, buffered: true });
      expect(mockSyncService.addLocationToBuffer).toHaveBeenCalledWith(
        accessToken,
        expect.objectContaining({
          latitude: -23.5505,
          longitude: -46.6333,
        })
      );
    });

    it("should buffer location when timeout occurs", async () => {
      const abortError = new Error("AbortError");
      abortError.name = "AbortError";
      mockFetch.mockRejectedValueOnce(abortError);
      mockSyncService.addLocationToBuffer.mockResolvedValueOnce("loc-123");

      const result = await locationService.sendLocationWithOfflineSupport(
        accessToken,
        mockLocation as any
      );

      expect(result).toEqual({ sent: false, buffered: true });
      expect(mockSyncService.addLocationToBuffer).toHaveBeenCalled();
    });

    it("should return sent: false, buffered: false when buffer also fails", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network request failed"));
      mockSyncService.addLocationToBuffer.mockRejectedValueOnce(
        new Error("Storage error")
      );

      const result = await locationService.sendLocationWithOfflineSupport(
        accessToken,
        mockLocation as any
      );

      expect(result).toEqual({ sent: false, buffered: false });
    });

    it("should include correct timestamp in payload", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      await locationService.sendLocationWithOfflineSupport(
        accessToken,
        mockLocation as any
      );

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: expect.stringContaining("timestamp"),
        })
      );
    });

    it("should not call buffer when API returns error (non-network)", async () => {
      // API error (server responds but with error) should still try to buffer
      // because it could be a transient issue
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({ message: "Server error" }),
      });
      mockSyncService.addLocationToBuffer.mockResolvedValueOnce("loc-123");

      const result = await locationService.sendLocationWithOfflineSupport(
        accessToken,
        mockLocation as any
      );

      // Even API errors should trigger buffering for offline support
      expect(result).toEqual({ sent: false, buffered: true });
    });
  });

  describe("Location payload format", () => {
    it("should create correct payload structure", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      const mockLocation = {
        coords: {
          latitude: -23.5505,
          longitude: -46.6333,
          altitude: 100,
          accuracy: 10,
          altitudeAccuracy: 5,
          heading: 90,
          speed: 10,
        },
        timestamp: Date.now(),
      };

      await locationService.sendLocationToBackend("token", mockLocation as any);

      const fetchCall = mockFetch.mock.calls[0];
      const body = JSON.parse(fetchCall[1].body);

      expect(body).toHaveProperty("latitude", -23.5505);
      expect(body).toHaveProperty("longitude", -46.6333);
      expect(body).toHaveProperty("timestamp");
      expect(typeof body.timestamp).toBe("string");
      // Timestamp should be ISO 8601 format
      expect(body.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    });
  });

  describe("Buffer behavior", () => {
    const accessToken = "valid-token";
    const mockLocation = {
      coords: {
        latitude: -23.5505,
        longitude: -46.6333,
        altitude: null,
        accuracy: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
    };

    it("should pass correct payload to buffer", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network request failed"));
      mockSyncService.addLocationToBuffer.mockResolvedValueOnce("loc-123");

      await locationService.sendLocationWithOfflineSupport(
        accessToken,
        mockLocation as any
      );

      const bufferCall = mockSyncService.addLocationToBuffer.mock.calls[0];
      expect(bufferCall[0]).toBe(accessToken);
      expect(bufferCall[1]).toHaveProperty("latitude", -23.5505);
      expect(bufferCall[1]).toHaveProperty("longitude", -46.6333);
      expect(bufferCall[1]).toHaveProperty("timestamp");
    });
  });
});




