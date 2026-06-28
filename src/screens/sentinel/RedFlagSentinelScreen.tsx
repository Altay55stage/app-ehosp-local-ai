import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';

type ProtocolId = 'stroke' | 'chest' | 'breathing' | 'allergy';

const EMERGENCY_NUMBERS: Record<string, string> = {
  France: '15',
  Belgique: '112',
  Suisse: '144',
  Canada: '911',
  'États-Unis': '911',
  Allemagne: '112',
  Espagne: '112',
  Maroc: '15',
};

const protocols: Array<{
  id: ProtocolId;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  checks: Array<{ id: string; label: string; critical?: boolean }>;
}> = [
  {
    id: 'stroke',
    title: 'AVC - signes FAST',
    subtitle: 'Visage, bras, parole, début brutal',
    icon: 'body',
    checks: [
      { id: 'face', label: 'Visage asymétrique ou sourire inhabituel', critical: true },
      { id: 'arm', label: 'Faiblesse ou engourdissement d’un bras', critical: true },
      { id: 'speech', label: 'Parole confuse ou impossible', critical: true },
      { id: 'time', label: 'Début brutal ou heure de début connue', critical: true },
    ],
  },
  {
    id: 'chest',
    title: 'Douleur thoracique',
    subtitle: 'Poitrine, essoufflement, malaise',
    icon: 'heart',
    checks: [
      { id: 'pain', label: 'Douleur forte dans la poitrine', critical: true },
      { id: 'breath', label: 'Essoufflement ou difficulté à respirer', critical: true },
      { id: 'radiate', label: 'Douleur vers bras, mâchoire, dos ou épaule' },
      { id: 'sweat', label: 'Sueurs, malaise, nausées ou vertiges' },
    ],
  },
  {
    id: 'breathing',
    title: 'Détresse respiratoire',
    subtitle: 'Respiration difficile ou inhabituelle',
    icon: 'fitness',
    checks: [
      { id: 'cannotSpeak', label: 'Impossible de parler normalement', critical: true },
      { id: 'blue', label: 'Lèvres bleutées ou malaise', critical: true },
      { id: 'severeBreath', label: 'Respiration très rapide ou très difficile', critical: true },
      { id: 'worse', label: 'Aggravation rapide depuis quelques heures' },
    ],
  },
  {
    id: 'allergy',
    title: 'Réaction allergique grave',
    subtitle: 'Gonflement, gêne respiratoire, malaise',
    icon: 'warning',
    checks: [
      { id: 'swelling', label: 'Gonflement visage, langue ou gorge', critical: true },
      { id: 'breathing', label: 'Difficulté à respirer', critical: true },
      { id: 'rash', label: 'Urticaire généralisée ou démangeaisons intenses' },
      { id: 'faint', label: 'Malaise, vertiges ou perte de connaissance', critical: true },
    ],
  },
];

export default function RedFlagSentinelScreen({ navigation }: any) {
  const profile = useSelector((state: RootState) => state.health.profile);
  const emergencyNumber = EMERGENCY_NUMBERS[profile.currentCountry || 'France'] || '112';
  const [selected, setSelected] = useState<Record<string, boolean>>({});

  const selectedCriticalCount = useMemo(() => protocols.reduce((count, protocol) => (
    count + protocol.checks.filter(check => check.critical && selected[`${protocol.id}:${check.id}`]).length
  ), 0), [selected]);

  const selectedCount = Object.values(selected).filter(Boolean).length;
  const isEmergency = selectedCriticalCount >= 1;

  const toggle = (key: string) => {
    setSelected(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const callEmergency = () => {
    Alert.alert(
      `Appeler le ${emergencyNumber}`,
      "Si les signes sont présents ou s'aggravent, contactez les urgences maintenant.",
      [
        { text: 'Annuler', style: 'cancel' },
        { text: `Appeler le ${emergencyNumber}`, style: 'destructive', onPress: () => Linking.openURL(`tel:${emergencyNumber}`) },
      ]
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24, paddingBottom: 100 }}>
        <View className="flex-row items-center mb-5">
          <TouchableOpacity onPress={() => navigation.goBack()} className="w-11 h-11 rounded-2xl bg-white/10 items-center justify-center mr-3">
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-white text-2xl font-black">Red Flag Sentinel</Text>
            <Text className="text-slate-500 text-xs">Repérer les signes qui demandent une action rapide</Text>
          </View>
        </View>

        <View className={`rounded-[30px] p-5 mb-5 border ${isEmergency ? 'bg-red-600/20 border-red-400' : 'bg-white/5 border-white/10'}`}>
          <Text className="text-white text-2xl font-black">
            {isEmergency ? 'Signe critique sélectionné' : 'Aucun signe critique sélectionné'}
          </Text>
          <Text className="text-slate-300 text-sm mt-2 leading-5">
            Ce module ne diagnostique pas. Il aide à reconnaître des signaux d’alerte simples et à agir plus vite.
          </Text>
          <View className="flex-row mt-4 gap-x-3">
            <View className="flex-1 bg-black/25 rounded-2xl p-3">
              <Text className="text-white font-black text-xl">{selectedCount}</Text>
              <Text className="text-slate-500 text-xs">signes cochés</Text>
            </View>
            <View className="flex-1 bg-black/25 rounded-2xl p-3">
              <Text className="text-white font-black text-xl">{selectedCriticalCount}</Text>
              <Text className="text-slate-500 text-xs">critiques</Text>
            </View>
          </View>
        </View>

        {protocols.map(protocol => (
          <View key={protocol.id} className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-4">
            <View className="flex-row items-center mb-3">
              <View className="w-11 h-11 rounded-2xl bg-white/10 items-center justify-center mr-3">
                <Ionicons name={protocol.icon} size={22} color="#FFFFFF" />
              </View>
              <View className="flex-1">
                <Text className="text-white font-black">{protocol.title}</Text>
                <Text className="text-slate-500 text-xs mt-1">{protocol.subtitle}</Text>
              </View>
            </View>

            {protocol.checks.map(check => {
              const key = `${protocol.id}:${check.id}`;
              const active = selected[key];
              return (
                <TouchableOpacity
                  key={key}
                  onPress={() => toggle(key)}
                  className={`rounded-2xl border p-3 mb-2 flex-row items-center ${active ? 'bg-white/15 border-white/40' : 'bg-black/20 border-white/10'}`}
                >
                  <View className={`w-6 h-6 rounded-lg mr-3 items-center justify-center ${active ? 'bg-white' : 'bg-white/10'}`}>
                    {active && <Ionicons name="checkmark" size={16} color="#0B0B0D" />}
                  </View>
                  <Text className="text-slate-200 text-sm flex-1 leading-5">{check.label}</Text>
                  {check.critical && <Text className="text-red-300 text-[10px] font-black uppercase">alerte</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}

        <TouchableOpacity
          onPress={isEmergency ? callEmergency : () => navigation.navigate('HospitalIntake')}
          className={`rounded-3xl p-5 items-center ${isEmergency ? 'bg-red-600' : 'bg-white'}`}
        >
          <Text className={`font-black text-lg ${isEmergency ? 'text-white' : 'text-slate-950'}`}>
            {isEmergency ? `Appeler le ${emergencyNumber}` : 'Préparer la fiche accueil'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
