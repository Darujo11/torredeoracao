# Google Drive — Setup de Documentos

Guia para configurar o upload de documentos (PDF/Word) ao Google Drive via OAuth.

---

## 1. Criar as credenciais OAuth no Google Cloud

1. Acesse: https://console.cloud.google.com
2. Selecione o projeto no menu superior
3. Menu esquerdo → **APIs & Services → Credentials**
4. Clique em **+ CREATE CREDENTIALS → OAuth client ID**
5. Se pedir para configurar a "OAuth consent screen":
   - Clique em **Configure consent screen**
   - Escolha **External** → **Create**
   - Preencha o **App name** (ex: `Torre de Oração`) e **User support email**
   - Clique em **Save and Continue** nas próximas telas até o final
   - Volte para Credentials
6. Em **Application type** selecione **Web application**
7. Em **Authorized redirect URIs** clique em **+ Add URI** e adicione:
   ```
   https://developers.google.com/oauthplayground
   ```
8. Clique em **Create**
9. Copie o **Client ID** e o **Client Secret** exibidos no popup

---

## 2. Adicionar email de teste (evitar erro 403)

1. Menu esquerdo → **APIs & Services → OAuth consent screen**
2. Role até a seção **"Test users"**
3. Clique em **+ ADD USERS**
4. Adicione o email: `fabiojuniordecor@gmail.com`
5. Clique em **Save**

> O app não precisa ser publicado nem passar pela verificação do Google.
> Modo de teste com o próprio email é suficiente para uso interno.

---

## 3. Obter o Refresh Token no OAuth Playground

1. Acesse: https://developers.google.com/oauthplayground

2. Clique no ícone de **engrenagem** (⚙️) no canto superior direito

3. Marque **"Use your own OAuth credentials"**

4. Cole o **OAuth Client ID** e o **OAuth Client Secret** do passo 1

5. Feche o painel de configuração

6. No painel esquerdo, role até **Drive API v3** e expanda

7. Selecione o escopo:
   ```
   https://www.googleapis.com/auth/drive.file
   ```

8. Clique em **Authorize APIs**

9. Faça login com `fabiojuniordecor@gmail.com` e clique em **Allow**

10. De volta ao Playground, clique em **Exchange authorization code for tokens**

11. Copie o valor de `refresh_token` no JSON de resposta:
    ```json
    {
      "refresh_token": "1//04xyz...",
      "access_token": "ya29...",
      "expires_in": 3599
    }
    ```

---

## 4. Configurar Secrets no Supabase

Acesse: **Supabase Dashboard → Settings → Edge Functions → Secrets**

| Secret                  | Valor                          |
|-------------------------|--------------------------------|
| `GOOGLE_CLIENT_ID`      | Client ID do passo 1           |
| `GOOGLE_CLIENT_SECRET`  | Client Secret do passo 1       |
| `GOOGLE_REFRESH_TOKEN`  | `refresh_token` do passo 3     |
| `GOOGLE_DRIVE_FOLDER_ID`| *(opcional)* ID de pasta no Drive para organizar os arquivos |

---

## 5. Usar

Acesse `/admin/documentos` no painel admin da Torre de Oração para fazer upload de documentos. Os arquivos são enviados ao Google Drive e um link compartilhável é gerado automaticamente.
