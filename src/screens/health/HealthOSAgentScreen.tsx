import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, DimensionValue, ScrollView, Share, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { child, db, get, ref } from '../../services/FirebaseService';
import { ConnectedHealthRecord, ConnectedHealthStoreService } from '../../services/ConnectedHealthStoreService';
import { DoctorPortalService } from '../../services/DoctorPortalService';
import { HealthOSAgentBrief, HealthOSAgentService, HealthOSNodeStatus } from '../../services/HealthOSAgentService';
import { HealthTwinService } from '../../services/HealthTwinService';
import { MedicationRiskService } from '../../services/MedicationRiskService';
import { SentinelLevel, SentinelService } from '../../services/SentinelService';
import { AccountSubscription, SubscriptionService } from '../../services/SubscriptionService';
import { PublisherProfileService } from '../../services/PublisherProfileService';
import { useEHospTranslation } from '../../i18n/useEHospTranslation';
import { AppStoreSubscriptionService } from '../../services/AppStoreSubscriptionService';

const statusTone: Record<HealthOSNodeStatus, { label: string; icon: any; bg: string; text: string }> = {
  available: { label: 'Réel', icon: 'checkmark-circle', bg: '#FFFFFF', text: '#0B0B0D' },
  partial: { label: 'Partiel', icon: 'ellipse', bg: '#2A2A2E', text: '#FFFFFF' },
  missing: { label: 'Manquant', icon: 'remove-circle-outline', bg: '#17171A', text: '#A1A1AA' },
  action: { label: 'Action', icon: 'arrow-forward-circle', bg: '#FFFFFF', text: '#0B0B0D' },
};

const driftTone: Record<SentinelLevel, { label: string; color: string }> = {
  stable: { label: 'Stable', color: '#FFFFFF' },
  watch: { label: 'À suivre', color: '#CBD5E1' },
  drift: { label: 'Dérive', color: '#F97316' },
  urgent: { label: 'Prioritaire', color: '#EF4444' },
};

function percentWidth(value: number) {
  return `${Math.max(7, Math.min(100, value))}%` as DimensionValue;
}

