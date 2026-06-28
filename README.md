# eHosp — Assistant IA Santé avec Mistral, RAG et MCP

eHosp est une application mobile Expo / React Native de démonstration pour un assistant médical intelligent. Le projet combine une interface mobile premium, un orchestrateur IA multi-spécialiste, une couche Mistral AI, un dossier patient connecté à Firebase, des capteurs smartphone et une architecture cible prête pour RAG et MCP.

> eHosp ne remplace pas un médecin. Le projet sert de démonstrateur d'ingénierie IA pour structurer les demandes médicales, orienter les utilisateurs, expliquer les réponses et préparer une architecture plus souveraine autour de données patient contrôlées.

## Objectif

Le but du projet est de montrer comment une application santé peut connecter un patient à une IA capable de:

- analyser une demande médicale en langage naturel;
- orienter automatiquement vers un spécialiste virtuel;
- intégrer le contexte patient et familial;
- expliquer la traçabilité médicale avec RAG, MCP et sources;
- traiter des images médicales ou d'ordonnances avec Mistral Vision;
- déclencher un triage d'urgence lisible;
- préparer une évolution vers RAG documentaire et outils MCP.

## Architecture Fonctionnelle

```mermaid
flowchart TD
  A["Application mobile Expo / React Native"] --> B["Redux Toolkit"]
  A --> C["Firebase Auth + Realtime Database"]
  A --> D["AgentOrchestrator"]
  D --> E["MistralAIService"]
  D --> F["Contexte patient et familial"]
  E --> G["Mistral chat completions"]
  A --> H["MistralVisionService"]
  H --> I["Mistral vision model"]
  A --> J["Capteurs smartphone"]
  J --> K["Camera: rythme cardiaque et scanner medication"]

  subgraph "Architecture IA cible"
    L["Backend Express / API clinique"] --> M["RAG HAS"]
    L --> N["Serveur MCP"]
    M --> O["Embeddings Mistral"]
    N --> P["get_patient_history"]
    N --> Q["check_doctor_planning"]
    N --> R["search_medical_guidelines"]
    N --> S["create_appointment"]
  end

  D -. "extension prévue" .-> L
```

## Ce Qui Est Implémenté Aujourd'hui

### Application mobile complète

- Expo SDK 54 / React Native 0.81.
- Navigation auth, onboarding, profil, accueil, chat, triage, famille, timeline et dossier médical.
- Redux Toolkit pour l'état global.
- NativeWind / Tailwind pour le design.
- Interface sombre blanche/grise, sans accents verts, avec contraste lisible.

### IA médicale avec Mistral

- `src/services/MistralAIService.ts` appelle l'API Mistral chat completions.
- `src/services/MistralVisionService.ts` gère l'analyse image / OCR par modèle vision.
- `src/ai/AgentOrchestrator.ts` construit le prompt système, injecte le contexte patient et parse une réponse JSON structurée.
- Routage automatique vers des spécialistes virtuels selon les symptômes.
- Score d'urgence et traçabilité médicale affichés dans le chat.
- Sentinel Background Health Agent, Health Twin, eHosp Reflex, Emergency Handoff QR et Medication Risk Radar.

### Données patient et famille

- Authentification email / mot de passe.
- Auth Google via Expo Auth Session.
- Stockage des profils, dossiers médicaux, historiques de chat et données famille dans Firebase Realtime Database.
- Analyse des antécédents personnels et familiaux pour adapter les réponses.

### Capteurs et multimodal

- Scanner médicament avec caméra.
- OCR d'ordonnance / boîte de médicament via Mistral Vision.
- Ajout du médicament détecté dans le dossier patient.
- Mesure expérimentale de fréquence cardiaque via caméra.
- Envoi d'images au chat IA pour analyse multimodale.

### Sécurité et consentement

- Onboarding RGPD.
- CGU embarquées avec `cgu-ehosp.pdf`.
- Authentification biométrique via `expo-local-authentication`.
- Rappel important: les clés API restent dans `.env`, ignoré par Git.

### Health Twin et agent de parcours

eHosp ajoute une couche de production orientée hôpital, sans simulation:

- `Health Twin`: jumeau santé construit uniquement avec les données réelles disponibles: profil, constantes eHosp, HealthKit ou Health Connect si autorisés.
- `Care Path Agent`: propose la prochaine action utile: fiche accueil, Red Flag Sentinel, revue traitements ou connexion de données manquantes.
- `Emergency Handoff QR`: QR de transmission construit depuis le dossier réel du patient, avec allergies, traitements, antécédents et signaux disponibles.
- `Medication Risk Radar`: vérifie la complétude traitements / allergies / antécédents et prépare une revue médicale, sans inventer d'interaction médicamenteuse.
- `Hospital Intake Mode`: génère une fiche claire pour l'accueil médical ou une consultation.

