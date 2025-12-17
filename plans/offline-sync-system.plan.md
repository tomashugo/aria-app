---
name: Offline Sync System
overview: Implementar sistema de sincronização offline para notas de serviço finalizadas e tracking de localização, com fila persistente e controle de duplicatas.
todos:
  - id: install-netinfo
    content: Instalar @react-native-community/netinfo para monitorar conectividade
    status: completed
  - id: create-sync-service
    content: Criar services/sync-service.ts com fila de pendentes e controle de duplicatas
    status: completed
    dependencies:
      - install-netinfo
  - id: create-network-hook
    content: Criar hooks/use-network-status.ts para monitorar status de rede
    status: completed
    dependencies:
      - install-netinfo
  - id: create-sync-manager
    content: Criar hooks/use-sync-manager.ts para processar fila automaticamente
    status: completed
    dependencies:
      - create-sync-service
      - create-network-hook
  - id: update-location-service
    content: Modificar location-service.ts e location-task.ts para buffer offline
    status: completed
    dependencies:
      - create-sync-service
  - id: update-note-detail
    content: Modificar note-detail/[id].tsx para salvar offline e mostrar status
    status: completed
    dependencies:
      - create-sync-service
      - create-sync-manager
  - id: update-storage-service
    content: Adicionar novas chaves de storage em storage-service.ts
    status: completed
    dependencies:
      - create-sync-service
  - id: create-sync-tests
    content: Criar testes unitarios para sync-service.ts
    status: completed
    dependencies:
      - create-sync-service
  - id: create-hook-tests
    content: Criar testes para use-network-status e use-sync-manager
    status: completed
    dependencies:
      - create-network-hook
      - create-sync-manager
  - id: create-location-tests
    content: Criar testes para funcionalidade offline do location-service
    status: completed
    dependencies:
      - update-location-service
---

# Sistema de Sincronizacao Offline

## Arquitetura Geral

```mermaid
flowchart TD
    subgraph app [Aplicativo]
        NoteDetail[Tela Note Detail]
        LocationHook[useLocationTracking]
        SyncManager[SyncManager Hook]
        NetworkStatus[useNetworkStatus]
    end
    
    subgraph services [Servicos]
        SyncService[sync-service.ts]
        OfflineStorage[Offline Storage]
        LocationService[location-service.ts]
    end
    
    subgraph storage [AsyncStorage]
        PendingNotes[Notas Pendentes]
        PendingLocations[Localizacoes Pendentes]
        SyncedIds[IDs Sincronizados]
    end
    
    subgraph backend [Backend]
        API[API REST]
    end
    
    NoteDetail -->|"finaliza nota"| SyncService
    LocationHook -->|"envia localizacao"| SyncService
    SyncService -->|"online"| API
    SyncService -->|"offline"| OfflineStorage
    OfflineStorage --> PendingNotes
    OfflineStorage --> PendingLocations
    NetworkStatus -->|"fica online"| SyncManager
    SyncManager -->|"processa fila"| SyncService
    SyncService -->|"marca sincronizado"| SyncedIds
```

## Componentes a Implementar

### 1. Servico de Sincronizacao - `services/sync-service.ts`

Novo servico responsavel por:

- Gerenciar fila de notas finalizadas pendentes (com payload + attachments)
- Gerenciar buffer de localizacoes pendentes
- Controlar IDs ja sincronizados para evitar duplicatas
- Processar fila quando online

Estruturas de dados:

```typescript
interface PendingSyncItem {
  id: string;              // UUID unico do item
  type: 'finalize_order' | 'not_inspected' | 'location' | 'material_order';
  payload: any;            // Dados a sincronizar
  attachments?: string[];  // URIs de arquivos locais
  createdAt: string;
  retryCount: number;
}
```

### 2. Hook de Status de Rede - `hooks/use-network-status.ts`

Novo hook usando `@react-native-community/netinfo` para:

- Monitorar status de conectividade em tempo real
- Expor `isOnline` e `isConnected`
- Trigger de sincronizacao automatica quando rede volta

### 3. Hook de Sync Manager - `hooks/use-sync-manager.ts`

Novo hook que:

- Usa `useNetworkStatus` para detectar quando fica online
- Processa automaticamente a fila de pendentes
- Mostra status de sincronizacao (pendingCount)
- Retry com backoff exponencial

### 4. Modificacoes no Location Service

Modificar [`services/location-service.ts`](services/location-service.ts) e [`tasks/location-task.ts`](tasks/location-task.ts):

- Adicionar logica de fallback para salvar localizacoes localmente quando offline
- Integrar com sync-service para buffer de localizacoes
- Enviar localizacoes em lote quando sincronizar

### 5. Modificacoes na Tela Note Detail

Modificar [`app/(tabs)/note-detail/[id].tsx`](app/(tabs)/note-detail/[id].tsx):

- No `handleSave`, se offline, salvar na fila de pendentes em vez de falhar
- Mostrar indicador visual de "pendente de sincronizacao"
- Copiar attachments para diretorio persistente antes de finalizar

### 6. Storage Keys Adicionais

Estender [`services/storage-service.ts`](services/storage-service.ts):

```typescript
PENDING_SYNC_QUEUE: "@aria:pending_sync_queue",
SYNCED_IDS: "@aria:synced_ids",
PENDING_LOCATIONS: "@aria:pending_locations"
```

## Testes Unitarios

Criar arquivos de teste seguindo o padrao existente em `__tests__/services/`:

### `__tests__/services/sync-service.test.ts`

- Teste de adicao de item na fila
- Teste de remocao apos sincronizacao
- Teste de controle de duplicatas via synced IDs
- Teste de persistencia da fila
- Teste de processamento em lote

### `__tests__/hooks/use-network-status.test.ts`

- Mock do NetInfo
- Teste de transicao online/offline
- Teste de callback de reconexao

### `__tests__/hooks/use-sync-manager.test.ts`

- Teste de trigger automatico quando online
- Teste de retry com backoff
- Teste de contagem de pendentes

### `__tests__/services/location-service-offline.test.ts`

- Teste de buffer de localizacoes offline
- Teste de envio em lote
- Teste de nao duplicar localizacoes

## Dependencias

Adicionar pacote para monitorar rede:

```bash
npx expo install @react-native-community/netinfo
```

## Fluxo de Sincronizacao

```mermaid
sequenceDiagram
    participant User
    participant App
    participant SyncService
    participant Storage
    participant Backend

    User->>App: Finaliza nota (offline)
    App->>SyncService: addToPendingQueue(payload)
    SyncService->>Storage: Salva na fila
    App->>User: Sucesso (pendente sync)
    
    Note over App: Rede volta
    
    App->>SyncService: processPendingQueue()
    SyncService->>Storage: Busca pendentes
    loop Para cada item
        SyncService->>Backend: Envia dados
        Backend-->>SyncService: OK
        SyncService->>Storage: Remove da fila
        SyncService->>Storage: Adiciona ID em synced_ids
    end
    SyncService-->>App: Sincronizacao completa
```

## Consideracoes Importantes

1. **Attachments**: Copiar para `FileSystem.documentDirectory` antes de salvar na fila, pois URIs temporarias podem expirar
2. **Idempotencia**: Backend deve aceitar re-envios sem criar duplicatas (usar ID da ordem)
3. **Ordem de sincronizacao**: Manter ordem cronologica para consistencia
4. **Limpeza**: Remover arquivos de attachments apos sincronizacao bem-sucedida
5. **Limite de retry**: Maximo de 5 tentativas com backoff exponencial