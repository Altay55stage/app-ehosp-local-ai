export interface ToothItem {
  id: string;
  label: string;
  row: 'upper' | 'lower';
}

export interface DentalTriageResult {
  score: number;
  title: string;
  action: string;
  details: string[];
}

export const TEETH: ToothItem[] = [
  { id: '18', label: '18', row: 'upper' },
  { id: '17', label: '17', row: 'upper' },
  { id: '16', label: '16', row: 'upper' },
  { id: '15', label: '15', row: 'upper' },
  { id: '14', label: '14', row: 'upper' },
  { id: '13', label: '13', row: 'upper' },
  { id: '12', label: '12', row: 'upper' },
  { id: '11', label: '11', row: 'upper' },
  { id: '21', label: '21', row: 'upper' },
  { id: '22', label: '22', row: 'upper' },
  { id: '23', label: '23', row: 'upper' },
  { id: '24', label: '24', row: 'upper' },
  { id: '25', label: '25', row: 'upper' },
  { id: '26', label: '26', row: 'upper' },
  { id: '27', label: '27', row: 'upper' },
  { id: '28', label: '28', row: 'upper' },
  { id: '48', label: '48', row: 'lower' },
  { id: '47', label: '47', row: 'lower' },
  { id: '46', label: '46', row: 'lower' },
  { id: '45', label: '45', row: 'lower' },
  { id: '44', label: '44', row: 'lower' },
  { id: '43', label: '43', row: 'lower' },
  { id: '42', label: '42', row: 'lower' },
  { id: '41', label: '41', row: 'lower' },
  { id: '31', label: '31', row: 'lower' },
  { id: '32', label: '32', row: 'lower' },
  { id: '33', label: '33', row: 'lower' },
  { id: '34', label: '34', row: 'lower' },
  { id: '35', label: '35', row: 'lower' },
  { id: '36', label: '36', row: 'lower' },
  { id: '37', label: '37', row: 'lower' },
  { id: '38', label: '38', row: 'lower' },
];

export const DENTAL_SIGNS = [
  { id: 'pain', label: 'Douleur forte', score: 2 },
  { id: 'swelling', label: 'Visage gonflé', score: 4 },
  { id: 'fever', label: 'Fièvre', score: 3 },
  { id: 'bleeding', label: 'Saignement', score: 2 },
  { id: 'broken', label: 'Dent cassée', score: 2 },
  { id: 'swallow', label: 'Difficulté à avaler', score: 5 },
  { id: 'breathe', label: 'Difficulté à respirer', score: 7 },
  { id: 'gum', label: 'Gencive douloureuse', score: 1 },
];

export class DentalTriageService {
  static evaluate(selectedTeeth: string[], selectedSigns: string[]): DentalTriageResult {
    const score = Math.min(10, selectedSigns.reduce((total, sign) => {
      const item = DENTAL_SIGNS.find(entry => entry.id === sign);
      return total + (item?.score || 0);
    }, selectedTeeth.length ? 1 : 0));

    if (selectedSigns.includes('breathe') || selectedSigns.includes('swallow')) {
      return {
        score: Math.max(score, 9),
        title: 'Urgence possible',
        action: 'Appelez les urgences ou consultez immédiatement.',
        details: ['Difficulté à respirer ou avaler avec douleur dentaire peut nécessiter une prise en charge rapide.'],
      };
    }

    if (selectedSigns.includes('swelling') && selectedSigns.includes('fever')) {
      return {
        score: Math.max(score, 8),
        title: 'Avis urgent',
        action: 'Contactez un dentiste ou un service d’urgence aujourd’hui.',
        details: ['Gonflement + fièvre peut évoquer une infection à évaluer rapidement.'],
      };
    }

    if (score >= 5) {
      return {
        score,
        title: 'Dentiste conseillé',
        action: 'Prenez un avis dentaire rapidement.',
        details: ['La fiche peut être montrée au dentiste avec les dents et signes sélectionnés.'],
      };
    }

    return {
      score,
      title: 'Surveillance',
      action: 'Surveillez l’évolution et préparez une consultation si la douleur persiste.',
      details: ['Si la douleur augmente, si un gonflement apparaît ou si vous avez de la fièvre, demandez un avis rapidement.'],
    };
  }
}
