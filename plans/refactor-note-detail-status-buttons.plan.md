<!-- f182f8ba-f98d-472a-8da9-03e6a0f226e0 607ecb9c-86ec-4e0a-aeb0-4fe83e4e5096 -->
# Refatorar botões de status e ícone de salvar

## Mudanças realizadas

1. **Remover botão "Finalizar" do bloco de status** (`app/(tabs)/note-detail/[id].tsx`)
   - Removido o TouchableOpacity do botão "Finalizar" (linhas 1387-1405)
   - Ajustado layout: removido o flex-row que continha "Iniciar" e "Finalizar", deixando apenas "Iniciar" como botão único
   - Mantido o separador "OU" e o botão "Não Inspecionado" abaixo

2. **Alterar ícone do botão de salvar no header**
   - Trocado ícone de `checkmark` para `save` (diskete) no botão azul do header (linha 1196)
   - Mantida a função `handleSave` que já faz a finalização completa da nota

3. **Incorporar lógica do botão "Finalizar" no handleSave**
   - A função `handleSave` agora incorpora a lógica que o botão "Finalizar" tinha:
     - Para e limpa o cronômetro antes de salvar (setIsTimerRunning(false), setStartTime(null))
     - Remove timer do AsyncStorage
     - Atualiza status para "completed" antes de finalizar

## Detalhes técnicos

- A função `handleStatusChange("completed")` que o botão "Finalizar" chamava fazia:
  - Validação do campo "O que foi realizado"
  - Parar e limpar o cronômetro (setIsTimerRunning(false), setStartTime(null))
  - Remover timer do AsyncStorage
  - Atualizar status local para "completed"

- A função `handleSave` agora realiza toda essa lógica antes de salvar na API:
  - Valida campo obrigatório
  - Para e limpa o cronômetro
  - Atualiza status para "completed"
  - Salva na API com anexos, assinatura e materiais

- O ícone `save` do Ionicons representa um diskete/floppy disk
- O layout ficou com dois botões verticais separados por "OU": "Iniciar" em cima e "Não Inspecionado" embaixo

