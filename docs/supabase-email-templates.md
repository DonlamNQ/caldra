# Modèles d'emails Caldra (Supabase Auth)

Les emails d'authentification (inscription, connexion par lien, mot de passe, changement d'adresse) sont envoyés par **Supabase** via Amazon SES, pas par le code de l'app. Ils se collent dans :

**Supabase Dashboard → Authentication → Emails → Templates**

Pour chaque modèle : le **Subject** indiqué, puis le bloc HTML dans **Message body** (onglet Source).

Même style que les emails envoyés par l'app (`lib/emailLayout.ts`, refait le 2026-12-13) : fond noir, carte `#0c0d10`, violet `#9984d8`, bouton blanc, Geist puis police système, tutoiement, pas d'emoji. Fichier généré : refaire les deux ensemble si le style change.

## Liens : `token_hash` plutôt que `{{ .ConfirmationURL }}`

Les boutons pointent directement vers `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=…`. La route vérifie le jeton (`verifyOtp`) et ouvre la session **dans le navigateur où le lien est cliqué**, même si l'inscription a eu lieu ailleurs (Safari puis l'app Gmail sur iPhone, ordinateur puis téléphone). Types : `email` (inscription et lien de connexion), `recovery`, `email_change`, `invite`.

L'ancien lien `{{ .ConfirmationURL }}` reste géré par `/auth/callback` (échange du code, sinon reprise côté serveur par `caldra_claim_auth_code`), donc un modèle non mis à jour continue de fonctionner.

Prérequis : **Authentication → URL Configuration → Site URL = `https://getcaldra.com`**.

---

## 1. Confirm signup (confirmation d’inscription)

**Subject :** `Active ton compte Caldra`

```html
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>Caldra</title>
</head>
<body style="margin:0;padding:0;background:#000000;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px">Un clic pour activer ton compte, puis tu configures tes règles de trading.&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#000000" style="background:#000000">
  <tr><td align="center" style="padding:36px 14px 40px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
      <tr><td style="padding:0 6px 20px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
        <a href="https://getcaldra.com" style="text-decoration:none"><span style="font-size:13px;font-weight:600;letter-spacing:8px;color:#ffffff">CALDRA</span><span style="font-size:7px;font-weight:600;letter-spacing:3px;color:#9984d8;vertical-align:middle">SESSION</span></a>
      </td></tr>
      <tr><td bgcolor="#0c0d10" style="background:#0c0d10;border:1px solid #1f2026;border-radius:16px;padding:30px 28px 26px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<p style="margin:0 0 10px;font-size:11px;line-height:1.4;letter-spacing:.12em;text-transform:uppercase;font-weight:500;color:#9984d8">Bienvenue</p>
<h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;font-weight:600;letter-spacing:-.01em;color:#ffffff">Confirme ton adresse email</h1>
<p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:#d9dbe0">Un clic sur le bouton active ton compte. Tu arrives ensuite sur la configuration de tes règles de trading, une question par écran.</p>

<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 6px">
  <tr><td bgcolor="#ffffff" style="border-radius:10px">
    <a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email" style="display:inline-block;padding:13px 22px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;font-weight:500;line-height:1;color:#000000;text-decoration:none;border-radius:10px">Activer mon compte</a>
  </td></tr>
</table>
<p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:#9a9ca3">Le lien fonctionne sur n’importe quel appareil, même si l’inscription a eu lieu ailleurs.</p>
<p style="margin:14px 0 0;font-size:12px;line-height:1.6;color:#6b6e76">Si le bouton ne s'ouvre pas, copie ce lien dans ton navigateur :<br><a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email" style="color:#9a9ca3;word-break:break-all;text-decoration:underline">{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email</a></p>
      </td></tr>
      <tr><td style="padding:20px 6px 0;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.65;color:#6b6e76">
        Tu reçois cet email car un compte Caldra a été créé avec cette adresse. Si ce n’est pas toi, ignore-le : aucun compte ne sera activé.<br><br>Caldra · <a href="https://getcaldra.com" style="color:#6b6e76;text-decoration:underline">getcaldra.com</a> · <a href="mailto:contact@getcaldra.com" style="color:#6b6e76;text-decoration:underline">contact@getcaldra.com</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>
```

