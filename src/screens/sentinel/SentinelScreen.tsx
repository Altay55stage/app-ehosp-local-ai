import React, { useMemo, useState } from 'react';
import { DimensionValue, View, Text, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { SentinelLevel, SentinelService } from '../../services/SentinelService';
import { NotificationService } from '../../services/NotificationService';
import { NativeHealthDataService, NativeHealthSnapshot } from '../../services/NativeHealthDataService';

const levelColors: Record<SentinelLevel, string> = {
  stable: '#FFFFFF',
  watch: '#D4D4D8',
  drift: '#F97316',
  urgent: '#EF4444',
};

const levelLabels: Record<SentinelLevel, string> = {
  stable: 'Stable',
  watch: 'À surveiller',
  drift: 'Dérive',
  urgent: 'Prioritaire',
};

export default function SentinelScreen({ navigation }: any) {
  const profile = useSelector((state: RootState) => state.health.profile);
  const vitals = useSelector((state: RootState) => state.health.vitals);
  const [briefEnabled, setBriefEnabled] = useState(false);
  const [nativeSnapshot, setNativeSnapshot] = useState<NativeHealthSnapshot>({
    connected: false,
    provider: 'none',
    metrics: [],
  });
  const [connectingHealth, setConnectingHealth] = useState(false);
  const brief = useMemo(() => SentinelService.buildBrief(profile, vitals, nativeSnapshot.metrics), [profile, vitals, nativeSnapshot.metrics]);
  const healthSources = useMemo(() => NativeHealthDataService.getSourceStatuses(), []);

  const enableMorningBrief = async () => {
    const allowed = await NotificationService.requestPermissions();
    if (!allowed) {
      Alert.alert('Notifications désactivées', 'Activez les notifications pour recevoir le briefing Sentinel.');
      return;
    }

    await NotificationService.scheduleMorningBrief();
    setBriefEnabled(true);
    Alert.alert('Sentinel activé', 'Briefing santé programmé chaque matin à 08:15.');
  };

  const connectNativeHealth = async () => {
    setConnectingHealth(true);
    const snapshot = await NativeHealthDataService.requestAndReadLatest();
    setNativeSnapshot(snapshot);
    setConnectingHealth(false);

    if (snapshot.connected) {
      Alert.alert('Données santé connectées', `${snapshot.provider}: ${snapshot.metrics.length} signal(s) réel(s) lus.`);
    } else {
      Alert.alert('Connexion santé à autoriser', snapshot.error || 'Autorisez Apple Santé ou Health Connect pour relier les signaux réels.');
    }
  };

  const driftWidth = `${Math.max(8, brief.score)}%` as DimensionValue;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24, paddingBottom: 120 }}>
        <View className="rounded-[32px] border border-white/10 bg-white/5 p-5 mb-5">
          <View className="flex-row items-center justify-between mb-5">
            <View className="flex-1 mr-4">
              <Text className="text-slate-400 text-xs font-black uppercase">Agent de veille santé</Text>
              <Text className="text-white text-3xl font-black mt-1">eHosp Sentinel</Text>
              <Text className="text-slate-400 text-sm mt-2 leading-5">
                Comme un accueil d'hôpital numérique: il lit les signaux autorisés, repère ce qui change et oriente vers le bon parcours.
              </Text>
            </View>
            <View className="w-16 h-16 rounded-3xl bg-white/10 border border-white/15 items-center justify-center">
              <Ionicons name="shield-checkmark" size={30} color="#FFFFFF" />
            </View>
          </View>

          <View className="bg-black/30 rounded-3xl p-4 border border-white/10">
            <View className="flex-row justify-between items-center mb-3">
              <View>
                <Text className="text-white font-black text-lg">{brief.title}</Text>
                <Text className="text-slate-500 text-xs mt-1">Health Drift Detection</Text>
              </View>
              <Text style={{ color: levelColors[brief.level] }} className="font-black text-xl">
                {brief.score}
              </Text>
            </View>
            <View className="h-3 bg-white/10 rounded-full overflow-hidden">
              <View className="h-full rounded-full" style={{ width: driftWidth, backgroundColor: levelColors[brief.level] }} />
            </View>
            <Text className="text-slate-300 text-sm mt-3 leading-5">{brief.summary}</Text>
          </View>
        </View>

        <View className="flex-row gap-x-3 mb-5">
          <TouchableOpacity
            onPress={() => navigation.navigate('Triage')}
            className="flex-1 rounded-3xl bg-white p-4"
          >
            <Ionicons name="flash" size={22} color="#0B0B0D" />
            <Text className="text-slate-950 font-black mt-3">Check-up 90s</Text>
            <Text className="text-slate-600 text-xs mt-1">Parcours adaptatif</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={enableMorningBrief}
            className="flex-1 rounded-3xl bg-white/10 border border-white/15 p-4"
          >
            <Ionicons name={briefEnabled ? 'checkmark-circle' : 'notifications'} size={22} color="#FFFFFF" />
            <Text className="text-white font-black mt-3">{briefEnabled ? 'Veille activée' : 'Activer veille'}</Text>
            <Text className="text-slate-500 text-xs mt-1">Brief réel programmé</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={connectNativeHealth}
          disabled={connectingHealth}
          className="rounded-[28px] bg-white/10 border border-white/15 p-4 mb-5 flex-row items-center"
        >
          <View className="w-12 h-12 rounded-2xl bg-white/15 items-center justify-center mr-4">
            <Ionicons name="watch" size={24} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="text-white font-black">
              {connectingHealth ? 'Connexion...' : nativeSnapshot.connected ? `${nativeSnapshot.provider} connecté` : 'Connecter mes données santé'}
            </Text>
            <Text className="text-slate-500 text-xs mt-1">
              Lecture réelle: pouls, repos, activité, respiration si autorisée
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#71717A" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => navigation.navigate('HospitalIntake')}
          className="rounded-[28px] bg-white/10 border border-white/15 p-4 mb-5 flex-row items-center"
        >
          <View className="w-12 h-12 rounded-2xl bg-white/15 items-center justify-center mr-4">
            <Ionicons name="document-text" size={24} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="text-white font-black">Hospital Intake Mode</Text>
            <Text className="text-slate-500 text-xs mt-1">Fiche claire pour accueil, consultation ou urgence</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#71717A" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => navigation.navigate('HealthTwin')}
          className="rounded-[28px] bg-white border border-white p-4 mb-5 flex-row items-center"
        >
          <View className="w-12 h-12 rounded-2xl bg-slate-950 items-center justify-center mr-4">
            <Ionicons name="git-network" size={24} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="text-slate-950 font-black">Health Twin + Care Agent</Text>
            <Text className="text-slate-600 text-xs mt-1">QR urgence, radar traitements, agent de parcours</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#0B0B0D" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => navigation.navigate('RedFlagSentinel')}
          className="rounded-[28px] bg-red-600/20 border border-red-400/60 p-4 mb-5 flex-row items-center"
        >
          <View className="w-12 h-12 rounded-2xl bg-red-500/30 items-center justify-center mr-4">
            <Ionicons name="warning" size={24} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="text-white font-black">Red Flag Sentinel</Text>
            <Text className="text-red-100 text-xs mt-1">AVC, thorax, respiration, allergie grave</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#FCA5A5" />
        </TouchableOpacity>

        <View className="rounded-[28px] border border-white/10 bg-white/5 p-4 mb-6">
          <Text className="text-white font-black mb-3">Explication simple</Text>
          {[
            '1. Le patient donne des informations: âge, traitements, allergies, symptômes.',
            '2. Sentinel compare ces signaux au profil habituel.',
            '3. Si quelque chose dérive, il propose un parcours: check-up, triage, médicament ou urgence.',
          ].map(line => (
            <View key={line} className="flex-row mb-2">
              <Text className="text-white mr-2">•</Text>
              <Text className="text-slate-300 text-sm leading-5 flex-1">{line}</Text>
            </View>
          ))}
        </View>

        <Text className="text-white font-black text-lg mb-3">Signaux disponibles</Text>
        <View className="rounded-[28px] border border-white/10 bg-white/5 p-4 mb-5">
          <Text className="text-white font-black mb-3">Sources réelles connectées</Text>
          {healthSources.map(source => (
            <View key={source.id} className="border-b border-white/10 py-3">
              <View className="flex-row justify-between items-center">
                <Text className="text-white font-bold">{source.name}</Text>
                <Text className={`text-[10px] font-black uppercase ${
                  source.status === 'connected' ? 'text-white' :
                  source.status === 'setup_required' ? 'text-orange-300' : 'text-slate-500'
                }`}>
                  {source.status === 'connected' ? 'connecté' : source.status === 'setup_required' ? 'à autoriser' : 'indisponible'}
                </Text>
              </View>
              <Text className="text-slate-500 text-xs mt-1 leading-4">{source.detail}</Text>
            </View>
          ))}
          {nativeSnapshot.metrics.length > 0 && (
            <View className="pt-3">
              <Text className="text-white font-bold mb-2">Dernières données natives lues</Text>
              {nativeSnapshot.metrics.map(metric => (
                <Text key={metric.id} className="text-slate-300 text-xs mb-1">
                  {metric.label}: {metric.value} · {metric.source}
                </Text>
              ))}
            </View>
          )}
        </View>

        <View className="mb-6">
          {brief.signals.map(signal => (
            <View key={signal.id} className="rounded-3xl bg-white/5 border border-white/10 p-4 mb-3">
              <View className="flex-row justify-between items-center">
                <Text className="text-white font-bold">{signal.label}</Text>
                <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: `${levelColors[signal.status]}22` }}>
                  <Text style={{ color: levelColors[signal.status] }} className="text-[10px] font-black uppercase">
                    {levelLabels[signal.status]}
                  </Text>
                </View>
              </View>
              <Text className="text-white text-2xl font-black mt-2">{signal.value}</Text>
              <Text className="text-slate-400 text-xs mt-2 leading-4">{signal.detail}</Text>
            </View>
          ))}
        </View>

        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-white font-black text-lg">Agents attitrés</Text>
          <Text className="text-slate-500 text-xs uppercase font-bold">Event-driven</Text>
        </View>

        {brief.agents.map(agent => (
          <View key={agent.id} className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-3">
            <View className="flex-row items-start">
              <View className="w-12 h-12 rounded-2xl bg-white/10 items-center justify-center mr-4">
                <Ionicons name={agent.icon as any} size={22} color={levelColors[agent.status]} />
              </View>
              <View className="flex-1">
                <View className="flex-row justify-between items-center">
                  <Text className="text-white font-black">{agent.name}</Text>
                  <Text style={{ color: levelColors[agent.status] }} className="text-[10px] font-black uppercase">
                    {levelLabels[agent.status]}
                  </Text>
                </View>
                <Text className="text-slate-400 text-xs mt-1 leading-4">{agent.mission}</Text>
                <View className="bg-black/25 border border-white/10 rounded-2xl p-3 mt-3">
                  <Text className="text-slate-300 text-xs leading-4">{agent.nextAction}</Text>
                </View>
              </View>
            </View>
          </View>
        ))}

        <View className="rounded-[28px] border border-white/10 bg-white/5 p-4 mt-3">
          <Text className="text-white font-black mb-2">Arrière-plan réel, sans simulation</Text>
          <Text className="text-slate-400 text-sm leading-5">
            Sentinel utilise seulement les événements autorisés par le patient: Apple Santé, Health Connect, rappels système, notifications et tâches planifiées. Pas d'écoute micro continue, pas de caméra cachée, pas de fausse donnée.
          </Text>
        </View>

        <View className="rounded-[28px] border border-white/10 bg-white/5 p-4 mt-3">
          <Text className="text-white font-black mb-2">Capteurs à connecter</Text>
          <Text className="text-slate-400 text-sm leading-5">
            Connectez Apple Santé sur iPhone ou Health Connect sur Android. eHosp lit uniquement les signaux autorisés et les utilise pour améliorer le suivi du profil actif.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
