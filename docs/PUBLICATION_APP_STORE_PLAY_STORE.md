# Publication eHosp - Apple Developer payant, iOS, APK et Android

Ce fichier sert de plan complet pour passer eHosp du mode prototype/dev build au mode publication. Il est volontairement pratique: quoi modifier, quoi verifier, quelle commande lancer, et quoi eviter.

Derniere mise a jour: 2026-06-05.

## Objectif

Publier eHosp comme application mobile de production:

- iOS sur App Store / TestFlight avec un compte Apple Developer payant.
- Android sur Google Play avec un Android App Bundle `.aab`.
- APK Android pour test direct hors Play Store.
- Build local possible via Xcode pour iOS.
- Build local possible via Gradle pour Android.
- Build cloud recommande via EAS Build pour simplifier les certificats.

Sources officielles utiles:

- Apple - activer les capacites d'une app: https://developer.apple.com/help/account/manage-identifiers/enable-app-capabilities
- Apple - Apple Pay et Merchant ID: https://developer.apple.com/help/account/capabilities/configure-apple-pay
- Apple - gestion de la confidentialite App Store: https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy
- Apple - details de confidentialite App Store: https://developer.apple.com/app-store/app-privacy-details/
- Expo - build projet pour les stores: https://docs.expo.dev/deploy/build-project/
- Expo - config EAS avec `eas.json`: https://docs.expo.dev/build/eas-json/
- Expo - creer un APK: https://docs.expo.dev/build-reference/apk/
- Google Play - App Bundle requis pour nouvelles apps: https://support.google.com/googleplay/android-developer/answer/9844279

## Etat actuel du projet

Le projet est dans:

```bash
/Users/altaycevik/Desktop/app-ehosp copie 2
```

Attention: ce chemin contient des espaces. On a deja vu que certains scripts natifs iOS cassent avec ce chemin (`app-ehosp copie 2`). Avant une publication propre, il faut renommer/copier le dossier sans espace:

```bash
/Users/altaycevik/Desktop/app-ehosp
```

ou:

```bash
/Users/altaycevik/Desktop/app-ehosp-prod
```

Commandes conseillees:

```bash
cd /Users/altaycevik/Desktop
cp -R "app-ehosp copie 2" app-ehosp-prod
cd app-ehosp-prod
rm -rf ios/Pods ios/Podfile.lock .expo
npm install
npx pod-install ios
```

Pourquoi c'est important:

- Le script `expo-constants` peut casser si le chemin contient des espaces.
- Le script React Native `Bundle React Native code and images` peut casser si le chemin contient des espaces.
- Les patches faits dans `ios/Pods` sont temporaires et peuvent disparaitre apres `pod install`.

## Correctif important: `ExpoFontLoader`

Erreur observee:

```text
[runtime not ready]: Error: Cannot find native module 'ExpoFontLoader'
```

Cause probable:

- `@expo/vector-icons` charge `expo-font`.
- Le JS attend le module natif `ExpoFontLoader`.
- Le dev build installe sur l'iPhone ne contient pas encore `expo-font`.

Correction:

```bash
npx expo install expo-font
npx pod-install ios
npx expo run:ios --device
```

Si l'app etait deja installee sur l'iPhone, supprimer l'app puis relancer un build natif.

## Configuration Apple Developer payant

Avec un compte Apple Developer payant, il faudra remettre proprement les capacites qui avaient ete retirees pour le compte gratuit.

### 1. Verifier le Bundle ID

Bundle ID actuel:

```text
fr.ehosp.app
```

Il doit etre identique partout:

- `app.json` -> `expo.ios.bundleIdentifier`
- Xcode -> Target eHosp -> Signing & Capabilities
- Apple Developer Portal -> Identifiers
- App Store Connect -> nouvelle app

Ne pas changer ce Bundle ID sans raison. C'est l'identite definitive de l'app.

### 2. Activer les capacites Apple necessaires

Dans Apple Developer Portal:

```text
Certificates, Identifiers & Profiles
Identifiers
fr.ehosp.app
Capabilities
```

Capacites a envisager:

