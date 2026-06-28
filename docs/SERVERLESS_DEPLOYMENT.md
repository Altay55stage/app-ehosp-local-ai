# eHosp en serverless

L’application peut rester complètement serverless côté infrastructure:

- mobile Expo / React Native;
- Firebase Auth;
- Firebase Realtime Database;
- Firebase Cloud Functions v2 pour Stripe, webhooks, IA backend et opérations sensibles;
- Stripe Checkout / Stripe Connect;
- aucun serveur Express à maintenir.

## Pourquoi une Function est quand même nécessaire

Stripe, les webhooks et les virements utilisent des clés secrètes. Ces clés ne doivent jamais être dans l’application mobile.

La solution serverless est donc:

```text
App mobile -> Firebase Cloud Function -> Stripe / Firebase Admin
```

Il n’y a pas de serveur à administrer: Firebase déploie et scale automatiquement la Function.

## Fichiers ajoutés

```text
firebase.json
functions/index.js
functions/server.js
functions/package.json
scripts/sync-serverless-functions.sh
```

`backend/server.js` reste utile pour test local. `functions/server.js` est la version déployée en serverless.

Avant déploiement:

```bash
npm --prefix functions run sync
npm --prefix functions run lint
```

## Secrets Firebase à configurer

Depuis la racine du projet:

```bash
firebase functions:secrets:set STRIPE_SECRET_KEY
firebase functions:secrets:set STRIPE_WEBHOOK_SECRET
firebase functions:secrets:set STRIPE_EHOSP_PLUS_MONTHLY_PRICE_ID
firebase functions:secrets:set STRIPE_EHOSP_PLUS_ANNUAL_PRICE_ID
firebase functions:secrets:set EHOSP_MOBILE_RETURN_URL
firebase functions:secrets:set EHOSP_PUBLIC_APP_URL
firebase functions:secrets:set FIREBASE_DATABASE_URL
```

Valeurs attendues:

```bash
EHOSP_MOBILE_RETURN_URL=ehosp-app://stripe
EHOSP_PUBLIC_APP_URL=https://ehosp.app
FIREBASE_DATABASE_URL=https://<project-id>-default-rtdb.<region>.firebasedatabase.app
```

## Déploiement

```bash
npm --prefix functions install
npm --prefix functions run sync
npm --prefix functions run lint
firebase deploy --only functions
```

La Function sera exposée sous une URL de ce type:

```text
https://europe-west1-<project-id>.cloudfunctions.net/api
```

Dans `.env` mobile:

```bash
EXPO_PUBLIC_BACKEND_URL=https://europe-west1-<project-id>.cloudfunctions.net/api
```

Puis rebuild l’app.

## Webhook Stripe

Dans Stripe Dashboard, créer un endpoint:

```text
https://europe-west1-<project-id>.cloudfunctions.net/api/payments/stripe/webhook
```

Événements:

```text
checkout.session.completed
payment_intent.succeeded
```

Copier le `Signing secret` dans:

```bash
firebase functions:secrets:set STRIPE_WEBHOOK_SECRET
```

## Flux supportés

- Consultation réelle payée après réponse médecin.
- Abonnement eHosp+ via Checkout Stripe.
- Confirmation serveur après retour mobile.
- Confirmation automatique via webhook Stripe.
- Stripe Connect Express pour médecins validés.
- Virement médecin via Stripe Connect.
- Retrait plateforme réservé à `altaycevik@gmail.com`.
- Lecture revenus autorisée aussi à `omerarifozkan@gmail.com`.

## Point App Store

Stripe convient pour les consultations réelles et les services médicaux impliquant un professionnel. Pour un abonnement purement numérique eHosp+, Apple peut exiger In-App Purchase sur iOS. La Function est prête pour Stripe, mais la stratégie App Store doit être validée avant publication.
