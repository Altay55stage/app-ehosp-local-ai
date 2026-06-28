import { SentinelBrief } from './SentinelService';

export type ReflexMode = 'daily' | 'symptom' | 'consultation' | 'emergency';

export interface ReflexEvent {
  id: string;
  time: number;
  label: string;
  detail: string;
}

export interface ReflexBrief {
  mode: ReflexMode;
  title: string;
  subtitle: string;
  primaryAction: string;
  hospitalValue: string;
  patientValue: string;
}

function filled(value?: string | null) {
  return Boolean(value && String(value).trim().length > 0);
}

export class ReflexService {
  static buildBrief(profile: any, vitals: any, sentinel: SentinelBrief): ReflexBrief {
    const hasMedicalContext = [
      profile.age,
      profile.gender,
      profile.allergies,
      profile.medications,
      profile.chronicConditions,
    ].filter(filled).length;

    if (sentinel.level === 'urgent') {
      return {
        mode: 'emergency',
        title: 'Préparer l’urgence',
        subtitle: 'Un signal prioritaire existe. eHosp prépare les informations utiles avant l’arrivée.',
        primaryAction: 'Créer fiche urgence',
        hospitalValue: 'Accueil plus rapide, contexte patient déjà structuré.',
        patientValue: 'Moins besoin d’expliquer sous stress.',
      };
    }

    if (sentinel.level === 'drift') {
      return {
        mode: 'symptom',
        title: 'Clarifier un changement',
        subtitle: 'Une dérive est possible. Le bon réflexe est de créer une timeline claire.',
        primaryAction: 'Démarrer timeline',
        hospitalValue: 'Le médecin récupère une histoire plus précise.',
        patientValue: 'Vous n’oubliez plus quand les choses ont changé.',
      };
    }

    if (hasMedicalContext < 3 || !vitals?.heartRate) {
      return {
        mode: 'daily',
        title: 'Brief santé incomplet',
        subtitle: 'eHosp peut devenir beaucoup plus utile avec quelques données de base.',
        primaryAction: 'Compléter mon brief',
        hospitalValue: 'Les informations essentielles sont prêtes en cas de besoin.',
        patientValue: 'Votre dossier devient un réflexe simple, pas une charge.',
      };
    }

    return {
      mode: 'daily',
      title: 'Brief santé prêt',
      subtitle: 'Votre dossier est suffisamment structuré pour préparer un rendez-vous ou une urgence.',
      primaryAction: 'Voir mon brief',
      hospitalValue: 'Moins de temps perdu à reconstruire le contexte.',
      patientValue: 'Vous arrivez avec une fiche claire et partageable.',
    };
  }

  static createEvent(label: string, detail: string): ReflexEvent {
    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      time: Date.now(),
      label,
      detail,
    };
  }

  static formatTimeline(events: ReflexEvent[]) {
    if (!events.length) return 'Aucune timeline créée pour le moment.';

    return events
      .slice()
      .sort((a, b) => a.time - b.time)
      .map(event => `${new Date(event.time).toLocaleTimeString()} - ${event.label}: ${event.detail}`)
      .join('\n');
  }

  static buildShareText(profile: any, brief: ReflexBrief, events: ReflexEvent[]) {
    return [
      'EHOSP REFLEX - FICHE RAPIDE',
      `Date: ${new Date().toLocaleString()}`,
      '',
      'PATIENT',
      `Nom: ${profile.name || 'Non renseigné'}`,
      `Date de naissance: ${profile.birthDate || 'Non renseignée'}`,
      `Âge calculé: ${profile.age || 'Non renseigné'}`,
      `Sexe: ${profile.gender || 'Non renseigné'}`,
      `Pays actuel: ${profile.currentCountry || 'Non renseigné'}`,
      '',
      'CONTEXTE',
      `Allergies: ${profile.allergies || 'Non renseigné'}`,
      `Traitements: ${profile.medications || 'Non renseigné'}`,
      `Antécédents: ${profile.chronicConditions || 'Non renseigné'}`,
      '',
      'BRIEF',
      `${brief.title} - ${brief.subtitle}`,
      '',
      'TIMELINE',
      this.formatTimeline(events),
      '',
      'NOTE',
      "Cette fiche ne pose pas de diagnostic. Elle aide à transmettre les informations utiles à l'accueil médical.",
    ].join('\n');
  }
}
