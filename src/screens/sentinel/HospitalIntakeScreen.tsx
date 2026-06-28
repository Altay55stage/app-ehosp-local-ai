import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Share, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { SentinelService } from '../../services/SentinelService';
import { HospitalIntakeService } from '../../services/HospitalIntakeService';
import { ConnectedHealthRecord, ConnectedHealthStoreService } from '../../services/ConnectedHealthStoreService';

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between border-b border-white/10 py-3">
      <Text className="text-slate-400 text-sm flex-1 mr-4">{label}</Text>
      <Text className="text-white text-sm font-bold flex-1 text-right">{value}</Text>
    </View>
  );
}

export default function HospitalIntakeScreen({ navigation }: any) {
  const profile = useSelector((state: RootState) => state.health.profile);
  const vitals = useSelector((state: RootState) => state.health.vitals);
  const { user, activeProfileId } = useSelector((state: RootState) => state.auth);
  const [reason, setReason] = useState('');
  const [duration, setDuration] = useState('');
  const [selectedFlags, setSelectedFlags] = useState<string[]>([]);
  const [connectedRecord, setConnectedRecord] = useState<ConnectedHealthRecord | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!user?.uid || !activeProfileId) return;
      setConnectedRecord(await ConnectedHealthStoreService.read(user.uid, activeProfileId));
    };
    load();
  }, [user?.uid, activeProfileId]);

  const packet = useMemo(() => {
    const brief = SentinelService.buildBrief(profile, vitals, connectedRecord?.metrics || []);
    return HospitalIntakeService.buildPacket(profile, vitals, brief);
  }, [profile, vitals, connectedRecord]);

  const flags = [
    'Douleur forte',
    'Essoufflement',
    'Fièvre',
    'Malaise',
    'Traitement récent',
    'Allergie connue',
    'Document médical',
    'Douleur dentaire',
  ];

  const completenessItems = [
    reason,
    duration,
    profile.name,
    profile.birthDate || profile.age,
    profile.allergies,
    profile.medications,
    selectedFlags.length ? 'flags' : '',
    packet.currentSignals.length ? 'signals' : '',
  ];
  const completeness = Math.round((completenessItems.filter(Boolean).length / completenessItems.length) * 100);

  const toggleFlag = (flag: string) => {
    setSelectedFlags(prev => prev.includes(flag) ? prev.filter(item => item !== flag) : [...prev, flag]);
  };

  const oneMinuteSummary = [
    reason ? `Je viens pour: ${reason}.` : 'Je viens pour: à préciser.',
    duration ? `Depuis: ${duration}.` : 'Depuis: à préciser.',
    selectedFlags.length ? `Points importants: ${selectedFlags.join(', ')}.` : '',
    `Allergies: ${profile.allergies || 'non renseignées'}.`,
    `Traitements: ${profile.medications || 'non renseignés'}.`,
    connectedRecord?.metrics?.length ? `Signaux récents: ${connectedRecord.metrics.slice(0, 3).map(item => `${item.label} ${item.value}`).join(', ')}.` : '',
  ].filter(Boolean).join('\n');

  const sharePacket = async () => {
    const lines = [
      'FICHE ACCUEIL EHOSP',
      `Générée le ${packet.generatedAt}`,
      `Complétude: ${completeness}%`,
      '',
      'À DIRE EN 1 MINUTE',
      oneMinuteSummary,
      '',
      'IDENTITÉ',
      ...packet.identity.map(item => `${item.label}: ${item.value}`),
      '',
      'CONTEXTE MÉDICAL',
      ...packet.medicalContext.map(item => `${item.label}: ${item.value}`),
      '',
      'SIGNAUX DISPONIBLES',
      ...packet.currentSignals.map(item => `${item.label}: ${item.value} (source: ${item.source})`),
      '',
      'ORIENTATION',
      ...packet.orientation.map(item => `- ${item}`),
      '',
      selectedFlags.length ? `POINTS COCHÉS: ${selectedFlags.join(', ')}` : 'POINTS COCHÉS: aucun',
      '',
      packet.missing.length ? `INFORMATIONS MANQUANTES: ${packet.missing.join(', ')}` : 'INFORMATIONS MANQUANTES: aucune',
    ];

    await Share.share({ message: lines.join('\n') });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24, paddingBottom: 80 }}>
        <View className="flex-row items-center mb-5">
          <TouchableOpacity onPress={() => navigation.goBack()} className="w-11 h-11 rounded-2xl bg-white/10 items-center justify-center mr-3">
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-white text-2xl font-black">Fiche accueil</Text>
            <Text className="text-slate-500 text-xs">Prête à montrer à l’hôpital ou au médecin</Text>
          </View>
        </View>

        <View className="rounded-[30px] bg-white border border-white p-5 mb-5">
          <Text className="text-slate-950 text-2xl font-black">À dire en 1 minute</Text>
          <Text className="text-slate-600 text-sm mt-2 leading-5">
            eHosp transforme votre dossier en phrase simple pour l’accueil. Ajoutez seulement la raison et la durée.
          </Text>
          <View className="bg-slate-950 rounded-3xl p-4 mt-5">
            <View className="flex-row justify-between mb-2">
              <Text className="text-white font-black">Fiche prête</Text>
              <Text className="text-white font-black">{completeness}%</Text>
            </View>
            <View className="h-3 bg-white/10 rounded-full overflow-hidden">
              <View className="h-full bg-white rounded-full" style={{ width: `${Math.max(8, completeness)}%` }} />
            </View>
            <Text className="text-slate-300 text-xs leading-4 mt-3">{oneMinuteSummary}</Text>
          </View>
          <Text className="text-slate-500 text-xs mt-4">Générée le {packet.generatedAt}</Text>
        </View>

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-4">
          <Text className="text-white font-black mb-2">Pourquoi vous venez ?</Text>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="Ex: douleur thoracique, mal de tête, douleur dentaire, fièvre..."
            placeholderTextColor="#64748B"
            className="bg-black/25 border border-white/10 rounded-2xl text-white px-4 py-3 mb-3"
          />
          <Text className="text-white font-black mb-2">Depuis quand ?</Text>
          <TextInput
            value={duration}
            onChangeText={setDuration}
            placeholder="Ex: depuis hier soir, depuis 3 jours, brutalement ce matin..."
            placeholderTextColor="#64748B"
            className="bg-black/25 border border-white/10 rounded-2xl text-white px-4 py-3"
          />
        </View>

        <Text className="text-white font-black text-lg mb-3">Points importants</Text>
        <View className="flex-row flex-wrap mb-5">
          {flags.map(flag => {
            const active = selectedFlags.includes(flag);
            return (
              <TouchableOpacity key={flag} onPress={() => toggleFlag(flag)} className={`rounded-2xl px-3 py-3 mr-2 mb-2 border ${active ? 'bg-white border-white' : 'bg-white/5 border-white/10'}`}>
                <Text className={`${active ? 'text-slate-950' : 'text-white'} text-sm font-bold`}>{flag}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity onPress={sharePacket} className="rounded-3xl bg-white p-4 mb-5 flex-row items-center">
          <Ionicons name="share-social" size={22} color="#0B0B0D" />
          <View className="flex-1 ml-3">
            <Text className="text-slate-950 font-black">Partager la fiche</Text>
            <Text className="text-slate-600 text-xs mt-1">Texte clair prêt à envoyer ou montrer</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate('HealthTwin')} className="rounded-3xl bg-white/10 border border-white/15 p-4 mb-5 flex-row items-center">
          <Ionicons name="share-social" size={22} color="#FFFFFF" />
          <View className="flex-1 ml-3">
            <Text className="text-white font-black">Voir Health Twin</Text>
            <Text className="text-slate-500 text-xs mt-1">QR urgence, traitements et signaux réels</Text>
          </View>
        </TouchableOpacity>

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-4">
          <Text className="text-white font-black text-lg mb-2">Identité</Text>
          {packet.identity.map(item => <InfoRow key={item.label} label={item.label} value={item.value} />)}
        </View>

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-4">
          <Text className="text-white font-black text-lg mb-2">Contexte médical</Text>
          {packet.medicalContext.map(item => <InfoRow key={item.label} label={item.label} value={item.value} />)}
        </View>

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-4">
          <Text className="text-white font-black text-lg mb-2">Signaux réels disponibles</Text>
          {packet.currentSignals.map(item => (
            <View key={`${item.label}-${item.source}`} className="border-b border-white/10 py-3">
              <View className="flex-row justify-between">
                <Text className="text-slate-300 font-bold flex-1 mr-3">{item.label}</Text>
                <Text className="text-white font-black text-sm">{item.value}</Text>
              </View>
              <Text className="text-slate-500 text-xs mt-1">Source: {item.source}</Text>
            </View>
          ))}
        </View>

        {packet.missing.length > 0 && (
          <View className="rounded-[28px] bg-orange-500/10 border border-orange-500/30 p-4 mb-4">
            <Text className="text-orange-300 font-black text-lg mb-2">Informations manquantes</Text>
            <Text className="text-slate-300 text-sm leading-5">
              {packet.missing.join(', ')}. Ces champs peuvent accélérer l'accueil médical.
            </Text>
          </View>
        )}

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4">
          <Text className="text-white font-black text-lg mb-2">Orientation</Text>
          {packet.orientation.map(line => (
            <View key={line} className="flex-row mb-2">
              <Text className="text-white mr-2">•</Text>
              <Text className="text-slate-300 text-sm flex-1 leading-5">{line}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
