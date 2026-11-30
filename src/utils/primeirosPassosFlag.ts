import { File, Paths } from "expo-file-system";

/**
 * Marca se o usuário dispensou o cartão "Primeiros passos" da Início.
 * Arquivo-flag vazio, mesmo esquema de onboardingFlag.ts (sem
 * dependência a mais e sem coluna no banco). Só a DISPENSA fica aqui —
 * o progresso das tarefas vem sempre dos próprios dados.
 */
const ARQUIVO_FLAG = "primeiros-passos.dispensado";

function arquivo(): File {
  return new File(Paths.document, ARQUIVO_FLAG);
}

export function primeirosPassosDispensado(): boolean {
  try {
    return arquivo().exists;
  } catch {
    return false;
  }
}

export function dispensarPrimeirosPassos(): void {
  try {
    const f = arquivo();
    if (!f.exists) {
      f.create();
      f.write("");
    }
  } catch (e) {
    console.warn("[primeirosPassosFlag] não foi possível gravar a flag:", e);
  }
}
