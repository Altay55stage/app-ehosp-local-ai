import React, { useState, useEffect } from 'react';
import { Image, View, Text, TouchableOpacity, Alert, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { auth, createUserWithEmailAndPassword, GoogleAuthProvider, signInWithCredential } from '../../services/FirebaseService';
import { setUser } from '../../store/slices/authSlice';
import GradientButton from '../../components/ui/GradientButton';
import Input from '../../components/ui/Input';
import PasswordStrengthMeter from '../../components/ui/PasswordStrengthMeter';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { Ionicons } from '@expo/vector-icons';
import { AccountPreferencesService, EHospLanguageCode } from '../../services/AccountPreferencesService';
import { AppleSignInService } from '../../services/AppleSignInService';

WebBrowser.maybeCompleteAuthSession();

const logo = require('../../../assets/ehosp-logo.png');

export default function RegisterScreen({ navigation }: any) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [language, setLanguage] = useState<EHospLanguageCode>('fr');
  const [loading, setLoading] = useState(false);
  const dispatch = useDispatch();

  const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  const googleAndroidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;

  const [_request, response, promptAsync] = Google.useAuthRequest({
    webClientId: googleWebClientId,
    iosClientId: googleIosClientId,
    androidClientId: googleAndroidClientId,
    scopes: ['openid', 'profile', 'email'],
  });

  useEffect(() => {
    if (response?.type === 'success') {
      const { id_token } = response.params;
      const credential = GoogleAuthProvider.credential(id_token);
      setLoading(true);
      signInWithCredential(auth, credential)
        .then(async (userCredential) => {
          await AccountPreferencesService.saveLanguage(userCredential.user.uid, language);
          dispatch(setUser({
            uid: userCredential.user.uid,
            email: userCredential.user.email,
          }));
        })
        .catch((error) => {
          Alert.alert('Erreur Google', error.message);
        })
        .finally(() => setLoading(false));
    }
  }, [response]);

  const handleRegister = async () => {
    if (!email || !password || !confirmPassword) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Erreur', 'Les mots de passe ne correspondent pas.');
      return;
    }

    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      await AccountPreferencesService.saveLanguage(userCredential.user.uid, language);
      dispatch(setUser({
        uid: userCredential.user.uid,
        email: userCredential.user.email,
      }));
    } catch (error: any) {
      Alert.alert('Erreur d\'inscription', error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleRegister = () => {
    if (!_request) {
      Alert.alert(
        'Inscription Google indisponible',
        'Patientez quelques secondes puis réessayez.'
      );
      return;
    }
    promptAsync();
  };

  const handleAppleRegister = async () => {
    setLoading(true);
    try {
      const userCredential = await AppleSignInService.signIn();
      await AccountPreferencesService.saveLanguage(userCredential.user.uid, language);
      dispatch(setUser({
        uid: userCredential.user.uid,
        email: userCredential.user.email,
      }));
    } catch (error: any) {
      Alert.alert('Inscription Apple', error.message || 'Connexion Apple indisponible pour le moment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-6" contentContainerStyle={{ paddingVertical: 28 }}>
        <TouchableOpacity onPress={() => navigation.goBack()} className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 items-center justify-center mb-5">
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <View className="rounded-[34px] bg-white p-5 mb-6">
          <View className="flex-row items-center mb-5">
            <Image source={logo} style={{ width: 58, height: 58, borderRadius: 18 }} resizeMode="cover" />
            <View className="ml-4 flex-1">
              <Text className="text-slate-500 text-xs font-black uppercase">Créer mon espace santé</Text>
              <Text className="text-slate-950 text-3xl font-black">Bienvenue</Text>
            </View>
          </View>
          <Text className="text-slate-600 text-sm leading-5">
            Un compte suffit pour créer votre profil, ajouter vos proches et commencer un suivi santé compréhensible.
          </Text>
          <View className="flex-row mt-5">
            {[
              { icon: 'person', label: 'Profil' },
              { icon: 'people', label: 'Famille' },
              { icon: 'lock-closed', label: 'Sécurité' },
            ].map(item => (
              <View key={item.label} className="flex-1 items-center">
                <View className="w-10 h-10 rounded-2xl bg-slate-950 items-center justify-center mb-2">
                  <Ionicons name={item.icon as any} size={18} color="#FFFFFF" />
                </View>
                <Text className="text-slate-950 text-xs font-black">{item.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View className="rounded-[28px] border border-white/10 bg-white/5 p-4 mb-5">
          <Text className="text-white font-black text-lg mb-1">Compte personnel</Text>
          <Text className="text-slate-400 text-sm leading-5">
            Vous pourrez ensuite compléter votre profil santé et calibrer l’IA pour chaque membre de la famille.
          </Text>
        </View>

        <View className="rounded-[28px] border border-white/10 bg-white/5 p-4 mb-5">
          <Text className="text-white font-black mb-2">Langue principale</Text>
          <Text className="text-slate-400 text-xs leading-4 mb-3">
            Elle sera utilisée par défaut pour le chat, la voix et les explications médicales. Chaque profil pourra évoluer ensuite.
          </Text>
          <View className="flex-row" style={{ gap: 10 }}>
            {AccountPreferencesService.languages.map(item => (
              <TouchableOpacity
                key={item.code}
                onPress={() => setLanguage(item.code)}
                className={`flex-1 rounded-2xl px-4 py-3 border ${language === item.code ? 'bg-white border-white' : 'bg-white/10 border-white/10'}`}
              >
                <Text className={`${language === item.code ? 'text-slate-950' : 'text-white'} font-black text-center`}>
                  {item.nativeLabel}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        
        <Input 
          label="Email" 
          placeholder="votre@email.com" 
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />
        <Input 
          label="Mot de passe" 
          placeholder="••••••••" 
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
        <PasswordStrengthMeter password={password} />
        <Input 
          label="Confirmer le mot de passe" 
          placeholder="••••••••" 
          secureTextEntry
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          error={confirmPassword && password !== confirmPassword ? 'Les mots de passe ne correspondent pas.' : undefined}
        />
        
        <View className="mt-8">
          <GradientButton 
            title={loading ? "Création en cours..." : "Créer mon compte"} 
            onPress={handleRegister} 
            disabled={loading}
          />
        </View>

        <View className="flex-row items-center my-6">
          <View className="flex-1 h-[1px] bg-white/10" />
          <Text className="text-slate-400 px-4">OU</Text>
          <View className="flex-1 h-[1px] bg-white/10" />
        </View>

        <TouchableOpacity 
          onPress={handleAppleRegister}
          disabled={loading}
          className={`w-full bg-white rounded-2xl py-4 items-center justify-center mb-3 flex-row ${loading ? 'opacity-50' : ''}`}
        >
          <Ionicons name="logo-apple" size={22} color="#0B0B0D" />
          <View className="w-2" />
          <Text className="text-black font-bold text-lg">Continuer avec Apple</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          onPress={handleGoogleRegister}
          disabled={loading}
          className={`w-full bg-white rounded-2xl py-4 items-center justify-center mb-6 flex-row ${loading ? 'opacity-50' : ''}`}
        >
          <Ionicons name="logo-google" size={20} color="#0B0B0D" />
          <View className="w-2" />
          <Text className="text-black font-bold text-lg">Continuer avec Google</Text>
        </TouchableOpacity>
        
        <View className="flex-row justify-center">
          <Text className="text-slate-400">Déjà membre ? </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Login')}>
            <Text className="text-white font-semibold">Se connecter</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
