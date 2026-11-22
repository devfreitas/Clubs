---
name: Cenaculum
description: App mobile para gerenciamento íntimo de clubes temáticos
colors:
  # Tema claro (sálvia + creme)
  light-background: "#F4F1EA"
  light-surface: "#D9DED6"
  light-surface-elevated: "#F4F1EA"
  light-border: "#B7C2B3"
  light-accent: "#4E5A52"
  light-on-accent: "#F4F1EA"
  light-text: "#262D28"
  light-text-secondary: "#4E5A52"
  light-text-disabled: "#7D8A7A"
  # Tema escuro (taupe quente)
  dark-background: "#2F2C2A"
  dark-surface: "#383431"
  dark-surface-elevated: "#423D39"
  dark-border: "#4F4742"
  dark-accent: "#C8BBAF"
  dark-on-accent: "#2F2C2A"
  dark-text: "#E7DED6"
  dark-text-secondary: "#A5968A"
  dark-text-disabled: "#6E625B"
  error: "#C26A62 (escuro) / #8B2E2E (claro)"
  success: "#7FB08A (escuro) / #2E6B45 (claro)"
typography:
  display:
    fontFamily: "Lora_700Bold, serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.3
  headline:
    fontFamily: "Lora_700Bold, serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1.2
  title:
    fontFamily: "Inter_600SemiBold, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "Inter_400Regular, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter_500Medium, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  sm: "6px"
  md: "10px"
  lg: "16px"
  xl: "24px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
  3xl: "48px"
  4xl: "64px"
components:
  button-primary:
    backgroundColor: "accent"
    textColor: "on-accent"
    rounded: "{rounded.md}"
    padding: "0 24px"
    height: "52px"
  button-secondary:
    backgroundColor: "surface-elevated"
    textColor: "text"
    rounded: "{rounded.md}"
    padding: "0 24px"
    height: "52px"
  input-field:
    backgroundColor: "surface-elevated"
    textColor: "text"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "52px"
---

# Design System: Cenaculum

## Overview

**Creative North Star: "A Sociedade Discreta"**

O Cenaculum é desenhado como um refúgio visual para pequenos círculos de confiança. Em oposição à hiperestimulação das redes sociais e ao cinismo funcional dos softwares corporativos, a interface cultiva uma serenidade quase monástica: ritmo calmo, tons aquecidos de ébano e pergaminho, serifas literárias e uma paleta de sálvia e creme no claro e de taupe quente no escuro.

A atmosfera evoca o encontro em uma sala de leitura reservada. Cada tela prioriza a clareza do debate, a reverência pelo material em discussão (o livro, o filme, a pauta) e o sentimento de pertencimento íntimo. Não há banners de engajamento forçado, pontuações de vaidade ou notificações ruidosas.

**Key Characteristics:**
- **Atmosfera Aquecida & Monástica:** Fundos escuros profundos com temperatura de carvão vegetal no modo escuro e pergaminho linho no modo claro.
- **Tipografia Literária & Funcional:** Contraste harmonioso entre títulos expressivos em Lora serifada e textos de interface estritamente neutros em Inter.
- **Camadas Tonais Sutis:** Superfícies que se diferenciam por contrastes orgânicos de cor e bordas finas, sem sombras artificiais pesadas.
- **Acento Precioso e Raro:** Ouro envelhecido reservado com rigor para ações primárias e estados de foco.

## Colors

A paleta é quente, nobre e contida, desenhada para longos períodos de leitura e contemplação sem fadiga visual.

### Primary
- **Ouro Envelhecido** (`#C9A84C` dark / `#A07830` light): O acento primário. Representa distinção, foco e calor humano. Utilizado com estrita parcimônia em botões de ação principal, faixas de destaque e ícones de material ativo.
- **Ouro Suavizado** (`rgba(201, 168, 76, 0.15)`): Halo translúcido para fundos de badges e estados secundários de destaque.

### Neutral
- **Ébano Quente** (`#0F0D0B` dark): Fundo absoluto no modo escuro. Um preto com base em marrom tostado que evita a dureza fria do preto puro OLED `#000000`.
- **Pergaminho Cru** (`#F5F0EB` light): Fundo base no modo claro. Remete a páginas de livros impressos e papel de alta gramatura.
- **Superfície Base** (`#1A1714` dark / `#FFFFFF` light): Fundo de cards e contêineres estruturais.
- **Superfície Elevada** (`#231F1B` dark / `#FDFBF8` light): Fundo de campos de entrada (inputs), caixas de diálogo e botões secundários.
- **Borda Orgânica** (`#2C2825` dark / `#E8E0D6` light): Linhas delimitadoras sutis de 1px que definem a arquitetura sem gerar ruído.
- **Texto Principal** (`#F2EDE7` dark / `#1C1A18` light): Branco linho e grafite profundo, calibrados para contraste legível e acolhedor.
- **Texto Secundário** (`#9B9188` dark / `#6B6560` light): Metadados, rótulos auxiliares e contadores de membros.
- **Texto Desabilitado** (`#5A5450` dark / `#B0A89E` light): Placeholders e estados inativos.

