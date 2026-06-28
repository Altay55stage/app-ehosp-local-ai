import React, { useMemo, useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SPECIALIST_AGENTS } from '../../ai/MedicalAgents';
import { useEHospTranslation } from '../../i18n/useEHospTranslation';

type HospitalService = {
  id: string;
  title: string;
  subtitle: string;
  icon: any;
  agent: string;
  tests: string[];
  signals: string[];
  action: string;
  route?: string;
  stack?: string;
  prompt: string;
  flagship?: boolean;
};

type GuidedTest = {
  name: string;
  source: string;
  reliability: number;
  detail: string;
};

const specialtyTests: Record<string, GuidedTest[]> = {
  triage: [
    { name: 'Questionnaire urgence guidé', source: 'Réponses patient + dossier eHosp', reliability: 88, detail: 'Très utile pour repérer les signes d’alerte et préparer l’accueil.' },
    { name: 'Signaux vitaux connectés', source: 'HealthKit / Health Connect si autorisé', reliability: 92, detail: 'Pouls, SpO2 ou activité seulement si une montre/appareil fiable les fournit.' },
  ],
  cardio: [
    { name: 'Pouls et pouls au repos', source: 'Apple Watch, montre compatible, HealthKit/Health Connect', reliability: 94, detail: 'Signal solide quand il vient d’un capteur porté et autorisé.' },
    { name: 'HRV et dérive 7 jours', source: 'HealthKit / Health Connect', reliability: 86, detail: 'Bon indicateur de tendance, à interpréter avec sommeil, stress et symptômes.' },
    { name: 'Caméra téléphone', source: 'Non utilisée pour BPM', reliability: 0, detail: 'Trop sensible à la lumière et au mouvement pour eHosp grand public.' },
  ],
  pneumo: [
    { name: 'Saturation oxygène', source: 'Montre compatible / oxymètre connecté via santé', reliability: 90, detail: 'Affichée uniquement si la source autorisée la fournit réellement.' },
    { name: 'Respiration et essoufflement', source: 'Questionnaire + activité + météo/air si disponible', reliability: 78, detail: 'Aide au triage, mais ne remplace pas un examen médical.' },
  ],
  neuro: [
    { name: 'Analyse image IRM/scanner', source: 'Pièce jointe + Mistral Vision', reliability: 62, detail: 'Utile pour décrire une image et préparer les questions; le compte-rendu officiel reste prioritaire.' },
    { name: 'Red flags neurologiques', source: 'Questionnaire guidé', reliability: 86, detail: 'Très important pour orienter vite si faiblesse, trouble parole, vision ou douleur inhabituelle.' },
  ],
  dermato: [
    { name: 'Caméra peau guidée', source: 'Caméra volontaire + IA vision', reliability: 74, detail: 'Bonne pour repérer qualité photo, ABCDE et signes visibles; pas de diagnostic définitif.' },
    { name: 'Évolution lésion', source: 'Photos comparées + réponses patient', reliability: 82, detail: 'Plus fiable si l’utilisateur ajoute date, douleur, saignement et évolution.' },
  ],
  dentaire: [
    { name: 'Carte de mâchoire', source: 'Sélection dent + symptômes', reliability: 84, detail: 'Très utile pour localiser la douleur et préparer dentiste/urgence.' },
    { name: 'Photo gencive/dent', source: 'Caméra volontaire + IA vision', reliability: 58, detail: 'Peut aider à décrire gonflement ou plaie visible, mais ne remplace pas radio dentaire.' },
  ],
  orl: [
    { name: 'Questionnaire ORL', source: 'Voix/symptômes déclarés + durée', reliability: 80, detail: 'Structure oreille, nez, gorge, fièvre et douleur.' },
    { name: 'Photo gorge/oreille', source: 'Caméra volontaire', reliability: 50, detail: 'Qualité variable; utile seulement si image nette et bien éclairée.' },
  ],
  ophtalmo: [
    { name: 'Red flags vision', source: 'Questionnaire guidé', reliability: 88, detail: 'Baisse brutale, douleur, flashs ou traumatisme doivent être repérés vite.' },
    { name: 'Photo oeil', source: 'Caméra volontaire', reliability: 55, detail: 'Peut décrire rougeur visible; la vision doit être évaluée par un professionnel.' },
  ],
  gastro: [
    { name: 'Journal digestif', source: 'Symptômes + repas + traitements', reliability: 82, detail: 'Très utile pour trouver les déclencheurs et préparer la consultation.' },
    { name: 'Signaux associés', source: 'Hydratation déclarée, activité, sommeil', reliability: 68, detail: 'Contexte utile mais dépend de la régularité des données.' },
  ],
  nutrition: [
    { name: 'Journal repas photo/texte', source: 'Caméra volontaire + saisie patient', reliability: 70, detail: 'Aide à comprendre habitudes; quantité exacte difficile sans pesée.' },
    { name: 'Activité et sommeil', source: 'HealthKit / Health Connect', reliability: 88, detail: 'Améliore les conseils nutrition quand les signaux sont réellement disponibles.' },
  ],
  endo: [
    { name: 'Lecture bilan hormonal/glycémie', source: 'PDF/photo labo + OCR', reliability: 90, detail: 'Solide si les valeurs et unités sont lisibles; l’IA ne doit jamais inventer une valeur.' },
    { name: 'Tendances poids/fatigue', source: 'Dossier + saisie patient', reliability: 72, detail: 'Utile pour préparer les questions au spécialiste.' },
  ],
  psy: [
    { name: 'Suivi humeur/stress', source: 'Auto-évaluation + sommeil + activité', reliability: 76, detail: 'Bon pour suivre une tendance, pas pour poser un diagnostic.' },
    { name: 'Signaux de danger', source: 'Questionnaire sécurité', reliability: 90, detail: 'Prioritaire si idées noires, mise en danger ou crise.' },
  ],
  sommeil: [
    { name: 'Sommeil 7 jours', source: 'Apple Santé / Health Connect', reliability: 86, detail: 'Très utile si montre ou téléphone fournit des sessions réelles.' },
    { name: 'Pouls repos + HRV', source: 'Montre compatible', reliability: 84, detail: 'Aide à repérer récupération, stress et dérive.' },
  ],
  radio: [
    { name: 'Compte-rendu radiologie', source: 'PDF/OCR texte', reliability: 92, detail: 'Le texte officiel est la source la plus utile pour l’IA.' },
    { name: 'Image seule', source: 'Mistral Vision', reliability: 60, detail: 'Description prudente seulement; la lecture médicale officielle reste indispensable.' },
  ],
  bio: [
    { name: 'Prise de sang PDF/photo', source: 'OCR + valeurs structurées', reliability: 93, detail: 'Très fiable si nom, valeur, unité et normes sont lisibles.' },
    { name: 'Historique biologique', source: 'Documents successifs', reliability: 88, detail: 'Permet de suivre les tendances si plusieurs bilans sont ajoutés.' },
  ],
  pharma: [
    { name: 'Scanner boîte/ordonnance', source: 'Caméra + lecture intelligente', reliability: 78, detail: 'Bon si nom et dosage sont nets; l’utilisateur confirme avant ajout.' },
    { name: 'Plan de prise', source: 'Dossier + règles repas/horaires', reliability: 84, detail: 'Plus fiable quand ordonnance, allergies et habitudes sont renseignées.' },
  ],
  gyneco: [
    { name: 'Journal cycle/symptômes', source: 'Saisie patient', reliability: 82, detail: 'Très utile pour consultation et repérage des signes urgents.' },
    { name: 'Documents biologiques', source: 'PDF/photo labo', reliability: 90, detail: 'Fiable si les résultats sont lisibles.' },
  ],
  pediatrie: [
    { name: 'Profil enfant', source: 'Âge, poids, symptômes, traitements', reliability: 86, detail: 'Indispensable car les seuils changent selon l’âge.' },
    { name: 'Fièvre déclarée', source: 'Thermomètre saisi par parent', reliability: 80, detail: 'Dépend de la mesure réelle faite par la famille.' },
  ],
  rhumato: [
    { name: 'Carte douleur/mobilité', source: 'Saisie guidée + activité', reliability: 78, detail: 'Aide à suivre l’évolution et l’impact au quotidien.' },
    { name: 'Imagerie articulaire', source: 'PDF/photo compte-rendu', reliability: 90, detail: 'Le compte-rendu officiel est prioritaire.' },
  ],
  infectio: [
    { name: 'Contexte local/voyage', source: 'Localisation autorisée + web/météo si disponible', reliability: 74, detail: 'Utile pour poser les bonnes questions, pas pour conclure seul.' },
    { name: 'Fièvre et symptômes', source: 'Saisie patient + dossier', reliability: 82, detail: 'Bon niveau pour triage et prévention.' },
  ],
  urologie: [
    { name: 'Questionnaire urinaire', source: 'Symptômes + durée + fièvre', reliability: 82, detail: 'Structure douleur, sang, brûlure, fièvre et urgence.' },
    { name: 'Analyse urine/sang', source: 'PDF/photo labo', reliability: 92, detail: 'Très utile si valeurs lisibles.' },
  ],
  oncologie: [
    { name: 'Synthèse dossier lourd', source: 'Documents + traitements + effets secondaires', reliability: 88, detail: 'Très utile pour coordination, sans remplacer l’équipe médicale.' },
    { name: 'Surveillance effets secondaires', source: 'Questionnaire + signaux connectés', reliability: 80, detail: 'Repère les changements à transmettre rapidement.' },
  ],
};

