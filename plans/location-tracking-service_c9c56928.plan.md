---
name: location-tracking-service
overview: Implementar serviço de rastreamento de localização que envia a posição do usuário logado para o backend a cada 5 minutos usando o endpoint /app/team-location
todos:
  - id: create-location-service
    content: Criar services/location-service.ts com função sendLocationToBackend que formata timestamp UTC e envia para /app/team-location
    status: completed
  - id: create-location-tracking-hook
    content: Criar hooks/use-location-tracking.ts que gerencia o ciclo de vida do rastreamento (inicia quando logado, para quando deslogado, intervalo de 5 minutos)
    status: completed
  - id: integrate-tracking-in-layout
    content: Integrar useLocationTracking no RootLayoutNav em app/_layout.tsx para iniciar automaticamente quando autenticado
    status: completed
---

# Implementação de Rastreamento de Localização

## Objetivo

Criar um sistema que envia automaticamente a localização do usuário logado para o backend a cada 5 minutos através do endpoint `/app/team-location`.

## Arquitetura

O sistema será composto por:

1. **Serviço de Localização** (`services/location-service.ts`): Responsável por obter a localização e enviar para o backend
2. **Hook de Rastreamento** (`hooks/use-location-tracking.ts`): Gerencia o ciclo de vida do rastreamento (inicia quando logado, para quando deslogado)
3. **Integração no Layout Principal**: Adicionar o hook no `RootLayoutNav` para iniciar automaticamente quando o usuário estiver autenticado

## Fluxo de Funcionamento

```mermaid
graph TD
    A[Usuário faz login] --> B[AuthContext atualiza isAuthenticated]
    B --> C[useLocationTracking detecta autenticação]
    C --> D[Solicita permissão de localização]
    D --> E{Permissão concedida?}
    E -->|Não| F[Para rastreamento]
    E -->|Sim| G[Inicia intervalo de 5 minutos]
    G --> H[Obtém localização atual]
    H --> I[Formata timestamp UTC]
    I --> J[Envia para /app/team-location]
    J --> K[Aguarda 5 minutos]
    K --> H
    L[Usuário faz logout] --> M[Para intervalo]
    M --> N[Limpa recursos]
```

## Implementação

### 1. Criar `services/location-service.ts`

Serviço que encapsula a lógica de obtenção e envio de localização:

- Função `sendLocationToBackend(accessToken, location)`: 
  - Recebe o token de acesso e objeto de localização
  - Formata o timestamp em UTC (formato ISO 8601)
  - Faz POST para `${API_BASE_URL}/app/team-location`
  - Usa o mesmo padrão de tratamento de erros dos outros serviços (AbortController, timeout, etc.)

### 2. Criar `hooks/use-location-tracking.ts`

Hook customizado que gerencia o rastreamento:

- Usa `useAuth()` para verificar se o usuário está autenticado
- Usa `useEffect` para iniciar/parar o rastreamento baseado no estado de autenticação
- Solicita permissão de localização usando `Location.requestForegroundPermissionsAsync()`
- Usa `setInterval` para enviar localização a cada 5 minutos (300000ms)
- Obtém localização com `Location.getCurrentPositionAsync()`
- Limpa o intervalo quando o usuário faz logout ou o componente desmonta
- Trata erros silenciosamente (não interrompe a experiência do usuário)

### 3. Integrar no `app/_layout.tsx`

Adicionar o hook `useLocationTracking()` no componente `RootLayoutNav` para que o rastreamento inicie automaticamente quando o usuário estiver autenticado.

## Detalhes Técnicos

### Formato do Timestamp

- Usar `new Date().toISOString()` para gerar timestamp em UTC no formato ISO 8601 (ex: "2024-01-15T10:30:00Z")

### Permissões

- O app já tem permissões configuradas em `app.json` e `app.config.js`
- Usar `Location.requestForegroundPermissionsAsync()` para solicitar permissão em runtime

### Tratamento de Erros

- Erros de rede/timeout: logar silenciosamente, não interromper o fluxo
- Permissão negada: parar o rastreamento, não mostrar alertas repetitivos
- Erros de localização: tentar novamente no próximo intervalo

### Performance

- Usar `setInterval` com cleanup adequado
- Não manter referências desnecessárias
- Limpar intervalo imediatamente ao fazer logout

## Arquivos a Modificar/Criar

1. **Novo**: `services/location-service.ts` - Serviço de envio de localização
2. **Novo**: `hooks/use-location-tracking.ts` - Hook de rastreamento
3. **Modificar**: `app/_layout.tsx` - Adicionar hook de rastreamento

## Considerações

- O rastreamento só funciona quando o usuário está autenticado
- O rastreamento para automaticamente ao fazer logout
- O rastreamento reinicia automaticamente se o usuário fizer login novamente
- Erros são tratados silenciosamente para não interromper a experiência do usuário