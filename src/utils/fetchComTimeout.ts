/**
 * `fetch` com limite de tempo. O fetch do React Native não tem timeout
 * próprio: numa rede ruim (Wi-Fi sem internet, 3G fraco) a promessa
 * pode ficar pendente por minutos e o "Sincronizando..." nunca acaba.
 * Aqui a requisição é abortada depois de `timeoutMs` e a promessa
 * rejeita — quem chama já trata erro como "sem internet".
 */
export async function fetchComTimeout(url: string, timeoutMs = 10_000, init?: RequestInit): Promise<Response> {
  const controlador = new AbortController();
  const timer = setTimeout(() => controlador.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controlador.signal });
  } catch (e) {
    if (controlador.signal.aborted) {
      throw new Error(`Tempo esgotado (${Math.round(timeoutMs / 1000)}s) ao acessar ${new URL(url).host}`);
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
