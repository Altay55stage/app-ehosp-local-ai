export interface MedicationRadarItem {
  id: string;
  label: string;
  status: 'ready' | 'missing' | 'review';
  detail: string;
  source: string;
}

function splitList(value?: string) {
  if (!value) return [];
  return value
    .split(/[,;\n]/)
    .map(item => item.trim())
    .filter(Boolean);
}

export class MedicationRiskService {
  static build(profile: any): MedicationRadarItem[] {
    const medications = splitList(profile?.medications);
    const allergies = splitList(profile?.allergies);
    const chronicConditions = splitList(profile?.chronicConditions);

    return [
      {
        id: 'medications',
        label: 'Traitements connus',
        status: medications.length ? 'ready' : 'missing',
        detail: medications.length
          ? `${medications.length} traitement(s) déclaré(s): ${medications.join(', ')}.`
          : 'Aucun traitement déclaré. Le radar ne crée aucune hypothèse.',
        source: 'Dossier patient eHosp',
      },
      {
        id: 'allergies',
        label: 'Allergies',
        status: allergies.length ? 'ready' : 'missing',
        detail: allergies.length
          ? `${allergies.length} allergie(s) déclarée(s): ${allergies.join(', ')}.`
          : 'Allergies non renseignées: point critique à compléter avant partage hôpital.',
        source: 'Dossier patient eHosp',
      },
      {
        id: 'interactionReview',
        label: 'Revue interactions',
        status: medications.length >= 2 || (medications.length && allergies.length) ? 'review' : 'missing',
        detail: medications.length >= 2 || (medications.length && allergies.length)
          ? 'À faire vérifier par RAG documentaire et professionnel de santé: interactions, doublons, contre-indications.'
          : 'Nécessite au moins un traitement réel et idéalement allergies/antécédents.',
        source: 'Données patient réelles + revue médicale requise',
      },
      {
        id: 'context',
        label: 'Contexte risque',
        status: chronicConditions.length ? 'review' : 'missing',
        detail: chronicConditions.length
          ? `Antécédents déclarés: ${chronicConditions.join(', ')}. À utiliser pour préparer les bonnes questions.`
          : 'Antécédents non renseignés: impossible de contextualiser les traitements.',
        source: 'Dossier patient eHosp',
      },
    ];
  }
}
