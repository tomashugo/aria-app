import React from 'react';
import { renderHook, act, waitFor } from '@testing-library/react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthProvider } from '../../contexts/AuthContext';
import { authService } from '../../services/auth-service';
import { storageService } from '../../services/storage-service';
import { mockUser } from '../mocks/data';

// Mock dependencies
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('../../services/auth-service');
jest.mock('../../services/storage-service');

const mockAuthService = authService as jest.Mocked<typeof authService>;
const mockStorageService = storageService as jest.Mocked<typeof storageService>;

describe('Integration: Logout Flow', () => {
  beforeEach(() => {
    AsyncStorage.clear();
    jest.clearAllMocks();
  });

  const renderLogoutFlow = () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <AuthProvider>{children}</AuthProvider>
    );

    return renderHook(() => {
      const { useAuth } = require('../../contexts/AuthContext');
      return useAuth();
    }, { wrapper });
  };

  describe('Complete Logout Flow', () => {
    it('should complete full logout flow successfully', async () => {
      // Set up initial authenticated state
      await AsyncStorage.setItem('@aria:user', JSON.stringify(mockUser));
      await AsyncStorage.setItem('@aria:accessToken', mockUser.accessToken);

      mockAuthService.loadAccount.mockResolvedValue(mockUser);
      mockAuthService.logout.mockResolvedValue();

      const { result } = renderLogoutFlow();

      // Wait for initial load
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.user).toEqual(mockUser);
      expect(result.current.isAuthenticated).toBe(true);

      // Perform logout
      await act(async () => {
        await result.current.signOut();
      });

      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
      expect(mockAuthService.logout).toHaveBeenCalled();

      // Verify storage was cleared
      const savedUser = await AsyncStorage.getItem('@aria:user');
      const savedToken = await AsyncStorage.getItem('@aria:accessToken');
      expect(savedUser).toBeNull();
      expect(savedToken).toBeNull();
    });

    it('should clear user even when logout service fails', async () => {
      // Set up initial authenticated state
      await AsyncStorage.setItem('@aria:user', JSON.stringify(mockUser));
      await AsyncStorage.setItem('@aria:accessToken', mockUser.accessToken);

      mockAuthService.loadAccount.mockResolvedValue(mockUser);
      mockAuthService.logout.mockRejectedValue(new Error('Logout service failed'));

      const { result } = renderLogoutFlow();

      // Wait for initial load
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.user).toEqual(mockUser);
      expect(result.current.isAuthenticated).toBe(true);

      // Perform logout
      await act(async () => {
        await result.current.signOut();
      });

      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);

      // Verify storage was still cleared despite service error
      const savedUser = await AsyncStorage.getItem('@aria:user');
      const savedToken = await AsyncStorage.getItem('@aria:accessToken');
      expect(savedUser).toBeNull();
      expect(savedToken).toBeNull();
    });

    it('should handle logout from unauthenticated state', async () => {
      mockAuthService.logout.mockResolvedValue();

      const { result } = renderLogoutFlow();

      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);

      // Perform logout
      await act(async () => {
        await result.current.signOut();
      });

      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
      expect(mockAuthService.logout).toHaveBeenCalled();
    });
  });

  describe('Clear All Data Integration', () => {
    it('should clear all app data and reset user state', async () => {
      // Set up initial authenticated state with various data
      await AsyncStorage.setItem('@aria:user', JSON.stringify(mockUser));
      await AsyncStorage.setItem('@aria:accessToken', mockUser.accessToken);
      await AsyncStorage.setItem('@aria:bdi_orders', JSON.stringify([]));
      await AsyncStorage.setItem('timer_test', 'timer_data');
      await AsyncStorage.setItem('note_test', 'note_data');

      mockAuthService.loadAccount.mockResolvedValue(mockUser);
      // Mock clearAllData to actually clear the AsyncStorage
      mockStorageService.clearAllData.mockImplementation(async () => {
        await AsyncStorage.clear();
      });

      const { result } = renderLogoutFlow();

      // Wait for initial load
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.user).toEqual(mockUser);
      expect(result.current.isAuthenticated).toBe(true);

      // Clear all data
      await act(async () => {
        await result.current.clearAllData();
      });

      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
      expect(mockStorageService.clearAllData).toHaveBeenCalled();

      // Verify all Aria-related data was cleared
      const savedUser = await AsyncStorage.getItem('@aria:user');
      const savedToken = await AsyncStorage.getItem('@aria:accessToken');
      const savedBdiOrders = await AsyncStorage.getItem('@aria:bdi_orders');
      const timerData = await AsyncStorage.getItem('timer_test');
      const noteData = await AsyncStorage.getItem('note_test');

      expect(savedUser).toBeNull();
      expect(savedToken).toBeNull();
      expect(savedBdiOrders).toBeNull();
      expect(timerData).toBeNull();
      expect(noteData).toBeNull();
    });

    it('should handle clear all data failure gracefully', async () => {
      // Set up initial authenticated state
      await AsyncStorage.setItem('@aria:user', JSON.stringify(mockUser));
      await AsyncStorage.setItem('@aria:accessToken', mockUser.accessToken);

      mockAuthService.loadAccount.mockResolvedValue(mockUser);
      mockStorageService.clearAllData.mockRejectedValue(new Error('Clear data failed'));

      const { result } = renderLogoutFlow();

      // Wait for initial load
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.user).toEqual(mockUser);
      expect(result.current.isAuthenticated).toBe(true);

      // Try to clear all data - should throw error
      await expect(
        act(async () => {
          await result.current.clearAllData();
        })
      ).rejects.toThrow('Clear data failed');

      // User state remains authenticated when clearAllData fails
      // (AuthContext only resets user after successful clearAllData)
      expect(result.current.user).toEqual(mockUser);
      expect(result.current.isAuthenticated).toBe(true);
    });
  });

  describe('Authentication State Management Integration', () => {
    it('should handle token validation during logout flow', async () => {
      // Set up initial authenticated state
      await AsyncStorage.setItem('@aria:user', JSON.stringify(mockUser));
      await AsyncStorage.setItem('@aria:accessToken', mockUser.accessToken);

      mockAuthService.loadAccount.mockResolvedValue(mockUser);
      mockAuthService.logout.mockResolvedValue();
      // Mock clearAllData to resolve successfully
      mockStorageService.clearAllData.mockResolvedValue();

      const { result } = renderLogoutFlow();

      // Wait for initial load and token validation
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.user).toEqual(mockUser);
      expect(result.current.isAuthenticated).toBe(true);
      expect(mockAuthService.loadAccount).toHaveBeenCalledWith(mockUser.accessToken);

      // Perform logout
      await act(async () => {
        await result.current.signOut();
      });

      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
    });

    it('should handle invalid token during logout flow', async () => {
      // Set up initial authenticated state with invalid token
      await AsyncStorage.setItem('@aria:user', JSON.stringify(mockUser));
      await AsyncStorage.setItem('@aria:accessToken', 'invalid-token');

      mockAuthService.loadAccount.mockRejectedValue(new Error('Invalid token'));
      mockAuthService.logout.mockResolvedValue();

      const { result } = renderLogoutFlow();

      // Wait for initial load - should clear invalid token
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);

      // Verify storage was cleared due to invalid token
      const savedUser = await AsyncStorage.getItem('@aria:user');
      const savedToken = await AsyncStorage.getItem('@aria:accessToken');
      expect(savedUser).toBeNull();
      expect(savedToken).toBeNull();
    });

    it('should handle storage errors during logout flow', async () => {
      // Set up initial authenticated state
      await AsyncStorage.setItem('@aria:user', JSON.stringify(mockUser));
      await AsyncStorage.setItem('@aria:accessToken', mockUser.accessToken);

      mockAuthService.loadAccount.mockResolvedValue(mockUser);
      mockAuthService.logout.mockResolvedValue();
      // Mock clearAllData to resolve successfully (signOut calls it)
      mockStorageService.clearAllData.mockResolvedValue();

      // Mock storage error during logout
      jest.spyOn(AsyncStorage, 'multiRemove').mockRejectedValueOnce(new Error('Storage error'));

      const { result } = renderLogoutFlow();

      // Wait for initial load
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.user).toEqual(mockUser);
      expect(result.current.isAuthenticated).toBe(true);

      // Perform logout - should still clear user state despite storage error
      await act(async () => {
        await result.current.signOut();
      });

      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
    });
  });

  describe('Multiple Logout Scenarios Integration', () => {
    it('should handle multiple logout calls gracefully', async () => {
      // Set up initial authenticated state
      await AsyncStorage.setItem('@aria:user', JSON.stringify(mockUser));
      await AsyncStorage.setItem('@aria:accessToken', mockUser.accessToken);

      mockAuthService.loadAccount.mockResolvedValue(mockUser);
      mockAuthService.logout.mockResolvedValue();
      // Mock clearAllData to resolve successfully (signOut calls it)
      mockStorageService.clearAllData.mockResolvedValue();

      const { result } = renderLogoutFlow();

      // Wait for initial load
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.user).toEqual(mockUser);
      expect(result.current.isAuthenticated).toBe(true);

      // Perform multiple logout calls
      await act(async () => {
        await Promise.all([
          result.current.signOut(),
          result.current.signOut(),
          result.current.signOut(),
        ]);
      });

      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
      expect(mockAuthService.logout).toHaveBeenCalledTimes(3);
    });

    it('should handle logout after clear all data', async () => {
      // Set up initial authenticated state
      await AsyncStorage.setItem('@aria:user', JSON.stringify(mockUser));
      await AsyncStorage.setItem('@aria:accessToken', mockUser.accessToken);

      mockAuthService.loadAccount.mockResolvedValue(mockUser);
      mockAuthService.logout.mockResolvedValue();
      mockStorageService.clearAllData.mockResolvedValue();

      const { result } = renderLogoutFlow();

      // Wait for initial load
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.user).toEqual(mockUser);
      expect(result.current.isAuthenticated).toBe(true);

      // Clear all data first
      await act(async () => {
        await result.current.clearAllData();
      });

      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);

      // Then perform logout
      await act(async () => {
        await result.current.signOut();
      });

      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
    });
  });

  describe('Loading States Integration', () => {
    it('should handle loading state during logout', async () => {
      // Set up initial authenticated state
      await AsyncStorage.setItem('@aria:user', JSON.stringify(mockUser));
      await AsyncStorage.setItem('@aria:accessToken', mockUser.accessToken);

      mockAuthService.loadAccount.mockResolvedValue(mockUser);
      mockAuthService.logout.mockImplementation(() => 
        new Promise(resolve => setTimeout(resolve, 100))
      );

      const { result } = renderLogoutFlow();

      // Wait for initial load
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.user).toEqual(mockUser);
      expect(result.current.isAuthenticated).toBe(true);

      // Start logout process
      const logoutPromise = act(async () => {
        await result.current.signOut();
      });

      // Check loading state
      expect(result.current.isLoading).toBe(false); // Should not be loading during logout

      // Wait for completion
      await logoutPromise;

      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
    });
  });
});

