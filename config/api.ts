// Configuração da API
const isDevelopment = __DEV__;

// URLs da API para diferentes ambientes
const API_URLS = {
  development: "http://192.168.86.132:5050/api", // IP da sua máquina
  production: "https://your-production-api.com/api", // URL de produção
};

export const API_BASE_URL = isDevelopment
  ? API_URLS.development
  : API_URLS.production;

// Configurações de timeout
export const API_TIMEOUT = 10000; // 10 segundos

// Headers padrão
export const DEFAULT_HEADERS = {
  "Content-Type": "application/json",
};
