import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { AppStoreSubscriptionService } from '../../services/AppStoreSubscriptionService';
import { AccountSubscription, SubscriptionPlanId, SubscriptionService } from '../../services/SubscriptionService';
import { useEHospTranslation } from '../../i18n/useEHospTranslation';
import { EHOSP_LEGAL_LINKS } from '../../services/LegalLinksService';

type PaidPlan = Exclude<SubscriptionPlanId, 'free'>;

export default function SubscriptionScreen({ navigation }: any) {
  const { language } = useEHospTranslation();
  const { user } = useSelector((state: RootState) => state.auth);
  const [subscription, setSubscription] = useState<AccountSubscription | null>(null);
  const [loadingPlan, setLoadingPlan] = useState<PaidPlan | 'restore' | null>(null);
  const [storePrices, setStorePrices] = useState<Record<string, string>>({});
  const isTr = language === 'tr';

  const load = useCallback(async () => {
    if (!user?.uid) return;
    setSubscription(await SubscriptionService.readForAccount(user.uid, user.email));
    const products = await AppStoreSubscriptionService.products().catch(() => []);
    setStorePrices(products.reduce((acc, product) => ({ ...acc, [product.id]: product.price }), {}));
  }, [user?.uid, user?.email]);

  useEffect(() => {
    load();
    const unsubscribe = navigation.addListener?.('focus', load);
    return unsubscribe;
  }, [load, navigation]);

  const isPremium = SubscriptionService.isPremium(subscription);
  const freeUse = {
    ai: SubscriptionService.getMonthlyUse(subscription, 'ai_message'),
    documents: SubscriptionService.getMonthlyUse(subscription, 'attachment_analysis'),
    doctors: SubscriptionService.getMonthlyUse(subscription, 'doctor_handoff'),
  };

  const copy = {
    eyebrow: isTr ? 'eHosp+ hesabı' : 'eHosp+',
    title: isTr ? 'eHosp’un tam sürümünü aç' : 'Débloquer l’application complète',
    subtitle: isTr
      ? 'Base sürüm acil ve temel kullanımı korur. eHosp+ uzun takip, aile, belgeler, HealthOS ve doktor hazırlığını açar.'
      : 'La version Base garde l’essentiel. eHosp+ débloque le suivi long, la famille, les documents, HealthOS et la préparation médecin.',
    active: isTr ? 'eHosp+ aktif' : 'eHosp+ actif',
    freeTitle: isTr ? 'Base: sınırlı' : 'Base: volontairement limitée',
    freeText: isTr
      ? 'Temel sorular çalışır, ama uzun takip, çoklu belgeler ve HealthOS tam sürüm için Plus gerekir.'
      : 'Les questions essentielles fonctionnent, mais le suivi long, les documents répétés et HealthOS complet demandent Plus.',
    plusTitle: isTr ? 'Plus ile açılanlar' : 'Ce que Plus débloque',
    monthly: isTr ? 'Aylık' : 'Mensuel',
    subscribe: isTr ? 'eHosp+ aç' : 'Activer eHosp+',
    restore: isTr ? 'Satın alımları geri yükle' : 'Restaurer mes achats',
    appStoreOnly: isTr ? 'iPhone’da App Store üzerinden güvenli ödeme.' : 'Paiement sécurisé par l’App Store sur iPhone.',
  };

  const benefits = useMemo(() => (
    isTr
      ? [
          'Dr IA için daha rahat konuşma ve uzun bağlam',
          'HealthOS Agent, Health Twin ve aile profilleri',
          'Tıbbi belge analizi için daha yüksek kullanım',
          'RAG/MCP kaynakları ve doktor özetleri daha görünür',
          'Aylık süreklilik rozetleri',
        ]
      : [
          'Chat Dr IA plus confortable avec contexte long',
          'HealthOS Agent, Health Twin et profils familiaux',
          'Plus d’analyses de documents médicaux',
          'Sources RAG/MCP et synthèses médecin plus visibles',
          'Badges mensuels de continuité',
        ]
  ), [isTr]);

  const buy = async (planId: PaidPlan) => {
    setLoadingPlan(planId);
    try {
      const next = await AppStoreSubscriptionService.purchase(planId);
      setSubscription(next);
      Alert.alert('eHosp+', isTr ? 'Abonelik aktif.' : 'Abonnement activé.');
    } catch (error: any) {
      Alert.alert('eHosp+', error.message || (isTr ? 'Satın alma başarısız.' : 'Achat impossible pour le moment.'));
    } finally {
      setLoadingPlan(null);
    }
  };

  const restore = async () => {
    setLoadingPlan('restore');
    try {
      const restored = await AppStoreSubscriptionService.restore();
      if (restored) {
        setSubscription(restored);
        Alert.alert('eHosp+', isTr ? 'Abonelik geri yüklendi.' : 'Abonnement restauré.');
      } else {
        Alert.alert('eHosp+', isTr ? 'Aktif abonelik bulunamadı.' : 'Aucun abonnement actif trouvé.');
      }
    } catch (error: any) {
      Alert.alert('eHosp+', error.message || (isTr ? 'Geri yükleme başarısız.' : 'Restauration impossible.'));
    } finally {
      setLoadingPlan(null);
    }
  };

  const planButton = (planId: PaidPlan, title: string, highlight?: boolean) => {
    const plan = SubscriptionService.planFor(planId);
    const price = plan.storeProductId ? storePrices[plan.storeProductId] : '';
    return (
      <TouchableOpacity
        onPress={() => buy(planId)}
        disabled={Boolean(loadingPlan) || isPremium}
        className={`rounded-[30px] p-5 mb-3 ${highlight ? 'bg-white' : 'bg-white/5 border border-white/10'}`}
      >
        <View className="flex-row items-start justify-between">
          <View className="flex-1 mr-4">
            <Text className={`${highlight ? 'text-slate-500' : 'text-slate-400'} text-xs font-black uppercase`}>{title}</Text>
            <Text className={`${highlight ? 'text-slate-950' : 'text-white'} text-3xl font-black mt-1`}>
              {price || plan.priceLabel}
            </Text>
            <Text className={`${highlight ? 'text-slate-600' : 'text-slate-500'} text-xs mt-1`}>{plan.cadence} · {plan.commitment}</Text>
          </View>
          <View className={`${highlight ? 'bg-slate-950' : 'bg-white'} w-12 h-12 rounded-2xl items-center justify-center`}>
            {loadingPlan === planId ? (
              <ActivityIndicator color={highlight ? '#FFFFFF' : '#020617'} />
            ) : (
              <Ionicons name="diamond" size={21} color={highlight ? '#FFFFFF' : '#020617'} />
            )}
          </View>
        </View>
        <Text className={`${highlight ? 'text-slate-950' : 'text-white'} font-black mt-4`}>
          {isPremium ? copy.active : copy.subscribe}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingTop: 24, paddingBottom: 120 }}>
        <TouchableOpacity onPress={() => navigation.goBack()} className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 items-center justify-center mb-5">
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <View className="rounded-[38px] bg-white p-6 mb-5">
          <Text className="text-slate-500 text-xs font-black uppercase">{copy.eyebrow}</Text>
          <Text className="text-slate-950 text-4xl font-black mt-2">{copy.title}</Text>
          <Text className="text-slate-600 text-sm leading-5 mt-3">{copy.subtitle}</Text>
          <View className="rounded-3xl bg-slate-950 p-4 mt-5">
            <Text className="text-white font-black">{isPremium ? copy.active : copy.freeTitle}</Text>
            <Text className="text-slate-400 text-xs leading-4 mt-1">{isPremium ? copy.appStoreOnly : copy.freeText}</Text>
          </View>
        </View>

        {!isPremium && (
          <View className="rounded-[30px] bg-white/5 border border-white/10 p-4 mb-5">
            <Text className="text-white font-black text-lg mb-3">{copy.freeTitle}</Text>
            <View className="flex-row" style={{ gap: 10 }}>
              <View className="flex-1 rounded-2xl bg-black/25 p-3">
                <Text className="text-white text-2xl font-black">{freeUse.ai}/{SubscriptionService.freeLimits.aiQuestionsPerMonth}</Text>
                <Text className="text-slate-500 text-[10px] font-black uppercase mt-1">Dr IA</Text>
              </View>
              <View className="flex-1 rounded-2xl bg-black/25 p-3">
                <Text className="text-white text-2xl font-black">{freeUse.documents}/{SubscriptionService.freeLimits.attachmentAnalysesPerMonth}</Text>
                <Text className="text-slate-500 text-[10px] font-black uppercase mt-1">Docs</Text>
              </View>
              <View className="flex-1 rounded-2xl bg-black/25 p-3">
                <Text className="text-white text-2xl font-black">{freeUse.doctors}/{SubscriptionService.freeLimits.doctorHandoffsPerMonth}</Text>
                <Text className="text-slate-500 text-[10px] font-black uppercase mt-1">Médecin</Text>
              </View>
            </View>
          </View>
        )}

        <View className="rounded-[30px] bg-white/5 border border-white/10 p-4 mb-5">
          <Text className="text-white font-black text-lg mb-3">{copy.plusTitle}</Text>
          {benefits.map(item => (
            <View key={item} className="flex-row items-start mb-3">
              <View className="w-7 h-7 rounded-xl bg-white items-center justify-center mr-3">
                <Ionicons name="checkmark" size={16} color="#020617" />
              </View>
              <Text className="text-slate-200 text-sm leading-5 flex-1">{item}</Text>
            </View>
          ))}
        </View>

        {planButton('monthly', copy.monthly, true)}

        <View className="rounded-3xl bg-white/5 border border-white/10 p-4 mb-3">
          <Text className="text-white text-xs font-black mb-2">
            {isTr ? 'Abonelik bilgileri' : 'Informations abonnement'}
          </Text>
          <Text className="text-slate-400 text-xs leading-5">
            {isTr
              ? 'eHosp+ aylık, otomatik yenilenen ve taahhütsüz bir aboneliktir. Ücret App Store hesabınızdan alınır ve App Store ayarlarından iptal edilebilir.'
              : 'eHosp+ Mensuel est un abonnement auto-renouvelable, sans engagement, facturé via votre compte App Store. Vous pouvez l’annuler depuis les réglages App Store.'}
          </Text>
          <View className="flex-row mt-3" style={{ gap: 10 }}>
            <TouchableOpacity onPress={() => Linking.openURL(EHOSP_LEGAL_LINKS.privacy)} className="flex-1 bg-white rounded-2xl p-3 items-center">
              <Text className="text-slate-950 text-xs font-black">{isTr ? 'Gizlilik' : 'Confidentialité'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => Linking.openURL(EHOSP_LEGAL_LINKS.terms)} className="flex-1 bg-white rounded-2xl p-3 items-center">
              <Text className="text-slate-950 text-xs font-black">EULA</Text>
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity
          onPress={restore}
          disabled={Boolean(loadingPlan)}
          className="rounded-3xl bg-white/5 border border-white/10 p-4 items-center mt-2"
        >
          <Text className="text-white font-black">{loadingPlan === 'restore' ? '...' : copy.restore}</Text>
          {Platform.OS === 'ios' ? <Text className="text-slate-500 text-xs mt-1">{copy.appStoreOnly}</Text> : null}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
