import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, SafeAreaView,
  Animated, Linking, Alert, Vibration, Platform, Dimensions
} from 'react-native';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { useEHospTranslation } from '../../i18n/useEHospTranslation';

const { width } = Dimensions.get('window');

// Zones du corps cliquables
const BODY_ZONES = [
  { id: 'tete', label: 'Tête / Crane', emoji: '🧠', y: 0.05, x: 0.5, specialists: ['🧠 Psychiatrie', '👁️ Ophtalmologie', '👂 ORL'] },
  { id: 'cou', label: 'Cou / Gorge', emoji: '👂', y: 0.13, x: 0.5, specialists: ['👂 ORL', '🦷 Dentaire'] },
  { id: 'dents', label: 'Dent / Gencive', emoji: '🦷', y: 0.11, x: 0.62, specialists: ['🦷 Dentaire', '👂 ORL'] },
  { id: 'thorax', label: 'Poitrine / Coeur', emoji: '🫀', y: 0.22, x: 0.5, specialists: ['🫀 Cardiologie', '🩺 Pneumologie'] },
  { id: 'ventre', label: 'Ventre / Abdomen', emoji: '⚕️', y: 0.35, x: 0.5, specialists: ['⚕️ Oncologie', '🧪 Endocrinologie'] },
  { id: 'dos', label: 'Dos / Colonne', emoji: '🦴', y: 0.30, x: 0.75, specialists: ['🦴 Rhumatologie'] },
  { id: 'bras', label: 'Bras / Épaule', emoji: '💪', y: 0.28, x: 0.2, specialists: ['🦴 Rhumatologie', '🫀 Cardiologie'] },
  { id: 'peau', label: 'Peau / Tout le corps', emoji: '🧴', y: 0.20, x: 0.85, specialists: ['🧴 Dermatologie', '⚕️ Oncologie'] },
  { id: 'jambes', label: 'Jambes / Genoux', emoji: '🦵', y: 0.55, x: 0.4, specialists: ['🦴 Rhumatologie', '🩸 Hématologie'] },
];

const URGENCY_COLORS = ['#FFFFFF', '#E5E7EB', '#D1D5DB', '#EAB308', '#F97316', '#EF4444', '#DC2626', '#B91C1C', '#7F1D1D', '#450A0A'];

const PAIN_FACES = ['😊', '🙂', '😐', '😕', '😟', '😣', '😖', '😫', '😭', '🤯'];

// Numéros d'urgence selon pays
const EMERGENCY_NUMBERS: Record<string, string> = {
  'France': '15', 'Belgique': '112', 'Suisse': '144',
  'Canada': '911', 'États-Unis': '911', 'Royaume-Uni': '999',
  'Allemagne': '112', 'Espagne': '112', 'Maroc': '15',
};