---

## 2. Magic Link (connexion par lien)

**Subject :** `Ton lien de connexion à Caldra`

```html
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>Caldra</title>
</head>
<body style="margin:0;padding:0;background:#000000;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px">Un clic pour ouvrir ton espace Caldra, sans mot de passe.&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#000000" style="background:#000000">
  <tr><td align="center" style="padding:36px 14px 40px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
      <tr><td style="padding:0 6px 20px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
        <a href="https://getcaldra.com" style="text-decoration:none"><span style="font-size:13px;font-weight:600;letter-spacing:8px;color:#ffffff">CALDRA</span><span style="font-size:7px;font-weight:600;letter-spacing:3px;color:#9984d8;vertical-align:middle">SESSION</span></a>
      </td></tr>
      <tr><td bgcolor="#0c0d10" style="background:#0c0d10;border:1px solid #1f2026;border-radius:16px;padding:30px 28px 26px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<p style="margin:0 0 10px;font-size:11px;line-height:1.4;letter-spacing:.12em;text-transform:uppercase;font-weight:500;color:#9984d8">Connexion</p>
<h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;font-weight:600;letter-spacing:-.01em;color:#ffffff">Ton lien de connexion</h1>
<p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:#d9dbe0">Un clic sur le bouton ouvre ton espace Caldra, sans mot de passe. Le lien est valable une heure et ne sert qu’une fois.</p>

<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 6px">
  <tr><td bgcolor="#ffffff" style="border-radius:10px">
    <a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email" style="display:inline-block;padding:13px 22px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;font-weight:500;line-height:1;color:#000000;text-decoration:none;border-radius:10px">Me connecter</a>
  </td></tr>
</table>
<p style="margin:14px 0 0;font-size:12px;line-height:1.6;color:#6b6e76">Si le bouton ne s'ouvre pas, copie ce lien dans ton navigateur :<br><a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email" style="color:#9a9ca3;word-break:break-all;text-decoration:underline">{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email</a></p>
      </td></tr>
      <tr><td style="padding:20px 6px 0;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.65;color:#6b6e76">
        Tu n’as pas demandé ce lien ? Ignore cet email, ton compte reste protégé.<br><br>Caldra · <a href="https://getcaldra.com" style="color:#6b6e76;text-decoration:underline">getcaldra.com</a> · <a href="mailto:contact@getcaldra.com" style="color:#6b6e76;text-decoration:underline">contact@getcaldra.com</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>
```

---

## 3. Reset Password (mot de passe oublié)

**Subject :** `Choisis un nouveau mot de passe`

```html
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>Caldra</title>
</head>
<body style="margin:0;padding:0;background:#000000;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px">Le lien pour choisir ton nouveau mot de passe Caldra, valable une heure.&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#000000" style="background:#000000">
  <tr><td align="center" style="padding:36px 14px 40px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
      <tr><td style="padding:0 6px 20px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
        <a href="https://getcaldra.com" style="text-decoration:none"><span style="font-size:13px;font-weight:600;letter-spacing:8px;color:#ffffff">CALDRA</span><span style="font-size:7px;font-weight:600;letter-spacing:3px;color:#9984d8;vertical-align:middle">SESSION</span></a>
      </td></tr>
      <tr><td bgcolor="#0c0d10" style="background:#0c0d10;border:1px solid #1f2026;border-radius:16px;padding:30px 28px 26px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<p style="margin:0 0 10px;font-size:11px;line-height:1.4;letter-spacing:.12em;text-transform:uppercase;font-weight:500;color:#9984d8">Mot de passe</p>
<h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;font-weight:600;letter-spacing:-.01em;color:#ffffff">Choisis un nouveau mot de passe</h1>
<p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:#d9dbe0">Tu as demandé à changer ton mot de passe Caldra. Le bouton t’amène sur la page où le choisir. Le lien est valable une heure et ne sert qu’une fois.</p>

<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 6px">
  <tr><td bgcolor="#ffffff" style="border-radius:10px">
    <a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery" style="display:inline-block;padding:13px 22px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;font-weight:500;line-height:1;color:#000000;text-decoration:none;border-radius:10px">Choisir mon mot de passe</a>
  </td></tr>
</table>
<p style="margin:14px 0 0;font-size:12px;line-height:1.6;color:#6b6e76">Si le bouton ne s'ouvre pas, copie ce lien dans ton navigateur :<br><a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery" style="color:#9a9ca3;word-break:break-all;text-decoration:underline">{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery</a></p>
      </td></tr>
      <tr><td style="padding:20px 6px 0;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.65;color:#6b6e76">
        Tu n’as rien demandé ? Ignore cet email, ton mot de passe actuel reste valable.<br><br>Caldra · <a href="https://getcaldra.com" style="color:#6b6e76;text-decoration:underline">getcaldra.com</a> · <a href="mailto:contact@getcaldra.com" style="color:#6b6e76;text-decoration:underline">contact@getcaldra.com</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>
```

