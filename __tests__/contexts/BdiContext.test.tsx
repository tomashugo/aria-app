import React from 'react';
import { renderHook, act } from '@testing-library/react-hooks';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BdiProvider, useBdi } from '../../contexts/BdiContext';
import { AuthProvider } from '../../contexts/AuthContext';
import { bdiService } from '../../services/bdi-service';
import { storageService } from '../../services/storage-service';
import { mockUser, mockOrder, mockShiftData } from '../mocks/data';

// Mock dependencies
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('../../services/bdi-service');
jest.mock('../../services/storage-service');

const mockBdiService = bdiService as jest.Mocked<typeof bdiService>;
const mockStorageService = storageService as jest.Mocked<typeof storageService>;

// Mock AuthContext
const mockAuthContext = {
  user: mockUser,
  isLoading: false,
  isAuthenticated: true,
  signIn: jest.fn(),
  signOut: jest.fn(),
  clearAllData: jest.fn(),
};

jest.mock('../../contexts/AuthContext', () => ({
  ...jest.requireActual('../../contexts/AuthContext'),
  useAuth: () => mockAuthContext,
}));

describe('BdiContext', () => {
  beforeEach(() => {
    AsyncStorage.clear();
    jest.clearAllMocks();
  });

  describe('BdiProvider', () => {
    it('should provide initial state', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      expect(result.current.orders).toEqual([]);
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
    });
  });

  describe('loadBdiOrders', () => {
    it('should load BDI orders successfully', async () => {
      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      await act(async () => {
        await result.current.loadBdiOrders();
      });

      expect(result.current.orders).toEqual([mockOrder]);
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
      expect(mockBdiService.loadBdi).toHaveBeenCalledWith(
        mockUser.accessToken,
        mockUser.id,
        undefined,
        undefined
      );

      // Check if data was saved to storage
      const savedOrders = await AsyncStorage.getItem('@aria:bdi_orders');
      expect(savedOrders).toBe(JSON.stringify([mockOrder]));
    });

    it('should load BDI orders with date and car plate', async () => {
      const date = new Date('2024-01-01');
      const carPlate = 'ABC-1234';
      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      await act(async () => {
        await result.current.loadBdiOrders(date, carPlate);
      });

      expect(mockBdiService.loadBdi).toHaveBeenCalledWith(
        mockUser.accessToken,
        mockUser.id,
        date,
        carPlate
      );
    });

    it('should set error when user is not authenticated', async () => {
      const unauthenticatedContext = {
        ...mockAuthContext,
        user: null,
        isAuthenticated: false,
      };

      jest.mocked(require('../../contexts/AuthContext').useAuth).mockReturnValue(unauthenticatedContext);

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      await act(async () => {
        await result.current.loadBdiOrders();
      });

      expect(result.current.error).toBe('Usuário não autenticado');
      expect(result.current.orders).toEqual([]);
    });

    it('should set error when user ID is missing', async () => {
      const contextWithoutId = {
        ...mockAuthContext,
        user: { ...mockUser, id: '' },
      };

      jest.mocked(require('../../contexts/AuthContext').useAuth).mockReturnValue(contextWithoutId);

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      await act(async () => {
        await result.current.loadBdiOrders();
      });

      expect(result.current.error).toBe('ID do usuário não encontrado');
    });

    it('should fallback to cache when API fails', async () => {
      const cachedOrders = [mockOrder];
      await AsyncStorage.setItem('@aria:bdi_orders', JSON.stringify(cachedOrders));

      mockBdiService.loadBdi.mockRejectedValue(new Error('API Error'));

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      await act(async () => {
        await result.current.loadBdiOrders();
      });

      expect(result.current.orders).toEqual(cachedOrders);
      expect(result.current.error).toBeNull(); // Error cleared when cache is loaded
    });

    it('should set error when API fails and no cache available', async () => {
      mockBdiService.loadBdi.mockRejectedValue(new Error('API Error'));

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      await act(async () => {
        await result.current.loadBdiOrders();
      });

      expect(result.current.orders).toEqual([]);
      expect(result.current.error).toBe('API Error');
    });
  });

  describe('loadServiceBasketToday', () => {
    it('should load service basket for today successfully', async () => {
      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);
      mockStorageService.getShiftData.mockResolvedValue(mockShiftData);

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      await act(async () => {
        await result.current.loadServiceBasketToday();
      });

      expect(result.current.orders).toEqual([mockOrder]);
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
      expect(mockBdiService.loadBdi).toHaveBeenCalledWith(
        mockUser.accessToken,
        mockUser.id,
        undefined,
        mockShiftData.plate
      );
    });

    it('should load service basket with provided car plate', async () => {
      const carPlate = 'XYZ-9876';
      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      await act(async () => {
        await result.current.loadServiceBasketToday(carPlate);
      });

      expect(mockBdiService.loadBdi).toHaveBeenCalledWith(
        mockUser.accessToken,
        mockUser.id,
        undefined,
        carPlate
      );
    });

    it('should clear cache before loading fresh data', async () => {
      // Set up cached data
      await AsyncStorage.setItem('@aria:bdi_orders', JSON.stringify([mockOrder]));
      
      mockBdiService.loadBdi.mockResolvedValue([]);

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      await act(async () => {
        await result.current.loadServiceBasketToday();
      });

      // Check that cache was cleared
      const cachedData = await AsyncStorage.getItem('@aria:bdi_orders');
      expect(cachedData).toBeNull();
    });
  });

  describe('refreshBdiOrders', () => {
    it('should refresh BDI orders', async () => {
      mockBdiService.loadBdi.mockResolvedValue([mockOrder]);

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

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
  });

  describe('updateOrder', () => {
    it('should update order locally and in storage', async () => {
      const updatedOrder = { ...mockOrder, note: 'Updated note' };
      
      // Set up initial orders
      await AsyncStorage.setItem('@aria:bdi_orders', JSON.stringify([mockOrder]));

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      // Load initial orders
      await act(async () => {
        await result.current.loadBdiOrders();
      });

      // Update order
      await act(async () => {
        await result.current.updateOrder(mockOrder.id, updatedOrder);
      });

      expect(result.current.orders).toEqual([updatedOrder]);

      // Check if storage was updated
      const savedOrders = await AsyncStorage.getItem('@aria:bdi_orders');
      expect(savedOrders).toBe(JSON.stringify([updatedOrder]));
    });

    it('should throw error when update fails', async () => {
      jest.spyOn(AsyncStorage, 'setItem').mockRejectedValue(new Error('Storage error'));

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      await expect(
        act(async () => {
          await result.current.updateOrder(mockOrder.id, mockOrder);
        })
      ).rejects.toThrow('Storage error');
    });
  });

  describe('clearCache', () => {
    it('should clear cache and reset orders', async () => {
      await AsyncStorage.setItem('@aria:bdi_orders', JSON.stringify([mockOrder]));

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      await act(async () => {
        await result.current.clearCache();
      });

      expect(result.current.orders).toEqual([]);

      // Check if cache was cleared
      const cachedData = await AsyncStorage.getItem('@aria:bdi_orders');
      expect(cachedData).toBeNull();
    });
  });

  describe('hasServiceBasket', () => {
    it('should return true when service basket exists', async () => {
      await AsyncStorage.setItem('@aria:bdi_orders', JSON.stringify([mockOrder]));

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      const hasBasket = await result.current.hasServiceBasket();

      expect(hasBasket).toBe(true);
    });

    it('should return false when no service basket exists', async () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      const hasBasket = await result.current.hasServiceBasket();

      expect(hasBasket).toBe(false);
    });

    it('should return false when storage error occurs', async () => {
      jest.spyOn(AsyncStorage, 'getItem').mockRejectedValue(new Error('Storage error'));

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      const hasBasket = await result.current.hasServiceBasket();

      expect(hasBasket).toBe(false);
    });
  });

  describe('clearError', () => {
    it('should clear error state', async () => {
      mockBdiService.loadBdi.mockRejectedValue(new Error('API Error'));

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      // Trigger error
      await act(async () => {
        await result.current.loadBdiOrders();
      });

      expect(result.current.error).toBe('API Error');

      // Clear error
      act(() => {
        result.current.clearError();
      });

      expect(result.current.error).toBeNull();
    });
  });

  describe('updateOrder - Status Update Tests', () => {
    beforeEach(() => {
      // Reset AsyncStorage mocks before each test
      jest.restoreAllMocks();
    });

    it('should update order status to Finalizado and persist to AsyncStorage', async () => {
      const initialOrders = [mockOrder];
      const updatedOrder = {
        ...mockOrder,
        status: {
          ...mockOrder.status,
          name: 'Finalizado',
        },
        closedAt: new Date().toISOString(),
        note: 'Teste de finalização',
      };

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      // Set initial orders
      await act(async () => {
        await AsyncStorage.setItem('@aria:bdi_orders', JSON.stringify(initialOrders));
        await result.current.loadBdiOrders();
      });

      expect(result.current.orders).toHaveLength(1);
      expect(result.current.orders[0].status.name).toBe('Aberto');

      // Update order
      await act(async () => {
        await result.current.updateOrder(mockOrder.id, updatedOrder);
      });

      // Verify order was updated in state
      expect(result.current.orders).toHaveLength(1);
      expect(result.current.orders[0].status.name).toBe('Finalizado');
      expect(result.current.orders[0].closedAt).toBeDefined();
      expect(result.current.orders[0].note).toBe('Teste de finalização');

      // Verify AsyncStorage was updated
      const storedData = await AsyncStorage.getItem('@aria:bdi_orders');
      const storedOrders = JSON.parse(storedData!);
      expect(storedOrders).toHaveLength(1);
      expect(storedOrders[0].status.name).toBe('Finalizado');
    });

    it('should update order status to Não Inspecionado and persist to AsyncStorage', async () => {
      const initialOrders = [mockOrder];
      const updatedOrder = {
        ...mockOrder,
        status: {
          ...mockOrder.status,
          name: 'Não Inspecionado',
        },
        note: 'Motivo: Cliente não estava presente',
      };

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      // Set initial orders
      await act(async () => {
        await AsyncStorage.setItem('@aria:bdi_orders', JSON.stringify(initialOrders));
        await result.current.loadBdiOrders();
      });

      expect(result.current.orders).toHaveLength(1);
      expect(result.current.orders[0].status.name).toBe('Aberto');

      // Update order
      await act(async () => {
        await result.current.updateOrder(mockOrder.id, updatedOrder);
      });

      // Verify order was updated in state
      expect(result.current.orders).toHaveLength(1);
      expect(result.current.orders[0].status.name).toBe('Não Inspecionado');
      expect(result.current.orders[0].note).toBe('Motivo: Cliente não estava presente');

      // Verify AsyncStorage was updated
      const storedData = await AsyncStorage.getItem('@aria:bdi_orders');
      const storedOrders = JSON.parse(storedData!);
      expect(storedOrders).toHaveLength(1);
      expect(storedOrders[0].status.name).toBe('Não Inspecionado');
    });

    it('should handle multiple orders and update only the specified one', async () => {
      const order1 = mockOrder;
      const order2 = { ...mockOrder, id: 'order-2', number: '1403141186' };
      const initialOrders = [order1, order2];

      const updatedOrder1 = {
        ...order1,
        status: {
          ...order1.status,
          name: 'Finalizado',
        },
        closedAt: new Date().toISOString(),
      };

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AuthProvider>
          <BdiProvider>{children}</BdiProvider>
        </AuthProvider>
      );

      const { result } = renderHook(() => useBdi(), { wrapper });

      // Set initial orders
      await act(async () => {
        await AsyncStorage.setItem('@aria:bdi_orders', JSON.stringify(initialOrders));
        await result.current.loadBdiOrders();
      });

      expect(result.current.orders).toHaveLength(2);

      // Update only order1
      await act(async () => {
        await result.current.updateOrder(order1.id, updatedOrder1);
      });

      // Verify only order1 was updated
      expect(result.current.orders).toHaveLength(2);
      expect(result.current.orders[0].status.name).toBe('Finalizado');
      expect(result.current.orders[1].status.name).toBe('Aberto'); // order2 unchanged

      // Verify AsyncStorage was updated correctly
      const storedData = await AsyncStorage.getItem('@aria:bdi_orders');
      const storedOrders = JSON.parse(storedData!);
      expect(storedOrders).toHaveLength(2);
      expect(storedOrders[0].status.name).toBe('Finalizado');
      expect(storedOrders[1].status.name).toBe('Aberto');
    });
  });

  describe('useBdi hook', () => {
    it('should throw error when used outside BdiProvider', () => {
      const { result } = renderHook(() => useBdi());

      expect(result.error).toEqual(
        new Error('useBdi must be used within a BdiProvider')
      );
    });
  });
});