const fallbackTests: GuidedTest[] = [
  { name: 'Questionnaire guidé', source: 'Réponses patient + dossier eHosp', reliability: 78, detail: 'Structure les informations et prépare la bonne consultation.' },
  { name: 'Documents médicaux', source: 'PDF/photo + OCR si lisible', reliability: 86, detail: 'Plus fiable quand le document officiel est net et complet.' },
];

const adaptiveExamFor = (service: HospitalService): GuidedTest => ({
  name: `Quiz adaptatif ${service.title}`,
  source: 'Profil, âge, traitements, famille, signaux connectés et réponses en direct',
  reliability: service.id === 'triage' ? 90 : 84,
  detail: 'Les questions changent selon les réponses: eHosp creuse seulement ce qui compte pour cette spécialité.',
});

const cameraExamFor = (service: HospitalService): GuidedTest | null => {
  const cameraMap: Record<string, GuidedTest> = {
    dermato: { name: 'Caméra guidée peau', source: 'Caméra volontaire + contrôle qualité + IA vision', reliability: 76, detail: 'Cadre, netteté, lumière, évolution et signes visibles. Pas de diagnostic définitif.' },
    dentaire: { name: 'Caméra guidée bouche', source: 'Caméra volontaire + localisation dent/gencive', reliability: 64, detail: 'Aide à voir gonflement, plaie ou zone douloureuse; une radio reste nécessaire si douleur profonde.' },
    orl: { name: 'Caméra guidée gorge', source: 'Caméra volontaire + questions ORL', reliability: 58, detail: 'Utile si image nette; eHosp privilégie surtout fièvre, durée, douleur et gêne respiratoire.' },
    ophtalmo: { name: 'Caméra guidée oeil', source: 'Caméra volontaire + red flags vision', reliability: 56, detail: 'Aide à décrire rougeur ou traumatisme visible; baisse de vision = priorité médicale.' },
    pharma: { name: 'Caméra ordonnance/boîte', source: 'Caméra + OCR + confirmation utilisateur', reliability: 80, detail: 'Lecture du nom et dosage seulement si visible, puis validation avant ajout au dossier.' },
    nutrition: { name: 'Caméra repas', source: 'Caméra volontaire + contexte repas', reliability: 66, detail: 'Reconnaît les grandes familles d’aliments; les quantités exactes restent à confirmer.' },
    radio: { name: 'Caméra/document imagerie', source: 'Image/PDF + OCR + IA vision', reliability: 62, detail: 'Aide à organiser l’image et le compte-rendu, sans lecture radiologique définitive.' },
    bio: { name: 'Caméra bilan papier', source: 'Photo document + OCR valeurs/unités', reliability: 88, detail: 'Très utile quand les valeurs, unités et normes sont nettes.' },
  };
  return cameraMap[service.id] || null;
};

