# Réponse Apple Review - eHosp IA 1.0

## État avant resoumission

- Nouveau build à utiliser: `1.0.0 (9)`.
- Sign in with Apple est ajouté et testé.
- Compte démo créé:
  - Email: `apple.review@ehosp.fr`
  - Mot de passe: `Review-eHosp-2026!`
- Abonnement à soumettre avec la version:
  - Groupe: `eHosp Plus`
  - Product ID: `ehosp_plus_monthly_1499`
  - Durée: `1 mois`
  - Prix: `14,99 EUR`

Ne pas soumettre l’offre annuelle pour cette version tant que le produit App Store Connect correspondant n’existe pas.

## Points corrigés après le rejet du 18 juin 2026

- PassKit / Apple Pay consultation: le module natif PassKit a été retiré du target iOS pour cette version. Les consultations réelles restent en préparation bancaire et ne sont pas vendues dans ce binaire.
- eHosp+: l’app n’affiche plus que le produit réellement créé dans App Store Connect: `ehosp_plus_monthly_1499`.
- Consentement IA: avant le premier appel à Mistral AI, l’app explique les données envoyées, le destinataire et demande l’autorisation explicite.
- Citations médicales: chaque réponse IA affiche “Sources et vérification” avec liens officiels faciles à ouvrir: HAS, OMS, MedlinePlus, PubMed et sources RAG/MCP disponibles.
- Liens abonnement: l’écran eHosp+ affiche le prix, la durée, la nature auto-renouvelable, le lien confidentialité et le lien EULA.
- Compte démo Apple: le profil médical du compte `apple.review@ehosp.fr` est prérempli automatiquement pour éviter le blocage “profil médical incomplet”.
- Documents démo Apple: deux PDF fictifs sont fournis dans `output/pdf/`.

## Guideline 4.8 - Login Services

Réponse à coller:

Hello,

We have added Sign in with Apple as an equivalent login option next to Google and email/password. Sign in with Apple limits data collection to name and email, allows users to hide their email address, and does not collect app interactions for advertising purposes.

The new build displays “Continuer avec Apple” on the login and registration screens.

## Guideline 2.1(a) - Demo account

À renseigner dans App Review Information:

- Username: `apple.review@ehosp.fr`
- Password: `Review-eHosp-2026!`

Important: ce compte doit être créé dans Firebase Authentication avant la resoumission, puis configuré avec un profil principal, CGU acceptées et calibration terminée.

Notes à coller:

Demo account has access to the main patient workflow, Dr IA, HealthOS Agent, SOS, patient record, connected health page, real doctor portal demonstration flow, and eHosp+ subscription screen. Some medical sensor features require device permissions and real HealthKit/Health Connect data; the app displays available data only after user authorization.

## Guideline 2.1 - Third-party AI service

Réponse à coller:

Yes. When the user sends a message, symptom description, document, or image for AI analysis, the app may send the relevant user-provided content and selected health context to Mistral AI in order to generate the response.

The information sent can include: the user’s current message, declared patient profile information, symptoms, allergies, treatments, medical history entered by the user, selected family profile context when relevant, connected health signals only after user permission, and attachments explicitly selected by the user.

The app does not send data for advertising. The AI is used to help prepare explanations, triage guidance, source-based summaries, RAG/MCP context, and medical handoff summaries. eHosp IA does not replace a doctor and does not provide autonomous diagnosis.

## Abonnement eHosp+

Premier abonnement à joindre à la version dans App Store Connect:

- Groupe: `eHosp Plus`
- Product ID actuel: `ehosp_plus_monthly_1499`
- Nom d’affichage conseillé: `eHosp+`
- Description conseillée: `Débloquez HealthOS Agent, Dr IA avancé, les sources RAG/MCP, les analyses de documents, le suivi familial et les synthèses médecin.`
- Capture: utiliser une capture de l’écran eHosp+ dans l’app.

Dans App Store Connect, aller sur la page de la version iOS 1.0, section “Achats intégrés et abonnements”, puis sélectionner cet abonnement avant de resoumettre.

Si l’app affiche “Abonnement App Store introuvable”, vérifier dans App Store Connect:

1. La localisation française du groupe d’abonnement est finalisée.
2. L’abonnement `ehosp_plus_monthly_1499` est en état `Prêt à soumettre`.
3. L’abonnement est ajouté à la version iOS dans “Achats intégrés et abonnements”.
4. Le build sélectionné est bien le dernier build uploadé.

## Guideline 5.1.1(i) / 5.1.2(i) - Consentement IA tierce

Réponse à coller:

Hello,

We revised the app to show an explicit in-app permission prompt before any personal health data is sent to the third-party AI provider.

The prompt identifies the provider as Mistral AI and discloses the categories of data that may be sent: the user’s message, selected medical attachments, useful health profile context, treatments, allergies, AI calibration, family context if provided, and connected health signals only if the user authorized them. The app states that this data is used only to generate the eHosp analysis and not for advertising.

If the user refuses, the AI request is not sent.

## Guideline 1.4.1 - Citations médicales

Réponse à coller:

Hello,

We added visible medical citations inside the AI response flow. Each AI answer includes a “Sources et vérification” section with official links that users can open, including HAS, WHO, MedlinePlus and PubMed, plus any RAG/MCP sources actually used for that answer. The app also clearly states that eHosp is not a replacement for a doctor or emergency service.

## Guideline 3.1.2(c) - Abonnement

Réponse à coller:

Hello,

The eHosp+ purchase screen now includes the auto-renewable subscription title, duration, monthly price, cancellation context, a functional Privacy Policy link, and a functional EULA link.

Privacy Policy: https://ehosp-prod-a2b84.web.app/privacy.html
EULA: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/

Also add the EULA link to the App Store description or EULA field before resubmitting.

## Guideline 2.1 - PassKit / Apple Pay

Réponse à coller:

Hello,

This build does not offer Apple Pay for consultations. The previous PassKit native module was removed from the iOS target for this submission. eHosp+ subscriptions use Apple In-App Purchase / StoreKit only.

## Guideline 2.1 - Documents médicaux de démonstration

Joindre ou fournir les fichiers suivants:

- `output/pdf/apple-review-demo-blood-test.pdf`
- `output/pdf/apple-review-demo-radiology-note.pdf`

Réponse à coller:

We included two fictitious demo medical documents for review: a sample blood test report and a sample radiology report. They contain no real patient data and are only intended to verify the medical document analysis workflow.
