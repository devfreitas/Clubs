# Cenaculum · Guia de configuração: push, login com Google e redefinir senha

> **Importante sobre o Firebase:** o Cenaculum usa o **Supabase** para login. Habilitar
> *Authentication → Google* no console do **Firebase** não tem nenhum efeito no app. O
> provedor Google precisa ser ligado no **painel do Supabase** (passo 2). O Firebase só entra
> (opcionalmente) como serviço de entrega de push no Android (passo 5).

## 0. Antes de tudo

1. Rode `supabase/cenaculum_v6.sql` no SQL Editor do Supabase (uma vez).
2. `npm install` (entraram: expo-notifications, expo-device, expo-linking, expo-web-browser, expo-localization, netinfo, qrcode...).
3. Gere um **novo build** (não funciona no Expo Go): `npx eas-cli build --platform android --profile preview --clear-cache`.
   O `scheme` `cenaculum` e os plugins novos só valem em build nativo.

## 1. Google Cloud (credencial do login)

1. https://console.cloud.google.com → crie/escolha um projeto.
2. *APIs e serviços → Tela de permissão OAuth*: tipo **Externo**, nome do app **Cenaculum**, seu e-mail de suporte. Publique em produção quando quiser abrir para todos.
3. *Credenciais → Criar credenciais → ID do cliente OAuth* → tipo **Aplicativo da Web**.
4. Em **URIs de redirecionamento autorizados** coloque exatamente:
   `https://<REF-DO-PROJETO>.supabase.co/auth/v1/callback`
   (o `<REF>` está na URL do seu projeto Supabase).
5. Copie o **Client ID** e o **Client secret**.

Não precisa de SHA-1 nem de client Android/iOS: o login abre o navegador e volta pelo link do app.

## 2. Supabase (ligar o Google e liberar os links)

1. *Authentication → Providers → Google*: ative, cole Client ID e Client secret, salve.
2. *Authentication → URL Configuration*:
   - **Redirect URLs**, adicione: `cenaculum://auth-callback` e `cenaculum://reset-password`
   - (para testar em desenvolvimento, o link do Expo Go aparece no log; adicione-o também se for usar.)
3. *Authentication → Email Templates → Reset password*: mantenha o `{{ .ConfirmationURL }}`.

Redefinir senha: o link do e-mail abre o app na tela "Nova senha". Contas criadas pelo Google
já entram com nome e foto (o SQL cuida disso).

## 3. EAS (necessário para push)

```
npx eas-cli login
npx eas-cli init          # cria o projectId e grava em app.json (extra.eas.projectId)
```
Faça commit do `app.json` alterado. Sem o `projectId` o app simplesmente não registra push (sem erro).

## 4. Push no Android: credenciais FCM

O Expo envia o push pelo Firebase Cloud Messaging.

1. Console do Firebase → crie um projeto → adicione um app **Android** com o pacote `com.dev.freitas.Clubes`.
2. Baixe o `google-services.json`, coloque na raiz do projeto e adicione em `app.json`:
   `"android": { "googleServicesFile": "./google-services.json", ... }`
3. Firebase → *Configurações do projeto → Contas de serviço* → gere uma chave privada (JSON).
4. `npx eas-cli credentials` → Android → *Google Service Account Key for Push Notifications (FCM V1)* → envie o JSON.
5. Gere novo build. iOS exige conta Apple Developer (o EAS cuida da chave APNs no build).

## 5. Edge Function de push

```
npx supabase login
npx supabase link --project-ref <REF>
npx supabase secrets set PUSH_SECRET=<um-segredo-longo-qualquer>
npx supabase functions deploy push --no-verify-jwt
```

No SQL Editor, registre a URL e o mesmo segredo (o banco usa para chamar a função):

```sql
insert into public.app_config (key, value) values
  ('functions_url', 'https://<REF>.supabase.co/functions/v1'),
  ('push_secret',   '<o mesmo segredo>')
on conflict (key) do update set value = excluded.value;
```

## 6. Lembretes (1 dia e 1 hora antes)

O `cenaculum_v6.sql` já agenda o `pg_cron` a cada 5 minutos. Se der erro de extensão, ative
*Database → Extensions → pg_cron* e rode o final do arquivo de novo. Conferir:

```sql
select jobname, schedule from cron.job;                 -- deve listar cenaculum-reminders
select * from net._http_response order by id desc limit 5;  -- respostas da função
```
(Se a segunda consulta reclamar da coluna, use `order by id desc`.)

## 7. Convites por link

O link do convite é `cenaculum://join/<codigo>`. Abre o app direto e entra no clube
(se a pessoa ainda não estiver logada, o convite espera o login).

## Testes rápidos

- Push: com dois aparelhos/contas no mesmo clube, mande uma mensagem; o outro recebe.
- Lembrete: crie um encontro para daqui a ~50 min; em até 5 min chega o "1 hora".
- Senha: "Esqueci minha senha" → abra o e-mail **no celular** → app abre em "Nova senha".
- Google: botão na tela de login → navegador → volta logado.
