# eHosp IA - Checklist publication App Store

## Éditeur

- Nom commercial: Altay INVEST
- Éditeur légal: CEVIK ALTAY
- Forme: Entrepreneur individuel, micro-entreprise
- SIREN: 990 640 070
- SIRET: 990 640 070 00019
- TVA: FR78990640070
- RCS: 990 640 070 R.C.S. Belfort
- Contact support: altayinvestpro@gmail.com
- Pays: France

## Abonnements

Produits à créer dans App Store Connect:

- `ehosp_plus_monthly_1499`
  - eHosp Plus
  - 14,99 EUR / mois
  - Sans engagement

- `ehosp_plus_annual_commitment_999`
  - eHosp Plus Annuel
  - 9,99 EUR / mois
  - Engagement 12 mois

Important: pour les fonctionnalités numériques iOS, utiliser les achats intégrés Apple/StoreKit. Stripe ne doit pas être appelé directement depuis l'app iOS pour débloquer des fonctionnalités numériques.

## Paiements consultations réelles

Les consultations avec médecin réel sont séparées des abonnements numériques.

Architecture:

1. Le médecin répond.
2. La consultation devient payable.
3. Le patient autorise Apple Pay.
4. Le backend transmet le token Apple Pay à un acquéreur bancaire compatible.
5. eHosp suit les montants patient, médecin et plateforme.

Variables serveur:

```env
APPLE_PAY_PROCESSOR_CHARGE_URL=
APPLE_PAY_PROCESSOR_PAYOUT_URL=
APPLE_PAY_PROCESSOR_API_KEY=
```

## Stripe

Ne jamais mettre une clé secrète Stripe dans l'app mobile, dans Git ou dans App Store Connect côté client.

Variables serveur uniquement:

```env
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_EHOSP_PLUS_MONTHLY_PRICE_ID=
STRIPE_EHOSP_PLUS_ANNUAL_COMMITMENT_PRICE_ID=
```

Si une clé live a été copiée dans un chat, document ou outil non sécurisé, la régénérer dans Stripe avant publication.

## Admin

Emails fondateurs:

- altaycevik@gmail.com: accès admin + retrait fonds eHosp
- omerarifozkan@gmail.com: accès admin lecture revenus eHosp

Règle app:

- l'espace admin est visible seulement sur le profil principal `main`;
- les profils familiaux secondaires ne voient pas l'administration, même sur un compte fondateur.

## Santé et conformité

À garder dans la description App Store:

- eHosp IA est un démonstrateur et assistant de préparation santé.
- eHosp IA ne remplace pas un médecin.
- Les signaux HealthKit/Health Connect sont lus uniquement avec autorisation du patient.
- Les données manquantes sont affichées comme manquantes, jamais simulées.
- En cas d'urgence, l'utilisateur doit appeler les services d'urgence locaux.

## Fonctionnalité différenciante

HealthOS Agent:

- graphe santé personnel;
- RAG médical et sources visibles;
- MCP pour actions métier eHosp;
- Health Drift Engine;
- Health Twin;
- préparation médecin réel;
- données manquantes explicites;
- abonnement au niveau du compte, partagé avec les profils familiaux.
