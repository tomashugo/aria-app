# Guia de Segurança - Google Maps API Key

## ⚠️ Importante

A API key do Google Maps **sempre estará visível** no código do cliente. Isso é normal e esperado para o Google Maps JavaScript API, que precisa rodar no navegador/app. **A segurança real vem das restrições configuradas no Google Cloud Console**, não de esconder a chave.

## Por que proteger?

Sem restrições adequadas, qualquer pessoa que veja sua API key pode:
- Usar sua quota diária
- Gerar custos não autorizados na sua conta Google Cloud
- Fazer requisições excessivas que podem causar bloqueios temporários

## Estratégia de Proteção

Este guia mostra como configurar **restrições de aplicativo Android** no Google Cloud Console, que é a forma mais segura de proteger sua API key para apps Android.

## Passo 1: Acessar o Google Cloud Console

1. Acesse [Google Cloud Console](https://console.cloud.google.com/)
2. Selecione o projeto que contém sua API key do Google Maps
3. Navegue até **APIs & Services** > **Credentials**

## Passo 2: Localizar ou Criar a API Key

### Se você já tem uma API key:

1. Na lista de credenciais, encontre sua API key do Google Maps
2. Clique no nome da API key para editá-la

### Se você precisa criar uma nova API key:

1. Clique em **+ CREATE CREDENTIALS** no topo da página
2. Selecione **API key**
3. Uma nova API key será criada automaticamente
4. Clique no nome da API key para configurá-la

## Passo 3: Configurar Restrições de Aplicativo Android

Esta é a etapa mais importante para proteger sua API key.

1. Na página de edição da API key, encontre a seção **Application restrictions**
2. Selecione **Android apps**
3. Clique em **+ ADD AN ITEM**
4. No campo **Package name**, insira o package name do seu app:
   ```
   com.aria.app
   ```
5. No campo **SHA-1 certificate fingerprint**, você precisará adicionar o fingerprint SHA-1 do seu certificado de assinatura

### Como obter o SHA-1 fingerprint:

#### Para desenvolvimento (debug keystore):

```bash
# No macOS/Linux
keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android

# No Windows
keytool -list -v -keystore %USERPROFILE%\.android\debug.keystore -alias androiddebugkey -storepass android -keypass android
```

Procure pela linha que contém `SHA1:` e copie o valor (sem os dois pontos).

#### Para produção (release keystore):

Se você já tem um keystore de produção:

```bash
keytool -list -v -keystore seu-keystore.jks -alias seu-alias
```

**Nota:** Para apps Expo, você pode precisar gerar um build de produção primeiro para obter o SHA-1 correto. O Expo fornece instruções específicas para isso.

6. Adicione o SHA-1 fingerprint no campo correspondente
7. Se você tiver múltiplos ambientes (debug e release), adicione ambos como itens separados

## Passo 4: Limitar APIs Permitidas

Esta etapa garante que a API key só possa ser usada com as APIs que você realmente precisa.

1. Na mesma página de edição da API key, encontre a seção **API restrictions**
2. Selecione **Restrict key**
3. Na lista de APIs, selecione apenas:
   - ✅ **Maps JavaScript API** (obrigatório)
   - ✅ **Places API** (se você estiver usando autocomplete de endereços)
   - ✅ **Geocoding API** (se você estiver convertendo endereços em coordenadas)
4. Clique em **SAVE**

**Importante:** Não selecione APIs que você não está usando. Isso reduz a superfície de ataque.

## Passo 5: Configurar Quotas e Limites

Para prevenir abuso mesmo que alguém consiga usar sua API key:

1. No Google Cloud Console, vá para **APIs & Services** > **Dashboard**
2. Selecione **Maps JavaScript API**
3. Clique em **QUOTAS**
4. Configure limites apropriados:
   - **Requests per day**: Defina um limite razoável baseado no uso esperado
   - **Requests per minute per user**: Limite para prevenir abuso de um único usuário

**Recomendações:**
- Para desenvolvimento: 1.000-10.000 requisições/dia
- Para produção: Calcule baseado no número de usuários ativos × requisições por sessão × sessões por dia

## Passo 6: Monitorar Uso e Detectar Abusos

Configure alertas para detectar uso anormal:

1. No Google Cloud Console, vá para **APIs & Services** > **Dashboard**
2. Selecione **Maps JavaScript API**
3. Clique em **METRICS**
4. Configure alertas para:
   - Picos súbitos de uso
   - Uso próximo ao limite de quota
   - Requisições falhando (pode indicar tentativas de uso não autorizado)

### Verificar logs de uso:

1. Vá para **APIs & Services** > **Dashboard**
2. Selecione **Maps JavaScript API**
3. Clique em **METRICS** para ver gráficos de uso
4. Verifique padrões anormais que possam indicar abuso

## Passo 7: Atualizar Variável de Ambiente

Após configurar as restrições, atualize sua variável de ambiente `.env`:

```bash
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=sua_api_key_aqui
```

**Importante:** Se você criou uma nova API key, certifique-se de atualizar o valor no arquivo `.env`.

## Boas Práticas Adicionais

### 1. Chaves Separadas para Dev e Produção

Considere criar duas API keys separadas:
- Uma para desenvolvimento com restrições mais flexíveis
- Uma para produção com restrições estritas

Isso permite:
- Testar em diferentes ambientes sem afetar a produção
- Revogar a chave de desenvolvimento sem impactar usuários em produção

### 2. Rotação de Chaves

Periodicamente (a cada 6-12 meses), considere:
- Criar uma nova API key
- Configurar as mesmas restrições
- Atualizar o app com a nova chave
- Revogar a chave antiga após confirmar que todos os usuários atualizaram

### 3. Revisar Restrições Regularmente

A cada trimestre, revise:
- Se as restrições ainda estão adequadas
- Se há novas APIs sendo usadas que precisam ser adicionadas
- Se há APIs não utilizadas que podem ser removidas

### 4. Documentar Configurações

Mantenha um registro das configurações:
- Package name usado
- SHA-1 fingerprints (debug e release)
- APIs habilitadas
- Quotas configuradas

## Verificação de Segurança

Após configurar tudo, teste se as restrições estão funcionando:

1. **Teste no app:** O mapa deve carregar normalmente
2. **Teste de uso não autorizado:** Tente usar a API key em outro app ou script - deve falhar
3. **Verifique logs:** No Google Cloud Console, verifique se apenas requisições do seu app estão sendo aceitas

## Troubleshooting

### O mapa não carrega após configurar restrições

**Possíveis causas:**
- SHA-1 fingerprint incorreto ou não adicionado
- Package name incorreto
- API não habilitada na lista de restrições

**Solução:**
1. Verifique o package name no `app.config.js` (deve ser `com.aria.app`)
2. Confirme que o SHA-1 correto está adicionado
3. Verifique se todas as APIs necessárias estão na lista de APIs permitidas

### Erro "This API key is not authorized"

**Causa:** A API não está habilitada no projeto ou não está na lista de APIs permitidas.

**Solução:**
1. Vá para **APIs & Services** > **Library**
2. Procure por "Maps JavaScript API" e certifique-se de que está **ENABLED**
3. Na página da API key, verifique se "Maps JavaScript API" está na lista de APIs permitidas

### Quota excedida

**Causa:** Limite diário ou por minuto foi atingido.

**Solução:**
1. Verifique se há uso não autorizado nos logs
2. Ajuste as quotas se o uso legítimo exceder os limites
3. Considere implementar cache para reduzir requisições

## Recursos Adicionais

- [Documentação oficial do Google Maps Platform](https://developers.google.com/maps/documentation)
- [Guia de segurança de API keys](https://developers.google.com/maps/api-security-best-practices)
- [Como restringir API keys](https://cloud.google.com/docs/authentication/api-keys#restricting_apis)

## Conclusão

Com essas configurações, sua API key estará protegida mesmo que seja visível no código. As restrições garantem que:

✅ Apenas seu app Android pode usar a API key
✅ Apenas as APIs necessárias estão habilitadas
✅ Quotas previnem abuso massivo
✅ Monitoramento permite detectar problemas rapidamente

**Lembre-se:** A segurança é um processo contínuo. Revise e atualize essas configurações regularmente.



