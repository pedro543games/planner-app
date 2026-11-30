const { getDefaultConfig } = require("expo/metro-config");
const { withNativewind } = require("nativewind/metro");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

const configFinal = withNativewind(config);

// O react-native-css (usado pelo nativewind) troca todo `import ... from
// "react-native"` por um shim próprio (react-native-css/components), que
// reexporta a API do RN por uma lista fixa de nomes. Na 3.1.0-rc.1 essa
// lista não tem `AssetRegistry`, que o expo-asset lê de "react-native" para
// resolver fontes e imagens — com o shim, `AssetRegistry` vira `undefined`
// e o app quebra ao carregar um asset. Para o expo-asset (que não recebe
// className), resolvemos "react-native" direto pelo resolvedor padrão do
// Metro. Pode remover quando o react-native-css passar a exportar
// `AssetRegistry` no shim.
const resolverNativewind = configFinal.resolver.resolveRequest;
const PACOTES_SEM_SHIM = /[\\/]node_modules[\\/]expo-asset[\\/]/;

configFinal.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === "react-native" && PACOTES_SEM_SHIM.test(context.originModulePath)) {
    return context.resolveRequest(context, moduleName, platform);
  }
  return resolverNativewind(context, moduleName, platform);
};

module.exports = configFinal;
