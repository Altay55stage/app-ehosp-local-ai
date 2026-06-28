import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { MistralVisionService } from '../../services/MistralVisionService';
import { AIConsentService } from '../../services/AIConsentService';

const checks = [
  ['A', 'Asymétrie', 'Une moitié ne ressemble pas à l’autre.'],
  ['B', 'Bords', 'Bords irréguliers, flous ou dentelés.'],
  ['C', 'Couleur', 'Plusieurs couleurs ou changement visible.'],
  ['D', 'Diamètre', 'Taille qui inquiète ou grandit.'],
  ['E', 'Évolution', 'Changement récent, saignement, douleur, démangeaison.'],
];

export default function DermatologyScreen({ navigation }: any) {
  const { user } = useSelector((state: RootState) => state.auth);
  const profile = useSelector((state: RootState) => state.health.profile);
  const [imageUri, setImageUri] = useState('');
  const [analysis, setAnalysis] = useState('');
  const [loading, setLoading] = useState(false);

  const openGuidedExam = () => {
    const parent = navigation.getParent?.();
    const params = {
      agent: '🧴 Dermatologie',
      prefill: 'Je veux faire un examen dermatologie guidé sans photo pour commencer. Pose-moi les questions sur la zone, la durée, la douleur, les démangeaisons, l’évolution, saignement, fièvre, traitements et signes d’alerte.',
    };
    if (parent) parent.navigate('Chat', params);
    else navigation.navigate('Chat', params);
  };

  const pick = async (source: 'camera' | 'gallery') => {
    const permission = source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permission.status !== 'granted') {
      Alert.alert('Permission requise', source === 'camera' ? 'Autorisez la caméra.' : 'Autorisez les photos.');
      return;
    }
    const result = source === 'camera'
      ? await ImagePicker.launchCameraAsync({ base64: true, quality: 0.8, allowsEditing: false })
      : await ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.8, allowsEditing: false });
    if (result.canceled || !result.assets?.[0]?.base64) return;

    const asset = result.assets[0];
    const imageBase64 = asset.base64;
    if (!imageBase64) {
      Alert.alert('Image illisible', 'La photo n’a pas pu être préparée pour l’analyse. Réessayez avec une image JPG ou PNG.');
      return;
    }
    setImageUri(asset.uri);
    setLoading(true);
    try {
      if (user?.uid && !(await requestAIConsent())) {
        setLoading(false);
        return;
      }
      const context = [
        profile.age && `âge ${profile.age}`,
        profile.birthDate && `né(e) le ${profile.birthDate}`,
        profile.allergies && `allergies ${profile.allergies}`,
        profile.medications && `traitements ${profile.medications}`,
        profile.chronicConditions && `antécédents ${profile.chronicConditions}`,
      ].filter(Boolean).join(', ');
      setAnalysis(await MistralVisionService.analyzeDermatologyImage(imageBase64, context));
    } catch {
      Alert.alert('Analyse impossible', 'Impossible d’analyser cette image maintenant. Réessayez avec une photo nette, bien éclairée et non floue.');
    } finally {
      setLoading(false);
    }
  };

  const requestAIConsent = async () => {
    if (!user?.uid) return false;
    if (await AIConsentService.hasValidConsent(user.uid)) return true;
    const accepted = await new Promise<boolean>((resolve) => {
      Alert.alert(
        'Autorisation IA externe',
        'Pour analyser une photo peau, eHosp envoie la photo choisie et le contexte santé utile à Mistral AI. Ces données ne servent pas à la publicité. Acceptez-vous ?',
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

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24, paddingBottom: 120 }}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ backgroundColor: 'rgba(255,255,255,0.10)' }} className="w-12 h-12 rounded-2xl border border-white/15 items-center justify-center mb-5">
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <View className="rounded-[34px] bg-white p-5 mb-5">
          <Text className="text-slate-500 text-xs font-black uppercase">Dermatologie</Text>
          <Text className="text-slate-950 text-3xl font-black mt-1">Examen peau</Text>
          <Text className="text-slate-600 text-sm leading-5 mt-2">
            Commencez par des questions simples, puis ajoutez une photo seulement si elle peut aider. eHosp prépare ce qu’il faut montrer au dermatologue.
          </Text>
        </View>

        <TouchableOpacity onPress={openGuidedExam} className="rounded-3xl bg-white p-4 mb-3 flex-row items-center">
          <View className="w-12 h-12 rounded-2xl bg-slate-950 items-center justify-center mr-4">
            <Ionicons name="sparkles" size={22} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="text-slate-950 font-black">Examen guidé sans photo</Text>
            <Text className="text-slate-600 text-xs leading-4 mt-1">Questions adaptatives avec Dr Nora avant toute image.</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#0B0B0D" />
        </TouchableOpacity>

        <View className="flex-row mb-5" style={{ gap: 10 }}>
          <TouchableOpacity onPress={() => pick('camera')} className="flex-1 rounded-3xl bg-white p-4">
            <Ionicons name="camera" size={22} color="#0B0B0D" />
            <Text className="text-slate-950 font-black mt-3">Prendre photo</Text>
            <Text className="text-slate-600 text-xs mt-1">Lumière naturelle</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => pick('gallery')} className="flex-1 rounded-3xl bg-white/10 border border-white/10 p-4">
            <Ionicons name="images" size={22} color="#FFFFFF" />
            <Text className="text-white font-black mt-3">Galerie</Text>
            <Text className="text-slate-500 text-xs mt-1">Photo existante</Text>
          </TouchableOpacity>
        </View>

        <Text className="text-white font-black text-lg mb-3">Grille ABCDE</Text>
        {checks.map(([letter, title, detail]) => (
          <View key={letter} className="rounded-[24px] bg-white/5 border border-white/10 p-4 mb-2 flex-row items-center">
            <View className="w-11 h-11 rounded-2xl bg-white items-center justify-center mr-3">
              <Text className="text-slate-950 font-black">{letter}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-white font-black">{title}</Text>
              <Text className="text-slate-500 text-xs mt-1">{detail}</Text>
            </View>
          </View>
        ))}

        {imageUri ? <Image source={{ uri: imageUri }} className="w-full h-72 rounded-[30px] my-5" resizeMode="cover" /> : null}
        {loading ? (
          <View className="rounded-[28px] bg-white/5 border border-white/10 p-5 items-center">
            <ActivityIndicator color="#FFFFFF" />
            <Text className="text-slate-400 text-xs mt-3">Analyse prudente en cours...</Text>
          </View>
        ) : analysis ? (
          <View className="rounded-[28px] bg-white/5 border border-white/10 p-4">
            <Text className="text-white font-black text-lg mb-3">Analyse Dr Nora</Text>
            <Text className="text-slate-300 text-sm leading-6">{analysis}</Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