Si HealthKit / Health Connect ne sont pas disponibles, l'application indique explicitement qu'un build natif est requis. Elle ne crée pas de fausses constantes.

## RAG: Retrieval-Augmented Generation

Le RAG est la couche prévue pour connecter l'IA à des sources médicales contrôlées, par exemple des recommandations HAS, OMS ou documents internes.

Dans l'architecture cible:

1. Les documents médicaux sont découpés en sections.
2. Chaque section est vectorisée avec un modèle d'embedding Mistral.
3. Les vecteurs sont indexés localement ou côté backend.
4. Une question patient déclenche une recherche sémantique.
5. Les extraits les plus pertinents sont injectés dans le prompt.
6. L'IA répond avec sources, raisonnement et niveau d'incertitude.

Objectif: réduire les hallucinations, rendre les réponses auditables et pouvoir citer des sources métier.

## MCP: Model Context Protocol

Le MCP est la couche cible qui permet à l'agent IA d'appeler des outils métier de façon standardisée. Au lieu d'avoir une IA qui parle seulement, l'agent peut demander des actions structurées à un serveur d'outils.

Outils MCP envisagés:

| Outil | Rôle |
| --- | --- |
| `get_patient_history` | Récupérer le dossier patient et les constantes |
| `search_medical_guidelines` | Interroger la base RAG HAS / documents médicaux |
| `check_doctor_planning` | Vérifier la disponibilité d'un spécialiste |
| `create_appointment` | Préparer ou enregistrer un rendez-vous |
| `summarize_consultation` | Résumer une consultation pour la timeline |

Cette séparation rend le système plus robuste: le LLM raisonne, mais les actions sensibles passent par des outils contrôlés.

## Stack Technique

| Couche | Technologies |
| --- | --- |
| Mobile | Expo SDK 54, React Native, React 19 |
| Etat | Redux Toolkit, React Redux |
| Navigation | React Navigation native stack, tabs, drawer |
| UI | NativeWind, TailwindCSS, Expo Linear Gradient |
| IA texte | Mistral AI chat completions |
| IA vision | Mistral vision model |
| Auth / data | Firebase Auth, Firebase Realtime Database |
| Capteurs | Expo Camera, Expo AV, Expo Image Picker |
| Sécurité | Expo Local Authentication, Secure Store |
| Notifications | Expo Notifications |
| Architecture cible | RAG, MCP, backend clinique, embeddings |

## Fonctionnalités Principales

### Dr. IA multi-spécialiste

L'utilisateur décrit ses symptômes. L'orchestrateur choisit le bon angle médical et peut recommander un spécialiste comme cardiologie, dermatologie, infectiologie, pédiatrie ou urgences.

### Triage d'urgence

Un écran dédié permet de sélectionner la zone douloureuse, l'intensité, la durée et les symptômes. Le score d'urgence produit une interface claire et peut orienter vers le 15 / 112 selon le contexte.

### Chat médical explicable

Chaque réponse peut contenir:

- une réponse patient courte;
- un raisonnement clinique;
- des sources générales;
- un score d'urgence;
- un spécialiste recommandé.

### Dossier médical

Le patient peut renseigner âge, sexe, poids, taille, allergies, traitements, maladies chroniques, pays de naissance et pays de résidence. Ce contexte est injecté dans l'orchestrateur.

### Famille et risque héréditaire

Les profils famille sont pris en compte pour repérer des liens possibles: antécédents, allergies, contexte génétique ou contagieux.

### Scanner intelligent de médicaments

La caméra capture une boîte ou ordonnance. Mistral Vision extrait le texte puis Mistral structure le nom et le dosage.

### Biométrie

Face ID / Touch ID renforcent l'accès aux données de santé.

### Timeline médicale

Les consultations, événements d'onboarding et informations médicales peuvent être affichés dans une timeline patient.

## Scénario de Démonstration

Prompt à tester dans le chat:

```text
J'ai une forte douleur dans la poitrine depuis ce matin.
Peux-tu regarder mes antécédents et me dire si je dois consulter rapidement ?
```

Flux attendu:

1. L'orchestrateur détecte un symptôme cardiaque.
2. Le contexte patient est ajouté au prompt.
3. Le spécialiste virtuel cardiologie est recommandé.
4. Un score d'urgence élevé peut être affiché.
5. La réponse reste concise, humaine et explicable.
6. Dans la version RAG/MCP cible, les guides HAS et la disponibilité médecin seraient appelés par outils.

