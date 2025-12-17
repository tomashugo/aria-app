import React from 'react';
import { renderHook, act, waitFor } from '@testing-library/react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthProvider, useAuth } from '../../contexts/AuthContext';
import { authService } from '../../services/auth-service';
import { storageService } from '../../services/storage-service';
import { mockUser, mockLoginCredentials } from '../mocks/data';

// Mock dependencies
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('../../services/auth-service');
jest.mock('../../services/storage-service');

const mockAuthService = authService as jest.Mocked<typeof authService>;
const mockStorageService = storageService as jest.Mocked<typeof storageService>;

describe('AuthContext', () => {
  beforeEach(() => {
    AsyncStorage.clear();
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  describe('AuthProvider', () => {
    it('should provide initial state', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>{children}</AuthProvider>
      );

      const { result } = renderHook(() => useAuth(), { wrapper });

      expect(result.current.user).toBeNull();
      expect(result.current.isLoading).toBe(true);
      expect(result.current.isAuthenticated).toBe(false);
    });

    it('should load stored user on initialization', async () => {
      const storedUser = JSON.stringify(mockUser);
      const storedToken = 'stored-token';

      await AsyncStorage.setItem('@aria:user', storedUser);
      await AsyncStorage.setItem('@aria:accessToken', storedToken);

      mockAuthService.loadAccount.mockResolvedValue(mockUser);

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>{children}</AuthProvider>
      );

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.user).toEqual(mockUser);
      expect(result.current.isLoading).toBe(false);
      expect(result.current.isAuthenticated).toBe(true);
      expect(mockAuthService.loadAccount).toHaveBeenCalledWith(storedToken);
    });

    it('should clear storage when stored token is invalid', async () => {
      const storedUser = JSON.stringify(mockUser);
      const storedToken = 'invalid-token';

      await AsyncStorage.setItem('@aria:user', storedUser);
      await AsyncStorage.setItem('@aria:accessToken', storedToken);

      mockAuthService.loadAccount.mockRejectedValue(new Error('Invalid token'));

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>{children}</AuthProvider>
      );

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.user).toBeNull();
      expect(result.current.isLoading).toBe(false);
      expect(result.current.isAuthenticated).toBe(false);
    });

    it('should handle storage errors gracefully', async () => {
      // Mock getItem to reject once, then work normally
      (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('Storage error'));

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>{children}</AuthProvider>
      );

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.user).toBeNull();
      expect(result.current.isLoading).toBe(false);
      expect(result.current.isAuthenticated).toBe(false);
    });
  });

  describe('signIn', () => {
    it('should sign in successfully and save user data', async () => {
      mockAuthService.login.mockResolvedValue(mockUser);

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>{children}</AuthProvider>
      );

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      }); // Wait for initial load

      await act(async () => {
        await result.current.signIn(mockLoginCredentials);
      });

      expect(result.current.user).toEqual(mockUser);
      expect(result.current.isAuthenticated).toBe(true);
      expect(mockAuthService.login).toHaveBeenCalledWith(mockLoginCredentials);

      // Check if data was saved to storage
      const savedUser = await AsyncStorage.getItem('@aria:user');
      const savedToken = await AsyncStorage.getItem('@aria:accessToken');
      expect(savedUser).toBe(JSON.stringify(mockUser));
      expect(savedToken).toBe(mockUser.accessToken);
    });

    it('should throw error when login fails', async () => {
      const loginError = new Error('Login failed');
      mockAuthService.login.mockRejectedValue(loginError);

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>{children}</AuthProvider>
      );

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      }); // Wait for initial load

      await expect(
        act(async () => {
          await result.current.signIn(mockLoginCredentials);
        })
      ).rejects.toThrow('Login failed');

      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
    });
  });

  describe('signOut', () => {
    it('should sign out successfully and clear storage', async () => {
      // Set up initial user
      await AsyncStorage.setItem('@aria:user', JSON.stringify(mockUser));
      await AsyncStorage.setItem('@aria:accessToken', mockUser.accessToken);

      mockAuthService.loadAccount.mockResolvedValue(mockUser);

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>{children}</AuthProvider>
      );

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      }); // Wait for initial load

      await act(async () => {
        await result.current.signOut();
      });

      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
      expect(mockAuthService.logout).toHaveBeenCalled();

      // Check if storage was cleared (mock returns undefined instead of null)
      const savedUser = await AsyncStorage.getItem('@aria:user');
      const savedToken = await AsyncStorage.getItem('@aria:accessToken');
      expect(savedUser).toBeFalsy();
      expect(savedToken).toBeFalsy();
    });

    it('should clear user even when logout service fails', async () => {
      // Set up initial user
      await AsyncStorage.setItem('@aria:user', JSON.stringify(mockUser));
      await AsyncStorage.setItem('@aria:accessToken', mockUser.accessToken);

      mockAuthService.loadAccount.mockResolvedValue(mockUser);
      mockAuthService.logout.mockRejectedValue(new Error('Logout failed'));

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>{children}</AuthProvider>
      );

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      }); // Wait for initial load

      await act(async () => {
        await result.current.signOut();
      });

      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);

      // Check if storage was still cleared (mock returns undefined instead of null)
      const savedUser = await AsyncStorage.getItem('@aria:user');
      const savedToken = await AsyncStorage.getItem('@aria:accessToken');
      expect(savedUser).toBeFalsy();
      expect(savedToken).toBeFalsy();
    });
  });

  describe('clearAllData', () => {
    it('should clear all data and reset user', async () => {
      // Set up initial user
      await AsyncStorage.setItem('@aria:user', JSON.stringify(mockUser));
      await AsyncStorage.setItem('@aria:accessToken', mockUser.accessToken);

      mockAuthService.loadAccount.mockResolvedValue(mockUser);

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>{children}</AuthProvider>
      );

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      }); // Wait for initial load

      await act(async () => {
        await result.current.clearAllData();
      });

      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
      expect(mockStorageService.clearAllData).toHaveBeenCalled();
    });

    it('should throw error when clearAllData fails', async () => {
      mockStorageService.clearAllData.mockRejectedValue(new Error('Clear failed'));

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>{children}</AuthProvider>
      );

      const { result } = renderHook(() => useAuth(), { wrapper });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      }); // Wait for initial load

      await expect(
        act(async () => {
          await result.current.clearAllData();
        })
      ).rejects.toThrow('Clear failed');
    });
  });

  describe('useAuth hook', () => {
    it('should throw error when used outside AuthProvider', () => {
      // Suppress console.error for this test since we expect an error
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      
      // Use try-catch to capture the error from renderHook
      let caughtError: Error | null = null;
      try {
        renderHook(() => useAuth());
      } catch (error) {
        caughtError = error as Error;
      }
      
      expect(caughtError).not.toBeNull();
      expect(caughtError?.message).toBe('useAuth must be used within an AuthProvider');
      
      consoleSpy.mockRestore();
    });
  });
});

