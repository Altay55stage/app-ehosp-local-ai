export type SentinelLevel = 'stable' | 'watch' | 'drift' | 'urgent';

export interface SentinelSignal {
  id: string;
  label: string;
  value: string;
  status: SentinelLevel;
  detail: string;
  source: string;
}

export interface SentinelAgent {
  id: string;
  name: string;
  icon: string;
  mission: string;
  status: SentinelLevel;
  nextAction: string;
}

export interface SentinelBrief {
  score: number;
  level: SentinelLevel;
  title: string;
  summary: string;
  signals: SentinelSignal[];
  agents: SentinelAgent[];
}

const levelRank: Record<SentinelLevel, number> = {
  stable: 0,
  watch: 1,
  drift: 2,
  urgent: 3,
};

export class SentinelService {
  static buildBrief(profile: any, vitals: any, nativeMetrics: NativeHealthMetric[] = []): SentinelBrief {
    const age = Number(profile.age || 0);
    const nativeHeartRate = nativeMetrics.find(metric => metric.id === 'heartRate')?.numericValue;
    const nativeRestingHeartRate = nativeMetrics.find(metric => metric.id === 'restingHeartRate')?.numericValue;
    const nativeSteps = nativeMetrics.find(metric => metric.id === 'steps')?.numericValue;
    const heartRate = Number(nativeHeartRate || vitals?.heartRate || 0);
    const hasMedication = Boolean(profile.medications);
    const hasChronicRisk = Boolean(profile.chronicConditions);
    const hasAllergies = Boolean(profile.allergies);
    const profileCompleteness = [
      profile.name,
      profile.age,
      profile.gender,
      profile.weight,
      profile.height,
      profile.medications,
      profile.allergies,
      profile.chronicConditions,
      profile.currentCountry,
    ].filter(Boolean).length;

    const signals: SentinelSignal[] = [
      {
        id: 'profile',
        label: 'Contexte patient',
        value: `${profileCompleteness}/9`,
        status: profileCompleteness >= 7 ? 'stable' : profileCompleteness >= 4 ? 'watch' : 'drift',
        detail: profileCompleteness >= 7
          ? 'Contexte suffisant pour personnaliser les parcours IA.'
          : 'Le Sentinel manque encore de contexte pour bien prioriser les signaux.',
        source: 'Dossier patient eHosp',
      },
      {
        id: 'heart',
        label: nativeHeartRate ? 'Pouls HealthKit/Connect' : 'Pouls récent',
        value: heartRate ? `${heartRate} BPM` : 'Non mesuré',
        status: heartRate === 0 ? 'watch' : heartRate > 120 || heartRate < 45 ? 'urgent' : heartRate > 95 ? 'drift' : 'stable',
        detail: heartRate
          ? 'Dernière mesure réelle disponible.'
          : 'Aucune mesure récente: lancer un check-up caméra améliore le brief.',
        source: nativeHeartRate ? 'HealthKit / Health Connect' : heartRate ? 'Mesure enregistrée dans eHosp' : 'Aucune source connectée',
      },
      {
        id: 'restingHeart',
        label: 'Pouls au repos',
        value: nativeRestingHeartRate ? `${nativeRestingHeartRate} BPM` : 'Non connecté',
        status: !nativeRestingHeartRate ? 'watch' : nativeRestingHeartRate > 95 ? 'drift' : nativeRestingHeartRate < 45 ? 'urgent' : 'stable',
        detail: nativeRestingHeartRate
          ? 'Donnée issue d’une source santé native autorisée.'
          : 'Nécessite HealthKit ou Health Connect pour apprendre le normal du patient.',
        source: nativeRestingHeartRate ? 'HealthKit / Health Connect' : 'Aucune source native connectée',
      },
      {
        id: 'activity',
        label: 'Activité récente',
        value: nativeSteps ? `${nativeSteps} pas` : 'Non connectée',
        status: !nativeSteps ? 'watch' : nativeSteps < 1000 ? 'drift' : 'stable',
        detail: nativeSteps
          ? 'Les variations d’activité servent à repérer une dérive, pas à diagnostiquer.'
          : 'HealthKit ou Health Connect permettra de suivre les ruptures d’activité.',
        source: nativeSteps ? 'HealthKit / Health Connect' : 'Aucune source native connectée',
      },
      {
        id: 'medication',
        label: 'Traitements',
        value: hasMedication ? 'Renseignés' : 'A compléter',
        status: hasMedication ? 'stable' : 'watch',
        detail: hasMedication
          ? 'Medication Guardian peut relier traitements, oublis et symptômes.'
          : 'Ajoutez vos traitements pour activer les rappels intelligents.',
        source: 'Dossier patient eHosp',
      },
      {
        id: 'risk',
        label: 'Facteurs de risque',
        value: hasChronicRisk || hasAllergies || age > 55 ? 'Présents' : 'Faibles',
        status: hasChronicRisk || age > 65 ? 'drift' : hasAllergies || age > 55 ? 'watch' : 'stable',
        detail: 'Le niveau sert à prioriser les agents, pas à diagnostiquer.',
        source: 'Profil, allergies et antécédents',
      },
    ];

    const maxLevel = signals.reduce<SentinelLevel>((level, signal) => (
      levelRank[signal.status] > levelRank[level] ? signal.status : level
    ), 'stable');

    const score = Math.min(100, signals.reduce((total, signal) => {
      if (signal.status === 'urgent') return total + 35;
      if (signal.status === 'drift') return total + 24;
      if (signal.status === 'watch') return total + 12;
      return total + 4;
    }, 0));

    return {
      score,
      level: maxLevel,
      title: this.titleForLevel(maxLevel),
      summary: this.summaryForLevel(maxLevel, profile.name),
      signals,
      agents: this.buildAgents(signals),
    };
  }

