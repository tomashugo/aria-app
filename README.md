# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Configure environment variables

   Create a `.env` file in the root directory based on `.env.example`:

   ```bash
   cp .env.example .env
   ```

   Then edit `.env` and add your Google Maps API Key:

   ```
   EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=your_actual_api_key_here
   ```

   You can obtain a Google Maps API Key at: https://console.cloud.google.com/apis/credentials

   **⚠️ IMPORTANTE - Segurança da API Key:**
   
   A API key do Google Maps estará visível no código do cliente (isso é normal para o Maps JavaScript API). Para proteger sua API key de uso não autorizado, você **DEVE** configurar restrições no Google Cloud Console.
   
   Consulte o guia completo em: **[docs/GOOGLE_MAPS_SECURITY.md](docs/GOOGLE_MAPS_SECURITY.md)**
   
   As principais proteções incluem:
   - Restrições de aplicativo Android (package name e SHA-1)
   - Limitação de APIs permitidas
   - Configuração de quotas e limites
   - Monitoramento de uso

3. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Security

### Google Maps API Key Protection

A API key do Google Maps está exposta no cliente, o que é necessário para o funcionamento do Maps JavaScript API. Para proteger sua API key de uso não autorizado, configure as restrições adequadas no Google Cloud Console.

**📖 Consulte o guia completo:** [docs/GOOGLE_MAPS_SECURITY.md](docs/GOOGLE_MAPS_SECURITY.md)

O guia inclui instruções passo-a-passo para:
- Configurar restrições de aplicativo Android
- Limitar APIs permitidas
- Configurar quotas e limites
- Monitorar uso e detectar abusos
- Troubleshooting comum

**⚠️ Não pule esta etapa!** Sem as restrições adequadas, sua API key pode ser usada por terceiros, gerando custos não autorizados na sua conta Google Cloud.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
