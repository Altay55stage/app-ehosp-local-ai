import { CarePathAction, CarePathAgentService } from './CarePathAgentService';
import { ConnectedHealthRecord } from './ConnectedHealthStoreService';
import { HealthTwinBrief } from './HealthTwinService';
import { MedicationRadarItem } from './MedicationRiskService';
import { SentinelBrief, SentinelLevel } from './SentinelService';
import { AccountSubscription, SubscriptionService } from './SubscriptionService';

export type HealthOSNodeStatus = 'available' | 'partial' | 'missing' | 'action';

export interface HealthOSGraphNode {
  id: string;
  title: string;
  value: string;
  status: HealthOSNodeStatus;
  source: string;
  explanation: string;
}

export interface HealthOSDriftItem {
  id: string;
  title: string;
  level: SentinelLevel;
  evidence: string;
  nextCheck: string;
}

export interface HealthOSAgentBrief {
  title: string;
  signature: string;
  knowledgeScore: number;
  trustScore: number;
  subscriptionScore: number;
  graph: HealthOSGraphNode[];
  drift: HealthOSDriftItem[];
  actions: CarePathAction[];
  missing: string[];
  guardrails: string[];
  premiumLocked: boolean;
  handoffSummary: string;
}

function hasText(value: unknown) {
  return typeof value === 'string' ? value.trim().length > 0 : Boolean(value);
}

