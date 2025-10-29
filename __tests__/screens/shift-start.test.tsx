import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import ShiftStartScreen from '../../app/shift-start';
import { AuthProvider } from '../../contexts/AuthContext';
import { BdiProvider } from '../../contexts/BdiContext';
import { storageService } from '../../services/storage-service';
import { mockUser, mockOrder } from '../mocks/data';

// Mock dependencies
jest.mock('../../contexts/AuthContext');
jest.mock('../../contexts/BdiContext');
jest.mock('../../services/storage-service');

const mockStorageService = storageService as jest.Mocked<typeof storageService>;

// Mock router
const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
};

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
}));

// Mock AsyncStorage
const mockAsyncStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};

jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

// Mock AuthContext
const mockAuthContext = {
  user: mockUser,
  isLoading: false,
  isAuthenticated: true,
  signIn: jest.fn(),
  signOut: jest.fn(),
  clearAllData: jest.fn(),
};

jest.mocked(require('../../contexts/AuthContext').useAuth).mockReturnValue(mockAuthContext);

// Mock BdiContext
const mockLoadServiceBasketToday = jest.fn();
const mockBdiContext = {
  orders: [],
  isLoading: false,
  error: null,
  loadBdiOrders: jest.fn(),
  loadServiceBasketToday: mockLoadServiceBasketToday,
  refreshBdiOrders: jest.fn(),
  updateOrder: jest.fn(),
  clearError: jest.fn(),
  clearCache: jest.fn(),
  hasServiceBasket: jest.fn(),
};

jest.mocked(require('../../contexts/BdiContext').useBdi).mockReturnValue(mockBdiContext);

