import AsyncStorage from '@react-native-async-storage/async-storage';
import { AccountPreferencesService } from './AccountPreferencesService';

export interface EHospWidgetPayload {
  readiness: number;
  healthScore: number;
  aiScore: number;
  activeProfile: string;
  nextAction: string;
  lastSignal: string;
  connectedProvider: string;
  emergencyNumber: string;
  plusActive?: boolean;
  languageBridge?: string;
  hospitalPhrase?: string;
  updatedAt: number;
  variants?: {
    lockScreen: WidgetVariant;
    homeSmall: WidgetVariant;
    homeMedium: WidgetVariant;
    emergency: WidgetVariant;
  };
}

export interface WidgetVariant {
  title: string;
  value: string;
  subtitle: string;
  action: string;
  deeplink: string;
  priority: 'routine' | 'soon' | 'urgent';
}

const WIDGET_KEY = 'ehosp.widget.payload';

export class WidgetService {
  static async update(payload: EHospWidgetPayload) {
    await AsyncStorage.setItem(WIDGET_KEY, JSON.stringify(payload));
  }

  static async read(): Promise<EHospWidgetPayload | null> {
    const raw = await AsyncStorage.getItem(WIDGET_KEY);
    return raw ? JSON.parse(raw) : null;
  }

  static buildDefault(
    profileName?: string,
    readiness = 0,
    healthScore = 0,
    aiScore = 0,
    lastSignal = 'Aucun signal récent',
    connectedProvider = 'eHosp',
    profile?: any,
    plusActive = false
  ): EHospWidgetPayload {
    const activeProfile = profileName || 'Patient';
    const bridge = AccountPreferencesService.bridgeFor(profile);
    const computedNextAction = aiScore < 35 ? 'Parler à Dr IA' : readiness >= 80 ? 'Dossier prêt' : 'Compléter le dossier';
    const emergencyNumber = '15 / 112';
    const needsAttention = readiness < 60 || aiScore < 45;
    const urgent = healthScore < 35;
    const variants = {
      lockScreen: {
        title: 'eHosp',
        value: `${readiness}%`,
        subtitle: needsAttention ? 'À compléter' : 'Dossier prêt',
        action: needsAttention ? 'Ouvrir le tableau de bord' : 'Afficher QR urgence',
        deeplink: needsAttention ? 'ehosp-app://home' : 'ehosp-app://actions',
        priority: urgent ? 'urgent' : needsAttention ? 'soon' : 'routine',
      } as WidgetVariant,
      homeSmall: {
        title: plusActive ? `${activeProfile} +` : activeProfile,
        value: lastSignal,
        subtitle: bridge.needsBridge ? bridge.title : connectedProvider,
        action: 'Voir Health Twin',
        deeplink: 'ehosp-app://actions',
        priority: urgent ? 'urgent' : 'routine',
      } as WidgetVariant,
      homeMedium: {
        title: bridge.needsBridge ? 'Pont hôpital' : 'Prochaine action',
        value: computedNextAction,
        subtitle: bridge.needsBridge ? bridge.hospitalPhrase : `IA ${aiScore}% · Santé ${healthScore}%`,
        action: 'Continuer',
        deeplink: 'ehosp-app://home',
        priority: needsAttention ? 'soon' : 'routine',
      } as WidgetVariant,
      emergency: {
        title: 'Urgence',
        value: emergencyNumber,
        subtitle: bridge.needsBridge ? bridge.title : 'QR handoff et fiche accueil',
        action: 'Ouvrir SOS',
        deeplink: 'ehosp-app://sos',
        priority: 'urgent',
      } as WidgetVariant,
    };

    return {
      readiness,
      healthScore,
      aiScore,
      activeProfile,
      nextAction: computedNextAction,
      lastSignal,
      connectedProvider,
      emergencyNumber: '15 / 112',
      plusActive,
      languageBridge: bridge.title,
      hospitalPhrase: bridge.hospitalPhrase,
      updatedAt: Date.now(),
      variants,
    };
  }
}
