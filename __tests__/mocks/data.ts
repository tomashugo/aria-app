import { LoginCredentials, User } from "../../services/auth-service";
import {
    ConsumerUnit,
    Contract,
    Order,
    Partner,
    ServiceBasket,
    ServiceType,
    Status,
} from "../../services/bdi-service";

// Mock data for authentication
export const mockUser: User = {
  id: "user-123",
  name: "João Silva",
  email: "joao@test.com",
  accessToken: "mock-access-token-123",
  tokenVersion: 1,
  root: false,
  userType: "OPERATIONAL",
  contractId: "contract-123",
  createdAt: "2024-01-01T00:00:00Z",
  updatedAt: "2024-01-01T00:00:00Z",
};

export const mockLoginCredentials: LoginCredentials = {
  email: "joao@test.com",
  password: "password123",
};

export const mockLoginResponse = {
  accessToken: "mock-access-token-123",
};

export const mockLoadAccountResponse = {
  id: "user-123",
  name: "João Silva",
  email: "joao@test.com",
  tokenVersion: 1,
  accessToken: null,
  root: false,
  userType: "OPERATIONAL",
  contractId: "contract-123",
  createdAt: "2024-01-01T00:00:00Z",
  updatedAt: "2024-01-01T00:00:00Z",
};

// Mock data for BDI
export const mockPartner: Partner = {
  id: "partner-123",
  name: "Maria Santos",
  cpf: "123.456.789-00",
  cnpj: null,
  birthDate: "1990-01-01",
  address: "Rua das Flores, 123",
  cep: "12345-678",
  createdAt: "2024-01-01T00:00:00Z",
  email: "maria@test.com",
  phone: "(11) 99999-9999",
  contractId: "contract-123",
  updatedAt: "2024-01-01T00:00:00Z",
};

export const mockContract: Contract = {
  id: "contract-123",
  number: "CT-001",
  contractor: "Empresa Teste",
  cnpj: "12.345.678/0001-90",
  cpf: "123.456.789-00",
  alias: "Contrato Principal",
  startValidity: "2024-01-01",
  endValidity: "2024-12-31",
  statusText: "Ativo",
  planId: "plan-123",
  createdAt: "2024-01-01T00:00:00Z",
  updatedAt: "2024-01-01T00:00:00Z",
};

export const mockConsumerUnit: ConsumerUnit = {
  id: "unit-123",
  installation: "INST-001",
  address: "Rua das Flores, 123",
  cep: "12345-678",
  latitude: -23.5505,
  longitude: -46.6333,
  meter: "METER-001",
  contractId: "contract-123",
  partnerId: "partner-123",
  createdAt: "2024-01-01T00:00:00Z",
  updatedAt: "2024-01-01T00:00:00Z",
  partner: mockPartner,
};

export const mockServiceType: ServiceType = {
  id: "service-type-123",
  name: "Manutenção Preventiva",
  estimatedTimeMin: 60,
  estimatedCost: "100.00",
  estimatedMaterial: "Material básico",
  priority: 1,
  contractId: "contract-123",
  skillId: "skill-123",
  createdAt: "2024-01-01T00:00:00Z",
  updatedAt: "2024-01-01T00:00:00Z",
};

export const mockStatus: Status = {
  id: "status-123",
  name: "Pendente",
  contractId: "contract-123",
  createdAt: "2024-01-01T00:00:00Z",
  updatedAt: "2024-01-01T00:00:00Z",
};

export const mockOrder: Order = {
  id: "order-123",
  number: "ORD-001",
  seq: 1,
  origin: "Sistema",
  note: "Ordem de teste",
  attachments: [],
  closedAt: null,
  contractId: "contract-123",
  consumerUnitId: "unit-123",
  serviceTypeId: "service-type-123",
  statusId: "status-123",
  createdAt: "2024-01-01T00:00:00Z",
  updatedAt: "2024-01-01T00:00:00Z",
  contract: mockContract,
  consumerUnit: mockConsumerUnit,
  serviceType: mockServiceType,
  status: mockStatus,
};

export const mockServiceBasket: ServiceBasket = {
  id: "basket-123",
  plannedDate: "2024-01-01",
  accountId: "user-123",
  contractId: "contract-123",
  createdAt: "2024-01-01T00:00:00Z",
  updatedAt: "2024-01-01T00:00:00Z",
  orders: [mockOrder],
};

export const mockLoadServiceBasketResponse = {
  serviceBasket: mockServiceBasket,
};

export const mockLoadBdiResponse = {
  orders: [mockOrder],
};

// Mock error responses
export const mockErrorResponse = {
  message: "Erro de teste",
};

export const mockNetworkError = new Error("Network request failed");
export const mockTimeoutError = new Error(
  "Timeout da conexão. Verifique sua internet e tente novamente."
);

// Mock storage data
export const mockStorageData = {
  user: JSON.stringify(mockUser),
  accessToken: "mock-access-token-123",
  bdiOrders: JSON.stringify([mockOrder]),
  vehiclePlate: "ABC-1234",
  shiftStartDate: "2024-01-01",
};

// Mock shift data
export const mockShiftData = {
  plate: "ABC-1234",
  date: "2024-01-01",
};

// Mock finalize order payload
export const mockFinalizeOrderPayload = {
  id: "order-123",
  note: "Trabalho realizado",
  workDone: "Manutenção completa",
  materials: "Material utilizado",
  timeSpent: 60,
  closedAt: "2024-01-01T12:00:00Z",
  attachments: [],
};

// Mock not inspected order payload
export const mockNotInspectedOrderPayload = {
  id: "order-123",
  note: "Não foi possível inspecionar",
};

// Mock check shift started responses
export const mockCheckShiftStartedResponse = {
  shiftStarted: true,
  serviceBasket: mockServiceBasket,
};

export const mockCheckShiftNotStartedResponse = {
  shiftStarted: false,
  serviceBasket: null,
};
