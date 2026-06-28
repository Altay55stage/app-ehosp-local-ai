# Configuration Stripe eHosp

## Variables backend obligatoires

```bash
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
FIREBASE_SERVICE_ACCOUNT_JSON={"type":"service_account",...}
FIREBASE_DATABASE_URL=https://...
EHOSP_MOBILE_RETURN_URL=ehosp-app://stripe
EHOSP_PUBLIC_APP_URL=https://ehosp.app
```

## Prix eHosp+

Option recommandée: créer les prix dans Stripe Dashboard puis renseigner:

```bash
STRIPE_EHOSP_PLUS_MONTHLY_PRICE_ID=price_...
STRIPE_EHOSP_PLUS_ANNUAL_PRICE_ID=price_...
```

Si ces variables sont absentes, le backend crée une session Checkout avec `price_data`.

Attention App Store: sur iOS, un abonnement numérique peut devoir passer par In-App Purchase. Stripe est adapté aux consultations médicales réelles, aux services hors app et aux paiements web. Avant publication, valider la stratégie abonnement avec les règles Apple.

## Webhook Stripe

Endpoint:

```text
POST /payments/stripe/webhook
```

Événements à activer:

```text
checkout.session.completed
payment_intent.succeeded
```

Le webhook confirme:

- paiement d’une consultation réelle;
- activation eHosp+ après Checkout;
- références Stripe enregistrées dans Firebase.

## Consultations réelles

Flux:

1. Patient envoie un dossier à un médecin validé.
2. Médecin répond.
3. La consultation devient `scheduled`.
4. Le patient paie via Stripe Checkout.
5. Le backend confirme et marque la consultation `paid`.
6. Le médecin demande son virement via Stripe Connect.
7. L’admin propriétaire peut déclencher le payout plateforme.

## Médecins

Les médecins doivent passer par Stripe Connect Express:

```text
POST /payments/doctors/stripe-connect/onboarding
```

Le backend crée ou réutilise le compte Connect, puis renvoie un lien d’onboarding Stripe.

## Admins

- `altaycevik@gmail.com`: peut voir et transférer les fonds eHosp.
- `omerarifozkan@gmail.com`: peut voir les fonds, sans retrait.

## Sécurité

- La clé secrète Stripe reste uniquement côté backend.
- L’app mobile appelle le backend avec Firebase ID token.
- Les sessions Checkout sont confirmées côté serveur avant modification Firebase.
- Le webhook Stripe est vérifié avec `STRIPE_WEBHOOK_SECRET`.
