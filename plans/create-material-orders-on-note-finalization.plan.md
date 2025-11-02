# Criar MaterialOrders Após Finalizar Nota

## Data de Implementação
2025-01-XX

## Resumo
Implementação da criação de MaterialOrders no backend quando uma nota de serviço é finalizada. Os MaterialOrders são criados localmente pelo usuário durante a edição da nota e são persistidos no backend após a finalização bem-sucedida da ordem.

## Mudanças Implementadas

### 1. `services/bdi-service.ts`
- **Nova Interface**: `CreateMaterialOrderPayload`
  - Campos: `quantity`, `materialId`, `warehouseId`, `orderId`
  
- **Nova Função**: `createMaterialOrder(accessToken, payload)`
  - Endpoint: POST `/app/create-material-order`
  - Cria um MaterialOrder no backend
  - Retorna o MaterialOrderModel criado

### 2. `app/(tabs)/note-detail/[id].tsx`
- **Import adicionado**: `CreateMaterialOrderPayload`
- **Modificação em `handleSave`**:
  - Após finalizar a ordem com sucesso, verifica se existem MaterialOrders
  - Para cada MaterialOrder local, chama `createMaterialOrder` no backend
  - Usa `Promise.allSettled` para não bloquear se alguma criação falhar
  - Erros individuais são logados sem impedir a finalização da nota

## Fluxo de Funcionamento

1. Usuário adiciona materiais durante a edição da nota (MaterialOrders locais)
2. Usuário finaliza a nota → `finalizeOrder` é chamado
3. Se a finalização for bem-sucedida:
   - Para cada MaterialOrder local, chama `/app/create-material-order`
   - MaterialOrders são criados no backend
   - Erros individuais não bloqueiam a finalização

## Considerações Técnicas

- MaterialOrders locais têm IDs temporários que não são enviados ao backend
- Backend cria MaterialOrders com IDs reais
- Apenas campos essenciais são enviados: `quantity`, `materialId`, `warehouseId`, `orderId`
- Uso de `Promise.allSettled` permite que falhas individuais não impeçam outras criações

