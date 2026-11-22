# Cenaculum

App mobile para gerenciamento de clubes temáticos (livro, filme, corrida, etc.).

## Stack

- **Expo** SDK 58 + React Native 0.88
- **Navegação** React Navigation v7 (Bottom Tabs + Native Stack)
- **Backend** Supabase (PostgreSQL + Auth + Realtime + Storage)
- **Estado** Zustand
- **Forms** React Hook Form + Zod
- **Editor** @10play/tentap-editor (Tiptap)

## Setup

1. Clone o repo
2. Instale as dependências:
   ```bash
   npm install
   ```
3. Copie o arquivo de ambiente:
   ```bash
   cp .env.example .env
   ```
4. Preencha as credenciais do Supabase em `.env` (veja [app.supabase.com](https://app.supabase.com))

5. Rode o app:
   ```bash
   npx expo start
   ```

> **Nota:** `@10play/tentap-editor` e `expo-secure-store` têm código nativo.
> Para testar no device, use um **development build**:
> ```bash
> npx expo run:ios   # ou run:android
> ```

## Estrutura de Pastas

```
src/
├── constants/      # Tema: cores, tipografia, espaçamento
├── hooks/          # useTheme e outros hooks globais
├── lib/            # supabase.ts — cliente configurado
├── navigation/     # RootNavigator, MainTabNavigator, etc.
├── screens/        # Telas organizadas por domínio
│   ├── auth/
│   ├── clubs/
│   ├── agenda/
│   ├── notes/
│   ├── polls/
│   └── profile/
├── store/          # Zustand stores (authStore, clubsStore, …)
├── types/          # TypeScript types + ParamLists de navegação
└── utils/          # Helpers
```

## Banco de Dados (Supabase)

Schema SQL disponível em `supabase/schema.sql` (a criar).

Tabelas principais: `users`, `clubs`, `club_members`, `events`, `rsvps`,
`user_notes`, `polls`, `poll_votes`.
