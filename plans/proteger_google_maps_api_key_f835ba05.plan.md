---
name: Proteger Google Maps API Key
overview: Implementar proteções de segurança para a API key do Google Maps através de restrições no Google Cloud Console e documentação de boas práticas, já que a chave precisa estar no cliente para o Maps JavaScript API funcionar.
todos:
  - id: check-package-name
    content: Verificar e configurar package name Android no app.config.js se necessário
    status: completed
  - id: create-security-docs
    content: Criar guia completo de segurança (docs/GOOGLE_MAPS_SECURITY.md) com instruções passo-a-passo para configurar restrições no Google Cloud Console
    status: completed
  - id: update-readme
    content: Atualizar README.md com seção de segurança referenciando o guia detalhado
    status: completed
    dependencies:
      - create-security-docs
---

# Proteger Google Maps API Key

## Contexto

A API key do Google Maps está exposta no cliente através da variável `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`. Como o Google Maps JavaScript API precisa rodar no cliente, a chave sempre estará visível no código. A proteção real vem das **restrições configuradas no Google Cloud Console**.

## Estratégia de Proteção

### 1. Restrições de Aplicativo Android (Principal)

No Google Cloud Console, configurar restrições de aplicativo que limitam o uso da API key apenas ao package name do app Android. Isso impede que a chave seja usada em outros apps.

### 2. Limitações de API

Restringir quais APIs do Google podem ser usadas com essa chave (apenas Maps JavaScript API e Places API se necessário).

### 3. Quotas e Limites

Configurar quotas diárias e limites de requisições para prevenir abuso.

### 4. Chaves Separadas (Opcional)

Considerar criar chaves separadas para desenvolvimento e produção.

## Implementação

### Arquivos a Modificar/Criar

1. **[app.config.js](app.config.js)** - Adicionar package name Android explícito (se ainda não estiver configurado)
2. **[docs/GOOGLE_MAPS_SECURITY.md](docs/GOOGLE_MAPS_SECURITY.md)** - Criar guia completo de configuração de segurança
3. **[README.md](README.md)** - Adicionar seção de segurança referenciando o guia

### Passos Detalhados

1. **Verificar/Configurar Package Name Android**

- Verificar se há package name configurado em `app.config.js`
- Se não houver, adicionar `android.package` baseado no slug ou configurar explicitamente

2. **Criar Documentação de Segurança**

- Guia passo-a-passo para configurar restrições no Google Cloud Console
- Instruções para:
- Criar/editar API key
- Configurar restrições de aplicativo Android (package name)
- Limitar APIs permitidas
- Configurar quotas
- Monitorar uso e detectar abusos
- Boas práticas e recomendações

3. **Atualizar README**

- Adicionar seção de segurança
- Referenciar o guia detalhado
- Alertar sobre a importância das restrições

## Notas Importantes

- A API key **sempre estará visível** no código do cliente - isso é normal e esperado para o Maps JavaScript API
- A segurança real vem das **restrições no Google Cloud Console**, não de esconder a chave
- Restrições de aplicativo Android são muito mais seguras que restrições de referer HTTP
- Monitorar regularmente o uso da API no Google Cloud Console para detectar abusos

## Resultado Esperado

Após implementar as restrições no Google Cloud Console seguindo o guia:

- A API key só funcionará quando usada pelo app Android com o package name correto
- Outros apps ou scripts não conseguirão usar a chave mesmo que a vejam no código
- Quotas e limites previnem abuso massivo
- Monitoramento permite detectar tentativas de uso não autorizado