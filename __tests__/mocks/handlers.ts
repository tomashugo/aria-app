import fetchMock from "jest-fetch-mock";
import {
    mockCheckShiftNotStartedResponse,
    mockCheckShiftStartedResponse,
    mockErrorResponse,
    mockLoadAccountResponse,
    mockLoadBdiResponse,
    mockLoadServiceBasketResponse,
    mockLoginResponse,
    mockNetworkError,
    mockTimeoutError,
} from "./data";

// Setup fetch mock
fetchMock.enableMocks();

// Mock handlers for different API endpoints
export const mockHandlers = {
  // Auth endpoints
  login: {
    success: () => {
      fetchMock.mockResponseOnce(JSON.stringify(mockLoginResponse));
    },
    error: (status = 401) => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ message: "Erro ao fazer login" }),
        { status }
      );
    },
    networkError: () => {
      fetchMock.mockRejectOnce(mockNetworkError);
    },
    timeout: () => {
      fetchMock.mockRejectOnce(mockTimeoutError);
    },
  },

  loadAccount: {
    success: () => {
      fetchMock.mockResponseOnce(JSON.stringify(mockLoadAccountResponse));
    },
    error: (status = 401) => {
      fetchMock.mockResponseOnce(JSON.stringify(mockErrorResponse), { status });
    },
    networkError: () => {
      fetchMock.mockRejectOnce(mockNetworkError);
    },
    timeout: () => {
      fetchMock.mockRejectOnce(mockTimeoutError);
    },
  },

  // BDI endpoints
  loadServiceBasket: {
    success: () => {
      fetchMock.mockResponseOnce(JSON.stringify(mockLoadServiceBasketResponse));
    },
    empty: () => {
      fetchMock.mockResponseOnce(JSON.stringify({ serviceBasket: null }));
    },
    error: (status = 404) => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ message: "Erro ao carregar service basket" }),
        { status }
      );
    },
    networkError: () => {
      fetchMock.mockRejectOnce(mockNetworkError);
    },
    timeout: () => {
      fetchMock.mockRejectOnce(mockTimeoutError);
    },
  },

  loadBdi: {
    success: () => {
      fetchMock.mockResponseOnce(JSON.stringify(mockLoadBdiResponse));
    },
    error: (status = 404) => {
      fetchMock.mockResponseOnce(JSON.stringify(mockErrorResponse), { status });
    },
    networkError: () => {
      fetchMock.mockRejectOnce(mockNetworkError);
    },
    timeout: () => {
      fetchMock.mockRejectOnce(mockTimeoutError);
    },
  },

  finalizeOrder: {
    success: () => {
      fetchMock.mockResponseOnce(JSON.stringify({}));
    },
    error: (status = 400) => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ message: "Erro ao finalizar ordem" }),
        { status }
      );
    },
    networkError: () => {
      fetchMock.mockRejectOnce(mockNetworkError);
    },
    timeout: () => {
      fetchMock.mockRejectOnce(mockTimeoutError);
    },
  },

  loadOrder: {
    success: () => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ order: mockLoadBdiResponse.orders[0] })
      );
    },
    error: (status = 404) => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ message: "Erro ao carregar ordem" }),
        { status }
      );
    },
    networkError: () => {
      fetchMock.mockRejectOnce(mockNetworkError);
    },
    timeout: () => {
      fetchMock.mockRejectOnce(mockTimeoutError);
    },
  },

  notInspectedOrder: {
    success: () => {
      fetchMock.mockResponseOnce(JSON.stringify({}));
    },
    error: (status = 400) => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ message: "Erro ao marcar como não inspecionada" }),
        { status }
      );
    },
    networkError: () => {
      fetchMock.mockRejectOnce(mockNetworkError);
    },
    timeout: () => {
      fetchMock.mockRejectOnce(mockTimeoutError);
    },
  },

  checkShiftStarted: {
    shiftStarted: () => {
      fetchMock.mockResponseOnce(JSON.stringify(mockCheckShiftStartedResponse));
    },
    shiftNotStarted: () => {
      fetchMock.mockResponseOnce(JSON.stringify(mockCheckShiftNotStartedResponse));
    },
    error: (status = 500) => {
      fetchMock.mockResponseOnce(
        JSON.stringify({ message: "Erro ao verificar status do turno" }),
        { status }
      );
    },
    networkError: () => {
      fetchMock.mockRejectOnce(mockNetworkError);
    },
    timeout: () => {
      fetchMock.mockRejectOnce(mockTimeoutError);
    },
  },
};

// Helper function to reset all mocks
export const resetMocks = () => {
  fetchMock.resetMocks();
};

// Helper function to mock multiple sequential responses
export const mockSequentialResponses = (responses: (() => void)[]) => {
  responses.forEach((response) => response());
};
