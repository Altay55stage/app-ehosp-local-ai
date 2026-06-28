# eHosp native widgets

Ce dossier contient la base native des widgets eHosp pour publication iOS/Android.

## Widgets inclus

- iOS WidgetKit: `ios/EHospHealthWidget.swift`
  - petit widget dossier;
  - widget moyen santé + IA + dernier signal;
  - lock screen circular;
  - lock screen rectangular;
  - liens profonds `ehosp-app://actions` et `ehosp-app://sos`.

- Android Glance: `android/EHospHealthWidget.kt`
  - score dossier;
  - score santé;
  - score IA;
  - dernier signal;
  - boutons Agir et SOS;
  - receiver + provider XML.

## Données affichées

Le payload côté React Native est défini dans `src/services/WidgetService.ts`.

```json
{
  "readiness": 80,
  "healthScore": 65,
  "aiScore": 42,
  "activeProfile": "Patient",
  "nextAction": "Parler à Dr IA",
  "lastSignal": "Pouls 72 BPM",
  "connectedProvider": "HealthKit",
  "emergencyNumber": "15 / 112",
  "updatedAt": 1710000000000
}
```

Le payload React Native expose aussi des variantes prêtes pour les extensions natives:

- `lockScreen`: score discret + action rapide;
- `homeSmall`: dernier signal et source connectée;
- `homeMedium`: prochaine action + score IA/santé;
- `emergency`: SOS + QR handoff.

Ces variantes évitent d’afficher des données médicales trop sensibles directement sur l’écran verrouillé.

## Intégration publication

iOS nécessite une extension WidgetKit et l’App Group `group.fr.ehosp.app`.
Android nécessite l’ajout du receiver dans `AndroidManifest.xml` et le provider XML dans `res/xml`.

Expo Go ne peut pas afficher ces widgets natifs. Ils seront testables avec un dev build natif ou une build EAS.
