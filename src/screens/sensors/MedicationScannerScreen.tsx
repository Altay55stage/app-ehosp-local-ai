import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, Alert, StyleSheet, Dimensions, ActivityIndicator } from 'react-native';
import { Camera, CameraView } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MistralVisionService } from '../../services/MistralVisionService';
import GradientButton from '../../components/ui/GradientButton';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { updateProfile } from '../../store/slices/healthSlice';
import { db, ref, set } from '../../services/FirebaseService';
import { MedicationPlan } from '../../store/slices/healthSlice';
import { AIConsentService } from '../../services/AIConsentService';

const { width } = Dimensions.get('window');

export default function MedicationScannerScreen({ navigation }: any) {
  const cameraRef = useRef<any>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const dispatch = useDispatch();
  const { user, activeProfileId } = useSelector((state: RootState) => state.auth);
  const profile = useSelector((state: RootState) => state.health.profile);

  useEffect(() => {
    (async () => {
      const permission = await Camera.requestCameraPermissionsAsync();
      setHasPermission(permission.status === 'granted');
    })();
  }, []);

  const takePicture = async () => {
    if (!cameraRef.current || isProcessing) return;

    setIsProcessing(true);
    try {
      if (user?.uid && !(await requestAIConsent())) {
        setIsProcessing(false);
        return;
      }
      const photo = await cameraRef.current.takePictureAsync({ base64: true, quality: 0.75, skipProcessing: false });
      
      const ocrText = await MistralVisionService.analyzeImage(photo.base64);
      const medInfo = await MistralVisionService.extractMedicationInfo(ocrText);

      if (medInfo.name && medInfo.name !== 'Inconnu') {
        Alert.alert(
          'Médicament détecté',
          `Voulez-vous ajouter "${medInfo.name} ${medInfo.dosage}" à votre traitement ?`,
          [
            { text: 'Annuler', style: 'cancel', onPress: () => setIsProcessing(false) },
            { 
              text: 'Ajouter', 
              onPress: () => saveMedication(medInfo.name, medInfo.dosage) 
            }
          ]
        );
      } else {
        Alert.alert('Lecture incomplète', `Texte lu:\n${ocrText.slice(0, 220) || 'Aucun texte'}\n\nRapprochez la boîte, évitez les reflets et cadrez le nom + dosage.`);
        setIsProcessing(false);
      }
    } catch (e) {
      Alert.alert('Scanner indisponible', 'Impossible d’analyser l’image pour le moment. Vous pouvez ajouter le traitement manuellement dans le dossier.');
      setIsProcessing(false);
    }
  };

  const requestAIConsent = async () => {
    if (!user?.uid) return false;
    if (await AIConsentService.hasValidConsent(user.uid)) return true;
    const accepted = await new Promise<boolean>((resolve) => {
      Alert.alert(
        'Autorisation IA externe',
        'Pour scanner un médicament, eHosp envoie la photo choisie et le contexte utile à Mistral AI pour lire le texte. Ces données ne servent pas à la publicité. Acceptez-vous ?',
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

  const saveMedication = async (name: string, dosage: string) => {
    if (!user || !activeProfileId) return;

    const newMedList = profile.medications
      ? `${profile.medications}, ${name} ${dosage}`
      : `${name} ${dosage}`;
    const nextPlans: MedicationPlan[] = [
      ...(profile.medicationPlans || []),
      {
        id: `${Date.now()}`,
        name,
        dose: dosage || 'À préciser',
        frequency: 'À confirmer',
        moment: 'À confirmer',
        foodRule: 'À confirmer',
      },
    ];

    try {
      await set(ref(db, `users/${user.uid}/profiles/${activeProfileId}/medicalRecord/medications`), newMedList);
      await set(ref(db, `users/${user.uid}/profiles/${activeProfileId}/medicalRecord/medicationPlans`), nextPlans);
      dispatch(updateProfile({ medications: newMedList, medicationPlans: nextPlans }));
      Alert.alert('Succès', 'Médicament ajouté à votre dossier.');
      navigation.goBack();
    } catch (e) {
      Alert.alert('Erreur', 'Impossible de sauvegarder.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }}>
      {hasPermission ? (
        <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />
      ) : (
        <View style={StyleSheet.absoluteFill} className="bg-black items-center justify-center px-8">
          <Text className="text-white text-2xl font-black text-center">Caméra non autorisée</Text>
          <Text className="text-slate-400 text-center mt-3">Autorisez la caméra pour scanner une boîte ou ordonnance.</Text>
        </View>
      )}
      
      {/* Overlay de capture */}
      <View style={StyleSheet.absoluteFill} className="items-center justify-center">
        <View 
          className="border-2 border-primary rounded-3xl"
          style={{ width: width * 0.8, height: 200, backgroundColor: 'transparent' }}
        />
        <Text className="text-white font-bold mt-4 bg-black/70 px-4 py-2 rounded-full">
          Cadrez nom + dosage, sans reflet
        </Text>
      </View>

      <View className="p-8 pb-12">
        <View className="flex-row justify-between items-center bg-black/60 p-4 rounded-3xl border border-white/10">
          <View className="flex-1 mr-4">
            <Text className="text-white font-bold">Scanner intelligent</Text>
            <Text className="text-slate-400 text-xs">OCR Mistral + ajout structuré au dossier</Text>
          </View>
          {isProcessing ? (
            <ActivityIndicator color="#0EA5E9" />
          ) : (
            <TouchableOpacity 
              onPress={takePicture}
              className="bg-primary w-14 h-14 rounded-full items-center justify-center border-4 border-white/20"
            >
              <View className="w-6 h-6 bg-dark rounded-full" />
            </TouchableOpacity>
          )}
        </View>
        
        <TouchableOpacity 
          onPress={() => navigation.goBack()} 
          className="mt-6 items-center"
        >
          <Text className="text-slate-500">Annuler</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
