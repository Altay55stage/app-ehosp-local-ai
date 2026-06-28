import React, { useState, useEffect } from 'react';
import { Image, View, Text, TouchableOpacity, Alert, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { auth, signInWithEmailAndPassword, GoogleAuthProvider, signInWithCredential, sendPasswordResetEmail } from '../../services/FirebaseService';
import { setUser } from '../../store/slices/authSlice';
import GradientButton from '../../components/ui/GradientButton';
import Input from '../../components/ui/Input';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { Ionicons } from '@expo/vector-icons';
import { AppleSignInService } from '../../services/AppleSignInService';

WebBrowser.maybeCompleteAuthSession();

const logo = require('../../../assets/ehosp-logo.png');

export default function LoginScreen({ navigation }: any) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const dispatch = useDispatch();

  // On récupère TOUS les IDs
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
        .then((userCredential) => {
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

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs.');
      return;
    }
    
    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      dispatch(setUser({ 
        uid: userCredential.user.uid, 
        email: userCredential.user.email, 
      }));
    } catch (error: any) {
      Alert.alert('Erreur de connexion', error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    if (!_request) {
      Alert.alert(
        'Connexion Google indisponible',
        'Patientez quelques secondes puis réessayez.'
      );
      return;
    }
    promptAsync();
  };

  const handleAppleLogin = async () => {
    setLoading(true);
    try {
      const userCredential = await AppleSignInService.signIn();
      dispatch(setUser({
        uid: userCredential.user.uid,
        email: userCredential.user.email,
      }));
    } catch (error: any) {
      Alert.alert('Connexion Apple', error.message || 'Connexion Apple indisponible pour le moment.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      Alert.alert('Email nécessaire', 'Entrez votre email, puis appuyez à nouveau sur “Mot de passe oublié”.');
      return;
    }

    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      Alert.alert(
        'Email envoyé',
        'Un lien sécurisé vient d’être envoyé. Il permet de choisir un nouveau mot de passe.'
      );
    } catch {
      Alert.alert('Impossible d’envoyer le lien', 'Vérifiez l’adresse email puis réessayez.');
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
              <Text className="text-slate-500 text-xs font-black uppercase">Connexion sécurisée</Text>
              <Text className="text-slate-950 text-3xl font-black">Bon retour</Text>
            </View>
          </View>
          <Text className="text-slate-600 text-sm leading-5">
            Retrouvez votre dossier, vos profils famille, vos conversations IA et vos parcours santé.
          </Text>
        </View>

        <View className="rounded-[28px] border border-white/10 bg-white/5 p-4 mb-5">
          <Text className="text-white font-black text-lg mb-1">Accès patient</Text>
          <Text className="text-slate-400 text-sm leading-5">
            Utilisez Apple, votre email ou Google. Vos données restent liées à votre compte et au profil actif.
          </Text>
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
        
        <TouchableOpacity onPress={handlePasswordReset} disabled={loading} className="self-end mb-8">
          <Text className="text-white font-semibold">Mot de passe oublié ?</Text>
        </TouchableOpacity>
        
        <GradientButton 
          title={loading ? "Connexion en cours..." : "Se connecter"} 
          onPress={handleLogin} 
          disabled={loading}
        />

        <View className="flex-row items-center my-6">
          <View className="flex-1 h-[1px] bg-white/10" />
          <Text className="text-slate-400 px-4">OU</Text>
          <View className="flex-1 h-[1px] bg-white/10" />
        </View>

        <TouchableOpacity 
          onPress={handleAppleLogin}
          disabled={loading}
          className={`w-full bg-white rounded-2xl py-4 items-center justify-center mb-3 flex-row ${loading ? 'opacity-50' : ''}`}
        >
          <Ionicons name="logo-apple" size={22} color="#0B0B0D" />
          <View className="w-2" />
          <Text className="text-black font-bold text-lg">Continuer avec Apple</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          onPress={handleGoogleLogin}
          disabled={loading}
          className={`w-full bg-white rounded-2xl py-4 items-center justify-center mb-6 flex-row ${loading ? 'opacity-50' : ''}`}
        >
          <Ionicons name="logo-google" size={20} color="#0B0B0D" />
          <View className="w-2" />
          <Text className="text-black font-bold text-lg">Continuer avec Google</Text>
        </TouchableOpacity>
        
        <View className="flex-row justify-center">
          <Text className="text-slate-400">Nouveau sur eHosp ? </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Register')}>
            <Text className="text-white font-semibold">Créer un compte</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
