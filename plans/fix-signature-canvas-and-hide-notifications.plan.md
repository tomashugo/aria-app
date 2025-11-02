# Fix Signature Canvas Layout and Temporarily Hide Notifications

## Data
2025-01-21

## Resumo
Corrigido o layout do canvas de assinatura para ocupar toda a área disponível e ocultados temporariamente os botões de notificações na página inicial e de perfil.

## Mudanças Realizadas

### 1. Correção do Layout do Canvas de Assinatura
**Arquivo:** `app/(tabs)/note-detail/[id].tsx`

**Problema:** O canvas de assinatura ocupava quase toda a tela, mas apenas a metade superior estava disponível para desenhar.

**Solução:**
- Removidos containers duplicados e margens desnecessárias
- Ajustado CSS interno do SignatureCanvas para garantir 100% de altura
- Adicionado posicionamento absoluto no container da assinatura
- Canvas agora ocupa toda a área disponível entre header e footer

**Linhas modificadas:** 1696-1741

### 2. Ocultação Temporária dos Botões de Notificações
**Arquivos:** 
- `app/(tabs)/index.tsx`
- `app/(tabs)/profile.tsx`

**Ação:** Comentados (não removidos) os botões de notificações para futura implementação da funcionalidade.

**Detalhes:**
- Página inicial: Comentado o botão de notificações no header (linhas 214-221)
- Página de perfil: Comentado o item "Notificações" no card de Configurações (linhas 144-155)

## Impacto
- Melhor UX na captura de assinaturas (área completa utilizável)
- Botões de notificações ocultos até que a funcionalidade seja implementada
- Código mantido comentado para fácil reativação futura

## Próximos Passos
- Implementar página de notificações completa
- Reativar botões de notificações após implementação