function ageFromBirthDate(value?: string) {
  if (!value) return null;
  const parts = value.includes('/') ? value.split('/').reverse() : value.split('-');
  if (parts.length !== 3) return null;
  const birth = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const beforeBirthday = now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export class HealthOSAgentService {
  static build(input: {
    profile: any;
    vitals: any;
    sentinel: SentinelBrief;
    twin: HealthTwinBrief;
    medicationRadar: MedicationRadarItem[];
    connectedRecord: ConnectedHealthRecord | null;
    subscription: AccountSubscription;
    sessionCount: number;
    familyProfileCount: number;
    approvedDoctorCount: number;
  }): HealthOSAgentBrief {
    const {
      profile,
      vitals,
      sentinel,
      twin,
      medicationRadar,
      connectedRecord,
      subscription,
      sessionCount,
      familyProfileCount,
      approvedDoctorCount,
    } = input;
    const premium = SubscriptionService.isPremium(subscription);
    const subscriptionReadiness = SubscriptionService.readiness(subscription);
    const age = ageFromBirthDate(profile?.birthDate) || Number(profile?.age || 0) || null;
    const realTwinSignals = twin.signals.filter(signal => signal.confidence === 'real').length;
    const medicationReady = medicationRadar.filter(item => item.status === 'ready' || item.status === 'review').length;
    const profileKeys = [
      profile?.name,
      profile?.birthDate || profile?.age,
      profile?.gender,
      profile?.allergies,
      profile?.medications,
      profile?.chronicConditions,
      profile?.currentCountry,
    ];
    const profileCompleteness = profileKeys.filter(hasText).length;
    const connectedMetrics = connectedRecord?.metrics?.length || 0;
    const graph: HealthOSGraphNode[] = [
      {
        id: 'identity',
        title: 'Identité médicale',
        value: `${profileCompleteness}/7`,
        status: profileCompleteness >= 6 ? 'available' : profileCompleteness >= 3 ? 'partial' : 'missing',
        source: 'Dossier patient eHosp',
        explanation: age ? `Âge calculé: ${age} ans. Les champs absents restent visibles.` : 'Âge/date de naissance manquant ou non exploitable.',
      },
      {
        id: 'connected',
        title: 'Signaux réels',
        value: connectedMetrics ? `${connectedMetrics} signal(s)` : 'Aucun',
        status: connectedMetrics ? 'available' : 'missing',
        source: connectedRecord?.provider || 'HealthKit / Health Connect',
        explanation: connectedMetrics
          ? 'Ces signaux viennent d’une source autorisée par le patient.'
          : 'HealthOS refuse de simuler un pouls, un sommeil ou une SpO2.',
      },
      {
        id: 'twin',
        title: 'Health Twin',
        value: `${realTwinSignals}/${twin.signals.length}`,
        status: twin.readiness >= 70 ? 'available' : twin.readiness >= 35 ? 'partial' : 'missing',
        source: 'Dossier + signaux connectés',
        explanation: twin.summary,
      },
      {
        id: 'medication',
        title: 'Traitements',
        value: `${medicationReady}/${medicationRadar.length}`,
        status: medicationReady >= 3 ? 'available' : medicationReady ? 'partial' : 'missing',
        source: 'Dossier patient eHosp',
        explanation: 'Utilisé pour préparer les questions, interactions à vérifier et rappels intelligents.',
      },
      {
        id: 'memory',
        title: 'Mémoire IA',
        value: `${sessionCount} conversation(s)`,
        status: sessionCount >= 8 ? 'available' : sessionCount > 0 ? 'partial' : 'missing',
        source: 'Historique du profil actif',
        explanation: sessionCount
          ? 'La mémoire est limitée au profil actif et aux échanges enregistrés.'
          : 'Aucune conversation: Dr IA ne peut pas prétendre connaître le patient.',
      },
      {
        id: 'family',
        title: 'Famille',
        value: `${familyProfileCount} profil(s)`,
        status: familyProfileCount > 1 ? 'available' : 'partial',
        source: 'Profils du compte',
        explanation: 'L’abonnement est au compte: tous les profils bénéficient des droits premium.',
      },
      {
        id: 'doctor',
        title: 'Médecins réels',
        value: `${approvedDoctorCount} validé(s)`,
        status: approvedDoctorCount ? 'available' : 'action',
        source: 'Portail pro eHosp',
        explanation: approvedDoctorCount
          ? 'HealthOS peut préparer un dossier structuré vers un médecin réel.'
          : 'Le handoff médecin reste prêt, mais aucun médecin validé n’est visible.',
      },
      {
        id: 'subscription',
        title: 'Compte eHosp+',
        value: premium ? SubscriptionService.planFor(subscription.planId).title : 'Base',
        status: premium ? 'available' : 'partial',
        source: 'Droits du compte',
        explanation: subscriptionReadiness.detail,
      },
    ];

    const availableScore = graph.reduce((sum, node) => {
      if (node.status === 'available') return sum + 1;
      if (node.status === 'partial') return sum + 0.5;
      return sum;
    }, 0);
    const knowledgeScore = Math.round((availableScore / graph.length) * 100);
    const trustScore = Math.round(((realTwinSignals + connectedMetrics + medicationReady) / Math.max(1, twin.signals.length + 6)) * 100);

    const drift: HealthOSDriftItem[] = sentinel.signals.map(signal => ({
      id: signal.id,
      title: signal.label,
      level: signal.status,
      evidence: `${signal.value} · ${signal.source}`,
      nextCheck: signal.detail,
    }));

    const actions = CarePathAgentService.build(sentinel, twin, medicationRadar);
    const missing = [
      ...twin.missing,
      connectedMetrics ? '' : 'Source santé native non connectée',
      sessionCount ? '' : 'Aucune conversation IA pour ce profil',
      medicationReady ? '' : 'Traitements/allergies à compléter',
    ].filter(Boolean);

    return {
      title: knowledgeScore >= 75 ? 'HealthOS Agent prêt' : knowledgeScore >= 45 ? 'HealthOS Agent partiel' : 'HealthOS Agent à connecter',
      signature: 'Graphe santé personnel + RAG médical + MCP métier + passage médecin réel.',
      knowledgeScore,
      trustScore: Math.min(100, trustScore),
      subscriptionScore: subscriptionReadiness.value,
      graph,
      drift,
      actions,
      missing,
      guardrails: [
        'Aucune mesure inventée: les données absentes sont affichées comme manquantes.',
        'Aucun diagnostic autonome: HealthOS prépare, explique et oriente.',
        'RAG = sources et documents vérifiables. MCP = actions et outils métier eHosp.',
        'Le médecin réel reste responsable des décisions médicales.',
      ],
      premiumLocked: !premium,
      handoffSummary: [
        `Profil: ${profile?.name || 'Patient non nommé'}`,
        `Connaissance HealthOS: ${knowledgeScore}%`,
        `Données connectées: ${connectedMetrics ? `${connectedMetrics} signal(s)` : 'aucune'}`,
        `Mémoire IA: ${sessionCount} conversation(s)`,
        `Médecins disponibles: ${approvedDoctorCount}`,
      ].join('\n'),
    };
  }
}
