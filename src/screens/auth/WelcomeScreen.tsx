import React from 'react';
import { Image, View, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

const logo = require('../../../assets/ehosp-logo.png');

export default function WelcomeScreen({ navigation }: any) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <View className="flex-1 px-6 pt-8 pb-7 justify-center">
        <View>
          <View className="items-center mb-7">
            <View className="w-40 h-40 rounded-[38px] bg-white overflow-hidden border border-white/20 shadow-lg">
              <Image source={logo} style={{ width: '100%', height: '100%', transform: [{ scale: 1.12 }] }} resizeMode="cover" />
            </View>
            <Text className="text-white text-5xl font-black mt-7 text-center">eHosp</Text>
            <Text className="text-slate-300 text-lg leading-7 text-center mt-3 px-1">
              L’app santé qui prépare vos consultations, vos urgences et vos dossiers médicaux.
            </Text>
          </View>

          <View className="rounded-[30px] border border-white/10 bg-white/5 p-4 mb-6">
            <View className="flex-row">
              {[
                { icon: 'chatbubble-ellipses', label: 'IA médicale' },
                { icon: 'folder-open', label: 'Dossier' },
                { icon: 'medical', label: 'SOS' },
              ].map(item => (
                <View key={item.label} className="flex-1 items-center">
                  <View className="w-12 h-12 rounded-2xl bg-white/10 border border-white/10 items-center justify-center mb-2">
                    <Ionicons name={item.icon as any} size={22} color="#FFFFFF" />
                  </View>
                  <Text className="text-white text-xs font-black text-center">{item.label}</Text>
                </View>
              ))}
            </View>
          </View>

          <View className="mb-5">
            <TouchableOpacity
              onPress={() => navigation.navigate('Login')}
              activeOpacity={0.85}
              className="bg-white rounded-[24px] py-5 px-5 mb-3 flex-row items-center justify-center"
            >
              <Ionicons name="log-in-outline" size={23} color="#0B0B0D" />
              <Text className="text-slate-950 font-black text-xl ml-3">Se connecter</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('Register')}
              activeOpacity={0.85}
              className="rounded-[24px] border border-white/20 bg-white/10 py-5 px-5 flex-row items-center justify-center"
            >
              <Ionicons name="person-add-outline" size={22} color="#FFFFFF" />
              <Text className="text-white font-black text-lg ml-3">Créer un compte</Text>
            </TouchableOpacity>
          </View>

          <View className="rounded-[26px] border border-white/10 bg-black/20 p-4">
            {[
              'Sources médicales visibles',
              'Profils famille séparés',
              'Suivi santé et urgence',
            ].map(item => (
              <View key={item} className="flex-row items-center py-2">
                <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                <Text className="text-slate-200 text-sm font-semibold ml-3">{item}</Text>
              </View>
            ))}
          </View>
          <Text className="text-slate-500 text-xs text-center leading-4 mt-4">
            eHosp ne remplace pas un médecin. L’app aide à mieux préparer, suivre et transmettre.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