const examsForService = (service: HospitalService) => [
  adaptiveExamFor(service),
  ...(cameraExamFor(service) ? [cameraExamFor(service) as GuidedTest] : []),
  ...(specialtyTests[service.id] || fallbackTests),
];

const reliabilityTone = (score: number) => {
  if (score >= 90) return { label: 'Très solide', color: '#FFFFFF', bg: 'rgba(255,255,255,0.95)' };
  if (score >= 75) return { label: 'Solide', color: '#0B0B0D', bg: 'rgba(255,255,255,0.82)' };
  if (score >= 55) return { label: 'Indicatif', color: '#FFFFFF', bg: 'rgba(255,255,255,0.38)' };
  if (score > 0) return { label: 'Faible', color: '#FFFFFF', bg: 'rgba(255,255,255,0.22)' };
  return { label: 'Désactivé', color: '#A1A1AA', bg: 'rgba(255,255,255,0.08)' };
};

const services: HospitalService[] = [
  {
    id: 'healthos',
    title: 'HealthOS Agent',
    subtitle: 'Graphe santé vivant, RAG, MCP, dérives, Health Twin, Sentinel et médecin réel.',
    icon: 'git-network',
    agent: 'HealthOS',
    route: 'HealthOSAgent',
    tests: ['Graphe patient', 'Données manquantes', 'Health Drift', 'Handoff médecin'],
    signals: ['Dossier', 'HealthKit/Health Connect', 'conversations', 'famille', 'traitements', 'médecins validés'],
    action: 'Ouvrir HealthOS',
    prompt: 'Je veux utiliser HealthOS Agent. Explique ce que eHosp sait réellement, ce qui manque, les dérives possibles et la meilleure action.',
    flagship: true,
  },
  {
    id: 'triage',
    title: 'Accueil et urgences',
    subtitle: 'Douleur thoracique, AVC, respiration, allergie grave, priorite de prise en charge.',
    icon: 'medical',
    agent: '🚑 Urgences',
    route: 'Triage',
    stack: 'Triage',
    tests: ['Triage guidé', 'Score d’urgence', 'Red flags', 'Fiche accueil'],
    signals: ['Symptômes', 'douleur', 'allergies', 'traitements', 'signaux connectés si autorisés'],
    action: 'Lancer le parcours SOS',
    prompt: 'Je veux faire un triage d’urgence eHosp. Pose-moi les questions utiles, repère les signes critiques et prépare une fiche claire pour l’accueil.',
    flagship: true,
  },
  {
    id: 'cardio',
    title: 'Cardiologie',
    subtitle: 'Coeur, douleur thoracique, palpitations, tension, souffle, fatigue inhabituelle.',
    icon: 'heart',
    agent: '🫀 Cardiologie',
    route: 'HeartRate',
    stack: 'Home',
    tests: ['Pouls réel', 'Pouls au repos', 'HRV', 'Dérive 7 jours', 'Pré-rendez-vous cardio'],
    signals: ['Apple Watch', 'Apple Santé', 'Health Connect', 'saisie tension', 'symptômes'],
    action: 'Lire les signaux cardio',
    prompt: 'Je veux une analyse cardiologie eHosp avec mes signaux réels disponibles, mes symptômes et mon dossier. Ne remplace pas un cardiologue, prépare les points à vérifier.',
  },
  {
    id: 'pneumo',
    title: 'Pneumologie',
    subtitle: 'Essoufflement, toux, asthme, saturation, douleur respiratoire.',
    icon: 'pulse',
    agent: '🩺 Pneumologie',
    route: 'HealthTwin',
    tests: ['SpO2 si disponible', 'Fréquence cardiaque', 'Déclencheurs', 'Fiche respiration'],
    signals: ['Oxygène sanguin si montre compatible', 'activité', 'météo', 'qualité air', 'symptômes'],
    action: 'Voir les signaux respiration',
    prompt: 'Je veux analyser une gêne respiratoire avec eHosp. Utilise uniquement mes données réelles disponibles, la météo/air si connue, et indique les signes qui imposent une consultation rapide.',
  },
  {
    id: 'neuro',
    title: 'Neurologie',
    subtitle: 'Maux de tête, vertiges, fourmillements, vision trouble, IRM, scanner.',
    icon: 'git-network',
    agent: '🧠 Neurologie',
    route: 'Chat',
    stack: 'Chat',
    tests: ['Analyse image/PDF', 'Questionnaire céphalée', 'Red flags neuro', 'Résumé neurologue'],
    signals: ['Images jointes', 'sommeil', 'stress', 'médicaments', 'historique patient'],
    action: 'Parler au neurologue IA',
    prompt: 'Je veux une analyse neurologique eHosp. Continue dans le même fil, demande ce qui manque, explique les limites des images et prépare un résumé pour neurologue réel.',
  },
  {
    id: 'dermato',
    title: 'Dermatologie',
    subtitle: 'Grain de beauté, rougeur, bouton, plaie, brûlure, peau qui change.',
    icon: 'color-filter',
    agent: '🧴 Dermatologie',
    route: 'Dermatology',
    tests: ['Photo réelle', 'Grille ABCDE', 'Qualité photo', 'Red flags peau'],
    signals: ['Caméra volontaire', 'évolution', 'douleur', 'saignement', 'démangeaison'],
    action: 'Ouvrir Skin Intelligence',
    prompt: 'Je veux utiliser Skin Intelligence. Analyse prudemment la photo ou les symptômes de peau, applique ABCDE si besoin et prépare les questions pour dermatologue.',
    flagship: true,
  },
  {
    id: 'dentaire',
    title: 'Dentaire',
    subtitle: 'Dent précise, gencive, abcès possible, douleur au chaud/froid, mâchoire.',
    icon: 'scan',
    agent: '🦷 Dentaire',
    route: 'Dental',
    tests: ['Carte de mâchoire', 'Dent ciblée', 'Signes abcès', 'Fiche dentiste'],
    signals: ['Localisation douleur', 'fièvre', 'gonflement', 'traumatisme', 'traitements'],
    action: 'Ouvrir la mâchoire dentaire',
    prompt: 'Je veux un triage dentaire eHosp. Aide-moi à localiser la dent, repérer les signes d’urgence et préparer une fiche pour dentiste réel.',
  },
  {
    id: 'orl',
    title: 'ORL',
    subtitle: 'Oreille, nez, gorge, voix, audition, sinus, vertiges ORL.',
    icon: 'ear',
    agent: '👂 ORL',
    route: 'Chat',
    stack: 'Chat',
    tests: ['Questionnaire ORL', 'Durée symptômes', 'Fièvre/douleur', 'Résumé spécialiste'],
    signals: ['Symptômes', 'voix décrite', 'fièvre saisie', 'traitements'],
    action: 'Parler à l’ORL IA',
    prompt: 'Je veux une orientation ORL eHosp. Pose les questions utiles sur oreille, nez, gorge, durée, fièvre et traitements.',
  },
  {
    id: 'ophtalmo',
    title: 'Ophtalmologie',
    subtitle: 'Oeil rouge, douleur, baisse de vision, flashs, lunettes, migraine visuelle.',
    icon: 'eye',
    agent: '👁️ Ophtalmologie',
    route: 'Chat',
    stack: 'Chat',
    tests: ['Red flags vision', 'Questionnaire oeil', 'Photo volontaire', 'Fiche ophtalmo'],
    signals: ['Symptômes visuels', 'douleur', 'traumatisme', 'photo volontaire'],
    action: 'Parler à l’ophtalmo IA',
    prompt: 'Je veux une orientation ophtalmologie eHosp. Repère les signes visuels urgents et prépare les informations pour un ophtalmologue réel.',
  },
  {
    id: 'gastro',
    title: 'Gastro-entérologie',
    subtitle: 'Ventre, digestion, diarrhée, constipation, reflux, sang, nausées.',
    icon: 'restaurant',
    agent: '🧯 Gastro-entérologie',
    route: 'Chat',
    stack: 'Chat',
    tests: ['Journal digestif', 'Hydratation', 'Red flags digestifs', 'Pré-consultation'],
    signals: ['Alimentation saisie', 'douleur', 'selles décrites', 'médicaments', 'voyage'],
    action: 'Parler au gastro IA',
    prompt: 'Je veux une analyse gastro eHosp. Organise les symptômes digestifs, repère les signes d’alerte et prépare un journal simple.',
  },
  {
    id: 'nutrition',
    title: 'Nutrition et diététique',
    subtitle: 'Repas, fatigue, poids, carences possibles, objectifs réalistes.',
    icon: 'nutrition',
    agent: '🥗 Nutrition',
    route: 'HealthFollowUp',
    tests: ['Journal repas', 'Objectif nutrition', 'Compatibilité traitements', 'Plan questions'],
    signals: ['Poids si saisi', 'activité', 'sommeil', 'traitements', 'allergies'],
    action: 'Créer un suivi nutrition',
    prompt: 'Je veux un accompagnement nutrition eHosp. Utilise mon dossier, traitements, allergies, activité et sommeil si disponibles. Fais simple et actionnable.',
  },
  {
    id: 'endo',
    title: 'Endocrinologie',
    subtitle: 'Diabète, thyroïde, hormones, poids, fatigue, glycémie.',
    icon: 'water',
    agent: '🧪 Endocrinologie',
    route: 'Chat',
    stack: 'Chat',
    tests: ['Analyse prise de sang', 'Suivi glycémie si fournie', 'Symptômes hormones', 'Résumé spécialiste'],
    signals: ['PDF/photo labo', 'poids', 'fatigue', 'traitements', 'antécédents familiaux'],
    action: 'Parler à l’endocrino IA',
    prompt: 'Je veux une orientation endocrinologie eHosp. Aide-moi à comprendre les données fournies, sans inventer de valeur, et prépare les questions pour spécialiste.',
  },
  {
    id: 'psy',
    title: 'Psychologie et santé mentale',
    subtitle: 'Stress, anxiété, sommeil, humeur, charge mentale, suivi doux.',
    icon: 'happy',
    agent: '🧠 Psychiatrie',
    route: 'HealthFollowUp',
    tests: ['Suivi stress', 'Sommeil', 'Humeur', 'Plan de consultation'],
    signals: ['Auto-évaluation', 'sommeil', 'activité', 'historique conversation', 'événements récents'],
    action: 'Ouvrir le suivi mental',
    prompt: 'Je veux un suivi santé mentale eHosp. Reste prudent, bienveillant, repère les signes de danger et propose des questions simples.',
  },
  {
    id: 'sommeil',
    title: 'Médecine du sommeil',
    subtitle: 'Insomnie, fatigue, réveils, rythme, ronflements, récupération.',
    icon: 'moon',
    agent: '💤 Médecine du Sommeil',
    route: 'HealthTwin',
    tests: ['Sommeil 7 jours', 'Pouls repos', 'HRV', 'Journal réveils'],
    signals: ['Apple Santé/Health Connect', 'activité', 'stress', 'caféine saisie', 'météo'],
    action: 'Voir le Health Twin',
    prompt: 'Je veux analyser mon sommeil avec eHosp. Utilise les signaux réels disponibles et propose un plan de suivi simple sur plusieurs jours.',
  },
  {
    id: 'radio',
    title: 'Radiologie et imagerie',
    subtitle: 'IRM, scanner, radio, échographie, compte-rendu, images protégées.',
    icon: 'scan-circle',
    agent: '☢️ Radiologie',
    route: 'Chat',
    stack: 'Chat',
    tests: ['Upload image/PDF', 'OCR compte-rendu', 'Mot de passe si fourni', 'Résumé médecin'],
    signals: ['Images', 'PDF', 'texte OCR', 'symptômes associés', 'historique'],
    action: 'Analyser un document',
    prompt: 'Je veux analyser une imagerie médicale eHosp. Explique les limites, ne diagnostique pas, relie au contexte et prépare une synthèse pour médecin réel.',
    flagship: true,
  },
  {
    id: 'bio',
    title: 'Biologie et prise de sang',
    subtitle: 'Résultats labo, ferritine, CRP, vitamines, hémogramme, reins, foie.',
    icon: 'flask',
    agent: '🩸 Hématologie',
    route: 'Chat',
    stack: 'Chat',
    tests: ['PDF labo', 'Photo résultats', 'Valeurs hors normes', 'Questions médecin'],
    signals: ['OCR', 'PDF', 'traitements', 'âge', 'antécédents'],
    action: 'Analyser un bilan',
    prompt: 'Je veux comprendre une prise de sang avec eHosp. N’invente aucune valeur, cite ce qui est lu et prépare les questions pour mon médecin.',
  },
  {
    id: 'pharma',
    title: 'Pharmacie et traitements',
    subtitle: 'Ordonnance, prise avec repas, oublis, interactions à vérifier.',
    icon: 'medkit',
    agent: '👨‍⚕️ Généraliste',
    route: 'Scanner',
    tests: ['Scanner médicament', 'Plan de prise', 'Avant/après repas', 'Alertes oubli'],
    signals: ['Ordonnance', 'allergies', 'traitements', 'symptômes', 'dossier'],
    action: 'Scanner un traitement',
    prompt: 'Je veux organiser mes traitements eHosp. Vérifie ce qui est connu, ce qui manque, les horaires, repas et points à confirmer avec pharmacien/médecin.',
  },
  {
    id: 'gyneco',
    title: 'Gynécologie',
    subtitle: 'Douleur, cycle, contraception, grossesse, symptômes intimes.',
    icon: 'female',
    agent: '🤰 Gynécologie',
    route: 'Chat',
    stack: 'Chat',
    tests: ['Journal cycle', 'Douleur', 'Red flags gynéco', 'Pré-consultation'],
    signals: ['Cycle saisi', 'douleur', 'traitements', 'antécédents', 'symptômes'],
    action: 'Parler à la gynéco IA',
    prompt: 'Je veux une orientation gynécologie eHosp. Pose les questions utiles avec pudeur, repère les signes urgents et prépare une fiche de consultation.',
  },
  {
    id: 'pediatrie',
    title: 'Pédiatrie',
    subtitle: 'Enfant, fièvre, douleur, alimentation, sommeil, carnet familial.',
    icon: 'body',
    agent: '👶 Pédiatrie',
    route: 'Family',
    stack: 'Dossier',
    tests: ['Profil enfant', 'Fièvre', 'Symptômes', 'Fiche pédiatre'],
    signals: ['Profil familial', 'âge', 'poids si saisi', 'symptômes', 'traitements'],
    action: 'Voir les profils famille',
    prompt: 'Je veux une orientation pédiatrie eHosp pour un profil familial. Tiens compte de l’âge et indique quand consulter rapidement.',
  },
  {
    id: 'rhumato',
    title: 'Rhumatologie et orthopédie',
    subtitle: 'Dos, genou, épaule, articulation, traumatisme, douleur chronique.',
    icon: 'accessibility',
    agent: '🦴 Rhumatologie',
    route: 'HealthFollowUp',
    tests: ['Carte douleur', 'Évolution', 'Impact mobilité', 'Résumé spécialiste'],
    signals: ['Douleur saisie', 'activité', 'traumatisme', 'imagerie', 'traitements'],
    action: 'Suivre une douleur',
    prompt: 'Je veux analyser une douleur articulaire ou musculaire avec eHosp. Structure la douleur, l’évolution, les limites et prépare les examens à discuter.',
  },
  {
    id: 'infectio',
    title: 'Infectiologie et voyage',
    subtitle: 'Fièvre, virus locaux, voyage, morsure, symptômes infectieux.',
    icon: 'bug',
    agent: '🦠 Infectiologie',
    route: 'Chat',
    stack: 'Chat',
    tests: ['Symptômes infectieux', 'Contexte ville/voyage', 'Fièvre', 'Prévention'],
    signals: ['Localisation autorisée', 'météo', 'voyage', 'fièvre', 'symptômes'],
    action: 'Parler à l’infectio IA',
    prompt: 'Je veux une orientation infectiologie eHosp. Utilise le lieu et les infos actuelles seulement si disponibles, repère les risques et les signes urgents.',
  },
  {
    id: 'urologie',
    title: 'Urologie et reins',
    subtitle: 'Douleur urinaire, rein, prostate, sang dans les urines, hydratation.',
    icon: 'water-outline',
    agent: '🧑‍⚕️ Urologie',
    route: 'Chat',
    stack: 'Chat',
    tests: ['Questionnaire urinaire', 'Douleur', 'Fièvre', 'Résumé urologue'],
    signals: ['Symptômes', 'fièvre', 'traitements', 'prise de sang/urine si jointe'],
    action: 'Parler à l’urologue IA',
    prompt: 'Je veux une orientation urologie eHosp. Pose les questions utiles, repère fièvre/sang/douleur forte et prépare une fiche pour urologue.',
  },
  {
    id: 'oncologie',
    title: 'Oncologie et suivi lourd',
    subtitle: 'Suivi de dossier, symptômes nouveaux, effets secondaires, coordination.',
    icon: 'shield-checkmark',
    agent: '⚕️ Oncologie',
    route: 'DoctorPortal',
    tests: ['Synthèse dossier', 'Effets secondaires', 'Questions médecin', 'Transmission sécurisée'],
    signals: ['Compte-rendus', 'traitements', 'symptômes', 'signaux connectés', 'famille'],
    action: 'Préparer médecin réel',
    prompt: 'Je veux préparer un dossier oncologie eHosp. Reste prudent, organise les documents et effets secondaires sans conclure à la place d’un spécialiste.',
  },
];