## Installation

### Prérequis

- Node.js 20+ ou 24+
- npm
- Expo CLI via `npx expo`
- Un compte Firebase
- Une clé Mistral AI
- Expo Go sur iPhone pour test mobile

### Installer les dépendances

```bash
npm install
```

### Variables d'environnement

Créer un fichier `.env` à la racine:

```env
EXPO_PUBLIC_FIREBASE_API_KEY=
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=
EXPO_PUBLIC_FIREBASE_PROJECT_ID=
EXPO_PUBLIC_FIREBASE_DATABASE_URL=
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
EXPO_PUBLIC_FIREBASE_APP_ID=
EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID=

MISTRAL_API_KEY=
EXPO_PUBLIC_MISTRAL_API_KEY=
EXPO_PUBLIC_MISTRAL_MODEL=mistral-large-latest
EXPO_PUBLIC_MISTRAL_VISION_MODEL=pixtral-large-latest

EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=
EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=

EXPO_PUBLIC_BACKEND_URL=http://localhost:3000
EXPO_PUBLIC_ALL_FREE=true
EXPO_PUBLIC_MAX_FAMILY_PROFILES=5
```

Ne jamais commiter `.env`.

## Lancement

### Web

```bash
npm run web
```

### iPhone avec Expo Go

```bash
npx expo start --lan --clear
```

Puis scanner le QR code avec Expo Go. L'iPhone et le Mac doivent être sur le même Wi-Fi.

Si le LAN bloque:

```bash
npx expo start --tunnel --clear
```

### iOS natif

```bash
npm run ios
```

### Android natif

```bash
npm run android
```

## Structure du Projet

```text
app-ehosp/
├── App.tsx
├── src/
│   ├── ai/
│   │   └── AgentOrchestrator.ts
│   ├── components/
│   │   ├── chat/
│   │   └── ui/
│   ├── navigation/
│   ├── screens/
│   │   ├── auth/
│   │   ├── chat/
│   │   ├── family/
│   │   ├── home/
│   │   ├── onboarding/
│   │   ├── records/
│   │   ├── sensors/
│   │   └── triage/
│   ├── services/
│   │   ├── FirebaseService.ts
│   │   ├── MistralAIService.ts
│   │   ├── MistralVisionService.ts
│   │   └── NotificationService.ts
│   └── store/
├── cgu-ehosp.pdf
├── tailwind.config.js
├── package.json
└── README.md
```

## Fichiers Clés

| Fichier | Rôle |
| --- | --- |
| `src/ai/AgentOrchestrator.ts` | Prompt clinique, routage spécialiste, contexte patient, parsing JSON |
| `src/services/MistralAIService.ts` | Client Mistral texte et streaming |
| `src/services/MistralVisionService.ts` | OCR et analyse image via Mistral Vision |
| `src/services/FirebaseService.ts` | Auth et Realtime Database |
| `src/screens/chat/ChatScreen.tsx` | Interface conversationnelle |
| `src/screens/triage/TriageScreen.tsx` | Triage urgence |
| `src/screens/sensors/MedicationScannerScreen.tsx` | Scanner médicament |
| `src/screens/records/ProfileScreen.tsx` | Dossier médical |
| `src/screens/family/FamilyScreen.tsx` | Analyse familiale IA |

## Limites

- Ce n'est pas un dispositif médical certifié.
- L'IA ne pose pas de diagnostic.
- Les réponses doivent rester supervisées par un professionnel.
- La couche RAG/MCP est documentée comme architecture cible à brancher côté backend.
- Firebase est utilisé pour la démonstration; une version souveraine pourrait migrer vers stockage local chiffré et backend dédié.

## Roadmap

- Backend Express clinique.
- Base locale SQLite ou SQLCipher.
- Index RAG de documents HAS.
- Serveur MCP avec outils métier.
- Journal d'audit des appels IA.
- Mode modèle local type Llama / Mistral local.
- Portail praticien.
- Tests unitaires et tests d'intégration sur le pipeline IA.

## Ce Que Ce Projet Démontre

- Conception d'une application mobile IA complète.
- Orchestration de prompts médicaux structurés.
- Intégration Mistral texte et vision.
- Gestion du contexte patient.
- Interface mobile utilisable sur iPhone.
- Design lisible adapté aux données de santé.
- Préparation réaliste vers une architecture RAG + MCP.

## Licence

Projet de démonstration technique, usage éducatif et présentation professionnelle.

Développé par Altay Cevik.
