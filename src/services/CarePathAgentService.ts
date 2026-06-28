import { HealthTwinBrief } from './HealthTwinService';
import { MedicationRadarItem } from './MedicationRiskService';
import { SentinelBrief } from './SentinelService';

export interface CarePathAction {
  id: string;
  title: string;
  detail: string;
  priority: 'now' | 'soon' | 'routine';
  route?: string;
}

export class CarePathAgentService {
  static build(sentinel: SentinelBrief, twin: HealthTwinBrief, medicationRadar: MedicationRadarItem[]): CarePathAction[] {
    const actions: CarePathAction[] = [];

    if (sentinel.level === 'urgent') {
      actions.push({
        id: 'redflags',
        title: 'Vérifier les signes critiques',
        detail: 'Utiliser Red Flag Sentinel avant tout échange IA si les symptômes sont brutaux ou sévères.',
        priority: 'now',
        route: 'RedFlagSentinel',
      });
    }

    if (twin.readiness < 70) {
      actions.push({
        id: 'connect',
        title: 'Renforcer le Health Twin',
        detail: 'Compléter les données manquantes et connecter une source santé native si disponible.',
        priority: 'soon',
      });
    }

    if (medicationRadar.some(item => item.status === 'review')) {
      actions.push({
        id: 'medication',
        title: 'Préparer une revue traitements',
        detail: 'Générer une fiche claire pour pharmacien ou médecin avec traitements, allergies et antécédents.',
        priority: 'soon',
        route: 'Scanner',
      });
    }

    actions.push({
      id: 'hospitalPacket',
      title: 'Créer la fiche accueil',
      detail: 'Compiler le dossier, les signaux et les points manquants pour l’accueil médical.',
      priority: sentinel.level === 'urgent' ? 'now' : 'routine',
      route: 'HospitalIntake',
    });

    return actions;
  }
}