- HealthKit: indispensable pour donnees sante iOS.
- Background Modes: utile pour certaines lectures/taches limitees, mais iOS reste strict.
- Push Notifications: indispensable pour notifications serveur.
- Associated Domains: utile si liens universels, redirection web, reset password.
- Sign in with Apple: souvent attendu si connexion Google est proposee.
- Apple Pay: seulement si vrai paiement Apple Pay, pas pour simulation.
- App Groups: seulement si widgets iOS natifs partagent des donnees avec l'app.

Apple indique que certaines capacites demandent des etapes supplementaires, notamment Apple Pay, App Groups et Push Notifications. Il faudra regenerer les provisioning profiles apres activation.

### 3. Apple Pay sans Stripe

Le paiement consultation eHosp utilise Apple Pay cote iPhone avec un module natif PassKit, sans dependance Stripe.

Pour le rendre encaissable en production:

1. Creer un Merchant ID dans Apple Developer.
2. Activer Apple Pay sur l'App ID `fr.ehosp.app`.
3. Creer/configurer le certificat de paiement Apple Pay.
4. Brancher un connecteur bancaire/acquereur compatible Apple Pay cote backend: banque directe, Adyen, Worldline, PayPlug, Mollie, etc.
5. Renseigner les variables backend:

```text
APPLE_PAY_PROCESSOR_CHARGE_URL=
APPLE_PAY_PROCESSOR_PAYOUT_URL=
APPLE_PAY_PROCESSOR_API_KEY=
```

6. Rebuild natif:

```bash
rm -rf ios/Pods ios/Podfile.lock
npx pod-install ios
npx expo run:ios --device
```

Important: Apple Pay ne remplace pas une banque. Apple Pay autorise et chiffre le paiement; le backend eHosp doit transmettre le token Apple Pay a un acquereur bancaire pour encaisser reellement.

### 4. Push Notifications

Actuellement `expo-notifications` a ete retire pour que le compte Apple personnel puisse builder.

Pour la production:

```bash
npx expo install expo-notifications
```

Puis verifier `app.json` si necessaire:

```json
[
  "expo-notifications",
  {
    "icon": "./assets/notification-icon.png",
    "color": "#0F172A"
  }
]
```

Cote Apple Developer:

- Activer Push Notifications sur l'App ID.
- Laisser Xcode/EAS gerer les certificats APNs si possible.
- Tester avec TestFlight, pas seulement en local.

Attention: pour une app sante, les notifications doivent etre formulees prudemment. Ne jamais envoyer une notification qui ressemble a un diagnostic certain ou une injonction medicale sans contexte.

### 5. Widgets iOS

Les widgets iOS ne sont pas de simples composants React Native. Il faut des extensions natives iOS.

Pour des widgets production:

- Creer une target Widget Extension dans Xcode.
- Activer App Groups pour partager une petite quantite de donnees entre app et widget.
- Ne pas mettre de donnees medicales sensibles en clair dans le widget.
- Afficher des resumes neutres: prochaine action, connexion capteur, rendez-vous, statut discret.

Exemple de widgets utiles eHosp:

- Widget "Suivi du jour": rappel traitement, prochain rendez-vous, statut dossier.
- Widget "SOS discret": bouton d'ouverture rapide de la fiche urgence.
- Widget "Connecte": etat HealthKit/montre/capteurs.
- Widget "Medecin reel": dernier statut de consultation, sans details sensibles.

## Fichiers a modifier avant publication

### `app.json`

Verifier:

```json
{
  "expo": {
    "name": "eHosp",
    "slug": "app-ehosp",
    "scheme": "ehosp-app",
    "version": "1.0.0",
    "ios": {
      "bundleIdentifier": "fr.ehosp.app",
      "supportsTablet": true
    },
    "android": {
      "package": "fr.ehosp.app"
    }
  }
}
```

A ajouter pour production:

- `privacy` si besoin.
- `extra.eas.projectId` apres `eas init`.
- `android.versionCode`.
- `ios.buildNumber`.
- Permissions texte propres, grand public, sans jargon technique.

Exemple:

