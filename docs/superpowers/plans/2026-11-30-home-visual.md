# Home — visual e animações Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aplicar à tela inicial o design aprovado (mesma ordem, saldo com contagem, transações sem filtros, filtros dentro da Análise gráfica, legenda top-5 com "Ver mais", gráficos e cartões animados).

**Architecture:** Helpers de animação reutilizáveis em `src/components/common/animacoes.tsx`; cada cartão da Home usa esses helpers. Animações com `Animated` do RN (native driver em opacity/transform; SVG e larguras sem native driver, curtas).

**Tech Stack:** Expo SDK 58, RN 0.88, NativeWind 5 rc, `Animated`, react-native-svg 15.16.

**Spec:** `docs/superpowers/specs/2026-11-30-home-visual-design.md`

## Global Constraints

- Sem test runner: verificação = `npx tsc --noEmit` (exit 0), `npx eslint src` (0 errors), bundle Android compila, conferência no Expo Go pelo Pedro.
- Cartão de saldo **mantém a cor de hoje** (`card-background` + `lines-divisions`).
- Ordem dos blocos inalterada: cabeçalho → saldo → atalho relatório → últimas transações → análise gráfica.
- Cores via `useThemeColors()`/classes do tema (claro e escuro).
- Comentários em pt-BR; sem dependências novas; sem commit (árvore com trabalho do Pedro).
- Animações de entrada só na montagem (a Home fica montada entre abas — ver `ABAS_PERSISTENTES`).

## Review Focus

- Saldo oculto (olho fechado): mostra máscara, nunca conta números visíveis.
- Nenhuma transação / nenhuma despesa no período: estados vazios continuam aparecendo, sem animação travada.
- Mais de 5 categorias: "Ver mais (+N)" expande; trocar período recolhe de volta para 5.
- Tema claro: nenhum texto/ícone fica invisível (cores só do tema).
- Home pré-carregada escondida: a entrada não deve "já ter acontecido" de forma estranha — aceitável que rode escondida; não pode ficar presa em opacity 0.

---

### Task 1: Helpers de animação

**Files:** Create `src/components/common/animacoes.tsx`

**Produces:**
- `EntradaAnimada({ atraso?: number; deslocamento?: number; children }): JSX` — ao montar: opacity 0→1 e translateY `deslocamento` (padrão 14)→0, `Animated.timing` 450ms `Easing.out(Easing.cubic)`, `delay = atraso` (ms, padrão 0), native driver.
- `ValorAnimado({ valor: number; formatar: (v: number) => string; mascarado?: boolean; duracao?: number; style?; className? }): JSX` — `<Text>` que conta do último valor exibido até `valor` (primeira vez a partir de 0) em `duracao` (padrão 900ms, ease-out cúbica) via `requestAnimationFrame`; com `mascarado` renderiza `formatar` mascarado pelo chamador (recebe string pronta? não: quando `mascarado`, não anima e mostra `"R$ ••••••"`).
- `useProgressoEntrada(chave: unknown, duracao = 700, atraso = 0): Animated.Value` — valor 0→1 (sem native driver) reiniciado sempre que `chave` muda; usado por gráficos SVG.
- Carregamento sob demanda (no mesmo arquivo):
  - `RolagemVisivelProvider({ children })` + hook interno: guarda `scrollY` e altura da janela (`useWindowDimensions().height`) num contexto; expõe `onScroll` (throttle 16) e `onLayout` para a ScrollView da tela.
  - `useRolagemVisivel(): { onScroll, onLayout }` — para a tela ligar na sua ScrollView.
  - `SecaoSobDemanda({ alturaEstimada: number; margem?: number; children })` — mede o próprio `y` (onLayout, relativo ao conteúdo da ScrollView); monta `children` quando `scrollY + alturaJanela + margem >= y` (margem padrão = altura da janela). Antes disso renderiza `View` com `height: alturaEstimada`. Uma vez montado, nunca desmonta. Fora de um provider, monta direto (seguro para reuso).

- [ ] Step 1: implementar o arquivo.
- [ ] Step 2: `npx tsc --noEmit` → exit 0.

### Task 2: Cartão de saldo + sparkline

**Files:** Modify `src/components/HomeComp/Resumo.tsx`, `src/components/HomeComp/Sparkline.tsx`

**Consumes:** `ValorAnimado`, `useProgressoEntrada` (Task 1).

