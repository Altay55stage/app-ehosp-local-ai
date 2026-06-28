import React from 'react';
import { TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function BackButton({ navigation, className = 'mb-5' }: { navigation: any; className?: string }) {
  if (!navigation?.canGoBack?.()) return null;

  return (
    <TouchableOpacity
      onPress={() => navigation.goBack()}
      accessibilityLabel="Retour"
      style={{ backgroundColor: 'rgba(255,255,255,0.10)' }}
      className={`w-12 h-12 rounded-2xl bg-white/10 border border-white/15 items-center justify-center ${className}`}
    >
      <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
    </TouchableOpacity>
  );
}