```json
"ios": {
  "bundleIdentifier": "fr.ehosp.app",
  "buildNumber": "1",
  "supportsTablet": true,
  "infoPlist": {
    "NSCameraUsageDescription": "eHosp utilise la camera uniquement pour joindre un document medical ou une image utile a votre dossier.",
    "NSMicrophoneUsageDescription": "eHosp utilise le micro uniquement lorsque vous choisissez de dicter un message.",
    "NSLocationWhenInUseUsageDescription": "eHosp utilise votre position uniquement si vous choisissez de contextualiser une urgence ou une orientation locale."
  }
},
"android": {
  "package": "fr.ehosp.app",
  "versionCode": 1
}
```

### `.env`

Ne jamais publier les secrets dans GitHub.

Variables sensibles a sortir du client:

- `MISTRAL_API_KEY`
- cles backend privees
- cles du connecteur bancaire Apple Pay
- RPC prive
- secrets Firebase admin

Pour une vraie production, l'app mobile ne doit pas appeler Mistral directement avec une cle privee. Elle doit appeler ton backend eHosp:

```text
App mobile -> Backend eHosp -> Mistral / RAG / MCP / Paiement
```

Le mobile peut garder seulement des cles publiques:

- Firebase public client config
- URL backend

### `eas.json`

Configuration conseillee:

```json
{
  "cli": {
    "version": ">= 14.0.0"
  },
  "build": {
    "development": {
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      }
    },
    "production": {
      "autoIncrement": true,
      "android": {
        "buildType": "app-bundle"
      }
    }
  },
  "submit": {
    "production": {}
  }
}
```

Pourquoi:

- `preview` genere un APK pour test direct.
- `production` genere un AAB pour Google Play.
- Google Play demande les Android App Bundles pour les nouvelles apps.

## Build iOS avec Xcode

Oui, tu peux faire le build directement avec Xcode.

### Methode interface Xcode

1. Ouvrir:

```bash
open ios/eHosp.xcworkspace
```

2. Dans Xcode:

```text
Target eHosp
Signing & Capabilities
Team: ton compte Apple Developer payant
Automatically manage signing: active
Bundle Identifier: fr.ehosp.app
```

3. Choisir un device reel ou "Any iOS Device".
4. Pour TestFlight/App Store:

```text
Product -> Archive
Distribute App
App Store Connect
Upload
```

### Methode terminal Xcode

Build Debug sur iPhone:

```bash
xcodebuild \
  -workspace ios/eHosp.xcworkspace \
  -scheme eHosp \
  -configuration Debug \
  -destination 'id=UDID_IPHONE' \
  -allowProvisioningUpdates \
  build
```

Installer l'app generee:

```bash
xcrun devicectl device install app \
  --device UDID_IPHONE \
  "$HOME/Library/Developer/Xcode/DerivedData/eHosp-*/Build/Products/Debug-iphoneos/eHosp.app"
```

Lancer:

```bash
xcrun devicectl device process launch \
  --device UDID_IPHONE \
  fr.ehosp.app
```

Si iOS refuse:

```text
Reglages -> General -> VPN et gestion de l'appareil -> faire confiance au profil developpeur
```

### Archive App Store en terminal

```bash
xcodebuild \
  -workspace ios/eHosp.xcworkspace \
  -scheme eHosp \
  -configuration Release \
  -destination 'generic/platform=iOS' \
  -archivePath build/eHosp.xcarchive \
  -allowProvisioningUpdates \
  archive
```

Export IPA:

```bash
xcodebuild \
  -exportArchive \
  -archivePath build/eHosp.xcarchive \
  -exportPath build/ios-release \
  -exportOptionsPlist ios/ExportOptions.plist \
  -allowProvisioningUpdates
```

Il faudra creer `ios/ExportOptions.plist` selon le mode:

- `app-store-connect` pour App Store/TestFlight.
- `development` pour test local.
- `ad-hoc` pour distribution interne hors App Store avec UDID.

## Build iOS avec EAS

Recommande pour eviter les galeres de certificats:

```bash
npm install -g eas-cli
eas login
eas init
eas build:configure
```

Build TestFlight/App Store:

```bash
eas build -p ios --profile production
```

Soumettre:

```bash
eas submit -p ios --profile production
```

Avantages EAS:

- gere certificats/profiles plus facilement;
- evite les differences de machine;
- garde un historique des builds;
- utile pour Android et iOS dans le meme workflow.

