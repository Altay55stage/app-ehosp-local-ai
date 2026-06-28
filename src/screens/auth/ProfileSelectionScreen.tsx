import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert, ScrollView, Modal, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store/store';
import { setActiveProfileId, logout } from '../../store/slices/authSlice';
import { db, ref, get, set, child, auth, signOut } from '../../services/FirebaseService';
import { Ionicons } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Crypto from 'expo-crypto';
import { AccountPreferencesService, EHospLanguageCode } from '../../services/AccountPreferencesService';
import { AccountSubscription, SubscriptionService } from '../../services/SubscriptionService';

interface Profile {
  id: string;
  name: string;
  pin?: string;
  pinHash?: string;
  pinUpdatedAt?: number;
  color: string;
  relation?: string;
  biometricEnabled?: boolean;
  biometricEnrolledAt?: number;
}

const colors = ['#FFFFFF', '#0EA5E9', '#F59E0B', '#EF4444', '#8B5CF6'];
const relations = ['Moi', 'Père', 'Mère', 'Fils', 'Fille', 'Frère', 'Sœur', 'Grand-père', 'Grand-mère', 'Conjoint', 'Proche', 'Autre'];
const relationLabels: Record<EHospLanguageCode, Record<string, string>> = {
  fr: {
    Moi: 'Moi',
    Père: 'Père',
    Mère: 'Mère',
    Fils: 'Fils',
    Fille: 'Fille',
    Frère: 'Frère',
    Sœur: 'Sœur',
    'Grand-père': 'Grand-père',
    'Grand-mère': 'Grand-mère',
    Conjoint: 'Conjoint',
    Proche: 'Proche',
    Autre: 'Autre',
  },
  tr: {
    Moi: 'Ben',
    Père: 'Baba',
    Mère: 'Anne',
    Fils: 'Oğul',
    Fille: 'Kız',
    Frère: 'Erkek kardeş',
    Sœur: 'Kız kardeş',
    'Grand-père': 'Dede',
    'Grand-mère': 'Nine',
    Conjoint: 'Eş',
    Proche: 'Yakın',
    Autre: 'Diğer',
  },
};