- Saldo: `ValorAnimado` com `FormatToCurrency`, `mascarado={!visible}`; enquanto `carregando`, mantém `"···"`.
- Variação: pílula `rounded-full px-2 py-0.5`, fundo `sucess-color`/`error-color` com alpha `26`, ícone Ionicons `trending-up`/`trending-down` 13px, texto `+12% vs mês anterior`.
- Olho: ícone 15px dentro de área 26×26 arredondada (fundo `input-background`).
- Remover botão "importar extrato" (e `handleImportarExtrato` se ficar sem uso).
- Sparkline: `Path` animado (`Animated.createAnimatedComponent(Path)`), `strokeDasharray = comprimento`, `strokeDashoffset` de comprimento→0 via `useProgressoEntrada(data.length ? data[data.length-1] : 0, 1100, 300)`; comprimento = soma dos segmentos calculada junto com `buildPath`. Ponto final aparece (opacity) no fim.

- [ ] Step 1: implementar. - [ ] Step 2: tsc exit 0.

### Task 3: Atalho do relatório enxuto

**Files:** Modify `src/components/HomeComp/AtalhoRelatorio.tsx`
- `py-2.5`, subtítulo `"Entradas, saídas e onde gastou mais"`, ícone 32×32 `rounded-[10px]`.
- [ ] Step 1: implementar. - [ ] Step 2: tsc exit 0.

### Task 4: Últimas transações sem filtros

**Files:** Modify `src/components/HomeComp/UltimasTransacoes.tsx`
**Consumes:** `EntradaAnimada`.
- Remover `useFiltrosTransacao`, busca, `SeletorBancoMultiplo`/`DropdownPeriodo`/`SeletorCategoriaMultiplo`, `SeletorPeriodoPersonalizado` e estados ligados. Query: `listarTransacoesFiltradas({}, 5)` com deps `[versaoDados]`.
- Ícone da linha: fundo `${cor}22` e ícone na `cor` da categoria (`obterCategoriaPorId(item.categoriaId)?.cor`, fallback `#8A94A3`), 30×30 `rounded-[9px]`.
- Cada linha dentro de `EntradaAnimada` com `atraso = 80 * index`, `deslocamento` horizontal não necessário (usar padrão).
- Mantém long-press → modal de edição, "Ver todas", estado vazio (texto sem menção a filtros).
- [ ] Step 1: implementar. - [ ] Step 2: tsc exit 0; eslint sem imports não usados.

### Task 5: Análise gráfica com filtros, legenda top-5 e gráficos animados

**Files:** Modify `src/components/HomeComp/AnaliseGrafica.tsx`, `src/components/HomeComp/EvolucaoMensal.tsx`, `src/pages/home.tsx`
**Consumes:** `useProgressoEntrada`, `EntradaAnimada`.

- Props novas de `AnaliseGrafica`: além de `filtrosParaQuery`, recebe `barraFiltros: ReactNode` (a `BarraFiltros` montada pela Home), `periodoAtivo: PeriodoPreset` e `onDefinirPeriodoPreset(preset)`.
- Topo do cartão: chips `Este mês`(`esteMes`) / `7 dias`(`7dias`) / `Tudo`(`tudo`) — chip ativo com fundo `active-icon` alpha `2E` e borda `active-icon`; botão "Filtros" (ícone `options-outline`) que alterna mostrar `barraFiltros` abaixo dos chips.
- Pizza: cada fatia `AnimatedCircle`, `strokeDasharray` interpolado de `"0 C"` até `"len C-len"` com `useProgressoEntrada(filtrosParaQuery-chave + fatias.length, 900)`.
- Legenda: constante `LIMITE_LEGENDA = 5`; estado `legendaExpandida` (reset para false quando `filtrosParaQuery` muda); linhas com barrinha de proporção (largura `percentual%` animada pelo mesmo progresso); botão `"Ver mais (+N)"` / `"Ver menos"` em `active-icon`, 12px.
- `EvolucaoMensal`: barras crescem (altura e y animados por `useProgressoEntrada(data, 700)`, atraso por índice 70ms via interpolação escalonada); a última barra (mês atual) em `active-icon`, demais `strong-border` → remover gradiente.
- `home.tsx`: remover `<BarraFiltros>` solta; passá-la como `barraFiltros` para `AnaliseGrafica`; envolver cabeçalho e cada cartão em `EntradaAnimada` com atrasos 0, 90, 180, 270, 360.
- `home.tsx`: envolver a tela em `RolagemVisivelProvider`, ligar `onScroll`/`onLayout` na ScrollView (`scrollEventThrottle={16}`); `UltimasTransacoes` em `SecaoSobDemanda alturaEstimada={330}` e `AnaliseGrafica` em `SecaoSobDemanda alturaEstimada={560}`. Cartões que montam depois usam atraso 0 na `EntradaAnimada` (animam ao aparecer).
- [ ] Step 1: implementar. - [ ] Step 2: tsc exit 0, eslint 0 errors. - [ ] Step 3: bundle Android HTTP 200.
- [ ] Step 4: Pedro confere no Expo Go: entrada em sequência, contagem do saldo, olho, transações sem filtros, chips de período, "Filtros", pizza/legenda/barras animadas, "Ver mais" com >5 categorias, tema claro.
