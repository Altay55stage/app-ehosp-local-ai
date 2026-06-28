import { NativeHealthMetric } from './NativeHealthDataService';
import { SentinelBrief, SentinelLevel } from './SentinelService';

export interface HealthTwinSignal {
  id: string;
  label: string;
  value: string;
  source: string;
  confidence: 'real' | 'missing';
  status: SentinelLevel;
  explanation: string;
}

export interface HealthTwinBrief {
  readiness: number;
  title: string;
  summary: string;
  signals: HealthTwinSignal[];
  missing: string[];
  clinicalGuardrails: string[];
}

const requiredProfileFields = [
  ['Date de naissance', 'birthDate'],
  ['Sexe', 'gender'],
  ['Allergies', 'allergies'],
  ['Traitements', 'medications'],
  ['Antécédents', 'chronicConditions'],
  ['Pays actuel', 'currentCountry'],
];

function hasValue(value: unknown) {
  return value !== undefined && value !== null && String(value).trim().length > 0;
}

function metric(metrics: NativeHealthMetric[], id: string) {
  return metrics.find(item => item.id === id);
}

export class HealthTwinService {
  static build(profile: any, vitals: any, sentinel: SentinelBrief, metrics: NativeHealthMetric[] = []): HealthTwinBrief {
    const missing = requiredProfileFields
      .filter(([, key]) => !hasValue(profile?.[key]))
      .map(([label]) => label);

    const heartRate = metric(metrics, 'heartRate');
    const heartRateAverage7d = metric(metrics, 'heartRateAverage7d');
    const restingHeartRate = metric(metrics, 'restingHeartRate');
    const restingHeartRateAverage7d = metric(metrics, 'restingHeartRateAverage7d');
    const steps = metric(metrics, 'steps');
    const steps7d = metric(metrics, 'steps7d');
    const respiratoryRate = metric(metrics, 'respiratoryRate');
    const hrv = metric(metrics, 'hrv');
    const hrvAverage7d = metric(metrics, 'hrvAverage7d');
    const localHeartRate = vitals?.heartRate ? `${vitals.heartRate} BPM` : '';

    const signals: HealthTwinSignal[] = [
      {
        id: 'identity',
        label: 'Identité médicale',
        value: `${requiredProfileFields.length - missing.length}/${requiredProfileFields.length}`,
        source: 'Dossier patient eHosp',
        confidence: missing.length ? 'missing' : 'real',
        status: missing.length > 2 ? 'drift' : missing.length ? 'watch' : 'stable',
        explanation: missing.length
          ? `Champs manquants: ${missing.join(', ')}.`
          : 'Les champs essentiels sont présents pour une transmission médicale claire.',
      },
      {
        id: 'heartRate',
        label: 'Pouls actuel',
        value: heartRate?.value || localHeartRate || 'Non disponible',
        source: heartRate?.source || (localHeartRate ? 'Mesure eHosp enregistrée' : 'Aucune source réelle connectée'),
        confidence: heartRate || localHeartRate ? 'real' : 'missing',
        status: sentinel.signals.find(item => item.id === 'heart')?.status || 'watch',
        explanation: heartRate || localHeartRate
          ? 'Signal réel utilisable pour contextualiser un symptôme.'
          : 'Connecter HealthKit/Health Connect ou mesurer le pouls dans eHosp.',
      },
      {
        id: 'baseline',
        label: 'Normal personnel 7 jours',
        value: [
          heartRateAverage7d?.value && `Pouls ${heartRateAverage7d.value}`,
          restingHeartRateAverage7d?.value && `Repos ${restingHeartRateAverage7d.value}`,
          hrvAverage7d?.value && `HRV ${hrvAverage7d.value}`,
        ].filter(Boolean).join(' · ') || 'Non disponible',
        source: heartRateAverage7d?.source || restingHeartRateAverage7d?.source || hrvAverage7d?.source || 'Aucune source native connectée',
        confidence: heartRateAverage7d || restingHeartRateAverage7d || hrvAverage7d ? 'real' : 'missing',
        status: heartRateAverage7d || restingHeartRateAverage7d || hrvAverage7d ? 'stable' : 'watch',
        explanation: heartRateAverage7d || restingHeartRateAverage7d || hrvAverage7d
          ? 'Base utile pour comparer une dérive par rapport au normal récent du patient.'
          : 'Le Health Twin devient plus intelligent avec plusieurs jours de données réelles.',
      },
      {
        id: 'restingHeartRate',
        label: 'Pouls au repos',
        value: restingHeartRate?.value || 'Non disponible',
        source: restingHeartRate?.source || 'Aucune source native connectée',
        confidence: restingHeartRate ? 'real' : 'missing',
        status: restingHeartRate ? 'stable' : 'watch',
        explanation: restingHeartRate
          ? 'Point utile pour construire le normal personnel du patient.'
          : 'Nécessaire pour comparer une dérive par rapport au normal.',
      },
      {
        id: 'activity',
        label: 'Activité récente',
        value: steps7d?.value || steps?.value || 'Non disponible',
        source: steps7d?.source || steps?.source || 'Aucune source native connectée',
        confidence: steps7d || steps ? 'real' : 'missing',
        status: steps7d || steps ? 'stable' : 'watch',
        explanation: steps7d || steps
          ? 'Permet de repérer une rupture d’activité, sans diagnostic automatique.'
          : 'Les pas réels améliorent la détection de changement.',
      },
      {
        id: 'respiration',
        label: 'Respiration / HRV',
        value: respiratoryRate?.value || hrvAverage7d?.value || hrv?.value || 'Non disponible',
        source: respiratoryRate?.source || hrvAverage7d?.source || hrv?.source || 'Aucune source native connectée',
        confidence: respiratoryRate || hrvAverage7d || hrv ? 'real' : 'missing',
        status: respiratoryRate || hrvAverage7d || hrv ? 'stable' : 'watch',
        explanation: respiratoryRate || hrvAverage7d || hrv
          ? 'Signal physiologique réel disponible pour contextualiser une alerte.'
          : 'Disponible seulement si la source santé native l’autorise.',
      },
    ];

    const realSignals = signals.filter(item => item.confidence === 'real').length;
    const readiness = Math.round((realSignals / signals.length) * 100);

    return {
      readiness,
      title: readiness >= 80 ? 'Health Twin exploitable' : readiness >= 45 ? 'Health Twin partiel' : 'Health Twin à connecter',
      summary: readiness >= 80
        ? 'Le jumeau santé possède assez de signaux réels pour préparer un parcours médical clair.'
        : 'Le jumeau santé refuse de combler les trous: les données manquantes restent visibles.',
      signals,
      missing,
      clinicalGuardrails: [
        'Ne pose pas de diagnostic autonome.',
        'Explique toujours quelles données réelles ont été utilisées.',
        'Ne remplace pas un professionnel de santé.',
      ],
    };
  }
}
