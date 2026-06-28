export interface MedicalEvidenceItem {
  title: string;
  organization: string;
  url: string;
  type: 'guideline' | 'patient_info' | 'research' | 'public_health';
  summary: string;
}

const TRUSTED_SOURCES: MedicalEvidenceItem[] = [
  {
    title: 'WHO Health Topics',
    organization: 'World Health Organization',
    url: 'https://www.who.int/health-topics',
    type: 'public_health',
    summary: 'Référence mondiale pour santé publique, maladies, prévention et alertes internationales.',
  },
  {
    title: 'WHO Guidelines',
    organization: 'World Health Organization',
    url: 'https://www.who.int/publications/guidelines',
    type: 'guideline',
    summary: 'Recommandations OMS pour pratique clinique et politiques de santé.',
  },
  {
    title: 'MedlinePlus',
    organization: 'NIH / National Library of Medicine',
    url: 'https://medlineplus.gov/',
    type: 'patient_info',
    summary: 'Information patient claire, maintenue par la National Library of Medicine.',
  },
  {
    title: 'PubMed',
    organization: 'NCBI / National Library of Medicine',
    url: 'https://pubmed.ncbi.nlm.nih.gov/',
    type: 'research',
    summary: 'Base internationale de littérature biomédicale évaluée et indexée.',
  },
  {
    title: 'NICE Clinical Knowledge Summaries',
    organization: 'NICE',
    url: 'https://cks.nice.org.uk/',
    type: 'guideline',
    summary: 'Synthèses cliniques de référence pour soins primaires.',
  },
  {
    title: 'HAS Recommandations',
    organization: 'Haute Autorité de Santé',
    url: 'https://www.has-sante.fr/',
    type: 'guideline',
    summary: 'Recommandations françaises, parcours de soins et bonnes pratiques.',
  },
  {
    title: 'CDC Health Topics',
    organization: 'Centers for Disease Control and Prevention',
    url: 'https://www.cdc.gov/health-topics.html',
    type: 'public_health',
    summary: 'Données de prévention, infections, vaccination et santé publique.',
  },
  {
    title: 'Cochrane Library',
    organization: 'Cochrane',
    url: 'https://www.cochranelibrary.com/',
    type: 'research',
    summary: 'Revues systématiques et médecine fondée sur les preuves.',
  },
];

const SYMPTOM_TERMS: Array<{ pattern: RegExp; term: string }> = [
  { pattern: /tête|tete|céphal|cephal|migraine/i, term: 'headache red flags clinical guideline' },
  { pattern: /poitrine|thorax|coeur|cœur|palpitation/i, term: 'chest pain emergency guideline' },
  { pattern: /dent|gencive|abcès|abces|mâchoire|machoire/i, term: 'dental pain abscess guideline' },
  { pattern: /fièvre|fievre|infection|toux|grippe|covid/i, term: 'fever infection clinical guideline' },
  { pattern: /ventre|abdomen|diarrh|vomis|naus/i, term: 'abdominal pain clinical guideline' },
  { pattern: /peau|bouton|rougeur|rash|eczema/i, term: 'skin rash clinical guideline' },
  { pattern: /urine|rein|brûl|brul|testicule/i, term: 'urinary symptoms clinical guideline' },
];

function queryFromMessage(message: string) {
  return SYMPTOM_TERMS.find(item => item.pattern.test(message))?.term || `${message.slice(0, 80)} clinical guideline`;
}

function stripTags(value: string) {
  return value.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

export class MedicalEvidenceService {
  static trustedSources() {
    return TRUSTED_SOURCES;
  }

  static async buildContext(message: string): Promise<{ prompt: string; display: string }> {
    const pubMed = await this.searchPubMed(message);
    const trustedDisplay = TRUSTED_SOURCES
      .map(source => `${source.organization} - ${source.title}: ${source.url}`)
      .join('\n');
    const pubMedDisplay = pubMed.length
      ? pubMed.map(item => `${item.organization} - ${item.title}: ${item.url}`).join('\n')
      : 'PubMed: aucune récupération Internet exploitable pour cette demande.';

    return {
      prompt: [
        '[SOURCES MÉDICALES PRIORITAIRES]',
        'Cadre obligatoire: médecine conventionnelle fondée sur les preuves. Pour symptômes, IRM, scanner, radio, prise de sang, ordonnance ou compte rendu, raisonne avec les standards cliniques reconnus: recommandations officielles, radiologie/biologie médicale, santé publique, littérature PubMed et revues systématiques. N’utilise pas de médecine alternative ou d’interprétation non validée pour conclure.',
        'Mode RAG: ces sources sont récupérées avant la réponse. Utilise en priorité les sources officielles et explique si une donnée Internet manque.',
        trustedDisplay,
        '[PUBMED INTERNET EN DIRECT]',
        pubMedDisplay,
      ].join('\n'),
      display: [
        'Cadre médical utilisé: médecine conventionnelle fondée sur les preuves. eHosp privilégie ce cadre parce qu’il est vérifiable, enseigné dans les parcours de soins, basé sur recommandations officielles, radiologie/biologie médicale et littérature scientifique. Cela ne remplace pas l’avis d’un médecin.',
        'Pourquoi: une IRM, un scanner, une radio ou une prise de sang doivent être interprétés avec des standards cliniques et confirmés par un professionnel qualifié.',
        '',
        'RAG eHosp: documents et sources récupérés avant la réponse. L’utilisateur peut vérifier les liens ci-dessous.',
        '',
        'Sources officielles de référence:',
        trustedDisplay,
        '',
        'Recherche Internet PubMed en direct:',
        pubMedDisplay,
        '',
        'MCP eHosp: outils contrôlés disponibles dans le projet: dossier patient, profil actif, contexte familial, HealthKit/Health Connect, fiche hôpital, portail médecin.',
      ].join('\n'),
    };
  }

  static async searchPubMed(message: string): Promise<MedicalEvidenceItem[]> {
    try {
      const term = queryFromMessage(message);
      const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=3&sort=relevance&term=${encodeURIComponent(term)}`;
      const searchRes = await fetch(searchUrl);
      const searchJson = await searchRes.json();
      const ids: string[] = searchJson?.esearchresult?.idlist || [];
      if (!ids.length) return [];

      const summaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(',')}`;
      const summaryRes = await fetch(summaryUrl);
      const summaryJson = await summaryRes.json();
      return ids
        .map(id => summaryJson?.result?.[id])
        .filter(Boolean)
        .map((item: any) => ({
          title: stripTags(item.title || 'Article PubMed'),
          organization: 'PubMed / NCBI',
          url: `https://pubmed.ncbi.nlm.nih.gov/${item.uid}/`,
          type: 'research' as const,
          summary: [item.fulljournalname, item.pubdate].filter(Boolean).join(' - ') || 'Article scientifique indexé PubMed.',
        }));
    } catch {
      return [];
    }
  }
}
