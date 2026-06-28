import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { DENTAL_SIGNS, DentalTriageService, TEETH } from '../../services/DentalTriageService';

export default function DentalScreen({ navigation }: any) {
  const [selectedTeeth, setSelectedTeeth] = useState<string[]>([]);
  const [selectedSigns, setSelectedSigns] = useState<string[]>([]);
  const result = useMemo(() => DentalTriageService.evaluate(selectedTeeth, selectedSigns), [selectedTeeth, selectedSigns]);

  const toggleTooth = (id: string) => {
    setSelectedTeeth(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  const toggleSign = (id: string) => {
    setSelectedSigns(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  const shareDental = async () => {
    const signs = DENTAL_SIGNS.filter(sign => selectedSigns.includes(sign.id)).map(sign => sign.label);
    await Share.share({
      message: [
        'EHOSP DENTAIRE - FICHE RAPIDE',
        `Dents sélectionnées: ${selectedTeeth.join(', ') || 'Non renseigné'}`,
        `Signes: ${signs.join(', ') || 'Non renseigné'}`,
        `Score: ${result.score}/10`,
        `Action: ${result.action}`,
        '',
        'Cette fiche ne pose pas de diagnostic. Elle aide à expliquer la situation au dentiste.',
      ].join('\n'),
    });
  };

  const renderJaw = () => {
    const upper = TEETH.filter(tooth => tooth.row === 'upper');
    const lower = TEETH.filter(tooth => tooth.row === 'lower');
    const toothPositions = [
      { x: 20, y: 56, w: 24, h: 34 }, { x: 45, y: 38, w: 24, h: 38 },
      { x: 72, y: 24, w: 24, h: 42 }, { x: 101, y: 14, w: 23, h: 46 },
      { x: 129, y: 8, w: 22, h: 48 }, { x: 156, y: 5, w: 21, h: 49 },
      { x: 181, y: 4, w: 20, h: 50 }, { x: 205, y: 4, w: 20, h: 50 },
      { x: 230, y: 4, w: 20, h: 50 }, { x: 254, y: 4, w: 20, h: 50 },
      { x: 279, y: 5, w: 21, h: 49 }, { x: 306, y: 8, w: 22, h: 48 },
      { x: 334, y: 14, w: 23, h: 46 }, { x: 363, y: 24, w: 24, h: 42 },
      { x: 390, y: 38, w: 24, h: 38 }, { x: 415, y: 56, w: 24, h: 34 },
    ];

    const renderTooth = (tooth: typeof TEETH[number], index: number, row: 'upper' | 'lower') => {
      const pos = toothPositions[index];
      const selected = selectedTeeth.includes(tooth.id);
      const top = row === 'upper' ? pos.y : 250 - pos.y - pos.h;
      const radius = pos.w > 22 ? 12 : 10;
      return (
        <TouchableOpacity
          key={`${row}-${tooth.id}`}
          onPress={() => toggleTooth(tooth.id)}
          style={{
            position: 'absolute',
            left: `${(pos.x / 460) * 100}%`,
            top,
            width: pos.w,
            height: pos.h,
            borderTopLeftRadius: row === 'upper' ? radius : 8,
            borderTopRightRadius: row === 'upper' ? radius : 8,
            borderBottomLeftRadius: row === 'upper' ? 8 : radius,
            borderBottomRightRadius: row === 'upper' ? 8 : radius,
            backgroundColor: selected ? '#EF4444' : '#F8FAFC',
            borderWidth: selected ? 2 : 1,
            borderColor: selected ? '#FCA5A5' : '#CBD5E1',
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#000',
            shadowOpacity: 0.18,
            shadowRadius: 3,
          }}
          accessibilityRole="button"
          accessibilityLabel={`Dent ${tooth.label}`}
        >
          <Text style={{ fontSize: 8, fontWeight: '900', color: selected ? '#FFFFFF' : '#0F172A' }}>{tooth.label}</Text>
        </TouchableOpacity>
      );
    };

    return (
      <View className="items-center">
        <View
          style={{ width: '100%', height: 300, maxWidth: 460 }}
          className="relative rounded-[44px] bg-red-950/20 border border-red-200/10 overflow-hidden"
        >
          <View
            style={{ position: 'absolute', left: 18, right: 18, top: 22, height: 108, borderRadius: 90 }}
            className="bg-red-400/15 border border-red-200/10"
          />
          <View
            style={{ position: 'absolute', left: 18, right: 18, bottom: 22, height: 108, borderRadius: 90 }}
            className="bg-red-400/15 border border-red-200/10"
          />
          <View
            style={{ position: 'absolute', left: '44%', top: 126, width: '12%', height: 42, borderRadius: 22 }}
            className="bg-black/35 border border-white/10"
          />
          {upper.map((tooth, index) => renderTooth(tooth, index, 'upper'))}
          {lower.map((tooth, index) => renderTooth(tooth, index, 'lower'))}
          <View style={{ position: 'absolute', left: 16, right: 16, top: 146, height: 1 }} className="bg-white/10" />
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24, paddingBottom: 120 }}>
        <TouchableOpacity onPress={() => navigation.goBack()} className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 items-center justify-center mb-5">
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <View className="rounded-[34px] bg-white p-5 mb-5">
          <Text className="text-slate-500 text-xs font-black uppercase">Dentaire</Text>
          <Text className="text-slate-950 text-3xl font-black mt-1">Carte des dents</Text>
          <Text className="text-slate-600 text-sm leading-5 mt-2">
            Sélectionnez les dents concernées comme sur un schéma dentaire, puis ajoutez les signes observés.
          </Text>
        </View>

        <View className="rounded-[30px] bg-white/5 border border-white/10 p-4 mb-5">
          <View className="flex-row items-center justify-between mb-4">
            <Text className="text-white font-black text-lg">Schéma dentaire</Text>
            <Text className="text-slate-500 text-xs">{selectedTeeth.length} dent(s)</Text>
          </View>
          <View className="flex-row justify-between mb-3">
            <Text className="text-slate-500 text-xs">Arcade supérieure</Text>
            <Text className="text-slate-500 text-xs">Arcade inférieure</Text>
          </View>
          {renderJaw()}
          <Text className="text-slate-500 text-xs mt-3 text-center">Touchez une dent pour cibler la douleur.</Text>
        </View>

        <Text className="text-white font-black text-lg mb-3">Signes à cocher</Text>
        <View className="flex-row flex-wrap mb-5">
          {DENTAL_SIGNS.map(sign => {
            const selected = selectedSigns.includes(sign.id);
            return (
              <TouchableOpacity
                key={sign.id}
                onPress={() => toggleSign(sign.id)}
                className={`rounded-2xl border px-3 py-3 mr-2 mb-2 ${selected ? 'bg-white border-white' : 'bg-white/5 border-white/10'}`}
              >
                <Text className={`text-sm font-bold ${selected ? 'text-slate-950' : 'text-white'}`}>{sign.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View className="rounded-[30px] bg-white/5 border border-white/10 p-5 mb-5">
          <View className="flex-row justify-between items-center">
            <View className="flex-1 mr-4">
              <Text className="text-white font-black text-xl">{result.title}</Text>
              <Text className="text-slate-400 text-sm leading-5 mt-2">{result.action}</Text>
            </View>
            <View className="w-16 h-16 rounded-3xl bg-white items-center justify-center">
              <Text className="text-slate-950 text-2xl font-black">{result.score}</Text>
            </View>
          </View>
          {result.details.map(detail => (
            <Text key={detail} className="text-slate-500 text-xs leading-4 mt-3">{detail}</Text>
          ))}
        </View>

        <TouchableOpacity onPress={shareDental} className="bg-white rounded-3xl p-4 items-center flex-row justify-center">
          <Ionicons name="share-outline" size={20} color="#0B0B0D" />
          <Text className="text-slate-950 font-black ml-2">Partager au dentiste</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
