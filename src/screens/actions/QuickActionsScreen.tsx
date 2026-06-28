import React, { useMemo, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useEHospTranslation } from '../../i18n/useEHospTranslation';

type ActionTarget = { tab: string; screen?: string; params?: Record<string, unknown> };

type ActionItem = {
  title: string;
  detail: string;
  icon: any;
  target: ActionTarget;
  priority?: boolean;
  source: string;
};

const groupsFr: { id: string; label: string; title: string; detail: string; actions: ActionItem[] }[] = [
  {
    id: 'now',
    label: 'Maintenant',
    title: 'Je veux être guidé',
    detail: 'Si vous ne savez pas où aller, commencez ici: eHosp choisit le bon parcours.',
    actions: [
      {
        title: 'Je ne sais pas quoi faire',
        detail: 'Répondre à quelques questions, puis eHosp oriente vers SOS, Hôpital, Dr IA ou médecin réel.',
        icon: 'compass',
        target: { tab: 'Chat', params: { prefill: 'Je ne sais pas quoi faire. Guide-moi simplement, pose les questions utiles et oriente-moi vers le bon parcours eHosp.' } },
        priority: true,
        source: 'Profil + symptômes + contexte disponible',
      },
      {
        title: 'SOS guidé',
        detail: 'Parcours par étapes, signes d’alerte, fiche claire pour l’accueil.',
        icon: 'medical',
        target: { tab: 'Triage' },
        source: 'Symptômes + dossier + signaux autorisés',
      },
      {
        title: 'Dr IA direct',
        detail: 'Conversation simple avec sources visibles, outils métier et dossier patient.',
        icon: 'chatbubble-ellipses',
        target: { tab: 'Chat' },
        source: 'Dossier + historique + documents + capteurs',
      },
      {
        title: 'Médecin réel',
        detail: 'Envoyer un dossier préparé à un professionnel validé.',
        icon: 'business',
        target: { tab: 'Agent', screen: 'DoctorPortal' },
        source: 'Synthèse IA + dossier + documents',
      },
    ],
  },
  {
    id: 'exam',
    label: 'Examiner',
    title: 'Faire un examen eHosp',
    detail: 'Choisissez une spécialité ou un outil. L’IA adapte les questions selon le profil.',
    actions: [
      {
        title: 'Hôpital par spécialité',
        detail: 'Choisir cardiologie, neuro, dents, peau, radio, sang, sommeil...',
        icon: 'apps',
        target: { tab: 'Agent', screen: 'FeaturesHome' },
        priority: true,
        source: 'Quiz adaptatif + médecin IA spécialisé',
      },
      {
        title: 'Scanner traitement',
        detail: 'Ordonnance ou boîte: nom, dosage, repas, horaires et confirmation.',
        icon: 'scan',
        target: { tab: 'Agent', screen: 'Scanner' },
        source: 'Caméra + OCR + validation patient',
      },
      {
        title: 'Peau avancée',
        detail: 'Caméra guidée, qualité image, évolution et signes à montrer.',
        icon: 'color-filter',
        target: { tab: 'Agent', screen: 'Dermatology' },
        source: 'Caméra volontaire + grille clinique',
      },
      {
        title: 'Dents et mâchoire',
        detail: 'Localiser dent/gencive, douleur chaud/froid, gonflement, urgence.',
        icon: 'grid',
        target: { tab: 'Agent', screen: 'Dental' },
        source: 'Carte dentaire + symptômes',
      },
      {
        title: 'Signaux connectés',
        detail: 'Pouls, sommeil, HRV, pas, SpO2 si disponible.',
        icon: 'watch',
        target: { tab: 'Connected' },
        source: 'Apple Santé / Health Connect',
      },
      {
        title: 'Fréquence fiable',
        detail: 'Lecture depuis les sources santé autorisées.',
        icon: 'heart',
        target: { tab: 'Home', screen: 'HeartRate' },
        source: 'Montre ou app santé compatible',
      },
    ],
  },
  {
    id: 'prepare',
    label: 'Préparer',
    title: 'Préparer un médecin',
    detail: 'Transformer les symptômes, documents et traitements en fiche claire.',
    actions: [
      {
        title: 'Fiche accueil',
        detail: 'Pourquoi je viens, depuis quand, traitements, allergies, signaux récents.',
        icon: 'clipboard',
        target: { tab: 'Agent', screen: 'HospitalIntake' },
        priority: true,
        source: 'Dossier + symptômes + Health Twin',
      },
      {
        title: 'Health Twin',
        detail: 'Voir le double santé: tendances, dérives et données disponibles.',
        icon: 'git-network',
        target: { tab: 'Agent', screen: 'HealthTwin' },
        source: 'Dossier + signaux réels',
      },
      {
        title: 'Suivi santé',
        detail: 'Douleur, sommeil, énergie, traitements et évolution.',
        icon: 'pulse',
        target: { tab: 'Agent', screen: 'HealthFollowUp' },
        source: 'Journal patient + données connectées',
      },
      {
        title: 'Dossier complet',
        detail: 'Profil, famille, documents, traitements et historique.',
        icon: 'folder',
        target: { tab: 'Dossier', screen: 'DossierHome' },
        source: 'Base patient eHosp',
      },
    ],
  },
];