  private static buildAgents(signals: SentinelSignal[]): SentinelAgent[] {
    const signalMap = Object.fromEntries(signals.map(signal => [signal.id, signal]));

    return [
      {
        id: 'drift',
        name: 'Health Drift Agent',
        icon: 'pulse',
        mission: 'Repérer les changements par rapport à votre normal.',
        status: signalMap.profile.status === 'drift' ? 'drift' : 'stable',
        nextAction: signalMap.profile.status === 'drift'
          ? 'Compléter le dossier pour fiabiliser la baseline.'
          : 'Baseline exploitable pour les prochains check-ins.',
      },
      {
        id: 'cardio',
        name: 'Cardio Agent',
        icon: 'heart',
        mission: 'Combiner douleur thoracique, pouls caméra et contexte risque.',
        status: signalMap.heart.status,
        nextAction: signalMap.heart.status === 'urgent'
          ? 'Lancer un parcours urgence, pas un chat.'
          : 'Disponible pour un check-up caméra de 90 secondes.',
      },
      {
        id: 'medication',
        name: 'Medication Guardian',
        icon: 'medical',
        mission: 'Surveiller oublis, symptômes déclarés et traitements.',
        status: signalMap.medication.status,
        nextAction: signalMap.medication.status === 'watch'
          ? 'Scanner ou saisir les traitements actuels.'
          : 'Prêt pour rappels et corrélations symptômes.',
      },
      {
        id: 'emergency',
        name: 'Emergency Watch',
        icon: 'alert-circle',
        mission: 'Préparer fiche urgence, numéro local et orientation.',
        status: signalMap.risk.status === 'drift' ? 'watch' : 'stable',
        nextAction: 'Activable uniquement sur combinaison de signaux critiques.',
      },
    ];
  }

  private static titleForLevel(level: SentinelLevel): string {
    if (level === 'urgent') return 'Signal critique potentiel';
    if (level === 'drift') return 'Dérive santé détectable';
    if (level === 'watch') return 'Surveillance douce recommandée';
    return 'État Sentinel stable';
  }

  private static summaryForLevel(level: SentinelLevel, name?: string): string {
    const patient = name || 'votre profil';
    if (level === 'urgent') return `Plusieurs signaux de ${patient} méritent un parcours court et prioritaire.`;
    if (level === 'drift') return `Le Sentinel voit une zone à clarifier avant de lancer une action proactive.`;
    if (level === 'watch') return `Aucun signal critique, mais quelques données peuvent améliorer la vigilance.`;
    return `Aucune dérive majeure détectée dans les données actuellement disponibles.`;
  }
}
import { NativeHealthMetric } from './NativeHealthDataService';
