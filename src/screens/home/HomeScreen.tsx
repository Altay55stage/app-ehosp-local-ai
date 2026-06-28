import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, DimensionValue, View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { RootState } from '../../store/store';
import { setActiveProfileId } from '../../store/slices/authSlice';
import { child, db, get, ref, set } from '../../services/FirebaseService';
import { WidgetService } from '../../services/WidgetService';
import { ConnectedHealthStoreService } from '../../services/ConnectedHealthStoreService';
import { NativeHealthDataService } from '../../services/NativeHealthDataService';
import { DoctorPortalService } from '../../services/DoctorPortalService';
import { BillingConfig, BillingSummary, ConsultationBillingService } from '../../services/ConsultationBillingService';
import { AccountSubscription, SubscriptionService } from '../../services/SubscriptionService';
import { useEHospTranslation } from '../../i18n/useEHospTranslation';

type PortalPanel = 'closed' | 'open';

function percentWidth(value: number) {
  return `${Math.max(6, Math.min(100, value))}%` as DimensionValue;
}

export default function HomeScreen({ navigation }: any) {
  const dispatch = useDispatch();
  const { language } = useEHospTranslation();
  const profile = useSelector((state: RootState) => state.health.profile);
  const vitals = useSelector((state: RootState) => state.health.vitals);
  const chatSessions = useSelector((state: RootState) => state.chat.sessions);
  const { user, activeProfileId, hasCompletedQuestionnaire } = useSelector((state: RootState) => state.auth);
  const [portalPanel, setPortalPanel] = useState<PortalPanel>('closed');
  const [realContext, setRealContext] = useState({
    sessions: 0,
    profiles: 0,
    calibration: hasCompletedQuestionnaire,
    connected: false,
    connectedProvider: 'Aucune source',
    agentEnabled: false,
    approvedDoctors: 0,
  });
  const [billingConfig, setBillingConfig] = useState<BillingConfig>({
    payerName: 'Compte principal',
    payerRole: 'account_holder',
    payerLabel: 'Titulaire du compte',
    debitDay: 5,
    updatedAt: Date.now(),
  });
  const [patientBilling, setPatientBilling] = useState<BillingSummary>({
    count: 0,
    preparedCount: 0,
    billableCount: 0,
    scheduledEuro: 0,
    paidEuro: 0,
    doctorPendingEuro: 0,
    doctorWalletEuro: 0,
    platformPendingEuro: 0,
    platformRevenueEuro: 0,
    platformWalletEuro: 0,
    platformTransferredEuro: 0,
  });
  const [adminBilling, setAdminBilling] = useState<BillingSummary>({
    count: 0,
    preparedCount: 0,
    billableCount: 0,
    scheduledEuro: 0,
    paidEuro: 0,
    doctorPendingEuro: 0,
    doctorWalletEuro: 0,
    platformPendingEuro: 0,
    platformRevenueEuro: 0,
    platformWalletEuro: 0,
    platformTransferredEuro: 0,
  });
  const [subscription, setSubscription] = useState<AccountSubscription | null>(null);

  const openTab = (tab: string, screen?: string) => {
    const parent = navigation.getParent?.();
    if (parent) {
      if (screen) parent.navigate(tab, { screen });
      else parent.navigate(tab);
      return;
    }
    navigation.navigate(screen || tab);
  };

  const switchProfile = () => {
    setPortalPanel('closed');
    dispatch(setActiveProfileId(null));
  };

  const profileFields = [
    profile.name,
    profile.birthDate || profile.age,
    profile.gender,
    profile.weight,
    profile.height,
    profile.chronicConditions,
    profile.allergies,
    profile.medications,
    profile.birthCountry,
    profile.currentCountry,
  ];
  const completedProfileFields = profileFields.filter(Boolean).length;
  const profileCompletion = Math.round((completedProfileFields / profileFields.length) * 100);

  const healthSignals = [
    profile.birthDate || profile.age,
    profile.gender,
    profile.allergies,
    profile.medications,
    profile.chronicConditions,
    vitals.heartRate,
    realContext.connected,
  ];
  const healthScore = Math.round((healthSignals.filter(Boolean).length / healthSignals.length) * 100);

  const loadRealContext = useCallback(async () => {
    if (!user?.uid) return;
    try {
      const dbRef = ref(db);
      const [
        profileQuestionnaireSnap,
        legacyQuestionnaireSnap,
        sessionsSnap,
        profilesSnap,
        connectedRecord,
        doctors,
        billing,
        billingCfg,
        allBilling,
        agentSnap,
        accountSubscription,
      ] = await Promise.all([
        activeProfileId ? get(child(dbRef, `users/${user.uid}/profiles/${activeProfileId}/onboarding/questionnaire`)) : Promise.resolve(null as any),
        get(child(dbRef, `users/${user.uid}/onboarding/questionnaire`)),
        activeProfileId ? get(child(dbRef, `users/${user.uid}/profiles/${activeProfileId}/sessions`)) : Promise.resolve(null as any),
        get(child(dbRef, `users/${user.uid}/profiles`)),
        activeProfileId ? ConnectedHealthStoreService.read(user.uid, activeProfileId) : Promise.resolve(null),
        DoctorPortalService.listDoctors(),
        ConsultationBillingService.listForPatient(user.uid),
        ConsultationBillingService.getConfig(user.uid),
        DoctorPortalService.isFounderAdminForProfile(user.email, activeProfileId) ? ConsultationBillingService.listEntries() : Promise.resolve([]),
        activeProfileId ? get(child(dbRef, `users/${user.uid}/profiles/${activeProfileId}/agentSettings/sentinel`)) : Promise.resolve(null as any),
        SubscriptionService.readForAccount(user.uid, user.email),
      ]);
      const sessions = sessionsSnap?.exists?.() ? Object.keys(sessionsSnap.val()).length : 0;
      const profiles = profilesSnap.exists() ? Object.keys(profilesSnap.val()).length : 0;
      const approvedDoctors = doctors.filter(item => item.status === 'approved').length;
      setRealContext({
        sessions,
        profiles,
        calibration: Boolean(profileQuestionnaireSnap?.val?.()?.completedAt || (activeProfileId === 'main' && legacyQuestionnaireSnap.val()?.completedAt)),
        connected: Boolean(connectedRecord?.connected),
        connectedProvider: connectedRecord?.connected ? connectedRecord.provider : 'Aucune source',
        agentEnabled: Boolean(agentSnap?.val?.()?.enabled),
        approvedDoctors,
      });
      setPatientBilling(ConsultationBillingService.summarize(billing));
      setBillingConfig(billingCfg);
      setAdminBilling(ConsultationBillingService.summarize(allBilling));
      setSubscription(accountSubscription);
    } catch {
      setRealContext({
        sessions: 0,
        profiles: 0,
        calibration: hasCompletedQuestionnaire,
        connected: false,
        connectedProvider: 'Aucune source',
        agentEnabled: false,
        approvedDoctors: 0,
      });
    }
  }, [user?.uid, activeProfileId, hasCompletedQuestionnaire]);

  useEffect(() => {
    loadRealContext();
    const unsubscribe = navigation.addListener?.('focus', loadRealContext);
    return unsubscribe;
  }, [loadRealContext, navigation]);

  const liveSessionCount = Math.max(realContext.sessions, chatSessions.length);

  const aiReadinessItems = [
    { label: 'Identité profil', ok: Boolean(profile.name && (profile.birthDate || profile.age) && profile.gender), points: 8 },
    { label: 'Pays et contexte', ok: Boolean(profile.birthCountry && profile.currentCountry), points: 6 },
    { label: 'Dossier médical', ok: Boolean(profile.allergies || profile.medications || profile.chronicConditions), points: 8 },
    { label: 'Calibration IA', ok: realContext.calibration, points: 14 },
    { label: 'Conversation IA', ok: liveSessionCount > 0, points: 18 },
    { label: 'Habitude IA', ok: liveSessionCount >= 3, points: 18 },
    { label: 'Mémoire longue', ok: liveSessionCount >= 8, points: 14 },
    { label: 'Famille', ok: realContext.profiles > 1, points: 6 },
    { label: 'Signal réel', ok: Boolean(vitals.heartRate || realContext.connected), points: 8 },
  ];
  const rawAiOptimalScore = aiReadinessItems.reduce((sum, item) => sum + (item.ok ? item.points : 0), 0);
  const aiOptimalScore = liveSessionCount === 0
    ? Math.min(rawAiOptimalScore, 35)
    : liveSessionCount < 3
      ? Math.min(rawAiOptimalScore, 60)
      : liveSessionCount < 8
        ? Math.min(rawAiOptimalScore, 82)
        : rawAiOptimalScore;

  const nextAction = useMemo(() => {
    if (profileCompletion < 70) {
      return {
        title: 'Compléter le dossier',
        detail: 'Allergies, traitements, âge et pays rendent l’IA plus utile.',
        icon: 'folder-open',
        tone: 'white',
        action: () => openTab('Dossier', 'Profile'),
      };
    }
    if (!realContext.calibration) {
      return {
        title: 'Calibrer Dr IA',
        detail: 'Quelques questions simples pour personnaliser l’orientation.',
        icon: 'shield-checkmark',
        tone: 'dark',
        action: () => openTab('Dossier', 'Profile'),
      };
    }
    if (liveSessionCount === 0) {
      return {
        title: 'Première discussion IA',
        detail: 'Dr IA apprend seulement à partir de données réelles et conversations du profil.',
        icon: 'chatbubble-ellipses',
        tone: 'dark',
        action: () => openTab('Chat'),
      };
    }
    return {
      title: 'Préparer une venue',
      detail: 'Générer une fiche claire pour l’accueil ou un médecin réel.',
      icon: 'document-text',
      tone: 'white',
      action: () => openTab('Agent', 'Reflex'),
    };
  }, [profileCompletion, realContext.calibration, liveSessionCount]);

  const automationSteps = [
    {
      label: 'Dossier patient',
      ok: profileCompletion >= 70,
      detail: profileCompletion >= 70 ? `${profileCompletion}% prêt` : `${profileCompletion}% rempli`,
    },
    {
      label: 'Agent santé',
      ok: realContext.agentEnabled,
      detail: realContext.agentEnabled ? 'Activé' : 'À activer',
    },
    {
      label: 'Signaux réels',
      ok: realContext.connected,
      detail: realContext.connected ? realContext.connectedProvider : 'À autoriser',
    },
    {
      label: 'Mémoire IA',
      ok: realContext.calibration && liveSessionCount > 0,
      detail: realContext.calibration ? `${liveSessionCount} conversation(s)` : 'Calibration manquante',
    },
  ];
  const automationReady = automationSteps.filter(item => item.ok).length;
  const automationScore = Math.round((automationReady / automationSteps.length) * 100);
  const automationPrimary = useMemo(() => {
    if (profileCompletion < 70) return { label: 'Compléter ce qui manque', route: () => openTab('Dossier', 'Profile') };
    if (!realContext.agentEnabled || !realContext.connected) return { label: 'Activer les données réelles', route: () => openTab('Connected') };
    if (!realContext.calibration) return { label: 'Calibrer Dr IA', route: () => openTab('Dossier', 'Profile') };
    if (liveSessionCount === 0) return { label: 'Démarrer Dr IA', route: () => openTab('Chat') };
    return { label: 'Préparer médecin réel', route: () => openTab('Agent', 'DoctorPortal') };
  }, [profileCompletion, realContext.agentEnabled, realContext.connected, realContext.calibration, liveSessionCount]);

  const runAutopilot = async () => {
    if (!user?.uid || !activeProfileId) {
      switchProfile();
      return;
    }

    if (profileCompletion >= 70) {
      try {
        const snapshot = await NativeHealthDataService.requestAndReadLatest();
        const saved = await ConnectedHealthStoreService.save(user.uid, activeProfileId, snapshot);
        await set(ref(db, `users/${user.uid}/profiles/${activeProfileId}/agentSettings/sentinel`), {
          enabled: true,
          updatedAt: Date.now(),
          healthProvider: saved.provider,
          healthConnected: saved.connected,
          automation: 'home_autopilot',
        });
        loadRealContext();
        if (!saved.connected) {
          Alert.alert(
            'eHosp a vérifié',
            snapshot.error || 'Aucun signal santé autorisé pour le moment. Le dossier reste utilisable, mais les objets seront ajoutés dès autorisation.'
          );
        }
      } catch {
        Alert.alert('Vérification eHosp', 'Les données automatiques ne sont pas accessibles pour le moment. eHosp vous ouvre la bonne étape.');
      }
    }

    automationPrimary.route();
  };

  useEffect(() => {
    WidgetService.update(WidgetService.buildDefault(
      profile.name,
      profileCompletion,
      healthScore,
      aiOptimalScore,
      vitals.heartRate ? `Pouls ${vitals.heartRate} BPM` : realContext.connectedProvider,
      vitals.heartRate ? 'eHosp mesure' : realContext.connectedProvider,
      profile,
      SubscriptionService.isPremium(subscription)
    ));
  }, [profile, profileCompletion, healthScore, aiOptimalScore, vitals.heartRate, realContext.connectedProvider, subscription]);

  const MetricCard = ({ value, label, detail, icon }: { value: string; label: string; detail: string; icon: any }) => (
    <View className="flex-1 rounded-[26px] bg-white/5 border border-white/10 p-4">
      <View className="w-11 h-11 rounded-2xl bg-white/10 items-center justify-center mb-4">
        <Ionicons name={icon} size={22} color="#FFFFFF" />
      </View>
      <Text className="text-white text-2xl font-black">{value}</Text>
      <Text className="text-white text-xs font-black mt-1">{label}</Text>
      <Text className="text-slate-500 text-[10px] leading-4 mt-1">{detail}</Text>
    </View>
  );

  const ProgressRow = ({ label, value, detail, onPress }: { label: string; value: number; detail: string; onPress?: () => void }) => (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      className="rounded-[24px] bg-black/25 border border-white/10 p-4 mb-3"
    >
      <View className="flex-row justify-between items-center mb-2">
        <Text className="text-white font-black">{label}</Text>
        <Text className="text-white font-black">{value}%</Text>
      </View>
      <View className="h-3 bg-white/10 rounded-full overflow-hidden">
        <View className="h-full bg-white rounded-full" style={{ width: percentWidth(value) }} />
      </View>
      <Text className="text-slate-500 text-xs leading-4 mt-2">{detail}</Text>
    </TouchableOpacity>
  );

  const ActionCard = ({ title, detail, icon, onPress, urgent }: { title: string; detail: string; icon: any; onPress: () => void; urgent?: boolean }) => (
    <TouchableOpacity
      onPress={onPress}
      className={`rounded-[26px] border p-4 mb-3 ${urgent ? 'bg-red-600 border-red-400' : 'bg-white/5 border-white/10'}`}
      style={{ width: '48%' }}
    >
      <View className={`w-11 h-11 rounded-2xl items-center justify-center ${urgent ? 'bg-white/20' : 'bg-white/10'}`}>
        <Ionicons name={icon} size={22} color="#FFFFFF" />
      </View>
      <Text className="text-white font-black mt-4">{title}</Text>
      <Text className={`${urgent ? 'text-red-100' : 'text-slate-500'} text-[11px] leading-4 mt-1`}>{detail}</Text>
    </TouchableOpacity>
  );

  const CircularGauge = ({
    value,
    label,
    detail,
    tone = 'dark',
    onPress,
  }: {
    value: number;
    label: string;
    detail: string;
    tone?: 'dark' | 'light';
    onPress?: () => void;
  }) => {
    const size = 106;
    const stroke = 10;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    const progress = circumference - (Math.max(0, Math.min(100, value)) / 100) * circumference;
    const dark = tone === 'dark';

    return (
      <TouchableOpacity
        onPress={onPress}
        disabled={!onPress}
        className={`flex-1 rounded-[30px] p-4 ${dark ? 'bg-white/5 border border-white/10' : 'bg-white'}`}
      >
        <View className="items-center">
          <View style={{ width: size, height: size }} className="items-center justify-center">
            <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke={dark ? 'rgba(255,255,255,0.12)' : 'rgba(2,6,23,0.10)'}
                strokeWidth={stroke}
                fill="transparent"
              />
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke={dark ? '#FFFFFF' : '#020617'}
                strokeWidth={stroke}
                fill="transparent"
                strokeDasharray={`${circumference} ${circumference}`}
                strokeDashoffset={progress}
                strokeLinecap="round"
              />
            </Svg>
            <Text className={`${dark ? 'text-white' : 'text-slate-950'} text-2xl font-black`}>{value}%</Text>
          </View>
          <Text className={`${dark ? 'text-white' : 'text-slate-950'} text-center font-black mt-3`}>{label}</Text>
          <Text className={`${dark ? 'text-slate-500' : 'text-slate-600'} text-center text-[10px] leading-4 mt-1`}>{detail}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  const canSeeAdmin = DoctorPortalService.isFounderAdminForProfile(user?.email, activeProfileId);
  const canTransferAdminFunds = canSeeAdmin && ConsultationBillingService.canTransferPlatformRevenue(user?.email);
  const activeSubscription = subscription || SubscriptionService.empty(user?.uid || 'local');
  const subscriptionReadiness = SubscriptionService.readiness(activeSubscription);
  const isPremium = SubscriptionService.isPremium(activeSubscription);
  const isTr = language === 'tr';
  const homeCopy = {
    hello: isTr ? 'Merhaba,' : 'Bonjour,',
    activeProfile: isTr ? 'Aktif eHosp profili' : 'Profil actif eHosp',
    noProfile: isTr ? 'Aktif profil yok' : 'Aucun profil actif',
    dashboardEyebrow: isTr ? 'Kontrol paneli' : 'Tableau de bord',
    today: isTr ? 'Bugün' : 'Aujourd’hui',
    dashboardText: isTr
      ? 'eHosp size sıradaki faydalı adımı söyler: tamamla, incele, Dr IA ile konuş veya gerçek doktor hazırla.'
      : 'eHosp vous dit la prochaine action utile: compléter, examiner, parler à Dr IA ou préparer un médecin réel.',
    autopilotEyebrow: isTr ? 'Otomatik pilot' : 'Pilote automatique',
    autopilotTitle: isTr ? 'eHosp her şeyi hazırlar' : 'eHosp prépare tout',
    autopilotText: isTr
      ? 'Tek düğme dosyayı, gerçek sinyalleri, sağlık ajanını ve sıradaki en iyi adımı kontrol eder.'
      : 'Un seul bouton vérifie le dossier, les signaux réels, l’agent santé et la prochaine action utile. Vous ne cherchez plus dans les menus.',
    gaugeAuto: isTr ? 'Otomasyon' : 'Automatisation',
    gaugeAutoDetail: isTr ? 'eHosp bağlı mı?' : 'eHosp relié',
    gaugeFile: isTr ? 'Dosya' : 'Dossier',
    gaugeFileDetail: isTr ? 'Profil hazır mı?' : 'Profil prêt',
    gaugeAi: isTr ? 'Dr IA' : 'Dr IA',
    gaugeAiDetail: isTr ? 'Gerçek bağlam' : 'Contexte réel',
    essentials: isTr ? 'Temel eylemler' : 'Actions essentielles',
    essentialsDetail: isTr ? 'Aramak istemediğinizde kısa yollar.' : 'Les raccourcis à utiliser quand vous ne voulez pas chercher.',
    seeAll: isTr ? 'Hepsini gör' : 'Tout voir',
    commandCenter: isTr ? 'Health Command Center' : 'Health Command Center',
    driftRadar: isTr ? 'Health Drift Radar' : 'Health Drift Radar',
    driftDetail: isTr
      ? 'eHosp teşhis koymaz. Neyin eksik veya değişmiş olabileceğini görünür yapar.'
      : 'eHosp ne diagnostique pas. Il rend visibles les manques et changements possibles.',
    liveBrief: isTr ? 'Canlı tıbbi fiş' : 'Fiche médicale vivante',
    liveBriefDetail: isTr
      ? 'Hastane veya gerçek doktor için otomatik hazırlanan net özet.'
      : 'Résumé clair préparé automatiquement pour l’accueil ou un médecin réel.',
    showHospital: isTr ? 'Hastaneye hazırla' : 'Préparer l’accueil',
    missingData: isTr ? 'Eksik veri' : 'Donnée manquante',
    stable: isTr ? 'Hazır' : 'Prêt',
    watch: isTr ? 'İzlenecek' : 'À surveiller',
    action: isTr ? 'Aksiyon' : 'Action',
  };
  const missingPatientFields = [
    { label: isTr ? 'Doğum tarihi' : 'Date de naissance', missing: !(profile.birthDate || profile.age) },
    { label: isTr ? 'Cinsiyet' : 'Sexe', missing: !profile.gender },
    { label: isTr ? 'Alerjiler' : 'Allergies', missing: !profile.allergies },
    { label: isTr ? 'Tedaviler' : 'Traitements', missing: !profile.medications },
    { label: isTr ? 'Geçmiş' : 'Antécédents', missing: !profile.chronicConditions },
    { label: isTr ? 'Ülke' : 'Pays actuel', missing: !profile.currentCountry },
  ].filter(item => item.missing);
  const driftRadarItems = [
    {
      label: isTr ? 'Dosya temeli' : 'Base dossier',
      status: profileCompletion >= 70 ? homeCopy.stable : homeCopy.missingData,
      level: profileCompletion >= 70 ? 'ok' : 'action',
      detail: profileCompletion >= 70
        ? (isTr ? 'IA güvenli bağlama sahip.' : 'L’IA a le contexte minimum.')
        : `${missingPatientFields.slice(0, 3).map(item => item.label).join(' · ') || (isTr ? 'Profil' : 'Profil')}`,
      onPress: () => openTab('Dossier', 'Profile'),
    },
    {
      label: isTr ? 'Gerçek sinyaller' : 'Signaux réels',
      status: realContext.connected ? realContext.connectedProvider : homeCopy.action,
      level: realContext.connected ? 'ok' : 'watch',
      detail: realContext.connected
        ? (isTr ? 'Yetkili sağlık kaynağı bağlı.' : 'Source santé autorisée reliée.')
        : (isTr ? 'Saat/telefon verileri için izin bekliyor.' : 'Autorisation attendue pour montre/téléphone.'),
      onPress: () => openTab('Connected'),
    },
    {
      label: isTr ? 'IA hafızası' : 'Mémoire IA',
      status: liveSessionCount ? `${liveSessionCount}` : homeCopy.action,
      level: liveSessionCount ? 'ok' : 'watch',
      detail: liveSessionCount
        ? (isTr ? 'Bu profilin konuşmaları kullanılıyor.' : 'Les conversations du profil sont prises en compte.')
        : (isTr ? 'Dr IA henüz kişiyi tanımıyor.' : 'Dr IA ne connaît pas encore ce profil.'),
      onPress: () => openTab('Chat'),
    },
    {
      label: isTr ? 'Gerçek doktor' : 'Médecin réel',
      status: realContext.approvedDoctors ? `${realContext.approvedDoctors}` : homeCopy.action,
      level: realContext.approvedDoctors ? 'ok' : 'watch',
      detail: realContext.approvedDoctors
        ? (isTr ? 'Onaylı doktorlara dosya gönderilebilir.' : 'Handoff possible vers médecins validés.')
        : (isTr ? 'Dosya hazır, doktor ağı genişletilecek.' : 'Dossier prêt, réseau médecin à renforcer.'),
      onPress: () => openTab('Agent', 'DoctorPortal'),
    },
  ];
  const medicalBriefRows = [
    { label: isTr ? 'Kim' : 'Qui', value: profile.name || (isTr ? 'Profil seçili' : 'Profil actif') },
    { label: isTr ? 'Yaş / ülke' : 'Âge / pays', value: `${profile.birthDate || profile.age || '—'} · ${profile.currentCountry || '—'}` },
    { label: isTr ? 'Tedaviler' : 'Traitements', value: profile.medications || (isTr ? 'Belirtilmemiş' : 'Non renseigné') },
    { label: isTr ? 'Alerjiler' : 'Allergies', value: profile.allergies || (isTr ? 'Belirtilmemiş' : 'Non renseigné') },
    { label: isTr ? 'Son sinyal' : 'Signal récent', value: vitals.heartRate ? `${vitals.heartRate} BPM` : realContext.connectedProvider },
  ];
  const startSubscription = async (planId: 'monthly' | 'annual_commitment') => {
    navigation.navigate('Subscription', { planId });
  };
  const transferAdminRevenue = async () => {
    try {
      const amount = await ConsultationBillingService.transferPlatformRevenue(user?.email);
      Alert.alert('Transfert eHosp', amount ? `${amount} EUR marqués pour virement vers le compte bancaire eHosp.` : 'Aucun revenu eHosp disponible.');
      loadRealContext();
    } catch (error: any) {
      Alert.alert('Accès refusé', error.message || 'Seul l’admin propriétaire peut retirer les fonds eHosp.');
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingTop: 24, paddingBottom: 120 }}>
        <View className="flex-row justify-between items-center mb-5">
          <View className="flex-1 mr-4">
            <Text className="text-slate-400 text-sm">{homeCopy.hello}</Text>
            <Text className="text-2xl font-black" style={{ color: isPremium ? '#D6B35A' : '#FFFFFF' }}>{profile.name || 'Patient'}</Text>
            {isPremium ? <Text className="text-[10px] font-black mt-1" style={{ color: '#D6B35A' }}>Compte eHosp+</Text> : null}
            <Text className="text-slate-500 text-xs mt-1">{activeProfileId ? homeCopy.activeProfile : homeCopy.noProfile}</Text>
          </View>
          <TouchableOpacity
            onPress={() => setPortalPanel(portalPanel === 'open' ? 'closed' : 'open')}
            className="w-14 h-14 rounded-2xl bg-white border border-white items-center justify-center"
            accessibilityLabel="Changer de portail"
          >
            <Ionicons name="person-circle" size={31} color="#020617" />
          </TouchableOpacity>
        </View>

        {portalPanel === 'open' && (
          <View className="rounded-[30px] bg-white border border-white p-4 mb-5">
            <View className="flex-row items-center justify-between mb-3">
              <View>
                <Text className="text-slate-500 text-xs font-black uppercase">Portail</Text>
                <Text className="text-slate-950 text-xl font-black">Choisir un espace</Text>
              </View>
              <TouchableOpacity onPress={() => setPortalPanel('closed')} className="w-10 h-10 rounded-2xl bg-slate-950 items-center justify-center">
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <TouchableOpacity onPress={() => { setPortalPanel('closed'); openTab('Dossier', 'DossierHome'); }} className="bg-slate-950 rounded-2xl p-4 mb-2 flex-row items-center">
              <Ionicons name="person" size={21} color="#FFFFFF" />
              <View className="flex-1 ml-3">
                <Text className="text-white font-black">Portail patient</Text>
                <Text className="text-slate-400 text-xs">Dossier, famille, historique et profil actif.</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => { setPortalPanel('closed'); openTab('Agent', 'DoctorPortal'); }} className="bg-slate-100 rounded-2xl p-4 mb-2 flex-row items-center">
              <Ionicons name="business" size={21} color="#020617" />
              <View className="flex-1 ml-3">
                <Text className="text-slate-950 font-black">Médecin réel</Text>
                <Text className="text-slate-500 text-xs">Inscription médecin, dossiers transmis, réponses et validation.</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => { setPortalPanel('closed'); openTab('Connected'); }} className="bg-slate-100 rounded-2xl p-4 mb-2 flex-row items-center">
              <Ionicons name="watch" size={21} color="#020617" />
              <View className="flex-1 ml-3">
                <Text className="text-slate-950 font-black">Objets connectés</Text>
                <Text className="text-slate-500 text-xs">HealthKit, Health Connect et signaux réels.</Text>
              </View>
            </TouchableOpacity>

            {canSeeAdmin && (
              <TouchableOpacity onPress={() => { setPortalPanel('closed'); openTab('Agent', 'DoctorPortal'); }} className="bg-slate-950 rounded-2xl p-4 mb-2 flex-row items-center">
                <Ionicons name="shield-checkmark" size={21} color="#FFFFFF" />
                <View className="flex-1 ml-3">
                  <Text className="text-white font-black">Admin fondateur</Text>
                  <Text className="text-slate-400 text-xs">Visible seulement sur le profil principal de {user?.email}.</Text>
                </View>
              </TouchableOpacity>
            )}

            <TouchableOpacity onPress={switchProfile} className="border border-slate-200 rounded-2xl p-4 flex-row items-center">
              <Ionicons name="swap-horizontal" size={21} color="#020617" />
              <View className="flex-1 ml-3">
                <Text className="text-slate-950 font-black">Changer de personne</Text>
                <Text className="text-slate-500 text-xs">Passer à un autre profil familial sécurisé.</Text>
              </View>
            </TouchableOpacity>
          </View>
        )}

        <View className="rounded-[34px] bg-white p-5 mb-5">
          <View className="flex-row items-start justify-between">
            <View className="flex-1 mr-4">
              <Text className="text-slate-500 text-xs font-black uppercase">{homeCopy.dashboardEyebrow}</Text>
              <Text className="text-slate-950 text-3xl font-black mt-1">{homeCopy.today}</Text>
              <Text className="text-slate-600 text-sm leading-5 mt-2">
                {homeCopy.dashboardText}
              </Text>
            </View>
            <View className="w-16 h-16 rounded-3xl bg-slate-950 items-center justify-center">
              <Ionicons name="grid" size={28} color="#FFFFFF" />
            </View>
          </View>

          <TouchableOpacity
            onPress={nextAction.action}
            className={`rounded-3xl p-4 mt-5 flex-row items-center ${nextAction.tone === 'white' ? 'bg-slate-950' : 'bg-slate-100'}`}
          >
            <View className={`w-12 h-12 rounded-2xl items-center justify-center mr-4 ${nextAction.tone === 'white' ? 'bg-white/10' : 'bg-slate-950'}`}>
              <Ionicons name={nextAction.icon as any} size={23} color="#FFFFFF" />
            </View>
            <View className="flex-1">
              <Text className={`${nextAction.tone === 'white' ? 'text-white' : 'text-slate-950'} font-black text-base`}>{nextAction.title}</Text>
              <Text className={`${nextAction.tone === 'white' ? 'text-slate-400' : 'text-slate-600'} text-xs leading-4 mt-1`}>{nextAction.detail}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={nextAction.tone === 'white' ? '#FFFFFF' : '#020617'} />
          </TouchableOpacity>
        </View>

        <View className="rounded-[34px] bg-white/5 border border-white/10 p-5 mb-5">
          <View className="flex-row items-start justify-between">
            <View className="flex-1 mr-4">
              <Text className="text-slate-500 text-xs font-black uppercase">{homeCopy.autopilotEyebrow}</Text>
              <Text className="text-white text-2xl font-black mt-1">{homeCopy.autopilotTitle}</Text>
              <Text className="text-slate-400 text-sm leading-5 mt-2">
                {homeCopy.autopilotText}
              </Text>
            </View>
            <View className="w-16 h-16 rounded-3xl bg-white items-center justify-center">
              <Text className="text-slate-950 text-xl font-black">{automationScore}%</Text>
            </View>
          </View>
          <View className="h-3 bg-white/10 rounded-full overflow-hidden mt-5">
            <View className="h-full bg-white rounded-full" style={{ width: percentWidth(automationScore) }} />
          </View>
          <View className="mt-4">
            {automationSteps.map(item => (
              <View key={item.label} className="flex-row items-center justify-between border-t border-white/10 py-3">
                <View className="flex-1 mr-3">
                  <Text className="text-white text-sm font-black">{item.label}</Text>
                  <Text className="text-slate-500 text-xs mt-1">{item.detail}</Text>
                </View>
                <Ionicons name={item.ok ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={item.ok ? '#FFFFFF' : '#64748B'} />
              </View>
            ))}
          </View>
          <TouchableOpacity onPress={runAutopilot} className="bg-white rounded-3xl p-4 mt-2 flex-row items-center justify-center">
            <Ionicons name="sparkles" size={20} color="#020617" />
            <Text className="text-slate-950 font-black ml-2">{automationPrimary.label}</Text>
          </TouchableOpacity>
        </View>

        <View className="flex-row mb-5" style={{ gap: 10 }}>
          <CircularGauge
            value={automationScore}
            label={homeCopy.gaugeAuto}
            detail={homeCopy.gaugeAutoDetail}
            onPress={runAutopilot}
          />
          <CircularGauge
            value={profileCompletion}
            label={homeCopy.gaugeFile}
            detail={homeCopy.gaugeFileDetail}
            onPress={() => openTab('Dossier', 'Profile')}
          />
          <CircularGauge
            value={aiOptimalScore}
            label={homeCopy.gaugeAi}
            detail={homeCopy.gaugeAiDetail}
            onPress={() => openTab('Chat')}
          />
        </View>

        <View className="flex-row mb-5" style={{ gap: 12 }}>
          <MetricCard value={`${liveSessionCount}`} label="IA" detail="Conversations du profil" icon="chatbubble-ellipses" />
          <MetricCard value={`${realContext.profiles}`} label="Profils" detail="Famille du compte" icon="people" />
          <MetricCard value={`${realContext.approvedDoctors}`} label="Médecins" detail="Validés plateforme" icon="business" />
        </View>

        <TouchableOpacity
          onPress={() => openTab('Agent', 'HealthOSAgent')}
          className="rounded-[34px] bg-white p-5 mb-5"
        >
          <View className="flex-row items-start justify-between">
            <View className="flex-1 mr-4">
              <Text className="text-slate-500 text-xs font-black uppercase">Technologie propriétaire</Text>
              <Text className="text-slate-950 text-3xl font-black mt-1">HealthOS Agent</Text>
              <Text className="text-slate-600 text-sm leading-5 mt-2">
                Graphe santé personnel, dérives, RAG, MCP, dossier et médecin réel dans une seule couche lisible.
              </Text>
            </View>
            <View className="w-14 h-14 rounded-2xl bg-slate-950 items-center justify-center">
              <Ionicons name="git-network" size={25} color="#FFFFFF" />
            </View>
          </View>
          <View className="h-3 bg-slate-200 rounded-full overflow-hidden mt-5">
            <View className="h-full bg-slate-950 rounded-full" style={{ width: percentWidth(subscriptionReadiness.value) }} />
          </View>
          <View className="flex-row justify-between mt-3">
            <Text className="text-slate-950 font-black">{subscriptionReadiness.label}</Text>
            <Text className="text-slate-500 text-xs font-black">{subscriptionReadiness.value}%</Text>
          </View>
          <Text className="text-slate-500 text-xs leading-4 mt-1">{subscriptionReadiness.nextBadgeDetail}</Text>
        </TouchableOpacity>

        <View className="rounded-[34px] bg-white/5 border border-white/10 p-5 mb-5">
          <View className="flex-row items-start justify-between mb-4">
            <View className="flex-1 mr-4">
              <Text className="text-slate-500 text-xs font-black uppercase">{homeCopy.commandCenter}</Text>
              <Text className="text-white text-2xl font-black mt-1">{homeCopy.driftRadar}</Text>
              <Text className="text-slate-500 text-xs leading-4 mt-2">{homeCopy.driftDetail}</Text>
            </View>
            <View className="w-12 h-12 rounded-2xl bg-white items-center justify-center">
              <Ionicons name="pulse" size={23} color="#020617" />
            </View>
          </View>
          {driftRadarItems.map(item => (
            <TouchableOpacity
              key={item.label}
              onPress={item.onPress}
              className="rounded-3xl bg-black/25 border border-white/10 p-4 mb-3"
            >
              <View className="flex-row items-center">
                <View className={`w-10 h-10 rounded-2xl items-center justify-center mr-3 ${item.level === 'ok' ? 'bg-white' : 'bg-white/10'}`}>
                  <Ionicons name={item.level === 'ok' ? 'checkmark' : 'alert'} size={19} color={item.level === 'ok' ? '#020617' : '#FFFFFF'} />
                </View>
                <View className="flex-1">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-white font-black">{item.label}</Text>
                    <Text className="text-slate-400 text-xs font-black">{item.status}</Text>
                  </View>
                  <Text className="text-slate-500 text-xs leading-4 mt-1">{item.detail}</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <View className="rounded-[34px] bg-white p-5 mb-5">
          <View className="flex-row items-start justify-between mb-4">
            <View className="flex-1 mr-4">
              <Text className="text-slate-500 text-xs font-black uppercase">Hospital Intake</Text>
              <Text className="text-slate-950 text-2xl font-black mt-1">{homeCopy.liveBrief}</Text>
              <Text className="text-slate-600 text-xs leading-4 mt-2">{homeCopy.liveBriefDetail}</Text>
            </View>
            <View className="w-12 h-12 rounded-2xl bg-slate-950 items-center justify-center">
              <Ionicons name="document-text" size={23} color="#FFFFFF" />
            </View>
          </View>
          {medicalBriefRows.map(row => (
            <View key={row.label} className="border-t border-slate-200 py-3">
              <Text className="text-slate-500 text-[10px] font-black uppercase">{row.label}</Text>
              <Text className="text-slate-950 text-sm font-black mt-1" numberOfLines={2}>{row.value}</Text>
            </View>
          ))}
          <TouchableOpacity onPress={() => openTab('Agent', 'HospitalIntake')} className="bg-slate-950 rounded-3xl p-4 mt-2 flex-row items-center justify-center">
            <Ionicons name="business" size={19} color="#FFFFFF" />
            <Text className="text-white font-black ml-2">{homeCopy.showHospital}</Text>
          </TouchableOpacity>
        </View>

        {canSeeAdmin ? (
          <View className="rounded-[30px] bg-white border border-white p-4 mb-5">
            <Text className="text-slate-500 text-xs font-black uppercase">Trésorerie eHosp admin</Text>
            <Text className="text-slate-950 text-4xl font-black mt-1">{adminBilling.platformWalletEuro} EUR</Text>
            <Text className="text-slate-600 text-xs leading-4 mt-1">
              {canTransferAdminFunds
                ? `Argent eHosp disponible sur toutes les consultations réglées. Retrait propriétaire autorisé.`
                : `Lecture seule: vous pouvez suivre les revenus eHosp, seul ${ConsultationBillingService.ownerAdminEmail} peut retirer.`}
            </Text>
            <View className="flex-row mt-4" style={{ gap: 10 }}>
              <View className="flex-1 rounded-2xl bg-slate-950 p-3">
                <Text className="text-slate-400 text-[10px] font-black uppercase">Total gagné</Text>
                <Text className="text-white text-xl font-black mt-1">{adminBilling.platformRevenueEuro} EUR</Text>
              </View>
              <View className="flex-1 rounded-2xl bg-slate-950 p-3">
                <Text className="text-slate-400 text-[10px] font-black uppercase">Transféré</Text>
                <Text className="text-white text-xl font-black mt-1">{adminBilling.platformTransferredEuro} EUR</Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={transferAdminRevenue}
              disabled={!canTransferAdminFunds}
              className={`rounded-2xl p-3 items-center mt-4 ${canTransferAdminFunds ? 'bg-slate-950' : 'bg-slate-200'}`}
            >
              <Text className={`text-xs font-black ${canTransferAdminFunds ? 'text-white' : 'text-slate-500'}`}>
                {canTransferAdminFunds ? 'Transférer vers le compte bancaire eHosp' : 'Retrait réservé au propriétaire'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View className="rounded-[30px] bg-white/5 border border-white/10 p-4 mb-5">
            <View className="flex-row justify-between items-start mb-4">
              <View className="flex-1 mr-4">
                <Text className="text-white text-xl font-black">Consultations réelles</Text>
                <Text className="text-slate-500 text-xs leading-4 mt-1">
                  Prix eHosp: {ConsultationBillingService.patientPriceLabel()}. Le paiement consultation sera activé après validation bancaire.
                </Text>
              </View>
              <View className="bg-white rounded-2xl px-4 py-3">
                <Text className="text-slate-950 text-xl font-black">{patientBilling.scheduledEuro + patientBilling.paidEuro} EUR</Text>
              </View>
            </View>
            <View className="flex-row mb-3" style={{ gap: 10 }}>
              <View className="flex-1 rounded-2xl bg-black/25 border border-white/10 p-3">
                <Text className="text-slate-500 text-[10px] font-black uppercase">À prélever</Text>
                <Text className="text-white text-2xl font-black mt-1">{patientBilling.scheduledEuro} EUR</Text>
                <Text className="text-slate-500 text-xs mt-1">{patientBilling.billableCount} consultation(s)</Text>
              </View>
              <View className="flex-1 rounded-2xl bg-black/25 border border-white/10 p-3">
                <Text className="text-slate-500 text-[10px] font-black uppercase">Déjà réglé</Text>
                <Text className="text-white text-2xl font-black mt-1">{patientBilling.paidEuro} EUR</Text>
                <Text className="text-slate-500 text-xs mt-1">Bientôt automatisé</Text>
              </View>
            </View>
            <View className="rounded-2xl bg-black/25 border border-white/10 p-3 mb-3">
              <Text className="text-white font-black text-sm">Responsable de paiement</Text>
              <Text className="text-slate-400 text-xs leading-4 mt-1">
                {billingConfig.payerName} · {billingConfig.payerLabel} · paiement uniquement après réponse médecin.
              </Text>
            </View>
            <View className="flex-row" style={{ gap: 10 }}>
              <TouchableOpacity onPress={() => openTab('Agent', 'DoctorPortal')} className="flex-1 bg-white rounded-2xl p-3 items-center">
                <Text className="text-slate-950 text-xs font-black">Voir les demandes</Text>
              </TouchableOpacity>
              <View className="flex-1 bg-white/10 border border-white/10 rounded-2xl p-3 items-center">
                <Text className="text-white text-xs font-black">Paiement bientôt</Text>
              </View>
            </View>
          </View>
        )}

        <View className="rounded-[30px] bg-white/5 border border-white/10 p-4 mb-5">
          <View className="flex-row items-start justify-between mb-4">
            <View className="flex-1 mr-4">
              <Text className="text-white text-xl font-black">{homeCopy.essentials}</Text>
              <Text className="text-slate-500 text-xs leading-4 mt-1">{homeCopy.essentialsDetail}</Text>
            </View>
            <TouchableOpacity onPress={() => navigation.navigate('QuickActions')} className="bg-white/10 rounded-2xl px-4 py-3">
              <Text className="text-white text-xs font-black">{homeCopy.seeAll}</Text>
            </TouchableOpacity>
          </View>
          <View className="flex-row flex-wrap justify-between">
            <ActionCard title="SOS" detail="Parcours urgence guidé" icon="medical" urgent onPress={() => openTab('Triage')} />
            <ActionCard title="Médecin réel" detail="Dossier préparé et transmission" icon="business" onPress={() => openTab('Agent', 'DoctorPortal')} />
            <ActionCard title="QR urgence" detail="Handoff médical rapide" icon="qr-code" onPress={() => openTab('Agent', 'HealthTwin')} />
            <ActionCard title="Dermato" detail="Photo peau + ABCDE" icon="color-filter" onPress={() => openTab('Agent', 'Dermatology')} />
            <ActionCard title="Dentaire" detail="Dents, douleur et fiche dentiste" icon="scan" onPress={() => openTab('Agent', 'Dental')} />
            <ActionCard title="Objets" detail={realContext.connected ? realContext.connectedProvider : 'État des capteurs'} icon="watch" onPress={() => openTab('Connected')} />
            <ActionCard title="Accueil hôpital" detail="Fiche claire avant consultation" icon="document-text" onPress={() => openTab('Agent', 'Reflex')} />
            <ActionCard title="Hôpital" detail="Choisir une spécialité" icon="apps" onPress={() => openTab('Agent', 'FeaturesHome')} />
          </View>
        </View>

        {!isPremium && (
          <TouchableOpacity onPress={() => startSubscription('monthly')} className="rounded-[34px] bg-white p-5 mb-5">
            <View className="flex-row items-start justify-between">
              <View className="flex-1 mr-4">
                <Text className="text-slate-500 text-xs font-black uppercase">eHosp+ · app complète</Text>
                <Text className="text-slate-950 text-3xl font-black mt-1">Débloquer tout eHosp</Text>
                <Text className="text-slate-600 text-sm leading-5 mt-2">
                  La version gratuite reste utile mais limitée. Plus active HealthOS complet, contexte long, famille, documents et préparation médecin avancée.
                </Text>
              </View>
              <View className="w-14 h-14 rounded-2xl bg-slate-950 items-center justify-center">
                <Ionicons name="diamond" size={24} color="#FFFFFF" />
              </View>
            </View>
            <View className="mt-5">
              <View className="rounded-3xl bg-slate-950 p-4">
                <Text className="text-white font-black">14,99 EUR</Text>
                <Text className="text-slate-400 text-xs mt-1">Mensuel · sans engagement · App Store</Text>
              </View>
            </View>
            <Text className="text-slate-950 font-black mt-4">Voir les limites gratuites et activer</Text>
          </TouchableOpacity>
        )}

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4">
          <Text className="text-white font-black mb-2">Pourquoi c’est différent d’un agenda médical ?</Text>
          <Text className="text-slate-400 text-sm leading-5">
            eHosp prépare le patient avant le rendez-vous: dossier structuré, sources IA vérifiables, signaux connectés réels, fiches d’accueil, suivi dentaire, SOS et passage au médecin réel validé.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
