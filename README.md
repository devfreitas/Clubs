<p align="center">
  <img src="assets/icon-dark.png" alt="Cenaculum Logo" width="140" style="border-radius: 28px;" />
</p>

<h1 align="center">Cenaculum</h1>

<p align="center">
  <strong>Aplicativo mobile para gerenciamento de clubes temáticos privados</strong><br />
  Clubes do livro, cineclubes, grupos de corrida, grupos de estudo e encontros recorrentes.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Expo-SDK%2058-4E5A52?style=for-the-badge&logo=expo&logoColor=E7DED6&labelColor=2F2C2A" alt="Expo SDK 58" />
  <img src="https://img.shields.io/badge/React%20Native-0.88-4E5A52?style=for-the-badge&logo=react&logoColor=E7DED6&labelColor=2F2C2A" alt="React Native 0.88" />
  <img src="https://img.shields.io/badge/TypeScript-6.0-4E5A52?style=for-the-badge&logo=typescript&logoColor=E7DED6&labelColor=2F2C2A" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Supabase-Backend-4E5A52?style=for-the-badge&logo=supabase&logoColor=E7DED6&labelColor=2F2C2A" alt="Supabase" />
  <img src="https://img.shields.io/badge/License-MIT-C8BBAF?style=for-the-badge&labelColor=2F2C2A" alt="License" />
</p>

---

## Por que Cenaculum?

Do latim ***cenaculum***, o termo designava originalmente a sala de jantar ou o aposento superior das casas romanas onde amigos e convidados se reuniam à mesa para compartilhar refeições, conversas e ideias.

É exatamente esse espírito de encontro, proximidade e troca genuína que o **Cenaculum** traz para o mundo digital: um espaço dedicado e acolhedor para gerenciar todo o ciclo de vida de um clube temático — desde a escolha democrática do tema até o debate, registro de anotações e organização do encontro presencial ou virtual.

Ao reunir material em pauta, enquetes, notas estruturadas, chat e confirmação de presença (RSVP) em um único lugar, o app elimina a dispersão de informações e o ruído comum em mensageiros generalistas.

---

## Funcionalidades

- **Gestão de Clubes:** Criação e administração de clubes privados com cor de destaque, foto de capa, descrição e código de convite (`invite_code`) ou QR Code.
- **Material do Ciclo:** Definição e destaque do material em pauta no momento (livro, filme, tópico de estudo, etc.).
- **Encontros & RSVP:** Agendamento de eventos com data, horário, local, integração com calendário e confirmação de presença (`going`, `not_going`, `maybe`).
- **Votações & Enquetes:** Enquetes para escolha democrática do próximo material ou data de encontro.
- **Notas Ricas:** Editor de anotações formatadas baseado em Tiptap (`@10play/tentap-editor`) para resenhas, citações e atas de encontro.
- **Chat do Clube:** Comunicação dedicada por clube para discussões focadas no tema.
- **Tema Claro e Escuro:** Interface adaptável (`light` e `dark`) com foco em legibilidade e acessibilidade.

---

## Stack Tecnológica

