# Footer flutuante — design (mudança pequena)

## Por quê
O Pedro acha o footer atual pesado e parado (visual, design e falta de animação).
É o primeiro passo para deixar o app todo mais bonito e animado.

## Objetivo
- Barra **flutuante**: solta das laterais e da borda de baixo, cantos arredondados
  (`card-background`, borda `lines-divisions`), acima do safe area.
- **Só ícones**, sem nomes das abas (Início, Transações, Planejamento, Perfil).
- Aba ativa: ícone roxo (`active-icon`) com um **pulinho** (sobe e assenta) e um
  **ponto roxo** embaixo que **desliza** de uma aba para a outra.
- Botão **+** no centro: quadrado roxo arredondado **dentro** da barra quando fechado.
  Ao abrir o menu de ações rápidas, cresce **só o suficiente para passar um pouco da
  borda de cima e da de baixo da barra** (ex.: barra 56px → botão ~62px), gira 45° e
  fica vermelho (`error-color`) — a mesma rotação simples de hoje. Contorno na cor da
  barra para "recortar" a borda.

## Fora do escopo
- Restante do app (animações de telas, cards etc.) — vem depois.
- Diferenças visuais pós-SDK 58 que o Pedro vai corrigir depois.

## Abordagens consideradas
- **A. Pílula flutuante com bolha deslizante** — mais chamativa; não escolhida.
- **B. Barra limpa com ponto deslizante** — **escolhida**, com a barra flutuando.
- **C. Aba que se expande com nome** — mais movimento, mais poluída; não escolhida.

## Decisões de implementação (calls do Claude)
- Continuar com a API `Animated` do RN (native driver: translateX/scale/rotate/opacity),
  como o resto do app; o Reanimated está instalado mas não é usado em nenhum lugar.
- O fundo do + troca de roxo para vermelho por cross-fade de duas camadas (cor não
  anima no native driver).
- `MenuAcaoRapida`: atualizar `ALTURA_FOOTER_BASE` para a nova altura + margem, para o
  menu continuar logo acima da barra.
- Telas já têm `paddingBottom: 100`; manter, conferir no aparelho que nada fica escondido.
- Tema claro: barra usa `card-background` (como hoje no claro).
