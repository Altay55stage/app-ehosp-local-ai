import React, { useState } from 'react';
import { ActivityIndicator, Alert, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { updateVitals } from '../../store/slices/healthSlice';
import { NativeHealthDataService } from '../../services/NativeHealthDataService';
import { ConnectedHealthStoreService } from '../../services/ConnectedHealthStoreService';

export default function HeartRateSensorScreen({ navigation }: any) {
  const dispatch = useDispatch();
  const { user, activeProfileId } = useSelector((state: RootState) => state.auth);
  const [loading, setLoading] = useState(false);
  const [lastResult, setLastResult] = useState<string>('');

  const readTrustedHeartRate = async () => {
    if (!user?.uid || !activeProfileId) {
      Alert.alert('Profil requis', 'Sélectionnez un profil avant de lire une mesure santé.');
      return;
    }

    setLoading(true);
    try {
      const snapshot = await NativeHealthDataService.requestAndReadLatest();
      await ConnectedHealthStoreService.save(user.uid, activeProfileId, snapshot);
      const heartRate = snapshot.metrics.find(metric => metric.id === 'heartRate');
      if (!snapshot.connected || !heartRate?.numericValue) {
        setLastResult('');
        Alert.alert(
          'Aucune mesure fiable',
          snapshot.error || 'Aucun pouls récent n’est disponible via Apple Santé ou Health Connect. eHosp n’affiche pas de BPM estimé par caméra tant que cette mesure n’est pas validée médicalement.'
        );
        return;
      }

      dispatch(updateVitals({ heartRate: Math.round(heartRate.numericValue) }));
      setLastResult(`${heartRate.value}${heartRate.measuredAt ? ` · ${heartRate.measuredAt}` : ''}`);
      Alert.alert('Mesure fiable lue', `${heartRate.label}: ${heartRate.value}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <View className="flex-1 px-5 py-6">
        <TouchableOpacity onPress={() => navigation.goBack()} className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 items-center justify-center mb-5">
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <View className="rounded-[34px] bg-white p-5 mb-5">
          <Text className="text-slate-500 text-xs font-black uppercase">Mesure fiable</Text>
          <Text className="text-slate-950 text-3xl font-black mt-1">Fréquence cardiaque</Text>
          <Text className="text-slate-600 text-sm leading-5 mt-2">
            eHosp lit uniquement les mesures issues d’une source santé autorisée: Apple Santé, Apple Watch, Health Connect ou montre compatible.
          </Text>
        </View>

        <View className="rounded-[30px] bg-white/5 border border-white/10 p-5 mb-5">
          <View className="w-16 h-16 rounded-3xl bg-white/10 items-center justify-center mb-4">
            <Ionicons name="shield-checkmark" size={30} color="#FFFFFF" />
          </View>
          <Text className="text-white text-xl font-black">Pas de BPM simulé</Text>
          <Text className="text-slate-400 text-sm leading-5 mt-2">
            Les mesures caméra rPPG peuvent être sensibles à la lumière, au mouvement et au téléphone. Pour éviter un faux sentiment de sécurité, eHosp les désactive tant qu’elles ne sont pas validées.
          </Text>
        </View>

        {lastResult ? (
          <View className="rounded-[30px] bg-white border border-white p-5 mb-5">
            <Text className="text-slate-500 text-xs font-black uppercase">Dernière mesure fiable</Text>
            <Text className="text-slate-950 text-3xl font-black mt-1">{lastResult}</Text>
          </View>
        ) : null}

        <TouchableOpacity
          onPress={readTrustedHeartRate}
          disabled={loading}
          className="bg-white rounded-3xl p-4 flex-row items-center justify-center"
        >
          {loading ? <ActivityIndicator color="#0B0B0D" /> : <Ionicons name="heart" size={20} color="#0B0B0D" />}
          <Text className="text-slate-950 font-black ml-2">Lire depuis les sources autorisées</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate('HealthTwin')} className="bg-white/10 border border-white/10 rounded-3xl p-4 mt-3 flex-row items-center justify-center">
          <Ionicons name="git-network" size={20} color="#FFFFFF" />
          <Text className="text-white font-black ml-2">Voir Health Twin</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
