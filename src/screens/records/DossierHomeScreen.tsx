import React from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { useEHospTranslation } from '../../i18n/useEHospTranslation';

export default function DossierHomeScreen({ navigation }: any) {
  const { language } = useEHospTranslation();
  const profile = useSelector((state: RootState) => state.health.profile);
  const isTr = language === 'tr';
  const copy = {
    identity: isTr ? 'Kimlik' : 'Identité',
    birth: isTr ? 'Doğum tarihi' : 'Date de naissance',
    gender: isTr ? 'Cinsiyet' : 'Sexe',
    country: isTr ? 'Mevcut ülke' : 'Pays actuel',
    allergies: isTr ? 'Alerjiler' : 'Allergies',
    meds: isTr ? 'Tedaviler' : 'Traitements',
    history: isTr ? 'Geçmiş' : 'Antécédents',
    dossierEyebrow: isTr ? 'eHosp dosyası' : 'Dossier eHosp',
    title: isTr ? 'Otomatik dosya' : 'Dossier automatique',
    intro: isTr
      ? 'eHosp Dr IA ve gerçek doktorun bilmesi gerekenleri toplar, sonra yalnızca tahmin edilemeyen bilgileri sorar.'
      : 'eHosp rassemble ce que Dr IA et le médecin réel doivent savoir, puis vous demande seulement les informations impossibles à deviner.',
    ready: isTr ? 'Dr IA için hazır' : 'Prêt pour Dr IA',
    incomplete: isTr ? 'Tamamlanacak' : 'À compléter',
    filled: isTr ? 'önemli bilgi dolu' : 'informations importantes remplies',
    assistant: isTr ? 'Dosya asistanı' : 'Assistant de dossier',
    assistantText: isTr
      ? 'Kimlik, tedaviler, alerjiler, dil, ülke, PIN ve doktora faydalı bilgiler tek ekranda.'
      : 'Un seul écran pour identité, traitements, allergies, langue, pays, PIN et informations utiles au médecin.',
    willAsk: isTr ? 'eHosp sadece şunları soracak' : 'eHosp vous demandera seulement',
    minimumReady: isTr ? 'Hayati minimum hazır.' : 'Le minimum vital est prêt.',
    minimumDetail: isTr ? 'Dr IA ile konuşabilir veya gerçek doktora gönderebilirsiniz.' : 'Vous pouvez parler à Dr IA ou transmettre au médecin réel.',
    continue: isTr ? 'Otomatik devam et' : 'Continuer automatiquement',
    verify: isTr ? 'Dosyayı kontrol et' : 'Vérifier le dossier',
    patientInfo: isTr ? 'Hasta bilgileri' : 'Informations patient',
    patientInfoDetail: isTr ? 'Doğum tarihi, ülke, alerjiler, tedaviler, geçmiş.' : 'Date de naissance, pays, allergies, traitements, antécédents.',
    timeline: isTr ? 'Tıbbi geçmiş' : 'Historique médical',
    timelineDetail: isTr ? 'Görüşmeler, olaylar ve zaman içindeki takip.' : 'Consultations, événements et suivi dans le temps.',
    family: isTr ? 'Aile' : 'Famille',
    familyDetail: isTr ? 'Doktora söylenecek faydalı bilgiler, genetik analiz korkusu olmadan.' : 'Infos utiles à mentionner au médecin, sans test ADN.',
    realDoctor: isTr ? 'Gerçek doktora gönder' : 'Envoyer à un médecin réel',
    realDoctorDetail: isTr ? 'Profil, IA konuşması ve izinli parçalarla akıllı dosya oluştur.' : 'Créer un dossier intelligent avec profil, conversation IA et pièces autorisées.',
    purpose: isTr ? 'Ne işe yarar?' : 'Pour quoi ça sert ?',
    purposeText: isTr
      ? 'Dosya ne kadar net olursa, muayenede bilgilerinizi o kadar az tekrar edersiniz. IA bunu yalnızca daha iyi yönlendirmek ve faydalı soruları hazırlamak için kullanır.'
      : 'Plus le dossier est clair, moins vous devez répéter vos informations en consultation. L’IA l’utilise seulement pour mieux orienter et préparer les questions utiles.',
  };
  const requiredFields = [
    { label: copy.identity, value: profile.name },
    { label: copy.birth, value: profile.birthDate || profile.age },
    { label: copy.gender, value: profile.gender },
    { label: copy.country, value: profile.currentCountry },
    { label: copy.allergies, value: profile.allergies },
    { label: copy.meds, value: profile.medications },
    { label: copy.history, value: profile.chronicConditions },
  ];
  const complete = requiredFields.filter(item => Boolean(item.value)).length;
  const completion = Math.round((complete / requiredFields.length) * 100);
  const missing = requiredFields.filter(item => !item.value).map(item => item.label);
  const dossierReady = completion >= 85;

  const cards = [
    {
      title: copy.patientInfo,
      detail: copy.patientInfoDetail,
      icon: 'person-circle',
      route: 'Profile',
    },
    {
      title: copy.timeline,
      detail: copy.timelineDetail,
      icon: 'time',
      route: 'Timeline',
    },
    {
      title: copy.family,
      detail: copy.familyDetail,
      icon: 'people',
      route: 'Family',
    },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24, paddingBottom: 100 }}>
        <View className="rounded-[32px] bg-white p-5 mb-5">
          <Text className="text-slate-500 text-xs font-black uppercase">{copy.dossierEyebrow}</Text>
          <Text className="text-slate-950 text-3xl font-black mt-1">{copy.title}</Text>
          <Text className="text-slate-600 text-sm leading-5 mt-2">
            {copy.intro}
          </Text>

          <View className="bg-slate-950 rounded-3xl p-4 mt-5">
            <View className="flex-row justify-between mb-2">
              <Text className="text-white font-black">{dossierReady ? copy.ready : copy.incomplete}</Text>
              <Text className="text-white font-black">{completion}%</Text>
            </View>
            <View className="h-3 bg-white/10 rounded-full overflow-hidden">
              <View className="h-full bg-white rounded-full" style={{ width: `${Math.max(8, completion)}%` }} />
            </View>
            <Text className="text-slate-300 text-xs mt-3">{complete}/{requiredFields.length} {copy.filled}</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => navigation.navigate('Profile')}
          className="rounded-[30px] bg-white/5 border border-white/10 p-4 mb-5"
        >
          <View className="flex-row items-start justify-between">
            <View className="flex-1 mr-4">
              <Text className="text-white text-xl font-black">{copy.assistant}</Text>
              <Text className="text-slate-400 text-xs leading-4 mt-1">
                {copy.assistantText}
              </Text>
            </View>
            <View className="w-12 h-12 rounded-2xl bg-white items-center justify-center">
              <Ionicons name="sparkles" size={22} color="#020617" />
            </View>
          </View>
          {missing.length ? (
            <View className="rounded-2xl bg-black/25 border border-white/10 p-3 mt-4">
              <Text className="text-slate-500 text-[10px] font-black uppercase">{copy.willAsk}</Text>
              <Text className="text-white text-sm font-black mt-1">{missing.slice(0, 4).join(' · ')}{missing.length > 4 ? ' · ...' : ''}</Text>
            </View>
          ) : (
            <View className="rounded-2xl bg-black/25 border border-white/10 p-3 mt-4">
              <Text className="text-white text-sm font-black">{copy.minimumReady}</Text>
              <Text className="text-slate-500 text-xs mt-1">{copy.minimumDetail}</Text>
            </View>
          )}
          <View className="bg-white rounded-2xl p-3 mt-4 flex-row items-center justify-center">
            <Text className="text-slate-950 text-xs font-black">{missing.length ? copy.continue : copy.verify}</Text>
            <Ionicons name="chevron-forward" size={16} color="#020617" />
          </View>
        </TouchableOpacity>

        {cards.map(card => (
          <TouchableOpacity
            key={card.route}
            onPress={() => navigation.navigate(card.route)}
            className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-3 flex-row items-center"
          >
            <View className="w-12 h-12 rounded-2xl bg-white/10 items-center justify-center mr-4">
              <Ionicons name={card.icon as any} size={24} color="#FFFFFF" />
            </View>
            <View className="flex-1">
              <Text className="text-white font-black text-base">{card.title}</Text>
              <Text className="text-slate-400 text-xs leading-4 mt-1">{card.detail}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#71717A" />
          </TouchableOpacity>
        ))}

        <TouchableOpacity
          onPress={() => navigation.navigate('DoctorPortal')}
          className="rounded-[28px] bg-white p-4 mb-3 flex-row items-center"
        >
          <View className="w-12 h-12 rounded-2xl bg-slate-950 items-center justify-center mr-4">
            <Ionicons name="business" size={24} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="text-slate-950 font-black text-base">{copy.realDoctor}</Text>
            <Text className="text-slate-600 text-xs leading-4 mt-1">{copy.realDoctorDetail}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#0B0B0D" />
        </TouchableOpacity>

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mt-4">
          <Text className="text-white font-black mb-2">{copy.purpose}</Text>
          <Text className="text-slate-400 text-sm leading-5">
            {copy.purposeText}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
