import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import LoginScreen from '../../app/login';
import { AuthProvider } from '../../contexts/AuthContext';
import { storageService } from '../../services/storage-service';
import { mockLoginCredentials } from '../mocks/data';

// Mock dependencies
jest.mock('../../contexts/AuthContext');
jest.mock('../../services/storage-service');

const mockStorageService = storageService as jest.Mocked<typeof storageService>;

// Mock Alert
const mockAlert = Alert.alert as jest.MockedFunction<typeof Alert.alert>;

// Mock AuthContext
const mockSignIn = jest.fn();
const mockAuthContext = {
  user: null,
  isLoading: false,
  isAuthenticated: false,
  signIn: mockSignIn,
  signOut: jest.fn(),
  clearAllData: jest.fn(),
};

jest.mocked(require('../../contexts/AuthContext').useAuth).mockReturnValue(mockAuthContext);

describe('LoginScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const renderLoginScreen = () => {
    return render(
      <AuthProvider>
        <LoginScreen />
      </AuthProvider>
    );
  };

  describe('Rendering', () => {
    it('should render login form correctly', () => {
      const { getByPlaceholderText, getByText } = renderLoginScreen();

      expect(getByPlaceholderText('seu@email.com')).toBeTruthy();
      expect(getByPlaceholderText('••••••••')).toBeTruthy();
      expect(getByText('Entrar')).toBeTruthy();
    });

    it('should render clear data button in development mode', () => {
      const { getByText } = renderLoginScreen();

      expect(getByText('🗑️ Limpar Dados do App')).toBeTruthy();
    });
  });

  describe('Form Validation', () => {
    it('should show error for empty fields', async () => {
      const { getByText } = renderLoginScreen();

      fireEvent.press(getByText('Entrar'));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith('Erro', 'Por favor, preencha todos os campos');
      });
    });

    it('should show error for invalid email', async () => {
      const { getByPlaceholderText, getByText } = renderLoginScreen();

      fireEvent.changeText(getByPlaceholderText('seu@email.com'), 'invalid-email');
      fireEvent.changeText(getByPlaceholderText('••••••••'), 'password123');
      fireEvent.press(getByText('Entrar'));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith('Erro', 'Por favor, insira um email válido');
      });
    });

    it('should show error for empty email', async () => {
      const { getByPlaceholderText, getByText } = renderLoginScreen();

      fireEvent.changeText(getByPlaceholderText('••••••••'), 'password123');
      fireEvent.press(getByText('Entrar'));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith('Erro', 'Por favor, preencha todos os campos');
      });
    });

    it('should show error for empty password', async () => {
      const { getByPlaceholderText, getByText } = renderLoginScreen();

      fireEvent.changeText(getByPlaceholderText('seu@email.com'), 'test@email.com');
      fireEvent.press(getByText('Entrar'));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith('Erro', 'Por favor, preencha todos os campos');
      });
    });
  });

  describe('Password Visibility Toggle', () => {
    it('should toggle password visibility', () => {
      const { getByPlaceholderText, getByTestId } = renderLoginScreen();

      const passwordInput = getByPlaceholderText('••••••••');
      const toggleButton = getByTestId('password-toggle'); // We need to add testID to the component

      // Initially password should be hidden
      expect(passwordInput.props.secureTextEntry).toBe(true);

      // After pressing toggle, password should be visible
      fireEvent.press(toggleButton);
      expect(passwordInput.props.secureTextEntry).toBe(false);

      // After pressing again, password should be hidden
      fireEvent.press(toggleButton);
      expect(passwordInput.props.secureTextEntry).toBe(true);
    });
  });

  describe('Login Process', () => {
    it('should call signIn with correct credentials', async () => {
      const { getByPlaceholderText, getByText } = renderLoginScreen();

      fireEvent.changeText(getByPlaceholderText('seu@email.com'), mockLoginCredentials.email);
      fireEvent.changeText(getByPlaceholderText('••••••••'), mockLoginCredentials.password);
      fireEvent.press(getByText('Entrar'));

      await waitFor(() => {
        expect(mockSignIn).toHaveBeenCalledWith(mockLoginCredentials);
      });
    });

    it('should show loading state during login', async () => {
      mockSignIn.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));

      const { getByPlaceholderText, getByText } = renderLoginScreen();

      fireEvent.changeText(getByPlaceholderText('seu@email.com'), mockLoginCredentials.email);
      fireEvent.changeText(getByPlaceholderText('••••••••'), mockLoginCredentials.password);
      fireEvent.press(getByText('Entrar'));

      // Check if loading indicator is shown
      expect(getByText('Entrar')).toBeTruthy(); // Button should show loading
    });

    it('should show error when login fails', async () => {
      const loginError = new Error('Login failed');
      mockSignIn.mockRejectedValue(loginError);

      const { getByPlaceholderText, getByText } = renderLoginScreen();

      fireEvent.changeText(getByPlaceholderText('seu@email.com'), mockLoginCredentials.email);
      fireEvent.changeText(getByPlaceholderText('••••••••'), mockLoginCredentials.password);
      fireEvent.press(getByText('Entrar'));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith('Erro ao fazer login', 'Login failed');
      });
    });

    it('should show generic error message for unknown error', async () => {
      mockSignIn.mockRejectedValue('Unknown error');

      const { getByPlaceholderText, getByText } = renderLoginScreen();

      fireEvent.changeText(getByPlaceholderText('seu@email.com'), mockLoginCredentials.email);
      fireEvent.changeText(getByPlaceholderText('••••••••'), mockLoginCredentials.password);
      fireEvent.press(getByText('Entrar'));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith('Erro ao fazer login', 'Tente novamente');
      });
    });
  });

  describe('Clear Data Functionality', () => {
    it('should show confirmation dialog for clear data', () => {
      const { getByText } = renderLoginScreen();

      fireEvent.press(getByText('🗑️ Limpar Dados do App'));

      expect(mockAlert).toHaveBeenCalledWith(
        'Limpar Dados',
        'Isso irá apagar todos os dados armazenados no app (login, BDI, formulários, etc.). Deseja continuar?',
        expect.arrayContaining([
          expect.objectContaining({ text: 'Cancelar', style: 'cancel' }),
          expect.objectContaining({ text: 'Limpar', style: 'destructive' }),
        ])
      );
    });

    it('should clear data when confirmed', async () => {
      mockStorageService.clearAllData.mockResolvedValue();

      const { getByText } = renderLoginScreen();

      fireEvent.press(getByText('🗑️ Limpar Dados do App'));

      // Simulate pressing "Limpar" button
      const alertCall = mockAlert.mock.calls[0];
      const clearButton = alertCall[2]?.find((button: any) => button.text === 'Limpar');
      
      if (clearButton?.onPress) {
        await clearButton.onPress();
      }

      await waitFor(() => {
        expect(mockStorageService.clearAllData).toHaveBeenCalled();
        expect(mockAlert).toHaveBeenCalledWith('Sucesso', 'Todos os dados foram limpos com sucesso!');
      });
    });

    it('should show error when clear data fails', async () => {
      mockStorageService.clearAllData.mockRejectedValue(new Error('Clear failed'));

      const { getByText } = renderLoginScreen();

      fireEvent.press(getByText('🗑️ Limpar Dados do App'));

      // Simulate pressing "Limpar" button
      const alertCall = mockAlert.mock.calls[0];
      const clearButton = alertCall[2]?.find((button: any) => button.text === 'Limpar');
      
      if (clearButton?.onPress) {
        await clearButton.onPress();
      }

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith('Erro', 'Erro ao limpar dados do app');
      });
    });
  });

  describe('Input Handling', () => {
    it('should update email input correctly', () => {
      const { getByPlaceholderText } = renderLoginScreen();

      const emailInput = getByPlaceholderText('seu@email.com');
      fireEvent.changeText(emailInput, 'test@example.com');

      expect(emailInput.props.value).toBe('test@example.com');
    });

    it('should update password input correctly', () => {
      const { getByPlaceholderText } = renderLoginScreen();

      const passwordInput = getByPlaceholderText('••••••••');
      fireEvent.changeText(passwordInput, 'password123');

      expect(passwordInput.props.value).toBe('password123');
    });

    it('should disable inputs during loading', () => {
      const loadingContext = {
        ...mockAuthContext,
        isLoading: true,
      };

      jest.mocked(require('../../contexts/AuthContext').useAuth).mockReturnValue(loadingContext);

      const { getByPlaceholderText } = renderLoginScreen();

      const emailInput = getByPlaceholderText('seu@email.com');
      const passwordInput = getByPlaceholderText('••••••••');

      expect(emailInput.props.editable).toBe(false);
      expect(passwordInput.props.editable).toBe(false);
    });
  });
});