## Build Android APK

Xcode ne peut pas generer un APK. Xcode sert a iOS/macOS/watchOS/tvOS. Pour Android il faut EAS ou Gradle/Android Studio.

### Methode simple avec EAS

Dans `eas.json`, ajouter:

```json
"preview": {
  "distribution": "internal",
  "android": {
    "buildType": "apk"
  }
}
```

Puis:

```bash
eas build -p android --profile preview
```

Le resultat sera un `.apk` telechargeable depuis le lien EAS.

Installer sur un telephone Android:

```bash
adb install chemin/vers/app.apk
```

### Methode locale avec Gradle

Si le dossier `android/` n'existe pas:

```bash
npx expo prebuild -p android
```

Build APK debug:

```bash
cd android
./gradlew assembleDebug
```

APK genere:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

Build APK release:

```bash
cd android
./gradlew assembleRelease
```

APK release genere:

```text
android/app/build/outputs/apk/release/app-release.apk
```

Attention: pour un APK release installable proprement, il faut une cle de signature Android.

## Build Android pour Google Play

Pour Google Play, il faut publier un `.aab`, pas un APK pour une nouvelle app.

Avec EAS:

```bash
eas build -p android --profile production
```

Si `production.android.buildType = "app-bundle"`, EAS sortira un `.aab`.

Avec Gradle:

```bash
cd android
./gradlew bundleRelease
```

Fichier genere:

```text
android/app/build/outputs/bundle/release/app-release.aab
```

## Backend obligatoire avant vraie publication

Pour eHosp, la production ne doit pas etre "mobile seulement".

Architecture cible:

```text
Mobile Expo / React Native
        |
        v
Backend Express.js / API eHosp
        |
        +-- Auth / Firebase
        +-- Mistral AI
        +-- RAG medical
        +-- MCP tools
        +-- Paiement
        +-- Portail medecin
        +-- Audit hash / blockchain-ready
```

Actions avant publication:

- Deplacer les appels Mistral sensibles cote backend.
- Ajouter rate limiting.
- Ajouter logs d'erreur anonymises.
- Ajouter monitoring.
- Ajouter consentement explicite pour chaque partage avec medecin reel.
- Chiffrer les donnees sensibles au repos.
- Separateur clair entre donnees patient, medecin, admin.
- Ne jamais envoyer un dossier patient a un medecin sans consentement.

## Sante, IA et App Store

eHosp doit etre presente comme:

```text
Assistant d'organisation, d'orientation, d'explication et de preparation medicale.
```

Ne jamais presenter l'app comme:

```text
Remplacement d'un medecin.
Diagnostic automatique certifie.
Dispositif medical autonome.
Urgence vitale garantie.
```

Textes a garder dans l'app:

- "En cas d'urgence, contactez les services d'urgence."
- "L'IA aide a organiser et expliquer les informations; elle ne remplace pas un professionnel de sante."
- "Les reponses doivent etre verifiees avec un professionnel de sante."

Avant App Store:

- Faire relire CGU et politique de confidentialite.
- Verifier la qualification reglementaire selon les pays vises.
- Pour la France/UE, evaluer si certaines fonctions peuvent entrer dans le cadre d'un dispositif medical logiciel.

## Confidentialite App Store

Dans App Store Connect, remplir les donnees collectees avec precision.

Categories probables pour eHosp:

- Health & Fitness / sante.
- Contact Info si email, nom, telephone.
- User Content si chat, documents, images medicales.
- Identifiers si Firebase UID, device id, push token.
- Diagnostics si logs crash.
- Financial Info si paiement reel.
- Location si urgence/contextualisation locale.

Ajouter:

- URL politique de confidentialite.
- URL support.
- Explication de suppression de compte.
- Export/suppression des donnees utilisateur.

Apple precise que les champs libres et enregistrements vocaux peuvent contenir des donnees de sante si l'utilisateur y saisit ce type d'information. Il faut donc declarer prudemment.

## Google Play

Pour Google Play:

- Creer compte Google Play Console.
- Package Android: `fr.ehosp.app`.
- Generer AAB.
- Remplir Data Safety.
- Fournir politique de confidentialite.
- Fournir compte de test si login obligatoire.
- Remplir questionnaire medical/sante si demande.
- Verifier target API level impose par Google Play au moment de publication.

