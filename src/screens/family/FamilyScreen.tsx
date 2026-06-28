import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { setGeneticAnalysisResult } from '../../store/slices/familySlice';
import GradientButton from '../../components/ui/GradientButton';
import { MistralAIService } from '../../services/MistralAIService';
import { db, ref, get, child } from '../../services/FirebaseService';
import { Ionicons } from '@expo/vector-icons';
import BackButton from '../../components/ui/BackButton';
import { AIConsentService } from '../../services/AIConsentService';

interface ProfileData {
  id: string;
  name: string;
  relation?: string;
  color: string;
  medicalRecord?: any;
}

export default function FamilyScreen({ navigation }: any) {
  const dispatch = useDispatch();
  const familySummary = useSelector((state: RootState) => state.family.geneticAnalysisResult);
  const { user } = useSelector((state: RootState) => state.auth);
  
  const [profiles, setProfiles] = useState<ProfileData[]>([]);
  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(false);

  useEffect(() => {
    loadFamilyProfiles();
  }, []);

  const loadFamilyProfiles = async () => {
    if (!user) return;
    try {
      const dbRef = ref(db);
      const snapshot = await get(child(dbRef, `users/${user.uid}/profiles`));
      
      const loaded: ProfileData[] = [];
      if (snapshot.exists()) {
        snapshot.forEach((childSnap) => {
          loaded.push(childSnap.val() as ProfileData);
        });
      }
      setProfiles(loaded);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleFamilySummary = async () => {
    if (profiles.length === 0) return;
    if (user?.uid && !(await requestAIConsent())) return;

    setSummaryLoading(true);
    try {
      const familyData = profiles.map(p => {
        const med = p.medicalRecord || {};
        return `- ${p.name}, lien: ${p.relation || (p.id === 'main' ? 'Moi' : 'Proche')} (${med.age || 'Âge inconnu'} ans): Antécédents: ${med.chronicConditions || 'Aucun'}. Allergies: ${med.allergies || 'Aucune'}. Traitements: ${med.medications || 'Aucun renseigné'}.`;
      }).join('\n');
      
      const systemPrompt = "Tu es Dr. IA, assistant santé familial. Tu aides à résumer les informations utiles à transmettre à un médecin. Ne parle pas d'ADN, ne prédis pas de maladie et ne fais pas peur. Repère seulement les éléments à mentionner en consultation: allergies, traitements, antécédents connus, questions à poser. Réponds simplement.";
      const prompt = `Voici les informations santé déclarées dans ma famille :\n${familyData}\n\nFais un résumé utile et rassurant pour préparer une consultation.`;

      const response = await MistralAIService.sendMessage([{ role: 'user', content: prompt }], systemPrompt);
      dispatch(setGeneticAnalysisResult(response));
    } catch (e) {
      Alert.alert("Erreur", "Le résumé famille n'a pas pu être généré.");
    } finally {
      setSummaryLoading(false);
    }
  };

  const requestAIConsent = async () => {
    if (!user?.uid) return false;
    if (await AIConsentService.hasValidConsent(user.uid)) return true;
    const accepted = await new Promise<boolean>((resolve) => {
      Alert.alert(
        'Autorisation IA externe',
        'Pour résumer le dossier famille, eHosp envoie à Mistral AI les profils santé déclarés de ce compte. Ces données ne servent pas à la publicité. Acceptez-vous ?',
        [
          { text: 'Refuser', style: 'cancel', onPress: () => resolve(false) },
          { text: 'J’accepte', onPress: () => resolve(true) },
        ]
      );
    });
    if (!accepted) return false;
    await AIConsentService.accept(user.uid);
    return true;
  };

  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-dark">
        <ActivityIndicator size="large" color="#FFFFFF" />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24, paddingBottom: 100 }}>
        <BackButton navigation={navigation} />
        <View className="rounded-[32px] bg-white p-5 mb-5">
          <View className="flex-row items-start justify-between">
            <View className="flex-1 mr-4">
              <Text className="text-slate-500 text-xs font-black uppercase">Dossier famille</Text>
              <Text className="text-slate-950 text-3xl font-black mt-1">Infos utiles</Text>
              <Text className="text-slate-600 text-sm leading-5 mt-2">
                Cette page rassemble les informations déclarées pour mieux préparer une consultation.
              </Text>
            </View>
            <View className="w-14 h-14 rounded-2xl bg-slate-950 items-center justify-center">
              <Ionicons name="people" size={26} color="#FFFFFF" />
            </View>
          </View>
        </View>

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
          <Text className="text-white font-black mb-2">Important</Text>
          <Text className="text-slate-400 text-sm leading-5">
            eHosp ne fait pas de test ADN et ne prédit pas une maladie. Il aide seulement à ne pas oublier les informations importantes quand vous parlez à un médecin.
          </Text>
        </View>

        {/* Liste des membres */}
        <Text className="text-white font-black text-lg mb-3">Profils liés au compte</Text>
        {profiles.length > 0 ? (
          profiles.map(p => (
            <View key={p.id} className="bg-white/5 p-4 rounded-[28px] mb-3 border border-white/10 flex-row justify-between items-center">
              <View className="flex-row items-center">
                <View style={{ backgroundColor: p.color }} className="w-10 h-10 rounded-full items-center justify-center mr-3">
                  <Text className="text-white font-bold">{p.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View>
                  <Text className="text-white font-bold text-lg">{p.name}</Text>
                  <Text className="text-slate-500 text-xs mt-1">Lien: {p.relation || (p.id === 'main' ? 'Moi' : 'Proche')}</Text>
                  {p.medicalRecord?.chronicConditions && (
                    <Text className="text-slate-400 text-xs mt-1">Antécédents: {p.medicalRecord.chronicConditions}</Text>
                  )}
                  {p.medicalRecord?.allergies && (
                    <Text className="text-slate-500 text-xs mt-1">Allergies: {p.medicalRecord.allergies}</Text>
                  )}
                </View>
              </View>
            </View>
          ))
        ) : (
          <Text className="text-slate-500 italic mb-4">Aucun profil détecté.</Text>
        )}

        {/* Résumé famille */}
        <View className="mt-6 mb-12 border-t border-white/10 pt-6">
          <Text className="text-xl font-bold text-white mb-2">Résumé pour le médecin</Text>
          <Text className="text-slate-400 text-sm leading-5 mb-4">
            Génère un résumé simple des allergies et antécédents déclarés dans les profils famille.
          </Text>
          
          <GradientButton title={summaryLoading ? "Résumé en cours..." : "Préparer le résumé famille"} onPress={handleFamilySummary} disabled={summaryLoading} />
          
          {summaryLoading && <ActivityIndicator size="large" color="#FFFFFF" className="mt-4" />}

          {familySummary && !summaryLoading && (
            <View className="mt-6 p-4 bg-white/5 rounded-[24px] border border-white/10">
              <Text className="text-white leading-6">{familySummary}</Text>
            </View>
          )}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}