- **Framework:** [Expo](https://expo.dev/) SDK 58 + [React Native](https://reactnative.dev/) 0.88 (React 19)
- **Linguagem:** TypeScript
- **Navegação:** [React Navigation](https://reactnavigation.org/) v7 (Bottom Tabs + Native Stack)
- **Estilização:** [NativeWind](https://www.nativewind.dev/) v4 + sistema de tema customizado
- **Backend & Auth:** [Supabase](https://supabase.com/) (PostgreSQL, Auth, Realtime, Storage)
- **Estado Global:** [Zustand](https://zustand-demo.pmnd.rs/)
- **Formulários & Validação:** React Hook Form + Zod
- **Editor Rich Text:** `@10play/tentap-editor` (Tiptap)
- **Armazenamento Seguro:** `expo-secure-store`

---

## Pré-requisitos

- [Node.js](https://nodejs.org/) (LTS recomendado)
- [npm](https://www.npmjs.com/)
- Conta e projeto configurados no [Supabase](https://app.supabase.com)
- Para builds nativos locais: Android Studio (Android) ou Xcode (iOS), ou utilização do [EAS Build](https://docs.expo.dev/build/introduction/)

---

## Como Rodar o Projeto

1. **Clone o repositório:**
   ```bash
   git clone <url-do-repositorio>
   cd Clubes
   ```

2. **Instale as dependências:**
   ```bash
   npm install
   ```

3. **Configure as variáveis de ambiente:**
   ```bash
   cp .env.example .env
   ```
   Preencha o arquivo `.env` com as credenciais do seu projeto Supabase (`EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY`).

4. **Inicie o servidor de desenvolvimento:**
   ```bash
   npx expo start
   ```

> **Nota sobre módulos nativos:** Bibliotecas como `@10play/tentap-editor` e `expo-secure-store` utilizam código nativo. Para testar em dispositivo físico ou emulador com todos os recursos, utilize um **development build**:
> ```bash
> npx expo run:android   # ou npx expo run:ios
> ```

---

## Scripts Disponíveis

| Comando | Descrição |
| :--- | :--- |
| `npm start` | Inicia o servidor de desenvolvimento Expo |
| `npm run android` | Compila e executa o app no Android |
| `npm run ios` | Compila e executa o app no iOS |
| `npm run web` | Inicia o app em modo web |
| `npm run lint` | Executa o linter (`expo lint`) |

---

## Estrutura de Pastas

```text
├── assets/                 # Ícones, splash screens e imagens do app
├── src/
│   ├── components/         # Componentes reutilizáveis de UI
│   ├── constants/          # Tema: cores, tipografia e espaçamento
│   ├── hooks/              # Hooks globais (useTheme, etc.)
│   ├── i18n/               # Internacionalização
│   ├── lib/                # Cliente Supabase e configurações
│   ├── navigation/         # Navegadores (RootNavigator, MainTabNavigator, etc.)
│   ├── screens/            # Telas organizadas por domínio (auth, clubs, agenda, notes, polls, profile)
│   ├── store/              # Stores Zustand (authStore, clubsStore, etc.)
│   ├── types/              # Tipagens TypeScript e ParamLists de navegação
│   └── utils/              # Funções utilitárias e helpers
├── supabase/               # Schemas SQL, migrações, seed e Edge Functions
├── app.json                # Configuração do Expo
├── eas.json                # Configuração do EAS Build
└── package.json
```

---

## Banco de Dados (Supabase)

Os scripts SQL de estrutura e dados iniciais estão disponíveis na pasta `supabase/`:

- `supabase/schema.sql` — Schema principal do banco de dados
- `supabase/seed.sql` — Dados iniciais para testes
- `supabase/functions/` — Edge Functions

Principais tabelas: `users`, `clubs`, `club_members`, `events`, `rsvps`, `user_notes`, `polls`, `poll_votes` e mensagens do clube.

---

## Como Contribuir

Contribuições são muito bem-vindas! Para colaborar com o projeto:

1. Faça um **Fork** do repositório
2. Crie uma branch para sua feature ou correção:
   ```bash
   git checkout -b feat/minha-feature
   ```
3. Faça suas alterações seguindo o padrão de código do projeto e valide com o linter e typecheck:
   ```bash
   npm run lint
   npx tsc --noEmit
   ```
4. Faça o commit das suas alterações:
   ```bash
   git commit -m "feat: minha nova funcionalidade"
   ```
5. Envie para o seu fork (`git push origin feat/minha-feature`) e abra um **Pull Request**.

---

## Issues e Sugestões

Encontrou algum bug, comportamento inesperado ou tem uma ideia para melhorar o Cenaculum?

- **Bugs:** Abra uma **Issue** descrevendo o problema, os passos para reproduzir, o comportamento esperado e, se possível, capturas de tela ou logs.
- **Sugestões:** Abra uma **Issue** com a proposta de melhoria ou nova funcionalidade para discutirmos antes da implementação.

---

## Licença

Este projeto está sob a licença especificada no arquivo [LICENSE](LICENSE).