const categories = [
  { id: 'all', label: 'Tout', labelTr: 'Tümü' },
  { id: 'urgent', label: 'Urgence', labelTr: 'Acil' },
  { id: 'tests', label: 'Tests', labelTr: 'Testler' },
  { id: 'connected', label: 'Signaux', labelTr: 'Sinyaller' },
  { id: 'documents', label: 'Documents', labelTr: 'Belgeler' },
];

const flagshipModules = [
  {
    title: 'HealthOS Agent',
    detail: 'Le graphe santé vivant qui relie RAG, MCP, données réelles, dossier et médecin.',
    icon: 'git-network',
    serviceId: 'healthos',
  },
  {
    title: 'Check-up intelligent',
    detail: 'eHosp part du profil, des signaux réels et des réponses pour choisir les bonnes questions.',
    icon: 'sparkles',
    serviceId: 'triage',
  },
  {
    title: 'Dossier médecin en 1 minute',
    detail: 'Symptômes, traitements, allergies, documents et conversation prêts à transmettre.',
    icon: 'business',
    serviceId: 'oncologie',
  },
  {
    title: 'Examens documents',
    detail: 'Prise de sang, IRM, scanner, ordonnance ou compte-rendu avec sources visibles.',
    icon: 'document-text',
    serviceId: 'radio',
  },
  {
    title: 'Objets santé',
    detail: 'Pouls, sommeil, HRV, pas et SpO2 seulement depuis les sources autorisées.',
    icon: 'watch',
    serviceId: 'cardio',
  },
];

