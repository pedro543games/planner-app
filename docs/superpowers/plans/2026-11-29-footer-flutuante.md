# Footer flutuante Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o footer de barra cheia por uma barra flutuante minimalista (só ícones, ponto deslizante, pulinho no ícone) com o botão + que, ao abrir o menu, passa um pouco das bordas da barra, gira 45° e fica vermelho.

**Architecture:** Reescrever `src/components/Footer.tsx` mantendo a mesma interface (`FooterProps`), animando com `Animated` (native driver). Ajustar a âncora do `MenuAcaoRapida` para a nova altura. Sem mudanças em `src/app/index.tsx`.

**Tech Stack:** Expo SDK 58, React Native 0.88, NativeWind 5 rc, `Animated` do RN, `@expo/vector-icons` (Ionicons).

**Spec:** `docs/superpowers/specs/2026-11-29-footer-flutuante-design.md`

## Global Constraints

- O projeto não tem test runner: verificação = `npx tsc --noEmit` (0 erros), `npx eslint src` (0 erros) e conferência no Expo Go.
- Cores só via tema: `useThemeColors()` / classes (`card-background`, `lines-divisions`, `active-icon`, `desactived-text`, `error-color`); funciona nos temas claro e escuro.
- Comentários em pt-BR, no estilo explicativo já usado no arquivo.
- Não fazer commit: a árvore tem trabalho do Pedro não commitado; ele decide quando commitar.
- Interface `FooterProps` e o export `ScreenName` permanecem iguais (index.tsx não muda).

## Review Focus

- Aparelho com navegação por gestos vs. botões (insets.bottom 0 ou ~48): barra deve ficar acima da área do sistema, com margem.
- Tela estreita (< 375px): ícones e + não podem se sobrepor.
- Tocar a aba já ativa: não deve reanimar de forma estranha (ponto parado, pulinho opcional).
- Abrir/fechar o menu rápido várias vezes seguidas: + volta exatamente ao estado roxo, sem ficar preso no meio.
- Telas com `paddingBottom: 100`: último item da lista visível acima da barra.

---

### Task 1: Footer flutuante

**Files:**
- Modify: `src/components/Footer.tsx` (reescrita do JSX/estilos; mantém `tabs`, `ScreenName`, `FooterProps`)
- Modify: `src/components/common/MenuAcaoRapida.tsx:27` (`ALTURA_FOOTER_BASE`)

**Interfaces:**
- Consumes: `FooterProps { activeScreen, onChangeScreen, onPressAdicionar, menuAcaoAberto? }` (inalterada).
- Produces: nada novo.

**Valores fixados:**
- Barra: altura `56`, margem lateral `16`, `bottom = insets.bottom > 0 ? insets.bottom + 8 : 16`, `borderRadius 20`, borda 1px `lines-divisions`, fundo `card-background`, `elevation 8`.
- Ícones: Ionicons outline-ish atuais, tamanho `22` (`20` se width < 375); cor ativa `active-icon`, inativa `desactived-text`.
- Ponto: `5x5`, raio 3, `active-icon`, `bottom 7`; `translateX` animado com `Animated.spring` (`useNativeDriver: true`) para o centro da aba ativa, usando as larguras medidas por `onLayout` de cada aba.
- Pulinho: ao ativar, `translateY` do ícone 0 → -6 → -3 (spring), inativos voltam a 0.
- Botão +: wrapper fixo `52` de largura; quadrado `40x40`, raio `14`, fundo `active-icon`, ícone `add` branco `24`, contorno 3px cor `card-background`. Com `menuAcaoAberto`: `scale` 40→62 (`1.55`), `rotate 45deg`, camada vermelha (`error-color`) com opacity 0→1 sobreposta; spring, native driver. 62 > 56 → passa ~3px em cima e embaixo.
- Telas sem tab (`activeScreen` fora das 4 abas): ponto escondido (opacity 0).

- [ ] **Step 1:** Reescrever `Footer.tsx` com os valores acima; mesma lista `tabs` (filtrar `Add` como hoje).
- [ ] **Step 2:** Em `MenuAcaoRapida.tsx`, `ALTURA_FOOTER_BASE = 56 + 16` (altura + margem inferior quando sem inset) e conferir que o cálculo `ALTURA_FOOTER_BASE + insets.bottom` ainda posiciona o menu acima da barra (ajustar para `56 + 8 + insets.bottom` quando houver inset, espelhando o footer).
- [ ] **Step 3:** Rodar `npx tsc --noEmit` → esperado: sem saída, exit 0.
- [ ] **Step 4:** Rodar `npx eslint src` → esperado: `0 errors`.
- [ ] **Step 5:** Conferir no Expo Go (Pedro): trocar abas (ponto desliza, ícone pula), abrir/fechar + (cresce além da barra, gira, vermelho), tema claro e escuro, último item das listas visível.
