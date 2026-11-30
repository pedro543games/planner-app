/**
 * Ajudantes de contraste para cores que vêm de dados (cor do banco, da
 * categoria), e não do tema. Ex.: o amarelo do Banco do Brasil
 * (#FDFC30) some como texto sobre fundo branco e deixa ilegível um texto
 * branco por cima dele.
 */

/** Luminância relativa (WCAG) de um hex "#RRGGBB" — 0 (preto) a 1 (branco). */
export function luminancia(hex: string): number {
  const limpo = hex.replace("#", "").slice(0, 6);
  if (limpo.length !== 6) return 0;
  const canais = [0, 2, 4].map((i) => {
    const c = parseInt(limpo.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * canais[0] + 0.7152 * canais[1] + 0.0722 * canais[2];
}

/** Cor de texto legível SOBRE um fundo da cor dada (branco ou quase preto). */
export function corTextoSobre(corFundo: string): string {
  return luminancia(corFundo) > 0.5 ? "#151A21" : "#FFFFFF";
}

/**
 * A própria cor, usada como TEXTO/ÍCONE sobre o fundo do tema. No tema
 * claro, cores muito claras (amarelo do BB) são escurecidas para continuar
 * legíveis; no escuro ficam como estão.
 */
export function corLegivelNoTema(cor: string, temaClaro: boolean): string {
  if (!temaClaro || luminancia(cor) <= 0.6) return cor;
  const limpo = cor.replace("#", "").slice(0, 6);
  // Mistura com preto (~45%) — mantém o tom, ganha contraste.
  const escuro = [0, 2, 4]
    .map((i) => Math.round(parseInt(limpo.slice(i, i + 2), 16) * 0.55).toString(16).padStart(2, "0"))
    .join("");
  return `#${escuro}`;
}
