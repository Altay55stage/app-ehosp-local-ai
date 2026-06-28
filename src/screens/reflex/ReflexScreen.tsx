import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Share, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { SentinelService } from '../../services/SentinelService';
import { ReflexEvent, ReflexService } from '../../services/ReflexService';
import { NotificationService } from '../../services/NotificationService';

const quickEvents = [
  { label: 'Symptôme commencé', detail: 'Le patient indique le début d’un symptôme.' },
  { label: 'Symptôme aggravé', detail: 'Le patient indique une aggravation.' },
  { label: 'Traitement pris', detail: 'Le patient confirme une prise de traitement.' },
  { label: 'Effet ressenti', detail: 'Le patient note un effet ou une gêne.' },
];

export default function ReflexScreen({ navigation }: any) {
  const profile = useSelector((state: RootState) => state.health.profile);
  const vitals = useSelector((state: RootState) => state.health.vitals);
  const sentinel = useMemo(() => SentinelService.buildBrief(profile, vitals), [profile, vitals]);
  const brief = useMemo(() => ReflexService.buildBrief(profile, vitals, sentinel), [profile, vitals, sentinel]);
  const [events, setEvents] = useState<ReflexEvent[]>([]);
  const [customNote, setCustomNote] = useState('');

  const addEvent = (label: string, detail: string) => {
    setEvents(prev => [ReflexService.createEvent(label, detail), ...prev]);
  };

  const addCustomEvent = () => {
    if (!customNote.trim()) return;
    addEvent('Note patient', customNote.trim());
    setCustomNote('');
  };

  const shareReflex = async () => {
    await Share.share({ message: ReflexService.buildShareText(profile, brief, events) });
  };

  const scheduleReflex = async () => {
    const allowed = await NotificationService.requestPermissions();
    if (!allowed) {
      Alert.alert('Notifications désactivées', 'Activez les notifications pour utiliser le réflexe santé.');
      return;
    }

    await NotificationService.sendImmediate(
      'eHosp Reflex',
      'Votre fiche santé est prête. Ajoutez un symptôme, préparez une consultation ou lancez un check-up.'
    );
    Alert.alert('Réflexe prêt', 'Notification envoyée avec une action utile, sans donnée simulée.');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24, paddingBottom: 120 }}>
        <View className="rounded-[34px] bg-white border border-white p-5 mb-5">
          <View className="flex-row justify-between items-start">
            <View className="flex-1 mr-4">
              <Text className="text-slate-500 text-xs font-black uppercase">Le réflexe eHosp</Text>
              <Text className="text-slate-950 text-3xl font-black mt-1">{brief.title}</Text>
              <Text className="text-slate-600 text-sm leading-5 mt-2">{brief.subtitle}</Text>
            </View>
            <View className="w-14 h-14 rounded-2xl bg-slate-950 items-center justify-center">
              <Ionicons name="sparkles" size={24} color="#FFFFFF" />
            </View>
          </View>
        </View>

        <View className="flex-row gap-x-3 mb-5">
          <TouchableOpacity onPress={() => navigation.navigate('HospitalIntake')} className="flex-1 rounded-3xl bg-white/10 border border-white/15 p-4">
            <Ionicons name="business" size={22} color="#FFFFFF" />
            <Text className="text-white font-black mt-3">Accueil hôpital</Text>
            <Text className="text-slate-500 text-xs mt-1">Fiche prête</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('RedFlagSentinel')} className="flex-1 rounded-3xl bg-red-600/20 border border-red-400/60 p-4">
            <Ionicons name="warning" size={22} color="#FFFFFF" />
            <Text className="text-white font-black mt-3">Red Flags</Text>
            <Text className="text-red-100 text-xs mt-1">Signes critiques</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={() => navigation.navigate('HealthTwin')} className="rounded-[28px] bg-white border border-white p-4 mb-5 flex-row items-center">
          <View className="w-12 h-12 rounded-2xl bg-slate-950 items-center justify-center mr-4">
            <Ionicons name="git-network" size={24} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="text-slate-950 font-black">Ouvrir Health Twin</Text>
            <Text className="text-slate-600 text-xs mt-1">Agent complet, QR urgence et radar traitements</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#0B0B0D" />
        </TouchableOpacity>

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
          <Text className="text-white font-black text-lg mb-2">Pourquoi ça rend l’app indispensable ?</Text>
          <View className="flex-row mb-2">
            <Text className="text-white mr-2">1.</Text>
            <Text className="text-slate-300 text-sm flex-1 leading-5">Le patient ne perd plus l’historique de ce qui s’est passé.</Text>
          </View>
          <View className="flex-row mb-2">
            <Text className="text-white mr-2">2.</Text>
            <Text className="text-slate-300 text-sm flex-1 leading-5">L’hôpital récupère une fiche d’accueil claire et sourcée.</Text>
          </View>
          <View className="flex-row">
            <Text className="text-white mr-2">3.</Text>
            <Text className="text-slate-300 text-sm flex-1 leading-5">Le réflexe n’est pas de chatter, mais de préparer le bon parcours.</Text>
          </View>
        </View>

        <Text className="text-white font-black text-lg mb-3">Timeline critique</Text>
        <View className="flex-row flex-wrap gap-2 mb-4">
          {quickEvents.map(item => (
            <TouchableOpacity
              key={item.label}
              onPress={() => addEvent(item.label, item.detail)}
              className="rounded-full bg-white/10 border border-white/15 px-3 py-2"
            >
              <Text className="text-white text-xs font-bold">{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
          <Text className="text-white font-bold mb-2">Ajouter une note réelle</Text>
          <TextInput
            value={customNote}
            onChangeText={setCustomNote}
            placeholder="Ex: douleur commencée après l'effort, traitement pris à 08:00..."
            placeholderTextColor="#64748B"
            className="bg-black/30 border border-white/10 rounded-2xl text-white px-4 py-3 min-h-[86px]"
            multiline
          />
          <TouchableOpacity onPress={addCustomEvent} className="bg-white rounded-2xl p-3 items-center mt-3">
            <Text className="text-slate-950 font-black">Ajouter à la timeline</Text>
          </TouchableOpacity>
        </View>

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
          <View className="flex-row justify-between items-center mb-3">
            <Text className="text-white font-black text-lg">Événements</Text>
            <Text className="text-slate-500 text-xs">{events.length} élément(s)</Text>
          </View>
          {events.length === 0 ? (
            <Text className="text-slate-500 text-sm">Aucun événement réel ajouté pour le moment.</Text>
          ) : (
            events.map(event => (
              <View key={event.id} className="border-b border-white/10 py-3">
                <Text className="text-white font-bold">{event.label}</Text>
                <Text className="text-slate-400 text-xs mt-1">{new Date(event.time).toLocaleString()}</Text>
                <Text className="text-slate-300 text-sm mt-1 leading-5">{event.detail}</Text>
              </View>
            ))
          )}
        </View>

        <View className="flex-row gap-x-3">
          <TouchableOpacity onPress={shareReflex} className="flex-1 rounded-3xl bg-white p-4 items-center">
            <Text className="text-slate-950 font-black">Partager fiche</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={scheduleReflex} className="flex-1 rounded-3xl bg-white/10 border border-white/15 p-4 items-center">
            <Text className="text-white font-black">Notif réflexe</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