describe('ShiftStartScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAsyncStorage.getItem.mockResolvedValue(null);
  });

  const renderShiftStartScreen = () => {
    return render(
      <AuthProvider>
        <BdiProvider>
          <ShiftStartScreen />
        </BdiProvider>
      </AuthProvider>
    );
  };

  describe('Rendering', () => {
    it('should render shift start form correctly', () => {
      const { getByPlaceholderText, getByText } = renderShiftStartScreen();

      expect(getByPlaceholderText('ABC-1234')).toBeTruthy();
      expect(getByText('Iniciar Turno')).toBeTruthy();
      expect(getByText('Formato: ABC-1234 ou ABC-1D23')).toBeTruthy();
    });

    it('should show important information card', () => {
      const { getByText } = renderShiftStartScreen();

      expect(getByText('Importante')).toBeTruthy();
      expect(getByText('O turno só será iniciado após o carregamento da cesta de serviços do dia.')).toBeTruthy();
    });
  });

  describe('Plate Formatting', () => {
    it('should format old plate format correctly', () => {
      const { getByPlaceholderText } = renderShiftStartScreen();

      const plateInput = getByPlaceholderText('ABC-1234');
      fireEvent.changeText(plateInput, 'ABC1234');

      expect(plateInput.props.value).toBe('ABC-1234');
    });

    it('should format new Mercosul plate format correctly', () => {
      const { getByPlaceholderText } = renderShiftStartScreen();

      const plateInput = getByPlaceholderText('ABC-1234');
      fireEvent.changeText(plateInput, 'ABC1D23');

      expect(plateInput.props.value).toBe('ABC-1D23');
    });

    it('should handle partial input correctly', () => {
      const { getByPlaceholderText } = renderShiftStartScreen();

      const plateInput = getByPlaceholderText('ABC-1234');
      fireEvent.changeText(plateInput, 'ABC');

      expect(plateInput.props.value).toBe('ABC');
    });

    it('should convert to uppercase', () => {
      const { getByPlaceholderText } = renderShiftStartScreen();

      const plateInput = getByPlaceholderText('ABC-1234');
      fireEvent.changeText(plateInput, 'abc1234');

      expect(plateInput.props.value).toBe('ABC-1234');
    });
  });

  describe('Plate Validation', () => {
    it('should show error for empty plate', async () => {
      const { getByText } = renderShiftStartScreen();

      fireEvent.press(getByText('Iniciar Turno'));

      await waitFor(() => {
        expect(getByText('Por favor, informe a placa do veículo')).toBeTruthy();
      });
    });

    it('should show error for invalid old format plate', async () => {
      const { getByPlaceholderText, getByText } = renderShiftStartScreen();

      const plateInput = getByPlaceholderText('ABC-1234');
      fireEvent.changeText(plateInput, 'AB-1234'); // Invalid format
      fireEvent.press(getByText('Iniciar Turno'));

      await waitFor(() => {
        expect(getByText('Placa inválida. Use o formato ABC-1234 ou ABC-1D23')).toBeTruthy();
      });
    });

    it('should show error for invalid Mercosul format plate', async () => {
      const { getByPlaceholderText, getByText } = renderShiftStartScreen();

      const plateInput = getByPlaceholderText('ABC-1234');
      fireEvent.changeText(plateInput, 'ABC-12D3'); // Invalid format
      fireEvent.press(getByText('Iniciar Turno'));

      await waitFor(() => {
        expect(getByText('Placa inválida. Use o formato ABC-1234 ou ABC-1D23')).toBeTruthy();
      });
    });

    it('should accept valid old format plate', async () => {
      const { getByPlaceholderText, getByText } = renderShiftStartScreen();

      const plateInput = getByPlaceholderText('ABC-1234');
      fireEvent.changeText(plateInput, 'ABC-1234');

      // Should not show validation error
      expect(() => getByText('Placa inválida. Use o formato ABC-1234 ou ABC-1D23')).toThrow();
    });

    it('should accept valid Mercosul format plate', async () => {
      const { getByPlaceholderText, getByText } = renderShiftStartScreen();

      const plateInput = getByPlaceholderText('ABC-1234');
      fireEvent.changeText(plateInput, 'ABC-1D23');

      // Should not show validation error
      expect(() => getByText('Placa inválida. Use o formato ABC-1234 ou ABC-1D23')).toThrow();
    });
  });

  describe('Shift Start Process', () => {
    it('should start shift successfully with valid plate', async () => {
      mockLoadServiceBasketToday.mockResolvedValue();
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([mockOrder]));
      mockStorageService.saveShiftData.mockResolvedValue();

      const { getByPlaceholderText, getByText } = renderShiftStartScreen();

      const plateInput = getByPlaceholderText('ABC-1234');
      fireEvent.changeText(plateInput, 'ABC-1234');
      fireEvent.press(getByText('Iniciar Turno'));

      await waitFor(() => {
        expect(mockLoadServiceBasketToday).toHaveBeenCalledWith('ABC-1234');
        expect(mockStorageService.saveShiftData).toHaveBeenCalled();
        expect(mockRouter.replace).toHaveBeenCalledWith('/(tabs)');
      });
    });

    it('should show error when no service basket found', async () => {
      mockLoadServiceBasketToday.mockResolvedValue();
      mockAsyncStorage.getItem.mockResolvedValue(null); // No orders

      const { getByPlaceholderText, getByText } = renderShiftStartScreen();

      const plateInput = getByPlaceholderText('ABC-1234');
      fireEvent.changeText(plateInput, 'ABC-1234');
      fireEvent.press(getByText('Iniciar Turno'));

      await waitFor(() => {
        expect(getByText('Nenhuma cesta de serviço encontrada para esta placa. Tente outra placa.')).toBeTruthy();
        expect(plateInput.props.value).toBe(''); // Plate should be cleared
      });
    });

    it('should show error when service basket is empty', async () => {
      mockLoadServiceBasketToday.mockResolvedValue();
      mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([])); // Empty orders

      const { getByPlaceholderText, getByText } = renderShiftStartScreen();

      const plateInput = getByPlaceholderText('ABC-1234');
      fireEvent.changeText(plateInput, 'ABC-1234');
      fireEvent.press(getByText('Iniciar Turno'));

      await waitFor(() => {
        expect(getByText('Nenhuma cesta de serviço encontrada para esta placa. Tente outra placa.')).toBeTruthy();
        expect(plateInput.props.value).toBe(''); // Plate should be cleared
      });
    });

    it('should show error when loadServiceBasketToday fails', async () => {
      mockLoadServiceBasketToday.mockRejectedValue(new Error('Service basket error'));

      const { getByPlaceholderText, getByText } = renderShiftStartScreen();

      const plateInput = getByPlaceholderText('ABC-1234');
      fireEvent.changeText(plateInput, 'ABC-1234');
      fireEvent.press(getByText('Iniciar Turno'));

      await waitFor(() => {
        expect(getByText('Nenhuma cesta de serviço encontrada para esta placa. Tente outra placa.')).toBeTruthy();
        expect(plateInput.props.value).toBe(''); // Plate should be cleared
      });
    });

    it('should show loading state during shift start', async () => {
      mockLoadServiceBasketToday.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));

      const { getByPlaceholderText, getByText } = renderShiftStartScreen();

      const plateInput = getByPlaceholderText('ABC-1234');
      fireEvent.changeText(plateInput, 'ABC-1234');
      fireEvent.press(getByText('Iniciar Turno'));

      // Check if loading state is shown
      expect(getByText('Iniciando...')).toBeTruthy();
    });

    it('should disable input during loading', async () => {
      mockLoadServiceBasketToday.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));

      const { getByPlaceholderText, getByText } = renderShiftStartScreen();

      const plateInput = getByPlaceholderText('ABC-1234');
      fireEvent.changeText(plateInput, 'ABC-1234');
      fireEvent.press(getByText('Iniciar Turno'));

      expect(plateInput.props.editable).toBe(false);
    });
  });

  describe('Error Handling', () => {
    it('should clear error when plate input changes', async () => {
      const { getByPlaceholderText, getByText } = renderShiftStartScreen();

      // Trigger error first
      fireEvent.press(getByText('Iniciar Turno'));

      await waitFor(() => {
        expect(getByText('Por favor, informe a placa do veículo')).toBeTruthy();
      });

      // Change input to clear error
      const plateInput = getByPlaceholderText('ABC-1234');
      fireEvent.changeText(plateInput, 'ABC-1234');

      // Error should be cleared
      expect(() => getByText('Por favor, informe a placa do veículo')).toThrow();
    });
  });

  describe('Input Properties', () => {
    it('should have correct input properties', () => {
      const { getByPlaceholderText } = renderShiftStartScreen();

      const plateInput = getByPlaceholderText('ABC-1234');

      expect(plateInput.props.maxLength).toBe(8);
      expect(plateInput.props.autoCapitalize).toBe('characters');
      expect(plateInput.props.autoFocus).toBe(true);
    });
  });
});