### Semantic
- **Terracota / Vinho Erro** (`#A84C4C` dark / `#8B2E2E` light): Alertas de erro e cancelamento sem agressividade plástica.
- **Verde Musgo Sucesso** (`#4CA86B` dark / `#2E6B45` light): Confirmações de presença e votos computados.

### Named Rules
**The Rarity of Gold Rule.** O acento Ouro Envelhecido nunca ocupa mais de 10% da área visual de qualquer tela. Sua força estética reside exclusivamente na raridade de aparição.
**The No Pure Black Rule.** Fundos escuros jamais utilizam `#000000`. O fundo deve sempre carregar a calidez do ébano (`#0F0D0B`) para preservar o caráter acolhedor do clube.

## Typography

A identidade tipográfica é ancorada no diálogo entre a tradição letrada clássica e a usabilidade moderna dos dispositivos de mão.

**Display Font:** Lora (`Lora_700Bold`, `Lora_400Regular`)
**Body Font:** Inter (`Inter_400Regular`, `Inter_500Medium`, `Inter_600SemiBold`, `Inter_700Bold`)

**Character:** A imponência refinada da serifa de Lora convida à reflexão e celebra o conteúdo intelectual, enquanto a precisão geométrica neutra da Inter garante escaneabilidade ágil e legibilidade cristalina em botões, tabelas e listas.

### Hierarchy
- **Display / Hero** (`Lora_700Bold`, 30px a 36px, line-height 1.2): Nomes de clubes na tela de detalhe e boas-vindas do app.
- **Headline** (`Lora_700Bold`, 24px, line-height 1.2): Títulos de seções principais, nomes de livros e temas em debate.
- **Title** (`Inter_600SemiBold` / `Lora_700Bold`, 17px a 20px, line-height 1.3): Títulos de cards de clubes (`ClubCard`) e cabeçalhos de modais.
- **Body** (`Inter_400Regular`, 15px, line-height 1.5): Parágrafos de resenhas, anotações de leitura, mensagens de chat e descrições.
- **Label & Metadados** (`Inter_500Medium`, 13px, letter-spacing 0.3): Rótulos de campos de formulário e metadados de membros/datas.
- **Micro Badge** (`Inter_700Bold`, 10px a 11px, letter-spacing 0.8, uppercase): Tags de categoria de clube e papéis de organizador.

### Named Rules
**The Editorial Title Rule.** Todos os substantivos próprios e títulos editoriais (nomes de clubes, materiais de leitura, eventos) usam Lora. Todo texto utilitário, controles de navegação e botões usam Inter.

## Layout

O grid e a distribuição espacial são desenhados para conforto tátil com uma única mão em smartphones modernos.

- **Densidade:** Confortável e arejada, sem aperto nem dispersão excessiva.
- **Margens Laterais:** Padrão de 16px (`Spacing.lg`) para o contêiner geral e 24px (`Spacing.xl`) para telas de onboarding e leitura focada.
- **Ritmo Vertical:** Escala modular em múltiplos de 4px:
  - 4px (`xs`): microespaçamento entre label e input.
  - 8px (`sm`): distância entre ícones e textos adjacentes.
  - 12px (`md`): intervalo padrão entre cards em listas verticais.
  - 16px (`lg`): preenchimento interno de cartões e blocos estruturais.
  - 24px (`xl`): separação entre grupos lógicos de formulário.
  - 32px (`2xl`): distanciamento de seções e cabeçalhos.
- **Safe Area Insets:** Respeito integral às áreas seguras nativas de iOS e Android (notch, Dynamic Island e barra de navegação gestual inferior).

## Elevation & Depth

A profundidade é expressa primordialmente por **Camadas Tonais (Tonal Layering)** e linhas de borda delicadas, mantendo o design plano e sereno em seu estado de repouso.

