import React from 'react';
import { render, fireEvent, waitFor, screen } from '@testing-library/react';
import { Alert } from 'react-native';
import LoginScreen from '../../app/login';
import { mockLoginCredentials } from '../mocks/data';

// Criar um spy para Alert.alert
let mockAlert: jest.SpyInstance;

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

jest.mock('../../contexts/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => mockAuthContext,
}));

describe('LoginScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAlert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    mockAlert.mockRestore();
  });

  const renderLoginScreen = () => {
    return render(<LoginScreen />);
  };

  describe('Rendering', () => {
    it('should render login form correctly', () => {
      renderLoginScreen();

      expect(screen.getByPlaceholderText('seu@email.com')).toBeTruthy();
      expect(screen.getByPlaceholderText('••••••••')).toBeTruthy();
      expect(screen.getByText('Entrar')).toBeTruthy();
    });

    it('should render app name and description', () => {
      renderLoginScreen();

      expect(screen.getByText('Aria')).toBeTruthy();
      expect(screen.getByText('Faça login para continuar')).toBeTruthy();
    });

    it('should render email and password labels', () => {
      renderLoginScreen();

      expect(screen.getByText('Email')).toBeTruthy();
      expect(screen.getByText('Senha')).toBeTruthy();
    });
  });

  describe('Form Validation', () => {
    it('should show error for empty fields', async () => {
      renderLoginScreen();

      fireEvent.click(screen.getByText('Entrar'));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith('Erro', 'Por favor, preencha todos os campos');
      });
    });

    it('should show error for invalid email', async () => {
      renderLoginScreen();

      fireEvent.change(screen.getByPlaceholderText('seu@email.com'), { target: { value: 'invalid-email' } });
      fireEvent.change(screen.getByPlaceholderText('••••••••'), { target: { value: 'password123' } });
      fireEvent.click(screen.getByText('Entrar'));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith('Erro', 'Por favor, insira um email válido');
      });
    });

    it('should show error for empty email', async () => {
      renderLoginScreen();

      fireEvent.change(screen.getByPlaceholderText('••••••••'), { target: { value: 'password123' } });
      fireEvent.click(screen.getByText('Entrar'));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith('Erro', 'Por favor, preencha todos os campos');
      });
    });

    it('should show error for empty password', async () => {
      renderLoginScreen();

      fireEvent.change(screen.getByPlaceholderText('seu@email.com'), { target: { value: 'test@email.com' } });
      fireEvent.click(screen.getByText('Entrar'));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith('Erro', 'Por favor, preencha todos os campos');
      });
    });
  });

  describe('Password Visibility Toggle', () => {
    it('should have password input hidden by default', () => {
      renderLoginScreen();

      const passwordInput = screen.getByPlaceholderText('••••••••') as HTMLInputElement;
      
      // Initially password should be hidden (type="password")
      expect(passwordInput.type).toBe('password');
    });
  });

  describe('Login Process', () => {
    it('should call signIn with correct credentials', async () => {
      renderLoginScreen();

      fireEvent.change(screen.getByPlaceholderText('seu@email.com'), { target: { value: mockLoginCredentials.email } });
      fireEvent.change(screen.getByPlaceholderText('••••••••'), { target: { value: mockLoginCredentials.password } });
      fireEvent.click(screen.getByText('Entrar'));

      await waitFor(() => {
        expect(mockSignIn).toHaveBeenCalledWith(mockLoginCredentials);
      });
    });

    it('should show error when login fails', async () => {
      const loginError = new Error('Login failed');
      mockSignIn.mockRejectedValue(loginError);

      renderLoginScreen();

      fireEvent.change(screen.getByPlaceholderText('seu@email.com'), { target: { value: mockLoginCredentials.email } });
      fireEvent.change(screen.getByPlaceholderText('••••••••'), { target: { value: mockLoginCredentials.password } });
      fireEvent.click(screen.getByText('Entrar'));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith('Erro ao fazer login', 'Login failed');
      });
    });

    it('should show generic error message for unknown error', async () => {
      mockSignIn.mockRejectedValue('Unknown error');

      renderLoginScreen();

      fireEvent.change(screen.getByPlaceholderText('seu@email.com'), { target: { value: mockLoginCredentials.email } });
      fireEvent.change(screen.getByPlaceholderText('••••••••'), { target: { value: mockLoginCredentials.password } });
      fireEvent.click(screen.getByText('Entrar'));

      await waitFor(() => {
        expect(mockAlert).toHaveBeenCalledWith('Erro ao fazer login', 'Tente novamente');
      });
    });
  });

  describe('Input Handling', () => {
    it('should update email input correctly', () => {
      renderLoginScreen();

      const emailInput = screen.getByPlaceholderText('seu@email.com') as HTMLInputElement;
      fireEvent.change(emailInput, { target: { value: 'test@example.com' } });

      expect(emailInput.value).toBe('test@example.com');
    });

    it('should update password input correctly', () => {
      renderLoginScreen();

      const passwordInput = screen.getByPlaceholderText('••••••••') as HTMLInputElement;
      fireEvent.change(passwordInput, { target: { value: 'password123' } });

      expect(passwordInput.value).toBe('password123');
    });
  });
});