---

## 4. Change Email Address (changement d’adresse)

**Subject :** `Confirme ta nouvelle adresse email`

```html
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>Caldra</title>
</head>
<body style="margin:0;padding:0;background:#000000;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px">Confirme le changement d’adresse de ton compte Caldra.&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#000000" style="background:#000000">
  <tr><td align="center" style="padding:36px 14px 40px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
      <tr><td style="padding:0 6px 20px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
        <a href="https://getcaldra.com" style="text-decoration:none"><span style="font-size:13px;font-weight:600;letter-spacing:8px;color:#ffffff">CALDRA</span><span style="font-size:7px;font-weight:600;letter-spacing:3px;color:#9984d8;vertical-align:middle">SESSION</span></a>
      </td></tr>
      <tr><td bgcolor="#0c0d10" style="background:#0c0d10;border:1px solid #1f2026;border-radius:16px;padding:30px 28px 26px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<p style="margin:0 0 10px;font-size:11px;line-height:1.4;letter-spacing:.12em;text-transform:uppercase;font-weight:500;color:#9984d8">Adresse email</p>
<h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;font-weight:600;letter-spacing:-.01em;color:#ffffff">Confirme ta nouvelle adresse</h1>
<p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:#d9dbe0">Tu as demandé à remplacer <b style="color:#ffffff;font-weight:500">{{ .Email }}</b> par <b style="color:#ffffff;font-weight:500">{{ .NewEmail }}</b> sur ton compte Caldra. Confirme pour terminer le changement.</p>

<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 6px">
  <tr><td bgcolor="#ffffff" style="border-radius:10px">
    <a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email_change" style="display:inline-block;padding:13px 22px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;font-weight:500;line-height:1;color:#000000;text-decoration:none;border-radius:10px">Confirmer la nouvelle adresse</a>
  </td></tr>
</table>
<p style="margin:14px 0 0;font-size:12px;line-height:1.6;color:#6b6e76">Si le bouton ne s'ouvre pas, copie ce lien dans ton navigateur :<br><a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email_change" style="color:#9a9ca3;word-break:break-all;text-decoration:underline">{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email_change</a></p>
      </td></tr>
      <tr><td style="padding:20px 6px 0;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.65;color:#6b6e76">
        Tu n’as pas fait cette demande ? Ne clique pas et écris-nous à contact@getcaldra.com.<br><br>Caldra · <a href="https://getcaldra.com" style="color:#6b6e76;text-decoration:underline">getcaldra.com</a> · <a href="mailto:contact@getcaldra.com" style="color:#6b6e76;text-decoration:underline">contact@getcaldra.com</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>
```

---

## 5. Invite user (invitation)

**Subject :** `Ton accès à Caldra est prêt`