export default function TriageScreen({ navigation }: any) {
  const { language } = useEHospTranslation();
  const isTurkish = language === 'tr';
  const profile = useSelector((state: RootState) => state.health.profile);
  const [selectedZones, setSelectedZones] = useState<string[]>([]);
  const [painLevel, setPainLevel] = useState(0);
  const [duration, setDuration] = useState('');
  const [urgencyScore, setUrgencyScore] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [nearbyHospitals, setNearbyHospitals] = useState<any[]>([]);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const scoreAnim = useRef(new Animated.Value(0)).current;
  const emergencyNumber = EMERGENCY_NUMBERS[profile.currentCountry || 'France'] || '112';
  const copy = isTurkish ? {
    resultBadge: 'SOS SONUCU',
    attentionLevel: 'Dikkat seviyesi',
    resultHint: 'Bölge, ağrı ve süreye göre gösterge puanı. Ciddi şüphede acili arayın.',
    watch: 'İZLE',
    advice: 'GÖRÜŞ',
    emergency: 'ACİL',
    actionPlan: 'Eylem planı',
    actionEmergency: `Durum tehlikeli görünüyorsa ${emergencyNumber} numarasını arayın.`,
    actionWatch: 'Gidişatı izleyin, kötüleşirse bir sağlık profesyoneline ulaşın.',
    actionPrepare: 'Karşılama için tedavilerinizi, alerjilerinizi ve geçmişinizi hazır tutun.',
    actionNearby: 'Hızlı danışmanız gerekiyorsa yakın bir bakım noktası arayın.',
    call: `${emergencyNumber} ara`,
    directNoAi: 'IA beklemeden doğrudan eylem',
    transmittedSummary: 'Gönderilen özet',
    zone: 'BÖLGE',
    pain: 'AĞRI',
    duration: 'SÜRE',
    unknown: 'Belirtilmedi',
    nearbyCare: 'Yakındaki bakım noktaları',
    locating: 'Konum alınıyor...',
    findAround: 'Yakınımda bul',
    addressUnavailable: 'Adres yok',
    hospital: 'Hastane',
    clinic: 'Klinik',
    gps: 'GPS',
    phone: 'Ara',
    whoCanHelp: 'Kim yardımcı olabilir?',
    restart: 'Yeniden başla',
    guidedEmergency: 'Rehberli acil durum',
    sosHealth: 'SOS sağlık',
    intro: 'Yararlı eylemi hazırlamak için üç adım. Anlık tehlike varsa doğrudan arayın.',
    directCall: 'Doğrudan arama',
    directCallDetail: 'Ülkeye göre SAMU / acil durum',
    sendDoctorSheet: 'Doktora fiş gönder',
    sendDoctorSheetDetail: 'SOS dosyası, profil ve yararlı sinyaller hazır',
    sosPath: 'SOS akışı',
    stepZone: 'İlgili bölge',
    stepPain: 'Ağrı seviyesi',
    stepDuration: 'Süre',
    stepSummary: 'Özet',
    chooseZone: 'Bir bölge seçin',
    indicatePain: 'Ağrıyı belirtin',
    indicateDuration: 'Süreyi belirtin',
    readyEvaluate: 'Değerlendirmeye hazır',
    zoneShort: 'Bölge',
    painShort: 'Ağrı',
    durationShort: 'Süre',
    selectZones: 'Bir veya birkaç bölge seçin.',
    chooseFeltLevel: 'Hissedilen seviyeyi seçin.',
    durationHelps: 'Süre önceliği belirlemeye yardım eder.',
    verifyBefore: 'Hesaplamadan önce kontrol edin.',
    complete: 'Tamamlanmalı',
    evaluate: 'Durumu değerlendir',
    continue: 'Devam',
    scoreHint: 'Gösterge puanı, tanı değildir',
    permissionTitle: 'İzin reddedildi',
    permissionBody: 'Yakındaki hastaneleri bulmak için konuma izin verin.',
    noneTitle: 'Sonuç yok',
    noneBody: '10 km içinde hastane bulunamadı. Konumunuzu kontrol edin.',
    errorTitle: 'Hata',
    hospitalsError: 'Yakındaki hastaneler alınamadı. Bağlantınızı kontrol edin.',
    coordsError: 'Bu kurum için GPS koordinatları yok.',
    confirmCallTitle: `🚨 ${emergencyNumber} ara`,
    confirmCallBody: `SAMU / acil durum (${emergencyNumber}) aranacak. Onaylıyor musunuz?`,
    cancel: 'İptal',
  } : {
    resultBadge: 'RÉSULTAT SOS',
    attentionLevel: 'Niveau d’attention',
    resultHint: 'Score indicatif basé sur zone, douleur et durée. En cas de doute grave, appelez les urgences.',
    watch: 'SURVEILLER',
    advice: 'AVIS',
    emergency: 'URGENCE',
    actionPlan: 'Plan d’action',
    actionEmergency: `Appeler le ${emergencyNumber} si la situation paraît dangereuse.`,
    actionWatch: 'Surveiller l’évolution et contacter un professionnel si aggravation.',
    actionPrepare: 'Gardez vos traitements, allergies et antécédents prêts pour l’accueil.',
    actionNearby: 'Cherchez un lieu de soins proche si vous devez consulter rapidement.',
    call: `Appeler le ${emergencyNumber}`,
    directNoAi: 'Action directe, sans attendre l’IA',
    transmittedSummary: 'Résumé transmis',
    zone: 'ZONE',
    pain: 'DOULEUR',
    duration: 'DURÉE',
    unknown: 'Non renseignée',
    nearbyCare: 'Lieux de soins proches',
    locating: 'Localisation...',
    findAround: 'Trouver autour de moi',
    addressUnavailable: 'Adresse non disponible',
    hospital: 'Hôpital',
    clinic: 'Clinique',
    gps: 'GPS',
    phone: 'Appel',
    whoCanHelp: 'Qui peut aider ?',
    restart: 'Recommencer',
    guidedEmergency: 'Urgence guidée',
    sosHealth: 'SOS santé',
    intro: 'Trois étapes pour préparer l’action utile. Si danger immédiat, appelez directement.',
    directCall: 'Appel direct',
    directCallDetail: 'SAMU / urgences selon le pays',
    sendDoctorSheet: 'Envoyer une fiche médecin',
    sendDoctorSheetDetail: 'Dossier SOS préparé, profil et signaux utiles',
    sosPath: 'Parcours SOS',
    stepZone: 'Zone concernée',
    stepPain: 'Niveau de douleur',
    stepDuration: 'Durée',
    stepSummary: 'Résumé',
    chooseZone: 'Choisissez une zone',
    indicatePain: 'Indiquez la douleur',
    indicateDuration: 'Indiquez la durée',
    readyEvaluate: 'Prêt à évaluer',
    zoneShort: 'Zone',
    painShort: 'Douleur',
    durationShort: 'Durée',
    selectZones: 'Sélectionnez une ou plusieurs zones.',
    chooseFeltLevel: 'Choisissez le niveau ressenti.',
    durationHelps: 'La durée aide à prioriser.',
    verifyBefore: 'Vérifiez avant de calculer.',
    complete: 'À compléter',
    evaluate: 'Évaluer la situation',
    continue: 'Continuer',
    scoreHint: 'Score indicatif, pas un diagnostic',
    permissionTitle: 'Permission refusée',
    permissionBody: 'Autorisez la localisation pour trouver les hôpitaux proches.',
    noneTitle: 'Aucun résultat',
    noneBody: 'Aucun hôpital trouvé dans un rayon de 10 km. Vérifiez votre localisation.',
    errorTitle: 'Erreur',
    hospitalsError: 'Impossible de récupérer les hôpitaux proches. Vérifiez votre connexion.',
    coordsError: 'Coordonnées GPS non disponibles pour cet établissement.',
    confirmCallTitle: `🚨 Appeler le ${emergencyNumber}`,
    confirmCallBody: `Vous allez appeler le SAMU / Urgences (${emergencyNumber}). Confirmez-vous ?`,
    cancel: 'Annuler',
  };
  const bodyZoneLabels: Record<string, string> = isTurkish ? {
    tete: 'Baş / Kafa',
    cou: 'Boyun / Boğaz',
    dents: 'Diş / Diş eti',
    thorax: 'Göğüs / Kalp',
    ventre: 'Karın',
    dos: 'Sırt / Omurga',
    bras: 'Kol / Omuz',
    peau: 'Cilt / Tüm vücut',
    jambes: 'Bacak / Diz',
  } : {};
  const durationLabels: Record<string, string> = isTurkish ? {
    sudden: 'Ani (< 1 saat)',
    hours: 'Birkaç saat',
    days: 'Birkaç gün',
    weeks: 'Haftalardır',
  } : {
    sudden: 'Soudain (< 1h)',
    hours: 'Quelques heures',
    days: 'Plusieurs jours',
    weeks: 'Depuis des semaines',
  };
  const translatedBodyZones = BODY_ZONES.map(zone => ({
    ...zone,
    label: bodyZoneLabels[zone.id] || zone.label,
    specialists: isTurkish
      ? zone.specialists.map(spec => spec
        .replace('Psychiatrie', 'Psikiyatri')
        .replace('Ophtalmologie', 'Göz')
        .replace('ORL', 'KBB')
        .replace('Dentaire', 'Diş')
        .replace('Cardiologie', 'Kardiyoloji')
        .replace('Pneumologie', 'Göğüs')
        .replace('Oncologie', 'Onkoloji')
        .replace('Endocrinologie', 'Endokrinoloji')
        .replace('Rhumatologie', 'Romatoloji')
        .replace('Dermatologie', 'Dermatoloji')
        .replace('Hématologie', 'Hematoloji'))
      : zone.specialists,
  }));

  const wizardProgress = Math.round(((currentStep + 1) / 4) * 100);
  const selectedZoneLabels = selectedZones
    .map(zoneId => translatedBodyZones.find(zone => zone.id === zoneId)?.label)
    .filter(Boolean)
    .join(', ');
  const canEvaluate = selectedZones.length > 0 && painLevel > 0 && Boolean(duration);
  const painLabel = isTurkish
    ? painLevel <= 3 ? 'Hafif' : painLevel <= 6 ? 'Orta' : painLevel <= 8 ? 'Güçlü' : 'Çok güçlü'
    : painLevel <= 3 ? 'Légère' : painLevel <= 6 ? 'Modérée' : painLevel <= 8 ? 'Forte' : 'Très forte';
  const nextStep = selectedZones.length === 0
    ? copy.chooseZone
    : painLevel === 0
      ? copy.indicatePain
      : !duration
        ? copy.indicateDuration
        : copy.readyEvaluate;
  const stepTitles = [copy.stepZone, copy.stepPain, copy.stepDuration, copy.stepSummary];
  const canGoNext = currentStep === 0
    ? selectedZones.length > 0
    : currentStep === 1
      ? painLevel > 0
      : currentStep === 2
        ? Boolean(duration)
        : canEvaluate;

  const goNext = () => {
    if (currentStep < 3) {
      setCurrentStep(currentStep + 1);
      return;
    }
    calculateUrgency();
  };

  useEffect(() => {
    if (urgencyScore >= 8) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.2, duration: 400, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
        ])
      );
      pulse.start();
      if (Platform.OS !== 'web') Vibration.vibrate([0, 200, 100, 200]);
      return () => pulse.stop();
    }
  }, [urgencyScore]);

  const toggleZone = (zoneId: string) => {
    setSelectedZones(prev =>
      prev.includes(zoneId) ? prev.filter(z => z !== zoneId) : [...prev, zoneId]
    );
  };

  const calculateUrgency = () => {
    let score = 0;
    // Douleur contribue 0-5 points
    score += Math.floor(painLevel / 2);
    // Zones à risque
    const hasCardiac = selectedZones.includes('thorax') || selectedZones.includes('bras');
    const hasNeuro = selectedZones.includes('tete');
    if (hasCardiac) score += 3;
    if (hasNeuro) score += 2;
    if (selectedZones.includes('dents') && painLevel >= 7) score += 1;
    if (selectedZones.length > 2) score += 1;
    // Durée
    if (duration === 'sudden') score += 2;
    else if (duration === 'hours') score += 1;
    
    const finalScore = Math.min(10, score);
    setUrgencyScore(finalScore);
    setShowResult(true);
    
    // Animer le score
    Animated.timing(scoreAnim, {
      toValue: finalScore / 10,
      duration: 1000,
      useNativeDriver: false,
    }).start();
  };

  const findNearbyHospitals = async () => {
    setLoadingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(copy.permissionTitle, copy.permissionBody);
        return;
      }
      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const { latitude, longitude } = location.coords;
      
      // "out center" est crucial pour obtenir les coordonnées des éléments de type "way" (bâtiments)
      const query = `[out:json][timeout:10];(
        node["amenity"="hospital"](around:10000,${latitude},${longitude});
        way["amenity"="hospital"](around:10000,${latitude},${longitude});
        node["amenity"="clinic"](around:10000,${latitude},${longitude});
        way["amenity"="clinic"](around:10000,${latitude},${longitude});
      );out center 10;`;
      
      const res = await fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`);
      const data = await res.json();
      
      const hospitals = data.elements
        .map((el: any) => {
          // Pour les nodes: lat/lon direct. Pour les ways: utiliser center
          const lat = el.lat ?? el.center?.lat;
          const lon = el.lon ?? el.center?.lon;
          
          // Ignorer les éléments sans coordonnées valides
          if (!lat || !lon) return null;
          
          const dist = getDistance(latitude, longitude, lat, lon);
          return {
            id: el.id,
            type: el.tags?.amenity === 'clinic' ? copy.clinic : copy.hospital,
            name: el.tags?.name || el.tags?.['name:fr'] || (el.tags?.amenity === 'clinic' ? copy.clinic : `${copy.hospital} / ${copy.emergency}`),
            address: [el.tags?.['addr:street'], el.tags?.['addr:housenumber'], el.tags?.['addr:city']].filter(Boolean).join(' ') || copy.addressUnavailable,
            phone: el.tags?.phone || el.tags?.['contact:phone'] || null,
            lat,
            lon,
            distance: dist,
          };
        })
        .filter(Boolean) // Retirer les éléments null
        .sort((a: any, b: any) => a.distance - b.distance)
        .slice(0, 8); // Garder les 8 plus proches
      
      if (hospitals.length === 0) {
        Alert.alert(copy.noneTitle, copy.noneBody);
      }
      setNearbyHospitals(hospitals);
    } catch (err) {
      Alert.alert(copy.errorTitle, copy.hospitalsError);
    } finally {
      setLoadingLocation(false);
    }
  };

  const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
  };

  const callEmergency = () => {
    Alert.alert(
      copy.confirmCallTitle,
      copy.confirmCallBody,
      [
        { text: copy.cancel, style: 'cancel' },
        { text: copy.call, style: 'destructive', onPress: () => Linking.openURL(`tel:${emergencyNumber}`) },
      ]
    );
  };

  const openInMaps = (lat: number, lon: number, name: string) => {
    if (!lat || !lon) {
      Alert.alert(copy.errorTitle, copy.coordsError);
      return;
    }
    // Apple Maps sur iOS — format propre avec coordonnées explicites
    const encodedName = encodeURIComponent(name);
    const url = Platform.OS === 'ios'
      ? `maps://?q=${encodedName}&ll=${lat},${lon}&dirflg=d`
      : `geo:${lat},${lon}?q=${lat},${lon}(${encodedName})`;
    
    Linking.openURL(url).catch(() => {
      // Fallback Google Maps web
      Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&destination_place_id=${encodedName}`);
    });
  };

  const urgencyColor = URGENCY_COLORS[urgencyScore] || '#FFFFFF';
  const urgencyLabel = isTurkish
    ? urgencyScore <= 3 ? 'Görünür acil durum yok' : urgencyScore <= 6 ? 'Tıbbi görüş önerilir' : urgencyScore <= 8 ? 'Acil durum olabilir' : 'Şimdi acili arayın'
    : urgencyScore <= 3 ? 'Pas d’urgence immédiate visible' : urgencyScore <= 6 ? 'Avis médical conseillé' : urgencyScore <= 8 ? 'Urgence possible' : 'Appelez les urgences maintenant';

  const reset = () => {
    setSelectedZones([]);
    setPainLevel(0);
    setDuration('');
    setUrgencyScore(0);
    setShowResult(false);
    setNearbyHospitals([]);
    setCurrentStep(0);
    scoreAnim.setValue(0);
  };

  if (showResult) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
        <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 22, paddingBottom: 120 }}>
          <View className="flex-row items-center justify-between mb-5">
            <TouchableOpacity onPress={reset} className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 items-center justify-center">
              <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <View className="bg-white/10 border border-white/10 rounded-full px-3 py-1.5">
              <Text className="text-white text-xs font-black">{copy.resultBadge}</Text>
            </View>
          </View>

          <View className="rounded-[34px] bg-white p-5 mb-5">
            <Text className="text-slate-500 text-xs font-black uppercase">{copy.attentionLevel}</Text>
            <View className="flex-row items-end justify-between mt-2">
              <View className="flex-1 pr-4">
                <Text className="text-slate-950 text-3xl font-black leading-9">{urgencyLabel}</Text>
                <Text className="text-slate-600 text-sm leading-5 mt-2">
                  {copy.resultHint}
                </Text>
              </View>
              <Animated.View
                style={{
                  transform: urgencyScore >= 8 ? [{ scale: pulseAnim }] : [],
                  borderColor: urgencyColor,
                }}
                className="w-24 h-24 rounded-[30px] border-4 items-center justify-center bg-slate-950"
              >
                <Text style={{ color: urgencyColor }} className="text-4xl font-black">{urgencyScore}</Text>
                <Text style={{ color: urgencyColor }} className="text-[10px] font-black">/10</Text>
              </Animated.View>
            </View>
            <View className="h-3 bg-slate-200 rounded-full overflow-hidden mt-5">
              <View className="h-full rounded-full" style={{ width: `${Math.max(8, urgencyScore * 10)}%`, backgroundColor: urgencyColor }} />
            </View>
            <View className="flex-row justify-between mt-2">
              <Text className="text-slate-500 text-[10px] font-bold">{copy.watch}</Text>
              <Text className="text-slate-500 text-[10px] font-bold">{copy.advice}</Text>
              <Text className="text-slate-500 text-[10px] font-bold">{copy.emergency}</Text>
            </View>
          </View>

          <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
            <Text className="text-white font-black text-lg mb-3">{copy.actionPlan}</Text>
            {[
              urgencyScore >= 7 ? copy.actionEmergency : copy.actionWatch,
              copy.actionPrepare,
              copy.actionNearby,
            ].map((item, index) => (
              <View key={item} className="flex-row items-start mb-3">
                <View className="w-8 h-8 rounded-xl bg-white items-center justify-center mr-3">
                  <Text className="text-slate-950 font-black">{index + 1}</Text>
                </View>
                <Text className="text-slate-300 text-sm leading-5 flex-1">{item}</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity
            onPress={callEmergency}
            className={`${urgencyScore >= 7 ? 'bg-red-600 border-red-400' : 'bg-white/10 border-white/15'} rounded-[26px] p-5 items-center mb-5 border`}
          >
            <Ionicons name="call" size={24} color="#FFFFFF" />
            <Text className="text-white text-xl font-black mt-2">{copy.call}</Text>
            <Text className="text-slate-300 text-xs mt-1">{copy.directNoAi}</Text>
          </TouchableOpacity>

          <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
            <Text className="text-white font-black text-lg mb-3">{copy.transmittedSummary}</Text>
            <View className="flex-row justify-between border-b border-white/10 py-2">
              <Text className="text-slate-500 text-xs font-black">{copy.zone}</Text>
              <Text className="text-white text-xs font-bold flex-1 text-right ml-3">{selectedZoneLabels || copy.unknown}</Text>
            </View>
            <View className="flex-row justify-between border-b border-white/10 py-2">
              <Text className="text-slate-500 text-xs font-black">{copy.pain}</Text>
              <Text className="text-white text-xs font-bold">{painLevel}/10 · {painLabel}</Text>
            </View>
            <View className="flex-row justify-between py-2">
              <Text className="text-slate-500 text-xs font-black">{copy.duration}</Text>
              <Text className="text-white text-xs font-bold">{durationLabels[duration] || copy.unknown}</Text>
            </View>
          </View>

          {/* Hôpitaux proches */}
          <View className="bg-white/5 border border-white/10 rounded-[28px] p-4 mb-5">
            <Text className="text-white font-bold text-lg mb-3">{copy.nearbyCare}</Text>
            {nearbyHospitals.length === 0 ? (
              <TouchableOpacity
                onPress={findNearbyHospitals}
                disabled={loadingLocation}
                className="bg-white rounded-2xl p-4 items-center"
              >
                <Text className="text-slate-950 font-black">{loadingLocation ? copy.locating : copy.findAround}</Text>
              </TouchableOpacity>
            ) : (
            nearbyHospitals.map((h, i) => (
                <View key={`${h.id}-${i}`} className="border border-white/10 rounded-2xl p-3 mb-2">
                  <View className="flex-row justify-between items-start">
                    <View className="flex-1 mr-2">
                      <View className="flex-row items-center gap-x-2 mb-1">
                        <Text className="text-white font-semibold" numberOfLines={1}>{h.name}</Text>
                        <View className="bg-white/10 rounded px-1.5 py-0.5">
                          <Text className="text-slate-400 text-xs">{h.type}</Text>
                        </View>
                      </View>
                      <Text className="text-slate-400 text-xs">{h.address}</Text>
                      <Text className="text-white text-xs font-bold mt-1">{h.distance} km</Text>
                    </View>
                    <View style={{ gap: 6 }}>
                      <TouchableOpacity onPress={() => openInMaps(h.lat, h.lon, h.name)} className="bg-white px-3 py-1.5 rounded-lg">
                        <Text className="text-slate-950 text-xs font-bold">{copy.gps}</Text>
                      </TouchableOpacity>
                      {h.phone && (
                        <TouchableOpacity onPress={() => Linking.openURL(`tel:${h.phone}`)} className="bg-white/10 px-3 py-1.5 rounded-lg">
                          <Text className="text-white text-xs font-bold">{copy.phone}</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>

          {/* Recommandation spécialiste */}
          <View className="bg-white/5 border border-white/10 rounded-[28px] p-4 mb-5">
            <Text className="text-white font-bold text-base mb-2">{copy.whoCanHelp}</Text>
            {[...new Set(selectedZones.flatMap(z => translatedBodyZones.find(b => b.id === z)?.specialists || []))].map(spec => (
              <View key={spec} className="flex-row items-center bg-white/5 rounded-2xl p-3 mb-2">
                <Text className="text-white text-sm">{spec}</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity onPress={reset} className="border border-white/20 rounded-2xl p-4 items-center">
            <Text className="text-slate-300 font-bold">{copy.restart}</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 22, paddingBottom: 120 }}>
        <View className="rounded-[34px] bg-white p-5 mb-5">
          <View className="flex-row items-start justify-between">
            <View className="flex-1 mr-4">
              <Text className="text-slate-500 text-xs font-black uppercase">{copy.guidedEmergency}</Text>
              <Text className="text-slate-950 text-4xl font-black mt-1">{copy.sosHealth}</Text>
              <Text className="text-slate-600 text-sm leading-5 mt-2">
                {copy.intro}
              </Text>
            </View>
            <TouchableOpacity onPress={callEmergency} className="w-16 h-16 rounded-[24px] bg-red-600 items-center justify-center">
              <Ionicons name="call" size={26} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={callEmergency} className="bg-slate-950 rounded-2xl p-4 mt-5 flex-row items-center justify-between">
            <View>
              <Text className="text-white font-black">{copy.directCall}</Text>
              <Text className="text-slate-400 text-xs mt-1">{copy.directCallDetail}</Text>
            </View>
            <Text className="text-white text-2xl font-black">{emergencyNumber}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('Agent', { screen: 'DoctorPortal' })} className="bg-slate-100 rounded-2xl p-4 mt-3 flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="text-slate-950 font-black">{copy.sendDoctorSheet}</Text>
              <Text className="text-slate-600 text-xs mt-1">{copy.sendDoctorSheetDetail}</Text>
            </View>
            <Ionicons name="business" size={22} color="#0B0B0D" />
          </TouchableOpacity>
        </View>

        <View className="rounded-[30px] bg-white/5 border border-white/10 p-4 mb-5">
          <View className="flex-row justify-between items-center mb-3">
            <View>
              <Text className="text-white font-black text-lg">{copy.sosPath}</Text>
              <Text className="text-slate-500 text-xs mt-1">{stepTitles[currentStep]} · {nextStep}</Text>
            </View>
            <View className="w-16 h-16 rounded-3xl bg-white items-center justify-center">
              <Text className="text-slate-950 text-xl font-black">{currentStep + 1}/4</Text>
            </View>
          </View>
          <View className="h-3 bg-white/10 rounded-full overflow-hidden">
            <View className="h-full bg-white rounded-full" style={{ width: `${Math.max(8, wizardProgress)}%` }} />
          </View>
          <View className="flex-row mt-4" style={{ gap: 8 }}>
            {[
              { label: copy.zoneShort, ok: selectedZones.length > 0, icon: 'body-outline' },
              { label: copy.painShort, ok: painLevel > 0, icon: 'speedometer-outline' },
              { label: copy.durationShort, ok: Boolean(duration), icon: 'time-outline' },
            ].map(step => (
              <View key={step.label} className={`flex-1 rounded-2xl border p-3 ${step.ok ? 'bg-white border-white' : 'bg-black/25 border-white/10'}`}>
                <Ionicons name={step.ok ? 'checkmark-circle' : step.icon as any} size={20} color={step.ok ? '#020617' : '#94A3B8'} />
                <Text className={`text-xs font-black mt-2 ${step.ok ? 'text-slate-950' : 'text-slate-400'}`}>{step.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View className="rounded-[30px] bg-white/5 border border-white/10 p-4 mb-5">
          <View className="flex-row justify-between items-center mb-4">
            <View>
              <Text className="text-white font-black text-xl">{currentStep + 1}. {stepTitles[currentStep]}</Text>
              <Text className="text-slate-500 text-sm mt-1">
                {currentStep === 0 ? copy.selectZones : currentStep === 1 ? copy.chooseFeltLevel : currentStep === 2 ? copy.durationHelps : copy.verifyBefore}
              </Text>
            </View>
            <Text className="text-slate-500 text-xs font-black">{currentStep + 1}/4</Text>
          </View>

          {currentStep === 0 && (
            <View className="flex-row flex-wrap -mx-1">
              {translatedBodyZones.map(zone => {
                const isSelected = selectedZones.includes(zone.id);
                return (
                  <TouchableOpacity
                    key={zone.id}
                    onPress={() => toggleZone(zone.id)}
                    className={`m-1 p-3 rounded-[22px] border ${isSelected ? 'border-white bg-white' : 'border-white/10 bg-black/25'}`}
                    style={{ width: (width - 72) / 2 }}
                  >
                    <View className="flex-row items-center justify-between">
                      <Text style={{ fontSize: 22 }}>{zone.emoji}</Text>
                      <Ionicons name={isSelected ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={isSelected ? '#020617' : '#64748B'} />
                    </View>
                    <Text className={`text-sm font-black mt-3 ${isSelected ? 'text-slate-950' : 'text-white'}`}>{zone.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {currentStep === 1 && (
            <>
              <View className="flex-row justify-between items-end mb-3">
                <Text className="text-slate-500 text-sm">{painLabel}</Text>
                <Text className="text-white text-3xl font-black">{painLevel}/10</Text>
              </View>
              <View className="items-center mb-4">
                <Text className="text-6xl">{PAIN_FACES[painLevel]}</Text>
              </View>
              <View className="flex-row justify-between">
                {Array.from({ length: 11 }, (_, i) => (
                  <TouchableOpacity
                    key={i}
                    onPress={() => setPainLevel(i)}
                    style={{
                      width: (width - 60) / 11 - 2,
                      height: 42,
                      borderRadius: 12,
                      backgroundColor: i <= painLevel ? URGENCY_COLORS[i] || '#EF4444' : '#262626',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{ color: 'white', fontSize: 10, fontWeight: 'bold' }}>{i}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          {currentStep === 2 && (
            <View className="flex-row flex-wrap -mx-1">
              {[
                { key: 'sudden', label: durationLabels.sudden, icon: 'flash' },
                { key: 'hours', label: durationLabels.hours, icon: 'time' },
                { key: 'days', label: durationLabels.days, icon: 'calendar' },
                { key: 'weeks', label: durationLabels.weeks, icon: 'calendar-outline' },
              ].map(d => (
                <TouchableOpacity
                  key={d.key}
                  onPress={() => setDuration(d.key)}
                  className={`m-1 p-4 rounded-[22px] border ${duration === d.key ? 'border-white bg-white' : 'border-white/10 bg-black/25'}`}
                  style={{ width: (width - 72) / 2 }}
                >
                  <Ionicons name={d.icon as any} size={22} color={duration === d.key ? '#020617' : '#94A3B8'} />
                  <Text className={`text-sm font-black mt-3 ${duration === d.key ? 'text-slate-950' : 'text-slate-300'}`}>{d.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {currentStep === 3 && (
            <View>
              <View className="flex-row justify-between border-b border-white/10 py-3">
                <Text className="text-slate-500 text-xs font-black">{copy.zone}</Text>
                <Text className="text-white text-xs font-bold flex-1 text-right ml-3">{selectedZoneLabels || copy.complete}</Text>
              </View>
              <View className="flex-row justify-between border-b border-white/10 py-3">
                <Text className="text-slate-500 text-xs font-black">{copy.pain}</Text>
                <Text className="text-white text-xs font-bold">{painLevel ? `${painLevel}/10 · ${painLabel}` : copy.complete}</Text>
              </View>
              <View className="flex-row justify-between py-3">
                <Text className="text-slate-500 text-xs font-black">{copy.duration}</Text>
                <Text className="text-white text-xs font-bold">{durationLabels[duration] || copy.complete}</Text>
              </View>
            </View>
          )}
        </View>

        <View className="flex-row" style={{ gap: 10 }}>
          <TouchableOpacity
            onPress={() => setCurrentStep(Math.max(0, currentStep - 1))}
            disabled={currentStep === 0}
            className={`rounded-[24px] p-5 items-center border ${currentStep === 0 ? 'bg-white/5 border-white/10 opacity-40' : 'bg-white/10 border-white/15'}`}
            style={{ width: 92 }}
          >
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={goNext}
            disabled={!canGoNext}
            className={`flex-1 rounded-[26px] p-5 items-center border ${canGoNext ? 'bg-red-600 border-red-400' : 'bg-white/10 border-white/10'}`}
          >
            <Text className="text-white font-black text-xl">
              {currentStep === 3 ? copy.evaluate : canGoNext ? copy.continue : nextStep}
            </Text>
            <Text className="text-slate-300 text-xs mt-1">{copy.scoreHint}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