- **Fundo Base:** Superfície mais recuada (`#0F0D0B`).
- **Cards e Seções:** Superfície intermediária (`#1A1714`) delimitada por borda orgânica de 1px (`#2C2825`).
- **Inputs e Caixas:** Superfície elevada (`#231F1B`) destacada pelo tom levemente mais claro.
- **Sombras:** Quase imperceptíveis em repouso. A elevação física só se manifesta em modais flutuantes (`Shadow.md` / `elevation: 5`) ou menus contextuais acionados.

### Named Rules
**The Border-Over-Shadow Rule.** A separação de planos no repouso é sempre alcançada pela alternância de superfícies tonais e bordas de 1px. Sombras nunca são usadas como ornamento estático em cards comuns.

## Shapes

A linguagem de formas equilibra suavidade orgânica com rigor geométrico.

- **Pequenos Controles e Badges:** Raio sutil de 6px (`Radius.sm`) para tags de tipo e status.
- **Botões e Campos de Texto:** Raio moderado de 10px (`Radius.md`), criando ergonomia confortável sem cair no aspecto infantil de pílulas completas.
- **Cards e Contêineres:** Raio generoso de 16px (`Radius.lg`) com cantos perfeitamente harmonizados.
- **Modais e Sheets:** Raio amplo de 24px (`Radius.xl`) no topo para folhas inferiores (bottom sheets).
- **Avatares:** Círculos perfeitos (`Radius.full`).

## Components

Os componentes são desenhados para uma sensação refinada, contida e tátil.

### Buttons
- **Shape:** Raio médio de 10px (`Radius.md`). Altura padrão de 52px (`md`), com variante compacta de 40px (`sm`) e destaque de 60px (`lg`).
- **Primary:** Fundo Ouro Envelhecido (`#C9A84C`), texto Ébano Quente (`#0F0D0B`) em peso `Inter_600SemiBold`, sem borda.
- **Secondary:** Fundo Superfície Elevada (`#231F1B`), borda de 1px em `#2C2825`, texto Branco Linho (`#F2EDE7`).
- **Ghost:** Fundo transparente, sem bordas, texto Ouro Envelhecido com padding horizontal contido.
- **Feedback Tátil:** Feedback de toque nativo reduzindo opacidade para `0.82` ao pressionar.

### Inputs / Fields
- **Shape:** Altura fixa de 52px, raio de 10px (`Radius.md`), borda de 1px.
- **Cores:** Fundo Superfície Elevada (`#231F1B`), texto em `#F2EDE7`, placeholder em `#5A5450`.
- **Estrutura:** Label superior com `Inter_500Medium` 13px e espaçamento inferior de 4px (`xs`). Borda desloca para Vermelho Terracota (`#A84C4C`) em caso de erro, com mensagem em corpo 11px.

### Cards (ClubCard)
- **Shape:** Raio de 16px (`Radius.lg`), borda de 1px em `#2C2825`, fundo `#1A1714`.
- **Faixa de Destaque Lateral:** Tarja vertical de 5px no lado esquerdo com a cor temática escolhida para o clube (ou ouro por padrão).
- **Estrutura Interna:** Topo com badge de categoria e papel do usuário, título proeminente em Lora 20px, material em debate com ícone marcador e rodapé separado por divisória ultrafina (`hairlineWidth`).
- **Interação:** Feedback sutil ao toque com escala suave de `0.99` e opacidade `0.92`.

### Badges & Chips
- **Estilo:** Borda de 1px com preenchimento semitransparente na cor de acento (`${color}18`), raio de 6px (`Radius.sm`). Texto em maiúsculas com letter-spacing espaçado (0.8).

## Do's and Don'ts

### Do:
- **Do** manter todos os títulos de clubes e obras culturais na fonte Lora e todo o texto operacional na fonte Inter.
- **Do** reservar o acento Ouro Envelhecido exclusivamente para a ação mais importante da tela ou para indicar o material em debate ativo.
- **Do** garantir que todo alvo de toque tenha no mínimo 44x44 pt no iOS e 48x48 dp no Android.
- **Do** usar variações tonais de fundo (`#0F0D0B`, `#1A1714`, `#231F1B`) antes de pensar em adicionar bordas pesadas ou sombras.

### Don't:
- **Don't** usar ilustrações 3D genéricas, avatares caricatos estilo corporativo SaaS ou gradientes fluorescentes.
- **Don't** aplicar cantos totalmente arredondados (estilo pílula 9999px) em botões principais retangulares ou cartões.
- **Don't** utilizar azul elétrico ou cores saturadas de redes sociais; a paleta deve permanecer nos tons de terra, ouro, ébano e pergaminho.
- **Don't** usar sombras escuras e pesadas que simulem relevo plástico artificial sobre superfícies escuras.