export default function ProfileSelectionScreen() {
  const dispatch = useDispatch();
  const { user } = useSelector((state: RootState) => state.auth);
  
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [pinModalProfile, setPinModalProfile] = useState<Profile | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinSetupProfile, setPinSetupProfile] = useState<Profile | null>(null);
  const [pinSetupInput, setPinSetupInput] = useState('');
  const [language, setLanguage] = useState<EHospLanguageCode>('fr');
  const [subscription, setSubscription] = useState<AccountSubscription | null>(null);
  const isTr = language === 'tr';
  const copy = {
    logout: isTr ? 'Çıkış' : 'Déconnexion',
    familyEyebrow: isTr ? 'eHosp ailesi' : 'Famille eHosp',
    who: isTr ? 'Kim için?' : 'Qui consulte ?',
    intro: isTr
      ? 'Her kişinin ayrı dosyası vardır. Dr IA diğer profilleri yalnızca doktora faydalı aile bağlamı olarak kullanır.'
      : 'Chaque personne a son dossier séparé. Dr IA peut utiliser les autres profils seulement comme contexte familial utile au médecin.',
    separateProfiles: isTr ? 'Ayrı profiller' : 'Profils séparés',
    separateDetail: isTr
      ? 'Bir ebeveyn, çocuk veya yakın kişi kendi dosyasına sahip olabilir. Tedaviler otomatik karışmaz.'
      : 'Un parent, un enfant ou un proche peut avoir son propre dossier. Aucun mélange automatique des traitements.',
    accountLanguage: isTr ? 'Hesap dili' : 'Langue du compte',
    languageDetail: isTr ? 'Sohbet, ses ve IA açıklamaları.' : 'Chat, voix et explications IA.',
    secure: isTr ? 'Güvenli hale getir' : 'À sécuriser',
    profilePin: isTr ? 'Profil PIN’i' : 'PIN profil',
    androidPin: isTr ? 'Android PIN’i' : 'PIN Android',
    pinRecommended: isTr ? 'PIN önerilir' : 'PIN conseillé',
    changePin: isTr ? 'PIN değiştir' : 'Changer PIN',
    addPin: isTr ? 'PIN ekle' : 'Ajouter PIN',
    enableFaceId: isTr ? 'Face ID aç' : 'Activer Face ID',
    removeFaceId: isTr ? 'Face ID kaldır' : 'Retirer Face ID',
    add: isTr ? 'Ekle' : 'Ajouter',
    addDetail: isTr ? 'Bir yakın için dosya oluştur.' : 'Créer un dossier pour un proche.',
    definePin: isTr ? 'PIN belirle' : 'Définir un PIN',
    securedProfile: isTr ? 'Güvenli profil' : 'Profil sécurisé',
    cancel: isTr ? 'İptal' : 'Annuler',
    addPerson: isTr ? 'Kişi ekle' : 'Ajouter une personne',
    addPersonBody: isTr ? 'Hasta veya aile üyesi adı' : 'Nom du patient ou membre de la famille',
    relationTitle: isTr ? 'Sizinle bağı' : 'Lien avec vous',
    userMissing: isTr ? 'Kullanıcı bulunamadı.' : 'Utilisateur introuvable.',
    error: isTr ? 'Hata' : 'Erreur',
    logoutError: isTr ? 'Çıkış yapılamadı.' : 'Impossible de se déconnecter.',
    wrongPin: isTr ? 'PIN kodu yanlış.' : 'Code PIN incorrect.',
    shortPinTitle: isTr ? 'PIN çok kısa' : 'PIN trop court',
    shortPinBody: isTr ? 'En az 4 rakam seçin.' : 'Choisissez au moins 4 chiffres.',
    pinOnlyAndroid: isTr ? 'Android’de eHosp her profil için ayrı PIN kullanır.' : 'Sur Android, eHosp utilise un PIN propre au profil pour une séparation simple et fiable.',
    pinRequired: isTr ? 'PIN gerekli' : 'PIN requis',
    pinRequiredBody: isTr ? 'Face ID açmadan önce bu profil için yedek PIN ekleyin.' : 'Ajoutez d’abord un PIN de secours pour ce profil avant d’activer Face ID.',
    confirmPin: isTr ? 'PIN’i onayla' : 'Confirmer le PIN',
    confirmFaceOn: isTr ? 'Face ID açmadan önce profil PIN’ini girin.' : 'Entrez le PIN du profil avant d’activer Face ID.',
    confirmFaceOff: isTr ? 'Face ID kaldırmadan önce profil PIN’ini girin.' : 'Entrez le PIN du profil avant de retirer Face ID.',
    faceUnavailable: isTr ? 'Face ID kullanılamıyor' : 'Face ID indisponible',
    faceUnavailableBody: isTr ? 'Bu telefonda Face ID ayarlayın, sonra profile koruma eklemek için geri dönün.' : 'Configurez Face ID dans les réglages de ce téléphone, puis revenez activer la protection pour ce profil.',
    faceEnabled: isTr ? 'Face ID açıldı' : 'Face ID activé',
    faceEnabledBody: isTr ? 'Bu profil bu telefonun biyometrisiyle korunuyor. Aile ayrımı için profile özel PIN’i de koruyun.' : 'Ce profil est maintenant protégé par la biométrie de ce téléphone. Pour une vraie séparation familiale, gardez aussi un PIN propre au profil.',
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  const loadProfiles = async () => {
    if (!user) return;
    try {
      const dbRef = ref(db);
      const snapshot = await get(child(dbRef, `users/${user.uid}/profiles`));
      
      const loaded: Profile[] = [];
      if (snapshot.exists()) {
        snapshot.forEach((childSnapshot) => {
          const value = childSnapshot.val() as Profile;
          loaded.push({
            ...value,
            relation: value.relation || (value.id === 'main' ? 'Moi' : 'Proche'),
          });
        });
      }
      
      // Si aucun profil n'existe, on crée le profil principal
      if (loaded.length === 0) {
        const defaultProfile: Profile = {
          id: 'main',
          name: 'Principal',
          color: colors[0],
          relation: 'Moi',
          biometricEnabled: false,
        };
        await set(ref(db, `users/${user.uid}/profiles/main`), defaultProfile);
        loaded.push(defaultProfile);
      }
      
      setProfiles(loaded);
      const [preferences, accountSubscription] = await Promise.all([
        AccountPreferencesService.read(user.uid),
        SubscriptionService.readForAccount(user.uid, user.email),
      ]);
      setLanguage(preferences.language);
      setSubscription(accountSubscription);
    } catch (error) {
      console.error("Erreur chargement profils", error);
    } finally {
      setLoading(false);
    }
  };

  const changeLanguage = async (nextLanguage: EHospLanguageCode) => {
    if (!user) return;
    setLanguage(nextLanguage);
    await AccountPreferencesService.saveLanguage(user.uid, nextLanguage);
  };

  const hasPin = (profile: Profile) => Boolean(profile.pinHash || profile.pin);

  const hashPin = async (profile: Profile, pin: string) => {
    const salt = `${user?.uid || 'local'}:${profile.id}:ehosp-profile-pin`;
    return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
  };

  const verifyPin = async (profile: Profile, pin: string) => {
    if (profile.pinHash) {
      return (await hashPin(profile, pin)) === profile.pinHash;
    }
    return Boolean(profile.pin && pin === profile.pin);
  };

  const migrateLegacyPinIfNeeded = async (profile: Profile, pin: string) => {
    if (!user || !profile.pin || profile.pinHash) return profile;
    const { pin: _legacyPin, ...rest } = profile;
    const updated: Profile = {
      ...rest,
      pinHash: await hashPin(profile, pin),
      pinUpdatedAt: Date.now(),
    };
    await set(ref(db, `users/${user.uid}/profiles/${profile.id}`), updated);
    setProfiles(current => current.map(item => item.id === profile.id ? updated : item));
    return updated;
  };

  const unlockWithBiometry = async (profile: Profile) => {
    const compatible = await LocalAuthentication.hasHardwareAsync();
    const enrolled = compatible ? await LocalAuthentication.isEnrolledAsync() : false;
    if (!compatible || !enrolled) return false;

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: `Déverrouiller le profil ${profile.name}`,
      fallbackLabel: hasPin(profile) ? 'Utiliser le PIN' : 'Code iPhone',
      disableDeviceFallback: false,
    });
    return result.success;
  };

  const handleSelectProfile = async (profile: Profile) => {
    if (profile.biometricEnabled && profile.biometricEnrolledAt) {
      const unlocked = await unlockWithBiometry(profile);
      if (unlocked) {
        dispatch(setActiveProfileId(profile.id));
        return;
      }
      if (!hasPin(profile)) return;
    }

    if (hasPin(profile)) {
      setPinInput('');
      setPinModalProfile(profile);
      return;
    }

    dispatch(setActiveProfileId(profile.id));
  };

  const enableBiometry = async (profile: Profile) => {
    if (!user) return;
    if (Platform.OS !== 'ios') {
        Alert.alert(copy.profilePin, copy.pinOnlyAndroid);
      if (!hasPin(profile)) handleSetPin(profile);
      return;
    }
    if (!hasPin(profile)) {
      Alert.alert(copy.pinRequired, copy.pinRequiredBody);
      handleSetPin(profile);
      return;
    }
    const pinOk = await requestPinCheck(profile, copy.confirmPin, copy.confirmFaceOn);
    if (!pinOk) return;
    const compatible = await LocalAuthentication.hasHardwareAsync();
    const enrolled = compatible ? await LocalAuthentication.isEnrolledAsync() : false;
    if (!compatible || !enrolled) {
      Alert.alert(
        copy.faceUnavailable,
        copy.faceUnavailableBody
      );
      return;
    }
    const ok = await unlockWithBiometry(profile);
    if (!ok) return;
    const updated = { ...profile, biometricEnabled: true, biometricEnrolledAt: Date.now() };
    await set(ref(db, `users/${user.uid}/profiles/${profile.id}`), updated);
    setProfiles(profiles.map(item => item.id === profile.id ? updated : item));
    Alert.alert(
      copy.faceEnabled,
      copy.faceEnabledBody
    );
  };

  const disableBiometry = async (profile: Profile) => {
    if (!user) return;
    if (hasPin(profile)) {
      const pinOk = await requestPinCheck(profile, copy.confirmPin, copy.confirmFaceOff);
      if (!pinOk) return;
    }
    const { biometricEnrolledAt, ...rest } = profile;
    const updated = { ...rest, biometricEnabled: false };
    await set(ref(db, `users/${user.uid}/profiles/${profile.id}`), updated);
    setProfiles(profiles.map(item => item.id === profile.id ? updated : item));
  };

  const requestPinCheck = (profile: Profile, title: string, message: string) => new Promise<boolean>((resolve) => {
    if (!hasPin(profile)) {
      resolve(true);
      return;
    }
    Alert.prompt(
      title,
      message,
      async (pin) => {
        const ok = await verifyPin(profile, pin || '');
        if (ok) await migrateLegacyPinIfNeeded(profile, pin || '');
        resolve(ok);
      },
      'secure-text'
    );
  });

  const validatePin = async () => {
    if (!pinModalProfile) return;
    if (await verifyPin(pinModalProfile, pinInput)) {
      const updated = await migrateLegacyPinIfNeeded(pinModalProfile, pinInput);
      dispatch(setActiveProfileId(updated.id));
      setPinModalProfile(null);
      setPinInput('');
    } else {
      setPinInput('');
      Alert.alert(copy.error, copy.wrongPin);
    }
  };

  const handleSetPin = (profile: Profile) => {
    if (!user) return;
    setPinSetupInput('');
    setPinSetupProfile(profile);
  };

  const savePinSetup = async () => {
    if (!user || !pinSetupProfile || pinSetupInput.length < 4) {
      Alert.alert(copy.shortPinTitle, copy.shortPinBody);
      return;
    }
    const { pin: _legacyPin, ...rest } = pinSetupProfile;
    const updated: Profile = {
      ...rest,
      pinHash: await hashPin(pinSetupProfile, pinSetupInput),
      pinUpdatedAt: Date.now(),
    };
    await set(ref(db, `users/${user.uid}/profiles/${pinSetupProfile.id}`), updated);
    setProfiles(profiles.map(item => item.id === pinSetupProfile.id ? updated : item));
    setPinSetupProfile(null);
    setPinSetupInput('');
  };

  const createProfileWithRelation = (name: string, relation: string) => {
    if (!user) {
      Alert.alert(copy.error, copy.userMissing);
      return;
    }
    (async () => {
      setLoading(true);
      const newId = Date.now().toString();
      const newProfile: Profile = {
        id: newId,
        name: name.trim(),
        relation,
        color: colors[profiles.length % colors.length],
        biometricEnabled: false,
      };
      await set(ref(db, `users/${user.uid}/profiles/${newId}`), newProfile);
      setProfiles([...profiles, newProfile]);
      setPinSetupProfile(newProfile);
      setPinSetupInput('');
      setLoading(false);
    })();
  };

  const handleCreateProfile = async () => {
    if (!user) {
      Alert.alert(copy.error, copy.userMissing);
      return;
    }
    Alert.prompt(
      copy.addPerson,
      copy.addPersonBody,
      async (name) => {
        if (!name?.trim()) return;

        Alert.alert(
          copy.relationTitle,
          isTr ? `${name.trim()} sizin neyiniz?` : `Qui est ${name.trim()} pour vous ?`,
          relations
            .filter(relation => relation !== 'Moi')
            .map(relation => ({
              text: relationLabels[language][relation] || relation,
              onPress: () => createProfileWithRelation(name, relation),
            }))
        );
      }
    );
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      dispatch(logout());
    } catch (e) {
      Alert.alert(copy.error, copy.logoutError);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-dark">
        <ActivityIndicator size="large" color="#FFFFFF" />
      </View>
    );
  }

  const isPremium = SubscriptionService.isPremium(subscription);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 28, paddingBottom: 80 }}>
        <View className="flex-row justify-between items-center mb-5">
          <TouchableOpacity onPress={handleLogout} className="bg-white/10 px-4 py-3 rounded-2xl border border-white/20 flex-row items-center">
            <Ionicons name="log-out-outline" size={18} color="#FFFFFF" />
            <Text className="text-white text-sm font-bold ml-2">{copy.logout}</Text>
          </TouchableOpacity>
          <View className="bg-white/10 border border-white/10 rounded-full px-3 py-2">
            <Text className="text-white text-xs font-black">{isPremium ? 'eHosp+' : `${profiles.length} profil${profiles.length > 1 ? 's' : ''}`}</Text>
          </View>
        </View>

        <View className="rounded-[34px] bg-white p-5 mb-5">
          <Text className="text-slate-500 text-xs font-black uppercase">{copy.familyEyebrow}</Text>
          <Text className="text-slate-950 text-3xl font-black mt-1">{copy.who}</Text>
          <Text className="text-slate-600 text-sm leading-5 mt-2">
            {copy.intro}
          </Text>
        </View>

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
          <View className="flex-row items-start">
            <View className="w-11 h-11 rounded-2xl bg-white/10 items-center justify-center mr-3">
              <Ionicons name="shield-checkmark" size={22} color="#FFFFFF" />
            </View>
            <View className="flex-1">
              <Text className="text-white font-black">{copy.separateProfiles}</Text>
              <Text className="text-slate-500 text-xs leading-4 mt-1">
                {copy.separateDetail}
              </Text>
            </View>
          </View>
        </View>

        <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
          <View className="flex-row items-center justify-between mb-3">
            <View>
              <Text className="text-white font-black">{copy.accountLanguage}</Text>
              <Text className="text-slate-500 text-xs mt-1">{copy.languageDetail}</Text>
            </View>
            {isPremium ? (
              <View className="rounded-full px-3 py-1" style={{ backgroundColor: '#D6B35A' }}>
                <Text className="text-slate-950 text-[10px] font-black">PLUS</Text>
              </View>
            ) : null}
          </View>
          <View className="flex-row" style={{ gap: 10 }}>
            {AccountPreferencesService.languages.map(item => (
              <TouchableOpacity
                key={item.code}
                onPress={() => changeLanguage(item.code)}
                className={`flex-1 rounded-2xl px-4 py-3 border ${language === item.code ? 'bg-white border-white' : 'bg-white/10 border-white/10'}`}
              >
                <Text className={`${language === item.code ? 'text-slate-950' : 'text-white'} font-black text-center`}>
                  {item.nativeLabel}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View className="flex-row flex-wrap -mx-2">
          {profiles.map(p => (
            <TouchableOpacity 
              key={p.id} 
              onPress={() => handleSelectProfile(p)}
              className="m-2 rounded-[30px] bg-white/5 border border-white/10 p-4"
              style={{ width: '45%' }}
            >
              <View 
                style={{ backgroundColor: p.color }} 
                className="w-16 h-16 rounded-3xl items-center justify-center mb-4"
              >
                <Text className="text-slate-950 text-2xl font-black">{p.name.charAt(0).toUpperCase()}</Text>
              </View>
              <Text className="font-black text-lg" style={{ color: isPremium ? '#D6B35A' : '#FFFFFF' }}>{p.name}</Text>
              {isPremium ? (
                <Text className="text-[10px] font-black mt-1" style={{ color: '#D6B35A' }}>eHosp+</Text>
              ) : null}
              <View className="bg-white/10 rounded-full px-2.5 py-1 mt-2 self-start">
                <Text className="text-white text-[10px] font-black">
                  {relationLabels[language][p.relation || (p.id === 'main' ? 'Moi' : 'Proche')] || p.relation || (p.id === 'main' ? relationLabels[language].Moi : relationLabels[language].Proche)}
                </Text>
              </View>
              <View className="flex-row items-center mt-2">
                <Ionicons name={p.biometricEnabled && p.biometricEnrolledAt ? 'scan' : hasPin(p) ? 'lock-closed' : 'lock-open'} size={14} color="#94A3B8" />
                <Text className="text-slate-500 text-xs ml-1">
                  {Platform.OS === 'ios'
                    ? p.biometricEnabled && p.biometricEnrolledAt ? 'Face ID + PIN' : hasPin(p) ? copy.profilePin : copy.secure
                    : hasPin(p) ? copy.androidPin : copy.pinRecommended}
                </Text>
              </View>
              <TouchableOpacity
                onPress={(event) => {
                  event.stopPropagation();
                  handleSetPin(p);
                }}
                className="bg-white/10 rounded-2xl px-3 py-2 mt-3 items-center"
              >
                <Text className="text-white text-xs font-black">{hasPin(p) ? copy.changePin : copy.addPin}</Text>
              </TouchableOpacity>
              {Platform.OS === 'ios' ? (
                <TouchableOpacity
                  onPress={(event) => {
                    event.stopPropagation();
                    if (p.biometricEnabled && p.biometricEnrolledAt) disableBiometry(p);
                    else enableBiometry(p);
                  }}
                  className="bg-white/10 rounded-2xl px-3 py-2 mt-2 items-center"
                >
                  <Text className="text-white text-xs font-black">
                    {p.biometricEnabled && p.biometricEnrolledAt ? copy.removeFaceId : copy.enableFaceId}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </TouchableOpacity>
          ))}

          <TouchableOpacity 
            onPress={handleCreateProfile}
            className="m-2 rounded-[30px] border-2 border-dashed border-white/20 p-4"
            style={{ width: '45%' }}
          >
            <View className="w-16 h-16 rounded-3xl items-center justify-center mb-4 bg-white/10">
              <Ionicons name="add" size={30} color="#FFFFFF" />
            </View>
            <Text className="text-white font-black text-lg">{copy.add}</Text>
            <Text className="text-slate-500 text-xs mt-2 leading-4">{copy.addDetail}</Text>
          </TouchableOpacity>
        </View>
        <Modal visible={Boolean(pinModalProfile || pinSetupProfile)} transparent animationType="fade" onRequestClose={() => { setPinModalProfile(null); setPinSetupProfile(null); }}>
          <View className="flex-1 bg-black/80 justify-end">
            <View className="bg-white rounded-t-[34px] px-6 pt-6 pb-8">
              <Text className="text-slate-500 text-xs font-black uppercase">{pinSetupProfile ? copy.definePin : copy.securedProfile}</Text>
              <Text className="text-slate-950 text-2xl font-black mt-1">{pinSetupProfile?.name || pinModalProfile?.name}</Text>
              <View className="flex-row justify-center my-6">
                {[0, 1, 2, 3, 4, 5].map(index => (
                  <View key={index} className={`w-3.5 h-3.5 rounded-full mx-1.5 ${(pinSetupProfile ? pinSetupInput : pinInput).length > index ? 'bg-slate-950' : 'bg-slate-200'}`} />
                ))}
              </View>
              <View className="flex-row flex-wrap justify-center">
                {['1','2','3','4','5','6','7','8','9','⌫','0','OK'].map(key => (
                  <TouchableOpacity
                    key={key}
                    onPress={() => {
                      if (pinSetupProfile) {
                        if (key === '⌫') setPinSetupInput(prev => prev.slice(0, -1));
                        else if (key === 'OK') savePinSetup();
                        else setPinSetupInput(prev => (prev + key).slice(0, 8));
                        return;
                      }
                      if (key === '⌫') setPinInput(prev => prev.slice(0, -1));
                      else if (key === 'OK') validatePin();
                      else setPinInput(prev => (prev + key).slice(0, 8));
                    }}
                    className="w-[30%] m-1.5 rounded-2xl bg-slate-100 py-4 items-center"
                  >
                    <Text className="text-slate-950 text-xl font-black">{key}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity onPress={() => { setPinModalProfile(null); setPinSetupProfile(null); }} className="items-center py-3 mt-2">
                <Text className="text-slate-500 font-bold">{copy.cancel}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  );
}