export default function FeaturesScreen({ navigation }: any) {
  const { language } = useEHospTranslation();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [openId, setOpenId] = useState('healthos');
  const isTr = language === 'tr';
  const copy = {
    eyebrow: isTr ? 'eHosp Hastanesi' : 'Hôpital eHosp',
    title: isTr ? 'Tıbbi servisler' : 'Services médicaux',
    subtitle: isTr
      ? 'Hastanedeki gibi: uzmanlığı seçin, eHosp doğru yönlendirilmiş muayeneyi başlatır, izinli gerçek sinyalleri okur ve doğru IA doktorunu açar.'
      : 'Comme à l’hôpital: choisissez une spécialité, eHosp lance le bon examen guidé, lit les signaux réels autorisés et ouvre le bon médecin IA.',
    adaptiveTitle: isTr ? 'Uzmanlığa göre adaptif muayene' : 'Examen adaptatif par spécialité',
    adaptiveBody: isTr
      ? 'Her uzmanlık adaptif sorular, gerçek sensörler, belgeler ve gerçekten faydalı olduğunda kamerayı birleştirir. Yüzde tıbbi kesinlik değil, IA’ya yardımcı olan sinyal kalitesidir.'
      : 'Chaque spécialité combine quiz adaptatif, capteurs réels, documents et caméra quand elle apporte vraiment quelque chose. Le pourcentage mesure la qualité du signal pour aider l’IA, pas une certitude médicale.',
    modules: isTr ? 'Öne çıkan modüller' : 'Modules phares',
    launch: isTr ? 'Başlat' : 'Lancer',
    search: isTr ? 'Ara: diş, cilt, MR, kalp, uyku...' : 'Chercher: dent, peau, IRM, coeur, sommeil...',
    sensors: isTr ? 'Gerçek zamanlı sensörler' : 'Capteurs temps réel',
    sensorsDetail: isTr
      ? 'Sahte ölçüm yok: eHosp yalnızca izin verdiğiniz sağlık kaynaklarını dinler.'
      : 'Pas de fausse mesure: eHosp écoute les sources santé autorisées.',
    activateAgent: isTr ? 'Bağlı ajanı aç' : 'Activer l’agent connecté',
    activateDetail: isTr
      ? 'Apple Sağlık, Health Connect, saat, uyku, nabız, HRV, SpO2 varsa.'
      : 'Apple Santé, Health Connect, montre, sommeil, pouls, HRV, SpO2 si disponible.',
    guidedReliability: isTr ? 'Yönlendirilmiş testler ve güvenilirlik' : 'Tests guidés & fiabilité',
    realSignal: isTr ? 'Gerçek sinyal' : 'Signal réel',
    testsExams: isTr ? 'eHosp testleri ve muayeneleri' : 'Tests et examens eHosp',
    aiCanUse: isTr ? 'IA bunları kullanabilir' : 'Ce que l’IA peut utiliser',
    tool: isTr ? 'Araç' : 'Outil',
    guidedExam: isTr ? 'Guided muayene' : 'Examen guidé',
    openAi: isTr ? 'IA aç' : 'ouvrir l’IA',
    doctors: isTr ? 'Mevcut IA doktorları' : 'Médecins IA disponibles',
  };

  const filteredServices = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return services.filter(service => {
      const haystack = [
        service.title,
        service.subtitle,
        service.agent,
        ...service.tests,
        ...service.signals,
      ].join(' ').toLowerCase();
      const matchesQuery = !normalized || haystack.includes(normalized);
      const matchesCategory =
        category === 'all' ||
        (category === 'urgent' && ['triage', 'cardio', 'pneumo', 'neuro', 'infectio'].includes(service.id)) ||
        (category === 'tests' && service.tests.length > 0) ||
        (category === 'connected' && service.signals.some(signal => /apple|health|montre|connect|météo|localisation|activité|sommeil/i.test(signal))) ||
        (category === 'documents' && service.signals.some(signal => /pdf|image|ocr|compte|ordonnance|labo/i.test(signal)));
      return matchesQuery && matchesCategory;
    });
  }, [query, category]);

  const openService = (service: HospitalService) => {
    if (service.stack) {
      const parent = navigation.getParent?.();
      if (parent) parent.navigate(service.stack, service.route && service.route !== service.stack ? { screen: service.route } : undefined);
      else navigation.navigate(service.route);
      return;
    }
    if (service.route) navigation.navigate(service.route);
  };

  const openChat = (service: HospitalService) => {
    const parent = navigation.getParent?.();
    if (parent) {
      parent.navigate('Chat', { agent: service.agent, prefill: service.prompt });
      return;
    }
    navigation.navigate('Chat', { agent: service.agent, prefill: service.prompt });
  };

  const openAdaptiveExam = (service: HospitalService) => {
    openChat({
      ...service,
      prompt: [
        `Je veux lancer l’examen adaptatif eHosp pour ${service.title}.`,
        'Commence par les questions indispensables, adapte les questions selon mes réponses, utilise mon dossier et les signaux réels disponibles.',
        'Explique ce que tu utilises, ce qui manque, et prépare une synthèse pour un médecin réel si nécessaire.',
      ].join(' '),
    });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24, paddingBottom: 120 }}>
        <View className="rounded-[34px] bg-white p-5 mb-5">
          <Text className="text-slate-500 text-xs font-black uppercase">{copy.eyebrow}</Text>
          <Text className="text-slate-950 text-3xl font-black mt-1">{copy.title}</Text>
          <Text className="text-slate-600 text-sm leading-5 mt-2">
            {copy.subtitle}
          </Text>
          <View className="mt-4 rounded-2xl bg-slate-100 p-3">
            <Text className="text-slate-950 text-sm font-black">{copy.adaptiveTitle}</Text>
            <Text className="text-slate-600 text-xs leading-4 mt-1">
              {copy.adaptiveBody}
            </Text>
          </View>
        </View>

        <Text className="text-white font-black text-lg mb-3">{copy.modules}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
          {flagshipModules.map(module => {
            const service = services.find(item => item.id === module.serviceId) || services[0];
            return (
              <TouchableOpacity
                key={module.title}
                onPress={() => (service.id === 'healthos' ? openService(service) : openAdaptiveExam(service))}
                className="w-64 rounded-[28px] bg-white mr-3 p-4"
              >
                <View className="w-12 h-12 rounded-2xl bg-slate-950 items-center justify-center mb-4">
                  <Ionicons name={module.icon as any} size={23} color="#FFFFFF" />
                </View>
                <Text className="text-slate-950 text-lg font-black">{module.title}</Text>
                <Text className="text-slate-600 text-xs leading-4 mt-2">{module.detail}</Text>
                <View className="flex-row items-center mt-4">
                  <Text className="text-slate-950 text-xs font-black">{copy.launch}</Text>
                  <Ionicons name="chevron-forward" size={15} color="#0B0B0D" />
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-4">
          <View className="flex-row items-center bg-black/25 border border-white/10 rounded-2xl px-3 py-2 mb-3">
            <Ionicons name="search" size={18} color="#A1A1AA" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={copy.search}
              placeholderTextColor="#71717A"
              className="flex-1 text-white ml-2 py-1"
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {categories.map(item => {
              const active = category === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => setCategory(item.id)}
                  className={`rounded-2xl px-4 py-3 mr-2 ${active ? 'bg-white' : 'bg-white/10 border border-white/10'}`}
                >
                  <Text className={`${active ? 'text-slate-950' : 'text-white'} font-black text-xs`}>{isTr ? item.labelTr : item.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <View className="rounded-[30px] bg-white/5 border border-white/10 p-4 mb-4">
          <View className="flex-row items-center mb-3">
            <View className="w-11 h-11 rounded-2xl bg-white items-center justify-center mr-3">
              <Ionicons name="pulse" size={22} color="#0B0B0D" />
            </View>
            <View className="flex-1">
              <Text className="text-white font-black text-lg">{copy.sensors}</Text>
              <Text className="text-slate-500 text-xs mt-1">{copy.sensorsDetail}</Text>
            </View>
          </View>
          <TouchableOpacity onPress={() => openService({ route: 'Connected', stack: 'Connected' } as HospitalService)} className="bg-white rounded-2xl p-4 flex-row items-center justify-between">
            <View className="flex-1 mr-3">
              <Text className="text-slate-950 font-black">{copy.activateAgent}</Text>
              <Text className="text-slate-600 text-xs mt-1">{copy.activateDetail}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#0B0B0D" />
          </TouchableOpacity>
        </View>

        {filteredServices.map(service => {
          const opened = openId === service.id;
          return (
            <View key={service.id} className="rounded-[30px] bg-white/5 border border-white/10 mb-3 overflow-hidden">
              <TouchableOpacity onPress={() => setOpenId(opened ? '' : service.id)} className="p-4 flex-row items-center">
                <View className={`${service.flagship ? 'bg-white' : 'bg-white/10'} w-12 h-12 rounded-2xl items-center justify-center mr-4`}>
                  <Ionicons name={service.icon} size={23} color={service.flagship ? '#0B0B0D' : '#FFFFFF'} />
                </View>
                <View className="flex-1">
                  <Text className="text-white font-black text-base">{service.title}</Text>
                  <Text className="text-slate-500 text-xs leading-4 mt-1">{service.subtitle}</Text>
                </View>
                <Ionicons name={opened ? 'chevron-up' : 'chevron-down'} size={18} color="#A1A1AA" />
              </TouchableOpacity>

              {opened && (
                <View className="px-4 pb-4">
                  <View className="rounded-2xl bg-white p-3 mb-3">
                    <View className="flex-row items-center justify-between mb-2">
                      <Text className="text-slate-950 text-xs font-black uppercase">{copy.guidedReliability}</Text>
                      <Text className="text-slate-500 text-[10px] font-black uppercase">{copy.realSignal}</Text>
                    </View>
                    {examsForService(service).map(test => {
                      const tone = reliabilityTone(test.reliability);
                      return (
                        <View key={`${service.id}-${test.name}`} className="rounded-2xl bg-slate-100 p-3 mb-2">
                          <View className="flex-row items-start justify-between">
                            <View className="flex-1 pr-3">
                              <Text className="text-slate-950 text-sm font-black">{test.name}</Text>
                              <Text className="text-slate-600 text-xs mt-1">{test.source}</Text>
                            </View>
                            <View className="rounded-full px-3 py-1" style={{ backgroundColor: test.reliability >= 90 ? '#0B0B0D' : '#CBD5E1' }}>
                              <Text className={`${test.reliability >= 90 ? 'text-white' : 'text-slate-950'} text-xs font-black`}>
                                {test.reliability > 0 ? `${test.reliability}%` : 'off'}
                              </Text>
                            </View>
                          </View>
                          <View className="h-2 rounded-full bg-slate-300 mt-3 overflow-hidden">
                            <View
                              className="h-2 rounded-full"
                              style={{
                                width: `${Math.max(4, test.reliability)}%`,
                                backgroundColor: tone.bg,
                              }}
                            />
                          </View>
                          <View className="flex-row items-center mt-2">
                            <Ionicons name={test.reliability >= 75 ? 'shield-checkmark' : test.reliability > 0 ? 'information-circle' : 'close-circle'} size={14} color="#0F172A" />
                            <Text className="text-slate-700 text-xs font-black ml-1">{tone.label}</Text>
                            <Text className="text-slate-600 text-xs flex-1 ml-2">{test.detail}</Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>

                  <View className="rounded-2xl bg-black/25 border border-white/10 p-3 mb-3">
                    <Text className="text-slate-500 text-xs font-black uppercase mb-2">{copy.testsExams}</Text>
                    <View className="flex-row flex-wrap">
                      {service.tests.map(test => (
                        <View key={test} className="bg-white/10 rounded-full px-3 py-2 mr-2 mb-2">
                          <Text className="text-white text-xs font-bold">{test}</Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  <View className="rounded-2xl bg-black/25 border border-white/10 p-3 mb-3">
                    <Text className="text-slate-500 text-xs font-black uppercase mb-2">{copy.aiCanUse}</Text>
                    {service.signals.map(signal => (
                      <View key={signal} className="flex-row items-center mb-1.5">
                        <Ionicons name="checkmark-circle" size={14} color="#FFFFFF" />
                        <Text className="text-slate-300 text-xs ml-2 flex-1">{signal}</Text>
                      </View>
                    ))}
                  </View>

                  <View className="flex-row flex-wrap" style={{ gap: 10 }}>
                    {service.route && (
                      <TouchableOpacity onPress={() => openService(service)} className="rounded-2xl bg-white p-4 items-center" style={{ flexGrow: 1, flexBasis: '30%' }}>
                        <Text className="text-slate-950 font-black text-xs text-center">{copy.tool}</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity onPress={() => openAdaptiveExam(service)} className="rounded-2xl bg-white p-4 items-center" style={{ flexGrow: 1, flexBasis: '30%' }}>
                      <Text className="text-slate-950 font-black text-xs text-center">{copy.guidedExam}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => openChat(service)} className="rounded-2xl bg-white/10 border border-white/10 p-4 items-center" style={{ flexGrow: 1, flexBasis: '30%' }}>
                      <Text className="text-white font-black text-xs text-center">{service.agent.replace(/^[^\s]+ /, '')}</Text>
                      <Text className="text-slate-500 text-[10px] mt-1">{copy.openAi}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          );
        })}

        <View className="rounded-[30px] bg-white/5 border border-white/10 p-5 mt-3">
          <Text className="text-white font-black text-lg mb-3">{copy.doctors}</Text>
          {SPECIALIST_AGENTS.map(agent => (
            <View key={agent.key} className="flex-row justify-between border-t border-white/10 py-2">
              <Text className="text-white text-sm font-bold">{agent.name}</Text>
              <Text className="text-slate-500 text-xs flex-1 text-right ml-3">{agent.role}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