Commande AAB:

```bash
eas build -p android --profile production
```

Commande APK test:

```bash
eas build -p android --profile preview
```

## Checklist avant publication

### Technique

- Dossier projet sans espace.
- `npx tsc --noEmit` passe.
- `npx expo-doctor` passe ou warnings compris.
- `expo-font` installe si `@expo/vector-icons` utilise.
- iOS build Debug sur vrai iPhone OK.
- iOS Archive Release OK.
- Android APK preview OK.
- Android AAB production OK.
- Pas de cle privee dans le client.
- Backend production configure.
- Firebase rules verifiees.
- Logs sans donnees sensibles.
- Crash reporting configure.

### UX

- Onboarding clair pour personnes agees.
- CGU accessibles et retour possible.
- Reset password fonctionnel.
- Suppression compte fonctionnelle.
- Texte grand public, pas de jargon technique.
- Sources medicales visibles dans le chat.
- Etat "ce que l'IA sait / ne sait pas" clair.
- Consentement clair avant partage medecin.

### Medical

- Pas de diagnostic certain.
- Pas de promesse "sauve des vies" dans les claims App Store.
- Messages urgence propres.
- IA toujours presentee comme aide.
- Sources officielles et RAG explique simplement.
- Escalade medecin reel claire.

### Paiement

- Prix affiches clairement.
- Aucun prelevement avant reponse medecin si c'est la regle produit.
- Facturation non transferable a un autre profil sans consentement legal.
- Paiement reel via backend + prestataire conforme.
- Apple Pay seulement si Merchant ID configure.
- Cle du connecteur bancaire jamais dans l'app.

### Admin / Medecins

- Admin visible seulement pour `altaycevik@gmail.com`.
- Verification medecin separee du compte patient.
- Documents medecins stockes securises.
- Validation admin auditee.
- Specialites triees.
- Disponibilites medecins controlees.
- Messagerie patient-medecin chiffree/auditee.

## Commandes rapides

### Installer dependances

```bash
npm install
npx expo install expo-font
```

### Verifier TypeScript

```bash
npx tsc --noEmit
```

### Reinstaller Pods

```bash
rm -rf ios/Pods ios/Podfile.lock
npx pod-install ios
```

### Build iPhone local

```bash
npx expo run:ios --device
```

Si Xcode bloque le provisioning:

```bash
xcodebuild \
  -workspace ios/eHosp.xcworkspace \
  -scheme eHosp \
  -configuration Debug \
  -destination 'id=UDID_IPHONE' \
  -allowProvisioningUpdates \
  build
```

### Demarrer une session locale

```bash
npx expo start --host lan
```

### APK test

```bash
eas build -p android --profile preview
```

### AAB Play Store

```bash
eas build -p android --profile production
```

### iOS App Store

```bash
eas build -p ios --profile production
eas submit -p ios --profile production
```

## Reponse courte aux questions

Est-ce possible de faire un APK avec Xcode ?

Non. Xcode ne build pas Android. Pour APK, utiliser EAS Build ou Gradle/Android Studio.

Est-ce possible de faire le build iOS directement avec Xcode ?

Oui. Ouvrir `ios/eHosp.xcworkspace`, selectionner l'equipe Apple Developer payante, puis `Product -> Archive` pour App Store/TestFlight.

Quel format pour Google Play ?

Pour une nouvelle app Google Play: `.aab`. L'APK sert surtout aux tests directs et au partage interne.

Quel format pour App Store ?

Archive Xcode envoyee a App Store Connect, ou build iOS EAS soumis avec `eas submit`.

## Recommandation finale

Pour publication pro:

1. Renommer le dossier sans espaces.
2. Installer `expo-font`.
3. Remettre Push Notifications seulement avec compte Apple payant.
4. Activer le connecteur bancaire Apple Pay seulement quand le backend paiement est pret.
5. Passer les secrets IA cote backend.
6. Tester iPhone reel + Android reel.
7. Publier d'abord en TestFlight et Google Internal Testing.
8. Corriger les retours.
9. Soumettre App Store + Google Play.