const groupsTr: typeof groupsFr = [
  {
    id: 'now',
    label: 'Şimdi',
    title: 'Yönlendirilmek istiyorum',
    detail: 'Nereye gideceğinizi bilmiyorsanız buradan başlayın: eHosp doğru yolu seçer.',
    actions: [
      {
        title: 'Ne yapacağımı bilmiyorum',
        detail: 'Birkaç soru, sonra eHosp sizi SOS, Hastane, Dr IA veya gerçek doktora yönlendirir.',
        icon: 'compass',
        target: { tab: 'Chat', params: { prefill: 'Ne yapacağımı bilmiyorum. Beni sade şekilde yönlendir, gerekli soruları sor ve doğru eHosp yoluna götür.' } },
        priority: true,
        source: 'Profil + belirtiler + mevcut bağlam',
      },
      {
        title: 'SOS rehberi',
        detail: 'Adım adım acil yol, uyarı işaretleri, hastane girişi için net fiş.',
        icon: 'medical',
        target: { tab: 'Triage' },
        source: 'Belirtiler + dosya + izinli sinyaller',
      },
      {
        title: 'Dr IA direkt',
        detail: 'Görünür kaynaklar, araçlar ve hasta dosyasıyla basit sohbet.',
        icon: 'chatbubble-ellipses',
        target: { tab: 'Chat' },
        source: 'Dosya + geçmiş + belgeler + sensörler',
      },
      {
        title: 'Gerçek doktor',
        detail: 'Hazırlanmış dosyayı onaylı uzmana gönder.',
        icon: 'business',
        target: { tab: 'Agent', screen: 'DoctorPortal' },
        source: 'IA özeti + dosya + belgeler',
      },
    ],
  },
  {
    id: 'exam',
    label: 'İncele',
    title: 'eHosp testi yapmak',
    detail: 'Uzmanlık veya araç seçin. IA soruları profile göre uyarlar.',
    actions: [
      {
        title: 'Uzmanlığa göre hastane',
        detail: 'Kardiyoloji, nöroloji, diş, cilt, görüntüleme, kan, uyku...',
        icon: 'apps',
        target: { tab: 'Agent', screen: 'FeaturesHome' },
        priority: true,
        source: 'Uyarlanan quiz + uzman IA',
      },
      {
        title: 'Tedavi tara',
        detail: 'Reçete veya kutu: isim, doz, yemek, saat ve onay.',
        icon: 'scan',
        target: { tab: 'Agent', screen: 'Scanner' },
        source: 'Kamera + OCR + hasta onayı',
      },
      {
        title: 'Cilt gelişmiş',
        detail: 'Kamera rehberi, görüntü kalitesi, değişim ve gösterilecek işaretler.',
        icon: 'color-filter',
        target: { tab: 'Agent', screen: 'Dermatology' },
        source: 'İsteğe bağlı kamera + klinik ızgara',
      },
      {
        title: 'Diş ve çene',
        detail: 'Diş/diş eti, sıcak/soğuk ağrısı, şişlik, aciliyet.',
        icon: 'grid',
        target: { tab: 'Agent', screen: 'Dental' },
        source: 'Diş haritası + belirtiler',
      },
      {
        title: 'Bağlı sinyaller',
        detail: 'Nabız, uyku, HRV, adım, varsa SpO2.',
        icon: 'watch',
        target: { tab: 'Connected' },
        source: 'Apple Sağlık / Health Connect',
      },
      {
        title: 'Güvenilir nabız',
        detail: 'İzinli sağlık kaynaklarından okuma.',
        icon: 'heart',
        target: { tab: 'Home', screen: 'HeartRate' },
        source: 'Uyumlu saat veya sağlık uygulaması',
      },
    ],
  },
  {
    id: 'prepare',
    label: 'Hazırla',
    title: 'Doktora hazırlan',
    detail: 'Belirtileri, belgeleri ve tedavileri net bir fişe dönüştür.',
    actions: [
      {
        title: 'Hastane fişi',
        detail: 'Neden geldim, ne zamandır, tedaviler, alerjiler, son sinyaller.',
        icon: 'clipboard',
        target: { tab: 'Agent', screen: 'HospitalIntake' },
        priority: true,
        source: 'Dosya + belirtiler + Health Twin',
      },
      {
        title: 'Health Twin',
        detail: 'Sağlık ikizi: trendler, sapmalar ve mevcut veriler.',
        icon: 'git-network',
        target: { tab: 'Agent', screen: 'HealthTwin' },
        source: 'Dosya + gerçek sinyaller',
      },
      {
        title: 'Sağlık takibi',
        detail: 'Ağrı, uyku, enerji, tedaviler ve değişim.',
        icon: 'pulse',
        target: { tab: 'Agent', screen: 'HealthFollowUp' },
        source: 'Hasta günlüğü + bağlı veriler',
      },
      {
        title: 'Tam dosya',
        detail: 'Profil, aile, belgeler, tedaviler ve geçmiş.',
        icon: 'folder',
        target: { tab: 'Dossier', screen: 'DossierHome' },
        source: 'eHosp hasta tabanı',
      },
    ],
  },
];

