# Tela inicial — visual e animações (design)

## Por quê
Pedro quer o app mais bonito e animado; a Home é o próximo passo depois do footer.
Hoje todos os cartões têm o mesmo peso, há filtros duplicados (em "Últimas transações"
e na barra solta do gráfico) e nada se anima.

## Objetivo (mesma ordem de hoje)
Cabeçalho → Saldo → Atalho do relatório → Últimas transações → Análise gráfica.

1. **Saldo** — **mesma cor de cartão de hoje** (`card-background` + borda
   `lines-divisions`; Pedro recusou o fundo roxo). Mudanças:
   - valor conta de 0 até o saldo (~900ms, ease-out) ao aparecer e quando o saldo muda;
     com o saldo oculto mostra a máscara direto, sem contar;
   - variação do mês vira etiqueta (pílula) verde/vermelha com ícone de tendência;
   - sparkline se desenha (traço progressivo);
   - olho maior (~15px, área de toque ~26px);
   - botão "importar extrato" sai do cartão (já existe no menu do +).
2. **Atalho do relatório** — igual, só mais enxuto.
3. **Últimas transações** — **sem filtros e sem busca** (ficam na aba Transações);
   5 últimas, ícone com fundo na cor da categoria, linhas entram em sequência; "Ver todas".
4. **Análise gráfica** — a `BarraFiltros` solta some; vira dentro do cartão:
   atalhos de período (Este mês / 7 dias / Tudo) + botão "Filtros" que abre
   banco/categoria/período personalizado. Pizza se desenha, legenda ganha barrinhas de
   proporção, barras da evolução crescem, mês atual destacado em roxo.
   - **Legenda limitada (pedido do Pedro):** mostra só as **5 maiores** categorias. Com
     mais de 5, aparece "Ver mais (+N)" que expande a lista inteira ali mesmo (animado);
     expandida, o botão vira "Ver menos". A pizza continua mostrando todas as fatias.
     A lista volta a recolher quando o filtro/período muda.
5. **Carregar só o que está visível (pedido do Pedro)** — cartões abaixo da dobra
   (Últimas transações, Análise gráfica) só montam quando a rolagem chega perto deles
   (margem ~1 tela). Até lá ocupam um espaço reservado do tamanho aproximado (para a
   rolagem não pular). Não montado = sem queries e sem animação; ao aparecer, carrega e
   anima. Depois de montado, fica montado.
6. **Entrada da tela** — cartões aparecem em sequência (fade + sobe ~14px, ~90ms entre
   eles), só na primeira vez que a Home aparece (ela fica montada entre abas).

## Fora do escopo
Outras telas; mudar a ordem dos blocos; tema claro além de manter as cores via tema.

## Abordagens
- **Animated do RN (native driver)** — escolhida: mesmo padrão do footer, sem dependência nova.
- Reanimated — mais poder, mas nenhum código do app usa e o nativewind rc ainda é recente.
- Lottie — exagero para transições simples.

## Decisões do Claude
- Animações de entrada rodam uma vez por montagem; gráficos re-animam quando os dados mudam
  (filtro/período), de forma curta (~400ms).
- Pizza/sparkline animados via `Animated.createAnimatedComponent` em `Circle`/`Path` do
  react-native-svg (strokeDashoffset), sem native driver (SVG não suporta) — curtos.
- Filtros removidos de "Últimas transações": entendido como aceito pelo "certo" do Pedro.
