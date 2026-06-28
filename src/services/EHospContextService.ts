export interface EHospCapability {
  area: string;
  capabilities: string[];
}

export const EHOSP_CAPABILITIES: EHospCapability[] = [
  {
    area: 'Accueil',
    capabilities: [
      'HealthOS Agent: graphe santé personnel, données manquantes visibles, dérives et actions',
      'score de santé basé sur les données réellement remplies',
      'score de connaissance IA basé sur calibration, dossier, traitements, famille, signaux connectés et conversations',
      'accès aux gestes importants sans chercher dans l’application',
    ],
  },
  {
    area: 'Agir',
    capabilities: [
      'SOS santé avec étapes guidées',
      'Dr IA avec RAG, MCP et orchestration de spécialistes',
      'HealthOS Agent qui relie RAG, MCP, Health Twin, Sentinel, médecin réel et dossier',
      'préparation de consultation avec fiche d’accueil',
      'scanner médicament et ordonnance',
      'mesure de fréquence cardiaque réelle si capteur disponible',
      'santé dentaire avec sélection de dents et signes associés',
      'suivi santé quotidien',
      'passage au médecin réel validé',
      'accès dossier patient',
    ],
  },
  {
    area: 'Guide',
    capabilities: [
      'inventaire complet des fonctionnalités',
      'explication RAG versus MCP en langage patient',
      'liste des médecins IA disponibles',
      'explication des données non accessibles au grand public rendues lisibles par eHosp',
    ],
  },
  {
    area: 'Dossier',
    capabilities: [
      'profil patient',
      'date de naissance, âge, pays, taille, poids',
      'allergies, antécédents, traitements structurés',
      'profils familiaux séparés',
      'calibration IA par profil',
      'historique de conversations par profil',
    ],
  },
  {
    area: 'Connecté',
    capabilities: [
      'Apple Santé sur iPhone avec autorisation patient',
      'Health Connect sur Android avec autorisation patient',
      'montres, bracelets et applications santé qui publient dans HealthKit ou Health Connect',
      'signaux réels utilisés seulement s’ils sont disponibles et récents',
      'prévisions météo et qualité de l’air utilisées seulement avec localisation autorisée',
    ],
  },
  {
    area: 'Médecin réel',
    capabilities: [
      'inscription médecin avec pièces justificatives',
      'validation admin réservée',
      'tri automatique par spécialité',
      'dossier patient préparé avant transmission',
      'registre d’audit local par chaîne de hash',
      'Care Bridge: conversation patient-médecin liée au dossier transmis',
    ],
  },
  {
    area: 'HealthOS Agent',
    capabilities: [
      'graphe santé vivant construit avec données réelles',
      'Health Drift Engine basé sur signaux disponibles seulement',
      'niveau de connaissance patient explicable',
      'différence claire entre données réelles, partielles et manquantes',
      'prochaines actions orientées vers SOS, fiche accueil, dossier, connecté ou médecin réel',
      'abonnement au niveau du compte, partagé avec les profils familiaux',
    ],
  },
];

export class EHospContextService {
  static prompt() {
    const lines = EHOSP_CAPABILITIES.map(group => (
      `${group.area}: ${group.capabilities.join('; ')}.`
    )).join('\n');

    return [
      '[CAPACITÉS EHOSP DISPONIBLES]',
      lines,
      '[MÉTHODE DISTINCTIVE EHOSP]',
      'Réponds comme un copilote santé applicatif, pas comme un chatbot généraliste: 1) ce que le profil eHosp sait, 2) ce qui manque, 3) ce que les signaux réels changent ou ne changent pas, 4) l’action concrète dans l’app: HealthOS Agent, Health Twin, Connecté, SOS, QR urgence, Dossier ou Médecin réel.',
      'Le patient doit comprendre pourquoi eHosp est utile même sans poser une longue question: préparation, tri, continuité, sources, signaux réels et passage au médecin réel.',
      'Quand une fonctionnalité eHosp peut aider, indique-la simplement au patient avec son nom d’écran ou son usage. Ne prétends jamais qu’une donnée est connectée si elle est absente.',
    ].join('\n');
  }
}
