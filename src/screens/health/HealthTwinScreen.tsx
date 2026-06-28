import React, { useEffect, useMemo, useState } from 'react';
import { AppState, View, Text, ScrollView, TouchableOpacity, Alert, Share, DimensionValue } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { NativeHealthDataService, NativeHealthSnapshot } from '../../services/NativeHealthDataService';
import { ConnectedHealthStoreService } from '../../services/ConnectedHealthStoreService';
import { SentinelService } from '../../services/SentinelService';
import { HealthTwinService } from '../../services/HealthTwinService';
import { MedicationRiskService } from '../../services/MedicationRiskService';
import { HospitalIntakeService } from '../../services/HospitalIntakeService';
import { EmergencyPassService } from '../../services/EmergencyPassService';
import { CarePathAgentService } from '../../services/CarePathAgentService';
import { NotificationService } from '../../services/NotificationService';

const priorityStyle = {
  now: { label: 'Maintenant', color: '#EF4444' },
  soon: { label: 'Bientôt', color: '#F97316' },
  routine: { label: 'Routine', color: '#FFFFFF' },
};

const radarStyle = {
  ready: { label: 'Prêt', color: '#FFFFFF' },
  missing: { label: 'Manquant', color: '#A1A1AA' },
  review: { label: 'À revoir', color: '#F97316' },
};