export default function QuickActionsScreen({ navigation }: any) {
  const { language } = useEHospTranslation();
  const [activeGroup, setActiveGroup] = useState('now');
  const groups = language === 'tr' ? groupsTr : groupsFr;

  const selected = useMemo(
    () => groups.find(group => group.id === activeGroup) || groups[0],
    [activeGroup]
  );

  const go = (target: ActionTarget) => {
    if (target.screen) {
      navigation.navigate(target.tab, { screen: target.screen, params: target.params });
      return;
    }
    navigation.navigate(target.tab, target.params);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24, paddingBottom: 120 }}>
        <View className="rounded-[34px] bg-white p-5 mb-5">
          <Text className="text-slate-500 text-xs font-black uppercase">{language === 'tr' ? 'eHosp bakım' : 'Soins eHosp'}</Text>
          <Text className="text-slate-950 text-3xl font-black mt-1">{language === 'tr' ? 'Ne yapmalı?' : 'Que faire ?'}</Text>
          <Text className="text-slate-600 text-sm leading-5 mt-2">
            {language === 'tr'
              ? 'Üç basit seçenek: yönlendirilmek, test yapmak veya gerçek doktor hazırlamak.'
              : 'Trois choix simples: être guidé, faire un examen, ou préparer un médecin réel.'}
          </Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
          {groups.map(group => {
            const active = group.id === activeGroup;
            return (
              <TouchableOpacity
                key={group.id}
                onPress={() => setActiveGroup(group.id)}
                className={`rounded-2xl px-4 py-3 mr-2 ${active ? 'bg-white' : 'bg-white/10 border border-white/10'}`}
              >
                <Text className={`${active ? 'text-slate-950' : 'text-white'} text-xs font-black`}>{group.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View className="rounded-[30px] bg-white/5 border border-white/10 p-4 mb-4">
          <Text className="text-white text-2xl font-black">{selected.title}</Text>
          <Text className="text-slate-400 text-sm leading-5 mt-2">{selected.detail}</Text>
        </View>

        {selected.actions.map(action => (
          <TouchableOpacity
            key={action.title}
            onPress={() => go(action.target)}
            className={`rounded-[30px] border p-4 mb-3 ${action.priority ? 'bg-white border-white' : 'bg-white/5 border-white/10'}`}
          >
            <View className="flex-row items-center">
              <View className={`w-12 h-12 rounded-2xl items-center justify-center mr-4 ${action.priority ? 'bg-slate-950' : 'bg-white/10'}`}>
                <Ionicons name={action.icon} size={24} color="#FFFFFF" />
              </View>
              <View className="flex-1">
                <Text className={`${action.priority ? 'text-slate-950' : 'text-white'} text-lg font-black`}>{action.title}</Text>
                <Text className={`${action.priority ? 'text-slate-600' : 'text-slate-400'} text-sm leading-5 mt-1`}>{action.detail}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={action.priority ? '#0B0B0D' : '#FFFFFF'} />
            </View>
            <View className={`rounded-2xl mt-4 px-3 py-2 ${action.priority ? 'bg-slate-100' : 'bg-black/25'}`}>
              <Text className={`${action.priority ? 'text-slate-600' : 'text-slate-500'} text-[11px] font-black uppercase`}>
                {language === 'tr' ? 'Kullanılan kaynak' : 'Source utilisée'}
              </Text>
              <Text className={`${action.priority ? 'text-slate-950' : 'text-slate-300'} text-xs mt-1`}>{action.source}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
