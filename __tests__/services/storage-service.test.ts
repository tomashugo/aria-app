import AsyncStorage from '@react-native-async-storage/async-storage';
import { storageService } from '../../services/storage-service';
import { mockStorageData, mockShiftData } from '../mocks/data';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

describe('storage-service', () => {
  beforeEach(() => {
    // Clear AsyncStorage before each test
    AsyncStorage.clear();
  });

  describe('clearAllData', () => {
    it('should clear all Aria-related data', async () => {
      // Set up some test data
      await AsyncStorage.setItem('@aria:user', mockStorageData.user);
      await AsyncStorage.setItem('@aria:accessToken', mockStorageData.accessToken);
      await AsyncStorage.setItem('@aria:bdi_orders', mockStorageData.bdiOrders);
      await AsyncStorage.setItem('timer_test', 'timer_data');
      await AsyncStorage.setItem('note_test', 'note_data');
      await AsyncStorage.setItem('other_app_data', 'should_not_be_cleared');

      await storageService.clearAllData();

      // Check that Aria data is cleared
      expect(await AsyncStorage.getItem('@aria:user')).toBeNull();
      expect(await AsyncStorage.getItem('@aria:accessToken')).toBeNull();
      expect(await AsyncStorage.getItem('@aria:bdi_orders')).toBeNull();
      expect(await AsyncStorage.getItem('timer_test')).toBeNull();
      expect(await AsyncStorage.getItem('note_test')).toBeNull();

      // Check that other app data is preserved
      expect(await AsyncStorage.getItem('other_app_data')).toBe('should_not_be_cleared');
    });

    it('should handle empty storage gracefully', async () => {
      await expect(storageService.clearAllData()).resolves.toBeUndefined();
    });

    it('should throw error when AsyncStorage fails', async () => {
      // Mock AsyncStorage.getAllKeys to throw an error
      jest.spyOn(AsyncStorage, 'getAllKeys').mockRejectedValueOnce(new Error('Storage error'));

      await expect(storageService.clearAllData()).rejects.toThrow('Erro ao limpar dados do app');
    });
  });

  describe('clearBdiData', () => {
    it('should clear only BDI data', async () => {
      await AsyncStorage.setItem('@aria:bdi_orders', mockStorageData.bdiOrders);
      await AsyncStorage.setItem('@aria:user', mockStorageData.user);

      await storageService.clearBdiData();

      expect(await AsyncStorage.getItem('@aria:bdi_orders')).toBeNull();
      expect(await AsyncStorage.getItem('@aria:user')).toBe(mockStorageData.user);
    });

    it('should throw error when AsyncStorage fails', async () => {
      jest.spyOn(AsyncStorage, 'removeItem').mockRejectedValueOnce(new Error('Storage error'));

      await expect(storageService.clearBdiData()).rejects.toThrow('Erro ao limpar dados do BDI');
    });
  });

  describe('clearAuthData', () => {
    it('should clear only auth data', async () => {
      await AsyncStorage.setItem('@aria:user', mockStorageData.user);
      await AsyncStorage.setItem('@aria:accessToken', mockStorageData.accessToken);
      await AsyncStorage.setItem('@aria:bdi_orders', mockStorageData.bdiOrders);

      await storageService.clearAuthData();

      expect(await AsyncStorage.getItem('@aria:user')).toBeNull();
      expect(await AsyncStorage.getItem('@aria:accessToken')).toBeNull();
      expect(await AsyncStorage.getItem('@aria:bdi_orders')).toBe(mockStorageData.bdiOrders);
    });

    it('should throw error when AsyncStorage fails', async () => {
      jest.spyOn(AsyncStorage, 'multiRemove').mockRejectedValueOnce(new Error('Storage error'));

      await expect(storageService.clearAuthData()).rejects.toThrow('Erro ao limpar dados de autenticação');
    });
  });

  describe('clearFormData', () => {
    it('should clear only form and timer data', async () => {
      await AsyncStorage.setItem('note_test', 'note_data');
      await AsyncStorage.setItem('timer_test', 'timer_data');
      await AsyncStorage.setItem('@aria:user', mockStorageData.user);

      await storageService.clearFormData();

      expect(await AsyncStorage.getItem('note_test')).toBeNull();
      expect(await AsyncStorage.getItem('timer_test')).toBeNull();
      expect(await AsyncStorage.getItem('@aria:user')).toBe(mockStorageData.user);
    });

    it('should throw error when AsyncStorage fails', async () => {
      jest.spyOn(AsyncStorage, 'getAllKeys').mockRejectedValueOnce(new Error('Storage error'));

      await expect(storageService.clearFormData()).rejects.toThrow('Erro ao limpar dados de formulários');
    });
  });

  describe('saveShiftData and getShiftData', () => {
    it('should save and retrieve shift data correctly', async () => {
      const plate = mockShiftData.plate;
      const date = mockShiftData.date;

      await storageService.saveShiftData(plate, date);

      const result = await storageService.getShiftData();

      expect(result).toEqual({ plate, date });
    });

    it('should return null values when no shift data exists', async () => {
      const result = await storageService.getShiftData();

      expect(result).toEqual({ plate: null, date: null });
    });

    it('should throw error when saving fails', async () => {
      jest.spyOn(AsyncStorage, 'multiSet').mockRejectedValueOnce(new Error('Storage error'));

      await expect(storageService.saveShiftData('ABC-1234', '2024-01-01')).rejects.toThrow(
        'Erro ao salvar dados de turno'
      );
    });

    it('should return null values when retrieval fails', async () => {
      jest.spyOn(AsyncStorage, 'multiGet').mockRejectedValueOnce(new Error('Storage error'));

      const result = await storageService.getShiftData();

      expect(result).toEqual({ plate: null, date: null });
    });
  });

  describe('clearShiftData', () => {
    it('should clear shift data', async () => {
      await AsyncStorage.setItem('@aria:vehicle_plate', mockShiftData.plate);
      await AsyncStorage.setItem('@aria:shift_start_date', mockShiftData.date);

      await storageService.clearShiftData();

      expect(await AsyncStorage.getItem('@aria:vehicle_plate')).toBeNull();
      expect(await AsyncStorage.getItem('@aria:shift_start_date')).toBeNull();
    });

    it('should throw error when AsyncStorage fails', async () => {
      jest.spyOn(AsyncStorage, 'multiRemove').mockRejectedValueOnce(new Error('Storage error'));

      await expect(storageService.clearShiftData()).rejects.toThrow('Erro ao limpar dados de turno');
    });
  });

  describe('isShiftStartedToday', () => {
    it('should return true when shift was started today', async () => {
      const today = new Date().toISOString().split('T')[0];
      await AsyncStorage.setItem('@aria:shift_start_date', today);

      const result = await storageService.isShiftStartedToday();

      expect(result).toBe(true);
    });

    it('should return false when shift was started on a different day', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayString = yesterday.toISOString().split('T')[0];
      
      await AsyncStorage.setItem('@aria:shift_start_date', yesterdayString);

      const result = await storageService.isShiftStartedToday();

      expect(result).toBe(false);
    });

    it('should return false when no shift data exists', async () => {
      const result = await storageService.isShiftStartedToday();

      expect(result).toBe(false);
    });

    it('should return false when retrieval fails', async () => {
      jest.spyOn(AsyncStorage, 'multiGet').mockRejectedValueOnce(new Error('Storage error'));

      const result = await storageService.isShiftStartedToday();

      expect(result).toBe(false);
    });
  });

  describe('listAllData', () => {
    it('should list all Aria-related data without throwing errors', async () => {
      await AsyncStorage.setItem('@aria:user', mockStorageData.user);
      await AsyncStorage.setItem('timer_test', 'timer_data');

      // This method should not throw errors
      await expect(storageService.listAllData()).resolves.toBeUndefined();
    });

    it('should handle errors silently', async () => {
      jest.spyOn(AsyncStorage, 'getAllKeys').mockRejectedValueOnce(new Error('Storage error'));

      // This method should handle errors silently
      await expect(storageService.listAllData()).resolves.toBeUndefined();
    });
  });
});