export default function HealthTwinScreen({ navigation }: any) {
  const profile = useSelector((state: RootState) => state.health.profile);
  const vitals = useSelector((state: RootState) => state.health.vitals);
  const { user, activeProfileId } = useSelector((state: RootState) => state.auth);
  const [nativeSnapshot, setNativeSnapshot] = useState<NativeHealthSnapshot>({
    connected: false,
    provider: 'none',
    metrics: [],
  });
  const [loadingHealth, setLoadingHealth] = useState(false);

  const sentinel = useMemo(
    () => SentinelService.buildBrief(profile, vitals, nativeSnapshot.metrics),
    [profile, vitals, nativeSnapshot.metrics]
  );
  const twin = useMemo(
    () => HealthTwinService.build(profile, vitals, sentinel, nativeSnapshot.metrics),
    [profile, vitals, sentinel, nativeSnapshot.metrics]
  );
  const medicationRadar = useMemo(() => MedicationRiskService.build(profile), [profile]);
  const packet = useMemo(() => HospitalIntakeService.buildPacket(profile, vitals, sentinel), [profile, vitals, sentinel]);
  const emergencyPayload = useMemo(() => EmergencyPassService.buildPayload(profile, packet, twin), [profile, packet, twin]);
  const carePath = useMemo(() => CarePathAgentService.build(sentinel, twin, medicationRadar), [sentinel, twin, medicationRadar]);
  const readinessWidth = `${Math.max(8, twin.readiness)}%` as DimensionValue;
  const realSignalCount = twin.signals.filter(item => item.confidence === 'real').length;
  const missingSignalCount = twin.signals.length - realSignalCount;
  const nextBestAction = useMemo(() => {
    if (twin.missing.length > 2) {
      return {
        title: 'Compléter le dossier',
        detail: `${twin.missing.slice(0, 3).join(', ')}: ces infos rendent le jumeau santé plus utile.`,
        icon: 'folder-open',
        route: 'Profile',
        tab: 'Dossier',
      };
    }
    if (!nativeSnapshot.connected) {
      return {
        title: 'Connecter les signaux',
        detail: 'Pouls, sommeil, activité ou HRV peuvent aider Dr IA si une source autorisée existe.',
        icon: 'watch',
        route: undefined,
        tab: 'Connected',
      };
    }
    return {
      title: 'Préparer une fiche accueil',
      detail: 'Créer une synthèse courte à montrer à l’hôpital ou au médecin.',
      icon: 'document-text',
      route: 'HospitalIntake',
      tab: undefined,
    };
  }, [twin.missing, nativeSnapshot.connected]);

  useEffect(() => {
    const loadStoredHealth = async () => {
      if (!user?.uid || !activeProfileId) return;
      const stored = await ConnectedHealthStoreService.read(user.uid, activeProfileId);
      if (stored) {
        setNativeSnapshot({
          connected: stored.connected,
          provider: stored.provider,
          metrics: stored.metrics,
        });
      }
    };
    loadStoredHealth();
  }, [user?.uid, activeProfileId]);

  useEffect(() => {
    if (!user?.uid || !activeProfileId) return undefined;
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') connectHealth(true);
    }, 90 * 1000);
    return () => clearInterval(interval);
  }, [user?.uid, activeProfileId]);

  const connectHealth = async (silent = false) => {
    setLoadingHealth(true);
    const snapshot = await NativeHealthDataService.requestAndReadLatest();
    setNativeSnapshot(snapshot);
    if (user?.uid && activeProfileId) {
      await ConnectedHealthStoreService.save(user.uid, activeProfileId, snapshot);
    }
    setLoadingHealth(false);

    if (snapshot.connected && !silent) {
      Alert.alert('Source santé connectée', `${snapshot.provider}: ${snapshot.metrics.length} signal(s) réel(s) lus.`);
      return;
    }

    if (!silent) Alert.alert('Données santé à autoriser', snapshot.error || 'Autorisez Apple Santé ou Health Connect pour relier les signaux réels.');
  };

  const shareEmergencyPass = async () => {
    await Share.share({ message: emergencyPayload });
  };

  const shareTwinReport = async () => {
    await Share.share({
      message: [
        'EHOSP - HEALTH TWIN',
        `Profil: ${profile.name || 'Patient'}`,
        `État: ${twin.title} (${twin.readiness}%)`,
        `Signaux réels: ${realSignalCount}/${twin.signals.length}`,
        '',
        'SIGNAUX',
        ...twin.signals.map(signal => `- ${signal.label}: ${signal.value} (${signal.source})`),
        '',
        twin.missing.length ? `MANQUANTS: ${twin.missing.join(', ')}` : 'MANQUANTS: aucun',
        '',
        'Cette synthèse ne pose pas de diagnostic.',
      ].join('\n'),
    });
  };

  const sendAgentNudge = async () => {
    const allowed = await NotificationService.requestPermissions();
    if (!allowed) {
      Alert.alert('Notifications désactivées', 'Activez les notifications pour utiliser l’agent de parcours.');
      return;
    }

    const first = carePath[0];
    await NotificationService.sendImmediate('eHosp Care Agent', `${first.title}: ${first.detail}`);
    Alert.alert('Agent déclenché', 'Notification réelle envoyée avec la prochaine action utile.');
  };

  const runAction = (route?: string) => {
    if (!route) {
      Alert.alert('Action requise', 'Complétez les données manquantes dans le profil ou connectez une source santé native.');
      return;
    }
    navigation.navigate(route);
  };

  const runNextBestAction = () => {
    if (nextBestAction.tab) {
      const parent = navigation.getParent?.();
      if (parent) parent.navigate(nextBestAction.tab, nextBestAction.route ? { screen: nextBestAction.route } : undefined);
      else navigation.navigate(nextBestAction.route || nextBestAction.tab);
      return;
    }
    if (nextBestAction.route) navigation.navigate(nextBestAction.route);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24, paddingBottom: 120 }}>
        {navigation.canGoBack?.() && (
          <TouchableOpacity onPress={() => navigation.goBack()} className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 items-center justify-center mb-5">
            <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        )}

        <View className="rounded-[34px] bg-white p-5 mb-5">
          <View className="flex-row justify-between items-start">
            <View className="flex-1 mr-4">
              <Text className="text-slate-500 text-xs font-black uppercase">Signature IA eHosp</Text>
              <Text className="text-slate-950 text-3xl font-black mt-1">Health Twin</Text>
              <Text className="text-slate-600 text-sm leading-5 mt-2">
                Le jumeau santé du profil: il rassemble dossier, traitements, signaux réels, QR urgence et prochaine action.
              </Text>
            </View>
            <View className="w-14 h-14 rounded-2xl bg-slate-950 items-center justify-center">
              <Ionicons name="git-network" size={25} color="#FFFFFF" />
            </View>
          </View>

          <View className="bg-slate-950 rounded-3xl p-4 mt-5">
            <View className="flex-row justify-between mb-2">
              <Text className="text-white font-black">{twin.title}</Text>
              <Text className="text-white font-black">{twin.readiness}%</Text>
            </View>
            <View className="h-3 bg-white/10 rounded-full overflow-hidden">
              <View className="h-full bg-white rounded-full" style={{ width: readinessWidth }} />
            </View>
            <Text className="text-slate-300 text-xs leading-4 mt-3">{twin.summary}</Text>
          </View>
        </View>

        <TouchableOpacity onPress={runNextBestAction} className="rounded-[30px] bg-white p-4 mb-5 flex-row items-center">
          <View className="w-12 h-12 rounded-2xl bg-slate-950 items-center justify-center mr-4">
            <Ionicons name={nextBestAction.icon as any} size={23} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="text-slate-500 text-xs font-black uppercase">Prochaine action</Text>
            <Text className="text-slate-950 font-black text-lg mt-1">{nextBestAction.title}</Text>
            <Text className="text-slate-600 text-xs leading-4 mt-1">{nextBestAction.detail}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#0B0B0D" />
        </TouchableOpacity>

        <View className="flex-row mb-5" style={{ gap: 10 }}>
          <View className="flex-1 rounded-3xl bg-white/5 border border-white/10 p-4">
            <Text className="text-white text-3xl font-black">{realSignalCount}</Text>
            <Text className="text-slate-400 text-xs font-black mt-1">Signaux réels</Text>
          </View>
          <View className="flex-1 rounded-3xl bg-white/5 border border-white/10 p-4">
            <Text className="text-white text-3xl font-black">{missingSignalCount}</Text>
            <Text className="text-slate-400 text-xs font-black mt-1">À compléter</Text>
          </View>
          <TouchableOpacity onPress={shareTwinReport} className="flex-1 rounded-3xl bg-white p-4">
            <Ionicons name="share-outline" size={22} color="#0B0B0D" />
            <Text className="text-slate-950 text-xs font-black mt-3">Partager</Text>
          </TouchableOpacity>
        </View>

        <View className="flex-row gap-x-3 mb-5">
          <TouchableOpacity onPress={() => connectHealth(false)} className="flex-1 rounded-3xl bg-white/10 border border-white/15 p-4">
            <Ionicons name="watch" size={22} color="#FFFFFF" />
            <Text className="text-white font-black mt-3">{loadingHealth ? 'Lecture...' : 'Actualiser'}</Text>
            <Text className="text-slate-500 text-xs mt-1">
              {nativeSnapshot.connected ? nativeSnapshot.provider : 'HealthKit / Connect'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={sendAgentNudge} className="flex-1 rounded-3xl bg-white p-4">
            <Ionicons name="navigate-circle" size={22} color="#0B0B0D" />
            <Text className="text-slate-950 font-black mt-3">Agent actif</Text>
            <Text className="text-slate-600 text-xs mt-1">Prochaine action</Text>
          </TouchableOpacity>
        </View>

        <View className="rounded-[30px] bg-white/5 border border-white/10 p-4 mb-5">
          <Text className="text-white font-black text-lg mb-2">À quoi sert l’Agent ?</Text>
          <Text className="text-slate-400 text-sm leading-5">
            Il rassemble votre dossier, vos signaux réels, vos traitements et vos prochaines actions. Il ne remplace pas le médecin: il prépare ce qu’il faut montrer ou demander.
          </Text>
        </View>

        <View className="flex-row gap-x-3 mb-5">
          <TouchableOpacity onPress={() => navigation.navigate('HealthFollowUp')} className="flex-1 rounded-3xl bg-white p-4">
            <Ionicons name="pulse" size={22} color="#0B0B0D" />
            <Text className="text-slate-950 font-black mt-3">Point santé</Text>
            <Text className="text-slate-600 text-xs mt-1">30 secondes</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.navigate('HospitalIntake')} className="flex-1 rounded-3xl bg-white/10 border border-white/15 p-4">
            <Ionicons name="clipboard" size={22} color="#FFFFFF" />
            <Text className="text-white font-black mt-3">Fiche accueil</Text>
            <Text className="text-slate-500 text-xs mt-1">À montrer</Text>
          </TouchableOpacity>
        </View>

        <View className="flex-row gap-x-3 mb-5">
          <TouchableOpacity onPress={() => navigation.navigate('Dental')} className="flex-1 rounded-3xl bg-white p-4">
            <Ionicons name="scan" size={22} color="#0B0B0D" />
            <Text className="text-slate-950 font-black mt-3">Dentaire</Text>
            <Text className="text-slate-600 text-xs mt-1">Carte des dents</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.navigate('Reflex')} className="flex-1 rounded-3xl bg-white/10 border border-white/15 p-4">
            <Ionicons name="document-text" size={22} color="#FFFFFF" />
            <Text className="text-white font-black mt-3">Préparer</Text>
            <Text className="text-slate-500 text-xs mt-1">Venue médecin</Text>
          </TouchableOpacity>
        </View>

        <Text className="text-white font-black text-lg mb-3">Care Path Agent</Text>
        {carePath.map(action => (
          <TouchableOpacity key={action.id} onPress={() => runAction(action.route)} className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-3">
            <View className="flex-row justify-between items-center">
              <Text className="text-white font-black flex-1 mr-3">{action.title}</Text>
              <Text style={{ color: priorityStyle[action.priority].color }} className="text-[10px] uppercase font-black">
                {priorityStyle[action.priority].label}
              </Text>
            </View>
            <Text className="text-slate-400 text-xs leading-4 mt-2">{action.detail}</Text>
          </TouchableOpacity>
        ))}

        <View className="rounded-[30px] bg-white/5 border border-white/10 p-5 my-5">
          <View className="flex-row justify-between items-start mb-4">
            <View className="flex-1 mr-4">
              <Text className="text-white font-black text-lg">Emergency Handoff QR</Text>
              <Text className="text-slate-400 text-xs leading-4 mt-1">
                QR temporaire construit avec vos données réelles: allergies, traitements, antécédents et signaux disponibles.
              </Text>
            </View>
            <TouchableOpacity onPress={shareEmergencyPass} className="bg-white rounded-2xl px-3 py-2">
              <Text className="text-slate-950 text-xs font-black">Partager</Text>
            </TouchableOpacity>
          </View>

          <View className="bg-white rounded-[24px] p-4 items-center">
            <QRCode value={emergencyPayload} size={190} backgroundColor="#FFFFFF" color="#0B0B0D" />
          </View>
          <Text className="text-slate-500 text-[11px] leading-4 mt-3">
            Ce QR ne remplace pas une carte vitale ou un dossier hospitalier. Il accélère seulement la transmission d’informations.
          </Text>
        </View>

        <Text className="text-white font-black text-lg mb-3">Medication Risk Radar</Text>
        {medicationRadar.map(item => (
          <View key={item.id} className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-3">
            <View className="flex-row justify-between items-center">
              <Text className="text-white font-black">{item.label}</Text>
              <Text style={{ color: radarStyle[item.status].color }} className="text-[10px] uppercase font-black">
                {radarStyle[item.status].label}
              </Text>
            </View>
            <Text className="text-slate-400 text-xs leading-4 mt-2">{item.detail}</Text>
            <Text className="text-slate-600 text-[10px] mt-2">Source: {item.source}</Text>
          </View>
        ))}

        <Text className="text-white font-black text-lg mt-4 mb-3">Signaux du Health Twin</Text>
        {twin.signals.map(signal => (
          <View key={signal.id} className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-3">
            <View className="flex-row justify-between items-center">
              <Text className="text-white font-black">{signal.label}</Text>
              <Text className={`text-[10px] uppercase font-black ${signal.confidence === 'real' ? 'text-white' : 'text-slate-500'}`}>
                {signal.confidence === 'real' ? 'réel' : 'manquant'}
              </Text>
            </View>
            <Text className="text-white text-2xl font-black mt-2">{signal.value}</Text>
            <Text className="text-slate-400 text-xs leading-4 mt-2">{signal.explanation}</Text>
            <Text className="text-slate-600 text-[10px] mt-2">Source: {signal.source}</Text>
          </View>
        ))}

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mt-4">
          <Text className="text-white font-black mb-3">Garde-fous médicaux</Text>
          {twin.clinicalGuardrails.map(item => (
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
