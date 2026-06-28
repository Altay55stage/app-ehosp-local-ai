import React, { useEffect, useMemo, useState } from 'react';
import { Alert, View, Text, ScrollView, TouchableOpacity, TextInput, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { child, db, get, ref, set } from '../../services/FirebaseService';
import { ConnectedHealthStoreService } from '../../services/ConnectedHealthStoreService';
import { ConnectedHealthRecord } from '../../services/ConnectedHealthStoreService';

const checks = [
  { id: 'pain', label: 'Douleur', group: 'Corps', urgent: false },
  { id: 'fatigue', label: 'Fatigue inhabituelle', group: 'Énergie', urgent: false },
  { id: 'sleep', label: 'Sommeil mauvais', group: 'Sommeil', urgent: false },
  { id: 'stress', label: 'Stress élevé', group: 'Mental', urgent: false },
  { id: 'treatment', label: 'Traitement oublié', group: 'Traitements', urgent: false },
  { id: 'sideEffect', label: 'Effet secondaire possible', group: 'Traitements', urgent: false },
  { id: 'fever', label: 'Fièvre ressentie', group: 'Alerte', urgent: true },
  { id: 'chestPain', label: 'Douleur poitrine', group: 'Alerte', urgent: true },
  { id: 'breath', label: 'Essoufflement', group: 'Alerte', urgent: true },
  { id: 'neuro', label: 'Parole/vision/faiblesse', group: 'Alerte', urgent: true },
  { id: 'dentalPain', label: 'Douleur dentaire', group: 'Dentaire', urgent: false },
  { id: 'gumBleeding', label: 'Gencive qui saigne', group: 'Dentaire', urgent: false },
  { id: 'faceSwelling', label: 'Joue/visage gonflé', group: 'Alerte', urgent: true },
];

type FollowUpEntry = {
  id: string;
  createdAt: number;
  selected: string[];
  note: string;
  level: string;
  score: number;
};

export default function HealthFollowUpScreen({ navigation }: any) {
  const { user, activeProfileId } = useSelector((state: RootState) => state.auth);
  const profile = useSelector((state: RootState) => state.health.profile);
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [intensity, setIntensity] = useState(0);
  const [history, setHistory] = useState<FollowUpEntry[]>([]);
  const [connectedRecord, setConnectedRecord] = useState<ConnectedHealthRecord | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!user?.uid || !activeProfileId) return;
      const [snap, record] = await Promise.all([
        get(child(ref(db), `users/${user.uid}/profiles/${activeProfileId}/followUpEntries`)),
        ConnectedHealthStoreService.read(user.uid, activeProfileId),
      ]);
      if (snap.exists()) {
        const entries = Object.values(snap.val() || {}) as FollowUpEntry[];
        setHistory(entries.sort((a, b) => b.createdAt - a.createdAt).slice(0, 7));
      }
      setConnectedRecord(record);
    };
    load();
  }, [user?.uid, activeProfileId]);

  const level = useMemo(() => {
    if (selected.some(id => checks.find(item => item.id === id)?.urgent) || intensity >= 8) return 'À vérifier rapidement';
    if (selected.length >= 3 || intensity >= 5) return 'À surveiller';
    if (selected.length > 0) return 'Point noté';
    return 'Stable aujourd’hui';
  }, [selected, intensity]);

  const score = useMemo(() => {
    const urgentPoints = selected.filter(id => checks.find(item => item.id === id)?.urgent).length * 25;
    return Math.min(100, selected.length * 8 + urgentPoints + intensity * 4);
  }, [selected, intensity]);

  const groupedChecks = useMemo(() => {
    const groups = Array.from(new Set(checks.map(item => item.group)));
    return groups.map(group => ({ group, items: checks.filter(item => item.group === group) }));
  }, []);

  const labels = checks.filter(item => selected.includes(item.id)).map(item => item.label);
  const connectedSummary = connectedRecord?.metrics?.slice(0, 4).map(item => `${item.label}: ${item.value}`).join(' · ') || '';

  const toggle = (id: string) => {
    setSelected(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  const saveEntry = async () => {
    if (!user?.uid || !activeProfileId) {
      Alert.alert('Profil requis', 'Sélectionnez un profil avant d’enregistrer le suivi.');
      return;
    }
    const entry: FollowUpEntry = {
      id: `${Date.now()}`,
      createdAt: Date.now(),
      selected,
      note,
      level,
      score,
    };
    await set(ref(db, `users/${user.uid}/profiles/${activeProfileId}/followUpEntries/${entry.id}`), entry);
    setHistory(prev => [entry, ...prev].slice(0, 7));
    Alert.alert('Suivi enregistré', 'Cette entrée pourra aider Dr IA et la fiche médecin.');
  };

  const openAI = () => {
    const parent = navigation.getParent?.();
    const params = {
      agent: selected.includes('sleep') ? '💤 Médecine du Sommeil' : selected.includes('dentalPain') ? '🦷 Dentaire' : '👨‍⚕️ Généraliste',
      prefill: [
        `Voici mon suivi du jour pour ${profile.name || 'le profil actif'}.`,
        `État: ${level}. Intensité: ${intensity}/10.`,
        `Points cochés: ${labels.join(', ') || 'aucun'}.`,
        connectedSummary ? `Signaux connectés récents: ${connectedSummary}.` : 'Aucun signal connecté récent disponible.',
        note ? `Note: ${note}.` : '',
        'Aide-moi à comprendre quoi surveiller, quoi noter demain, et quand consulter.',
      ].filter(Boolean).join(' '),
    };
    if (parent) parent.navigate('Chat', params);
    else navigation.navigate('Chat', params);
  };

  const shareFollowUp = async () => {
    await Share.share({
      message: [
        'EHOSP - SUIVI SANTÉ',
        `Date: ${new Date().toLocaleString()}`,
        `Profil: ${profile.name || 'Patient'}`,
        `État: ${level}`,
        `Intensité: ${intensity}/10`,
        `Points cochés: ${labels.join(', ') || 'Aucun'}`,
        connectedSummary ? `Signaux connectés: ${connectedSummary}` : 'Signaux connectés: non disponibles',
        `Note: ${note || 'Aucune'}`,
        '',
        'Ce suivi est déclaratif. Il ne pose pas de diagnostic.',
      ].join('\n'),
    });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24, paddingBottom: 120 }}>
        <TouchableOpacity onPress={() => navigation.goBack()} className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 items-center justify-center mb-5">
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <View className="rounded-[34px] bg-white p-5 mb-5">
          <Text className="text-slate-500 text-xs font-black uppercase">Suivi quotidien</Text>
          <Text className="text-slate-950 text-3xl font-black mt-1">Point santé</Text>
          <Text className="text-slate-600 text-sm leading-5 mt-2">
            En 30 secondes: cochez, notez l’intensité, enregistrez. eHosp garde l’évolution du profil.
          </Text>
        </View>

        <View className="rounded-[30px] bg-white/5 border border-white/10 p-5 mb-5">
          <View className="flex-row justify-between items-center">
            <View className="flex-1 mr-4">
              <Text className="text-white font-black text-xl">{level}</Text>
              <Text className="text-slate-400 text-xs mt-1">{selected.length} point(s) · intensité {intensity}/10</Text>
            </View>
            <View className="w-14 h-14 bg-white rounded-2xl items-center justify-center">
              <Ionicons name="pulse" size={26} color="#0B0B0D" />
            </View>
          </View>
          <View className="h-3 bg-white/10 rounded-full overflow-hidden mt-4">
            <View className="h-full bg-white rounded-full" style={{ width: `${Math.max(8, score)}%` }} />
          </View>
          {connectedSummary ? <Text className="text-slate-500 text-xs mt-3">{connectedSummary}</Text> : null}
        </View>

        <Text className="text-white font-black text-lg mb-3">Intensité</Text>
        <View className="flex-row mb-5" style={{ gap: 8 }}>
          {[0, 2, 4, 6, 8, 10].map(value => (
            <TouchableOpacity key={value} onPress={() => setIntensity(value)} className={`flex-1 rounded-2xl py-3 items-center ${intensity === value ? 'bg-white' : 'bg-white/10 border border-white/10'}`}>
              <Text className={`${intensity === value ? 'text-slate-950' : 'text-white'} font-black`}>{value}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {groupedChecks.map(group => (
          <View key={group.group} className="mb-4">
            <Text className="text-white font-black text-lg mb-3">{group.group}</Text>
            <View className="flex-row flex-wrap">
              {group.items.map(item => {
                const active = selected.includes(item.id);
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => toggle(item.id)}
                    className={`rounded-2xl border px-3 py-3 mr-2 mb-2 ${active ? 'bg-white border-white' : item.urgent ? 'bg-red-600/20 border-red-500/30' : 'bg-white/5 border-white/10'}`}
                  >
                    <Text className={`text-sm font-bold ${active ? 'text-slate-950' : 'text-white'}`}>{item.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
          <Text className="text-white font-black mb-2">Note libre</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            multiline
            placeholder="Ex: douleur apparue ce matin, gencive sensible, traitement pris en retard..."
            placeholderTextColor="#64748B"
            className="bg-black/25 border border-white/10 rounded-2xl text-white px-4 py-3 min-h-[96px]"
          />
        </View>

        <View className="flex-row mb-5" style={{ gap: 10 }}>
          <TouchableOpacity onPress={saveEntry} className="flex-1 bg-white rounded-3xl p-4 items-center">
            <Text className="text-slate-950 font-black">Enregistrer</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={openAI} className="flex-1 bg-white/10 border border-white/10 rounded-3xl p-4 items-center">
            <Text className="text-white font-black">Demander à Dr IA</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={shareFollowUp} className="bg-white/10 border border-white/10 rounded-3xl p-4 items-center flex-row justify-center mb-5">
          <Ionicons name="share-outline" size={20} color="#FFFFFF" />
          <Text className="text-white font-black ml-2">Partager le suivi</Text>
        </TouchableOpacity>

        {history.length > 0 && (
          <View className="rounded-[28px] bg-white/5 border border-white/10 p-4">
            <Text className="text-white font-black text-lg mb-3">7 derniers points</Text>
            {history.map(entry => (
              <View key={entry.id} className="border-t border-white/10 py-3">
                <View className="flex-row justify-between">
                  <Text className="text-white font-black">{entry.level}</Text>
                  <Text className="text-slate-500 text-xs">{new Date(entry.createdAt).toLocaleDateString()}</Text>
                </View>
                <Text className="text-slate-400 text-xs mt-1">
                  {checks.filter(item => entry.selected.includes(item.id)).map(item => item.label).join(', ') || 'Aucun point'}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
