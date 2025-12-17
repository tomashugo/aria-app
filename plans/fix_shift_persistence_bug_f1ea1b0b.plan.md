---
name: Fix Shift Persistence Bug
overview: Usar verificação do backend para determinar se o turno já foi iniciado, garantindo consistência entre logout/login e multi-dispositivo.
todos:
  - id: add-check-shift-started
    content: Adicionar método checkShiftStarted() no bdi-service.ts para chamar o endpoint do backend
    status: completed
  - id: update-layout
    content: Modificar _layout.tsx para usar checkShiftStarted() do backend ao invés de storageService.isShiftStartedToday()
    status: completed
  - id: update-shift-start
    content: Manter shift-start.tsx salvando dados localmente como cache/fallback
    status: completed
  - id: add-unit-test
    content: Criar testes unitários para o método checkShiftStarted() e fluxo de verificação de turno
    status: completed
---

# Corrigir Persistência de Turno Entre Sessões

## Problema

Quando um usuário faz logout e login novamente no mesmo dia, a tela de início de turno aparece novamente. Além disso, se o usuário fizer login em outro dispositivo, o turno iniciado não é reconhecido.

## Causa Raiz

- Os dados de turno (`@aria:shift_start_date`, `@aria:vehicle_plate`) são armazenados apenas localmente
- Quando `signOut()` chama `clearAllData()`, esses dados são removidos
- Dados locais não são compartilhados entre dispositivos

## Solução

Usar o **endpoint do backend** para verificar se o turno já foi iniciado:

```
GET /app/check-shift-started/:accountId/:date
Resposta: { shiftStarted: boolean, serviceBasket: ServiceBasket | null }
```

Isso garante que a fonte da verdade é o servidor, resolvendo tanto o problema de logout/login quanto o cenário de multi-dispositivo.

---

## Mudanças Necessárias

### 1. Adicionar método `checkShiftStarted` em [services/bdi-service.ts](services/bdi-service.ts)

```typescript
interface CheckShiftStartedResponse {
  shiftStarted: boolean;
  serviceBasket: ServiceBasket | null;
}

async checkShiftStarted(
  accessToken: string,
  accountId: string,
  date: string // formato YYYY-MM-DD
): Promise<CheckShiftStartedResponse>
```

### 2. Modificar [app/_layout.tsx](app/_layout.tsx)

Na função `checkShiftAndNavigate()`:

- Chamar `bdiService.checkShiftStarted()` ao invés de `storageService.isShiftStartedToday()`
- Se `shiftStarted: true`, usar o `serviceBasket` retornado e redirecionar para as tabs
- Se `shiftStarted: false`, mostrar a tela de shift-start
- Manter fallback para cache local em caso de erro de rede (modo offline)

### 3. Manter [app/shift-start.tsx](app/shift-start.tsx)

Continuar salvando dados localmente como cache/fallback para modo offline.

### 4. Criar Teste Unitário

Adicionar teste em `__tests__/services/bdi-service.test.ts`:

- `checkShiftStarted()` retorna `shiftStarted: true` quando turno já foi iniciado
- `checkShiftStarted()` retorna `shiftStarted: false` quando turno não foi iniciado
- O `serviceBasket` é retornado corretamente quando `shiftStarted: true`