```html
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>Caldra</title>
</head>
<body style="margin:0;padding:0;background:#000000;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px">Accepte l’invitation pour ouvrir ton espace Caldra.&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#000000" style="background:#000000">
  <tr><td align="center" style="padding:36px 14px 40px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
      <tr><td style="padding:0 6px 20px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
        <a href="https://getcaldra.com" style="text-decoration:none"><span style="font-size:13px;font-weight:600;letter-spacing:8px;color:#ffffff">CALDRA</span><span style="font-size:7px;font-weight:600;letter-spacing:3px;color:#9984d8;vertical-align:middle">SESSION</span></a>
      </td></tr>
      <tr><td bgcolor="#0c0d10" style="background:#0c0d10;border:1px solid #1f2026;border-radius:16px;padding:30px 28px 26px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<p style="margin:0 0 10px;font-size:11px;line-height:1.4;letter-spacing:.12em;text-transform:uppercase;font-weight:500;color:#9984d8">Invitation</p>
<h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;font-weight:600;letter-spacing:-.01em;color:#ffffff">Ton accès à Caldra est prêt</h1>
<p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:#d9dbe0">Caldra suit chacun de tes trades en direct et te prévient quand ton comportement s’écarte de ton plan. Accepte l’invitation pour ouvrir ton espace.</p>

<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 6px">
  <tr><td bgcolor="#ffffff" style="border-radius:10px">
    <a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite" style="display:inline-block;padding:13px 22px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;font-weight:500;line-height:1;color:#000000;text-decoration:none;border-radius:10px">Accepter l’invitation</a>
  </td></tr>
</table>
<p style="margin:14px 0 0;font-size:12px;line-height:1.6;color:#6b6e76">Si le bouton ne s'ouvre pas, copie ce lien dans ton navigateur :<br><a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite" style="color:#9a9ca3;word-break:break-all;text-decoration:underline">{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite</a></p>
      </td></tr>
      <tr><td style="padding:20px 6px 0;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.65;color:#6b6e76">
        Tu ne t’attendais pas à cette invitation ? Ignore simplement cet email.<br><br>Caldra · <a href="https://getcaldra.com" style="color:#6b6e76;text-decoration:underline">getcaldra.com</a> · <a href="mailto:contact@getcaldra.com" style="color:#6b6e76;text-decoration:underline">contact@getcaldra.com</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>
```

---

## 6. Reauthentication (code de confirmation)

**Subject :** `Ton code de confirmation Caldra`

```html
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>Caldra</title>
</head>
<body style="margin:0;padding:0;background:#000000;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px">Ton code pour confirmer l’opération en cours sur Caldra.&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#000000" style="background:#000000">
  <tr><td align="center" style="padding:36px 14px 40px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
      <tr><td style="padding:0 6px 20px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
        <a href="https://getcaldra.com" style="text-decoration:none"><span style="font-size:13px;font-weight:600;letter-spacing:8px;color:#ffffff">CALDRA</span><span style="font-size:7px;font-weight:600;letter-spacing:3px;color:#9984d8;vertical-align:middle">SESSION</span></a>
      </td></tr>
      <tr><td bgcolor="#0c0d10" style="background:#0c0d10;border:1px solid #1f2026;border-radius:16px;padding:30px 28px 26px;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<p style="margin:0 0 10px;font-size:11px;line-height:1.4;letter-spacing:.12em;text-transform:uppercase;font-weight:500;color:#9984d8">Vérification</p>
<h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;font-weight:600;letter-spacing:-.01em;color:#ffffff">Ton code de confirmation</h1>
<p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:#d9dbe0">Saisis ce code dans Caldra pour confirmer l’opération en cours. Il ne sert qu’une fois.</p>

<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 18px">
  <tr><td bgcolor="#15161a" style="background:#15161a;border:1px solid #1f2026;border-radius:12px;padding:16px 22px;font-size:30px;line-height:1;font-weight:600;letter-spacing:8px;color:#ffffff">{{ .Token }}</td></tr>
</table>
      </td></tr>
      <tr><td style="padding:20px 6px 0;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.65;color:#6b6e76">
        Tu n’es pas à l’origine de cette demande ? Change ton mot de passe et écris-nous à contact@getcaldra.com.<br><br>Caldra · <a href="https://getcaldra.com" style="color:#6b6e76;text-decoration:underline">getcaldra.com</a> · <a href="mailto:contact@getcaldra.com" style="color:#6b6e76;text-decoration:underline">contact@getcaldra.com</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>
```