export default function HealthOSAgentScreen({ navigation }: any) {
  const { language } = useEHospTranslation();
  const profile = useSelector((state: RootState) => state.health.profile);
  const vitals = useSelector((state: RootState) => state.health.vitals);
  const chatSessions = useSelector((state: RootState) => state.chat.sessions);
  const { user, activeProfileId } = useSelector((state: RootState) => state.auth);
  const [connectedRecord, setConnectedRecord] = useState<ConnectedHealthRecord | null>(null);
  const [subscription, setSubscription] = useState<AccountSubscription | null>(null);
  const [familyCount, setFamilyCount] = useState(0);
  const [doctorCount, setDoctorCount] = useState(0);
  const [storedSessionCount, setStoredSessionCount] = useState(0);
  const isTr = language === 'tr';
  const copy = {
    owner: isTr ? 'Özel teknoloji' : 'Technologie propriétaire',
    share: isTr ? 'Özeti paylaş' : 'Partager la synthèse',
    shortVersion: isTr ? 'Bağımsız teşhis içermeyen kısa sürüm.' : 'Version courte sans diagnostic autonome.',
    knowledge: isTr ? 'Hasta bilgisi' : 'Connaissance patient',
    knowledgeDetail: isTr
      ? 'Dosya, bağlı sinyaller, IA hafızası, aile, tedaviler ve gerçek doktor üzerinden hesaplanır.'
      : 'Calculé sur dossier, signaux connectés, mémoire IA, famille, traitements et médecin réel.',
    trust: isTr ? 'Veri güvenilirliği' : 'Fiabilité des données',
    trustDetail: isTr
      ? 'Sadece gerçekten mevcut sinyallerle yükselir; tahminle yükselmez.'
      : 'Monte seulement avec des signaux réellement disponibles, pas avec des suppositions.',
    premiumEyebrow: isTr ? 'eHosp+ hesabı' : 'Compte eHosp+',
    premiumTitle: isTr ? 'HealthOS tam sürümü aç' : 'Débloquer HealthOS complet',
    premiumBody: isTr
      ? 'Base sürüm temel işlevleri korur. eHosp+ aile sürekliliğini, rozetleri ve gelişmiş hesap özetlerini açar.'
      : 'La version Base garde les fonctions essentielles. eHosp+ active la continuité familiale, les badges et les synthèses avancées du compte.',
    monthly: isTr ? 'Taahhütsüz' : 'Sans engagement',
    annual: isTr ? 'Yakında' : 'Bientôt',
    graph: isTr ? 'Canlı sağlık grafiği' : 'Graphe santé vivant',
    drift: isTr ? 'Health Drift motoru' : 'Health Drift Engine',
    next: isTr ? 'Sonraki aksiyonlar' : 'Prochaines actions',
    guardrails: isTr ? 'Yayın güvenlik kuralları' : 'Garde-fous publication',
  };

  const statusLabel = (status: HealthOSNodeStatus) => {
    if (!isTr) return statusTone[status].label;
    if (status === 'available') return 'Gerçek';
    if (status === 'partial') return 'Kısmi';
    if (status === 'action') return 'Aksiyon';
    return 'Eksik';
  };

  const driftLabel = (level: SentinelLevel) => {
    if (!isTr) return driftTone[level].label;
    if (level === 'stable') return 'Stabil';
    if (level === 'watch') return 'Takip';
    if (level === 'drift') return 'Sapma';
    return 'Öncelikli';
  };

  const load = useCallback(async () => {
    if (!user?.uid || !activeProfileId) return;
    const dbRef = ref(db);
    const [connected, sub, profilesSnap, sessionsSnap, doctors] = await Promise.all([
      ConnectedHealthStoreService.read(user.uid, activeProfileId),
      SubscriptionService.readForAccount(user.uid, user.email),
      get(child(dbRef, `users/${user.uid}/profiles`)),
      get(child(dbRef, `users/${user.uid}/profiles/${activeProfileId}/sessions`)),
      DoctorPortalService.listDoctors(),
    ]);
    setConnectedRecord(connected);
    setSubscription(sub);
    setFamilyCount(profilesSnap.exists() ? Object.keys(profilesSnap.val()).length : 0);
    setStoredSessionCount(sessionsSnap.exists() ? Object.keys(sessionsSnap.val()).length : 0);
    setDoctorCount(DoctorPortalService.visibleApprovedDoctors(doctors).length);
    await SubscriptionService.recordUse(user.uid, 'healthos_open').catch(() => undefined);
  }, [user?.uid, activeProfileId]);

  useEffect(() => {
    load();
    const unsubscribe = navigation.addListener?.('focus', load);
    return unsubscribe;
  }, [load, navigation]);

  const sentinel = useMemo(
    () => SentinelService.buildBrief(profile, vitals, connectedRecord?.metrics || []),
    [profile, vitals, connectedRecord?.metrics]
  );
  const twin = useMemo(
    () => HealthTwinService.build(profile, vitals, sentinel, connectedRecord?.metrics || []),
    [profile, vitals, sentinel, connectedRecord?.metrics]
  );
  const medicationRadar = useMemo(() => MedicationRiskService.build(profile), [profile]);
  const sessionCount = Math.max(storedSessionCount, chatSessions.length);
  const brief: HealthOSAgentBrief = useMemo(() => HealthOSAgentService.build({
    profile,
    vitals,
    sentinel,
    twin,
    medicationRadar,
    connectedRecord,
    subscription: subscription || SubscriptionService.empty(user?.uid || 'local'),
    sessionCount,
    familyProfileCount: familyCount,
    approvedDoctorCount: doctorCount,
  }), [profile, vitals, sentinel, twin, medicationRadar, connectedRecord, subscription, user?.uid, sessionCount, familyCount, doctorCount]);
  const subReadiness = SubscriptionService.readiness(subscription || SubscriptionService.empty(user?.uid || 'local'));
  const premium = SubscriptionService.isPremium(subscription);

  const openAction = (route?: string) => {
    if (!route) {
      Alert.alert('Action à préparer', 'Cette action dépend des données manquantes affichées dans HealthOS.');
      return;
    }
    navigation.navigate(route);
  };

  const markCheckout = async (planId: 'monthly' | 'annual_commitment') => {
    if (!user?.uid) return;
    try {
      await AppStoreSubscriptionService.purchase(planId);
      setSubscription(await SubscriptionService.readForAccount(user.uid, user.email));
      Alert.alert('eHosp+', 'Abonnement activé.');
    } catch (error: any) {
      setSubscription(await SubscriptionService.readForAccount(user.uid, user.email));
      Alert.alert('Paiement eHosp+', error.message || 'Achat App Store indisponible pour le moment.');
    }
  };

  const shareBrief = async () => {
    await Share.share({
      message: [
        'EHOSP HEALTHOS AGENT',
        brief.signature,
        '',
        brief.handoffSummary,
        '',
        'DONNÉES MANQUANTES',
        brief.missing.length ? brief.missing.map(item => `- ${item}`).join('\n') : '- Aucune donnée critique manquante',
        '',
        PublisherProfileService.legalSummary(),
      ].join('\n'),
    });
  };

  const ProgressBlock = ({ label, value, detail }: { label: string; value: number; detail: string }) => (
    <View className="rounded-[24px] bg-black/25 border border-white/10 p-4 mb-3">
      <View className="flex-row items-center justify-between mb-2">
        <Text className="text-white font-black">{label}</Text>
        <Text className="text-white font-black">{value}%</Text>
      </View>
      <View className="h-3 bg-white/10 rounded-full overflow-hidden">
        <View className="h-full bg-white rounded-full" style={{ width: percentWidth(value) }} />
      </View>
      <Text className="text-slate-500 text-xs leading-4 mt-2">{detail}</Text>
    </View>
  );

  const ScoreRing = ({ label, value, icon }: { label: string; value: number; icon: any }) => {
    const size = 92;
    const stroke = 8;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    const progress = circumference - (Math.max(0, Math.min(100, value)) / 100) * circumference;
    return (
      <View className="flex-1 rounded-[24px] bg-black/25 border border-white/10 p-3 items-center">
        <View>
          <Svg width={size} height={size}>
            <Circle cx={size / 2} cy={size / 2} r={radius} stroke="rgba(255,255,255,0.12)" strokeWidth={stroke} fill="none" />
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke="#FFFFFF"
              strokeWidth={stroke}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={progress}
              rotation="-90"
              origin={`${size / 2}, ${size / 2}`}
            />
          </Svg>
          <View className="absolute inset-0 items-center justify-center">
            <Ionicons name={icon} size={18} color="#FFFFFF" />
            <Text className="text-white text-lg font-black mt-1">{value}%</Text>
          </View>
        </View>
        <Text className="text-slate-300 text-[11px] font-black text-center mt-2">{label}</Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24, paddingBottom: 120 }}>
        {navigation.canGoBack?.() && (
          <TouchableOpacity onPress={() => navigation.goBack()} className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 items-center justify-center mb-5">
            <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        )}

        <View className="rounded-[36px] bg-white p-5 mb-5">
          <View className="flex-row justify-between items-start">
            <View className="flex-1 mr-4">
              <Text className="text-slate-500 text-xs font-black uppercase">{copy.owner}</Text>
              <Text className="text-slate-950 text-3xl font-black mt-1">HealthOS Agent</Text>
              <Text className="text-slate-600 text-sm leading-5 mt-2">{brief.signature}</Text>
            </View>
            <View className="w-16 h-16 rounded-3xl bg-slate-950 items-center justify-center">
              <Ionicons name="git-network" size={28} color="#FFFFFF" />
            </View>
          </View>
          <TouchableOpacity onPress={shareBrief} className="bg-slate-950 rounded-3xl p-4 mt-5 flex-row items-center">
            <Ionicons name="share-outline" size={22} color="#FFFFFF" />
            <View className="flex-1 ml-3">
              <Text className="text-white font-black">{copy.share}</Text>
              <Text className="text-slate-400 text-xs mt-1">{copy.shortVersion}</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View className="rounded-[30px] bg-white/5 border border-white/10 p-4 mb-5">
          <Text className="text-white text-xl font-black mb-3">{brief.title}</Text>
          <View className="flex-row mb-4" style={{ gap: 10 }}>
            <ScoreRing label={copy.knowledge} value={brief.knowledgeScore} icon="person-circle" />
            <ScoreRing label={copy.trust} value={brief.trustScore} icon="shield-checkmark" />
            <ScoreRing label={subReadiness.label} value={brief.subscriptionScore} icon="diamond" />
          </View>
          <ProgressBlock label={copy.knowledge} value={brief.knowledgeScore} detail={copy.knowledgeDetail} />
          <ProgressBlock label={copy.trust} value={brief.trustScore} detail={copy.trustDetail} />
          <ProgressBlock label={subReadiness.label} value={brief.subscriptionScore} detail={subReadiness.detail} />
        </View>

        {brief.premiumLocked && (
          <View className="rounded-[32px] bg-white p-5 mb-5">
            <Text className="text-slate-500 text-xs font-black uppercase">{copy.premiumEyebrow}</Text>
            <Text className="text-slate-950 text-2xl font-black mt-1">{copy.premiumTitle}</Text>
            <Text className="text-slate-600 text-sm leading-5 mt-2">
              {copy.premiumBody}
            </Text>
            <View className="mt-4">
              <TouchableOpacity onPress={() => markCheckout('monthly')} className="rounded-3xl bg-slate-950 p-4">
                <Text className="text-white font-black">14,99 EUR</Text>
                <Text className="text-slate-400 text-xs mt-1">{copy.monthly}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <Text className="text-white font-black text-lg mb-3">{copy.graph}</Text>
        {brief.graph.map(node => {
          const tone = statusTone[node.status];
          return (
            <View key={node.id} className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-3">
              <View className="flex-row items-center justify-between">
                <Text className="text-white font-black flex-1 mr-3">{node.title}</Text>
                <View style={{ backgroundColor: tone.bg }} className="rounded-2xl px-3 py-2 flex-row items-center">
                  <Ionicons name={tone.icon} size={14} color={tone.text} />
                  <Text style={{ color: tone.text }} className="text-[10px] font-black uppercase ml-1">{statusLabel(node.status)}</Text>
                </View>
              </View>
              <Text className="text-white text-2xl font-black mt-2">{node.value}</Text>
              <Text className="text-slate-400 text-xs leading-4 mt-2">{node.explanation}</Text>
              <Text className="text-slate-600 text-[10px] mt-2">Source: {node.source}</Text>
            </View>
          );
        })}

        <Text className="text-white font-black text-lg mt-4 mb-3">{copy.drift}</Text>
        {brief.drift.map(item => (
          <View key={item.id} className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-3">
            <View className="flex-row justify-between items-center">
              <Text className="text-white font-black flex-1 mr-3">{item.title}</Text>
              <Text style={{ color: driftTone[item.level].color }} className="text-[10px] uppercase font-black">
                {driftLabel(item.level)}
              </Text>
            </View>
            <Text className="text-slate-300 text-xs mt-2">{item.evidence}</Text>
            <Text className="text-slate-500 text-xs leading-4 mt-2">{item.nextCheck}</Text>
          </View>
        ))}

        <Text className="text-white font-black text-lg mt-4 mb-3">{copy.next}</Text>
        {brief.actions.map(action => (
          <TouchableOpacity key={action.id} onPress={() => openAction(action.route)} className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-3">
            <View className="flex-row items-center">
              <View className="w-11 h-11 rounded-2xl bg-white/10 items-center justify-center mr-3">
                <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
              </View>
              <View className="flex-1">
                <Text className="text-white font-black">{action.title}</Text>
                <Text className="text-slate-500 text-xs leading-4 mt-1">{action.detail}</Text>
              </View>
            </View>
          </TouchableOpacity>
        ))}

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mt-4">
          <Text className="text-white font-black mb-3">{copy.guardrails}</Text>
          {brief.guardrails.map(item => (
            <View key={item} className="flex-row mb-2">
              <Text className="text-white mr-2">•</Text>
              <Text className="text-slate-300 text-sm flex-1 leading-5">{item}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
