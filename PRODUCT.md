# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

Pequenos grupos privados e fechados de amigos, colegas ou entusiastas organizando encontros recorrentes focados em interesses culturais e sociais (clubes do livro, cineclubes, grupos de corrida, grupos de estudo).
- **Papéis:** Administrador do clube (organiza pautas, cria eventos e enquetes) e Membros (participam das discussões, votam, confirmam RSVP e criam notas).

## Product Purpose

Oferecer um espaço dedicado e acolhedor para gerenciar todo o ciclo de vida de um clube temático, desde a escolha democrática do tema até o debate, registro de notas e organização do encontro presencial ou virtual. O sucesso do produto significa encontros pontuais, engajamento alto sem estresse de moderação e redução drástica da dispersão de informações.

## Positioning

Uma experiência móvel integrada dedicada ao ciclo do encontro: reúne material em pauta da vez, enquetes de decisão, anotações ricas estruturadas e confirmação de presença (RSVP) em um único lugar, eliminando a perda de foco, mensagens soterradas e ruído de mensageiros generalistas como WhatsApp ou Telegram.

## Operating Context

- Uso móvel em smartphones iOS e Android no dia a dia (checar leituras da semana, votar na próxima obra, tirar dúvidas rápidas no chat do clube).
- Uso no momento do encontro (consultar anotações ricas, tópicos para debate, verificar local e horário).
- Ambiente predominantemente em português do Brasil (pt-BR).

## Capabilities and Constraints

- **Gestão de Clubes:** Criação de clubes com cores de destaque, foto de capa, descrição e código de convite privado (`invite_code`).
- **Material do Ciclo:** Definição e exibição destacada do material em debate atual (`current_material`: livro, filme, tópico).
- **Encontros & RSVP:** Criação de eventos com data, hora, local e controle de presença (`going`, `not_going`, `maybe`).
- **Votações & Enquetes:** Enquetes com opções para escolha democrática do próximo material ou data de reunião.
- **Notas Ricas:** Editor de anotações formatadas baseado em Tiptap (`@10play/tentap-editor`) para resenhas, citações e reflexões.
- **Comunicação do Clube:** Chat dedicado por clube para discussões focadas.
- **Backend & Autenticação:** Supabase (Auth, PostgreSQL, Realtime e Storage) e persistência local segura (`expo-secure-store`).
- **Restrições Técnicas:** App construído em Expo SDK 58 + React Native com Continuous Native Generation; compatibilidade e usabilidade tátil nativa adaptada para iOS e Android.

## Brand Commitments

- **Nome:** Cenaculum
- **Identidade & Tom:** Tom acolhedor, focado, íntimo e intelectualmente estimulante. Evitar estética corporativa fria ou visual genérico de rede social de consumo rápido.
- **Idioma:** Português (pt-BR) nativo em todos os fluxos e interfaces.

## Evidence on Hand

- Código-fonte funcional em [src/](file:///C:/Users/freit/Documents/All/Workspace/Clubes/Clubes/src) com telas implementadas para autenticação, clubes, agenda, enquetes, notas e perfil.
- Sistema de cores e tipografia base estruturado em [src/constants/theme.ts](file:///C:/Users/freit/Documents/All/Workspace/Clubes/Clubes/src/constants/theme.ts).
- Modelagem de dados e tipagens completas em [src/types/index.ts](file:///C:/Users/freit/Documents/All/Workspace/Clubes/Clubes/src/types/index.ts).

## Product Principles

1. **Foco no Encontro e no Conteúdo:** A interface deve valorizar o material em debate e as pessoas do clube, minimizando notificações invasivas e métricas de vaidade.
2. **Ciclo Completo sem Fragmentação:** Da sugestão do tema à ata do encontro, o usuário encontra tudo no contexto do clube sem depender de planilhas ou enquetes externas.
3. **Respeito aos Hábitos Nacionais e Móveis:** Interações fluidas e intuitivas com convenções móveis de iOS e Android, permitindo acesso rápido com uma mão.
4. **Intimidade de Grupo:** Clubes são espaços de confiança; a experiência prioriza privacidade, clareza sobre quem está no grupo e controle dos membros.

## Accessibility & Inclusion

- Suporte a temas claro e escuro (`light` e `dark`) com contraste legível para leitura de textos longos e notas.
- Alvos de toque adequados (mínimo de 44x44 pt) para botões e opções de votação.
- Tipografia escalável respeitando preferências de acessibilidade e legibilidade.
