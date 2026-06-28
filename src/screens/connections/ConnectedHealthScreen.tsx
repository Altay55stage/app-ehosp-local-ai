import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativeHealthDataService } from '../../services/NativeHealthDataService';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { ConnectedHealthRecord, ConnectedHealthStoreService } from '../../services/ConnectedHealthStoreService';
import { LocalHealthContextService } from '../../services/LocalHealthContextService';
import { NotificationService } from '../../services/NotificationService';
import { child, db, get, ref, set } from '../../services/FirebaseService';
import { useEHospTranslation } from '../../i18n/useEHospTranslation';

export default function ConnectedHealthScreen() {
  const { user, activeProfileId } = useSelector((state: RootState) => state.auth);
  const { t } = useEHospTranslation();
  const [record, setRecord] = useState<ConnectedHealthRecord | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [agentEnabled, setAgentEnabled] = useState(false);
  const [localSummary, setLocalSummary] = useState('');
  const statuses = NativeHealthDataService.getSourceStatuses();
  const deviceEcosystems = [
    {
      name: t('connected.appleWatchName'),
      source: 'HealthKit',
      detail: t('connected.appleWatchDetail'),
      icon: 'watch',
    },
    {
      name: t('connected.androidWearablesName'),
      source: 'Health Connect',
      detail: t('connected.androidWearablesDetail'),
      icon: 'fitness',
    },
    {
      name: t('connected.phoneName'),
      source: 'eHosp',
      detail: t('connected.phoneDetail'),
      icon: 'phone-portrait',
    },
  ];

  useEffect(() => {
    const loadStoredSignals = async () => {
      if (!user?.uid || !activeProfileId) return;
      const [storedRecord, agentSnap] = await Promise.all([
        ConnectedHealthStoreService.read(user.uid, activeProfileId),
        get(child(ref(db), `users/${user.uid}/profiles/${activeProfileId}/agentSettings/sentinel`)),
      ]);
      setRecord(storedRecord);
      if (agentSnap.exists()) {
        setAgentEnabled(Boolean(agentSnap.val()?.enabled));
        setLocalSummary(agentSnap.val()?.localContextSummary || '');
      }
    };
    loadStoredSignals();
  }, [user?.uid, activeProfileId]);

  useEffect(() => {
    if (agentEnabled && user?.uid && activeProfileId) {
      synchronize(true);
    }
  }, [agentEnabled, user?.uid, activeProfileId]);

  useEffect(() => {
    if (!agentEnabled || !user?.uid || !activeProfileId) return undefined;
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') synchronize(true);
    }, 60 * 1000);
    return () => clearInterval(interval);
  }, [agentEnabled, user?.uid, activeProfileId]);

  const statusLabel = (status: string) => {
    if (status === 'connected') return t('common.connected');
    if (status === 'setup_required') return t('common.authorize');
    return t('common.unavailable');
  };

  const sourceCopy = (source: any) => {
    if (source.id === 'healthkit') return { ...source, name: t('connected.healthkitName'), detail: t('connected.healthkitDetail') };
    if (source.id === 'healthconnect') return { ...source, name: t('connected.healthconnectName'), detail: t('connected.healthconnectDetail') };
    if (source.id === 'ehosp') return { ...source, name: t('connected.ehospName'), detail: t('connected.ehospDetail') };
    return source;
  };

  const effectiveStatus = (sourceId: string, status: string) => {
    if (record?.connected && (
      (sourceId === 'healthkit' && record.provider === 'HealthKit') ||
      (sourceId === 'healthconnect' && record.provider === 'Health Connect')
    )) {
      return 'connected';
    }
    return status;
  };

  const saveAgentState = async (enabled: boolean, extra: Record<string, any> = {}) => {
    if (!user?.uid || !activeProfileId) return;
    await set(ref(db, `users/${user.uid}/profiles/${activeProfileId}/agentSettings/sentinel`), {
      enabled,
      updatedAt: Date.now(),
      ...extra,
    });
  };

  const synchronize = async (silent = false) => {
    if (!user?.uid || !activeProfileId) {
      Alert.alert(t('connected.profileRequiredTitle'), t('connected.profileRequiredBody'));
      return null;
    }
    setSyncing(true);
    try {
      const snapshot = await NativeHealthDataService.requestAndReadLatest();
      const saved = await ConnectedHealthStoreService.save(user.uid, activeProfileId, snapshot);
      setRecord(saved);
      if (!snapshot.connected && !silent) {
        Alert.alert(
          t('connected.permissionTitle'),
          snapshot.error || t('connected.permissionBody')
        );
      }
      return saved;
    } catch {
      if (!silent) Alert.alert(t('connected.permissionTitle'), t('connected.readError'));
      return null;
    } finally {
      setSyncing(false);
    }
  };

  const activateAgent = async () => {
    if (!user?.uid || !activeProfileId) {
      Alert.alert(t('connected.profileRequiredTitle'), t('connected.profileRequiredBody'));
      return;
    }

    setSyncing(true);
    try {
      const [healthRecord, localContext, notificationsAllowed] = await Promise.all([
        synchronize(true),
        LocalHealthContextService.read(),
        NotificationService.requestPermissions(),
      ]);

      const localContextSummary = localContext.available ? localContext.summary : '';
      setLocalSummary(localContextSummary);
      setAgentEnabled(true);
      await saveAgentState(true, {
        healthProvider: healthRecord?.provider || 'none',
        healthConnected: Boolean(healthRecord?.connected),
        localContextSummary,
        notificationsAllowed,
        automation: 'healthkit_healthconnect_location_context',
      });
      Alert.alert(
        t('connected.activatedTitle'),
        t('connected.activatedBody')
      );
    } finally {
      setSyncing(false);
    }
  };

  const disableAgent = async () => {
    setAgentEnabled(false);
    await saveAgentState(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24, paddingBottom: 120 }}>
        <View className="rounded-[34px] bg-white p-5 mb-5">
          <Text className="text-slate-500 text-xs font-black uppercase">{t('connected.eyebrow')}</Text>
          <Text className="text-slate-950 text-3xl font-black mt-1">{t('connected.title')}</Text>
          <Text className="text-slate-600 text-sm leading-5 mt-2">
            {t('connected.subtitle')}
          </Text>
        </View>

        <View className="rounded-[30px] bg-white/5 border border-white/10 p-4 mb-5">
          <View className="flex-row items-start">
            <View className="w-12 h-12 rounded-2xl bg-white/10 items-center justify-center mr-4">
                <Ionicons name={record?.connected ? 'checkmark-circle' : 'time'} size={24} color="#FFFFFF" />
              </View>
              <View className="flex-1">
                <Text className="text-white font-black text-lg">
                {agentEnabled ? t('connected.agentOn') : t('connected.agentOff')}
              </Text>
              <Text className="text-slate-400 text-sm leading-5 mt-1">
                {agentEnabled
                  ? t('connected.agentOnDetail')
                  : t('connected.agentOffDetail')}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={agentEnabled ? disableAgent : activateAgent}
            disabled={syncing}
            className={`${agentEnabled ? 'bg-white/10 border border-white/15' : 'bg-white'} rounded-2xl px-4 py-4 mt-4 flex-row items-center justify-center`}
          >
            {syncing ? (
              <ActivityIndicator color={agentEnabled ? '#FFFFFF' : '#0B0B0D'} />
            ) : (
              <Ionicons name={agentEnabled ? 'power' : 'pulse'} size={19} color={agentEnabled ? '#FFFFFF' : '#0B0B0D'} />
            )}
            <Text className={`${agentEnabled ? 'text-white' : 'text-slate-950'} font-black ml-2`}>
              {syncing ? t('common.configuration') : agentEnabled ? t('connected.disable') : t('connected.activate')}
            </Text>
          </TouchableOpacity>
          {agentEnabled && (
            <TouchableOpacity
              onPress={() => synchronize(false)}
              disabled={syncing}
              className="bg-white/10 border border-white/15 rounded-2xl px-4 py-3 mt-3 flex-row items-center justify-center"
            >
              <Ionicons name="sync" size={17} color="#FFFFFF" />
              <Text className="text-white font-black ml-2">{t('connected.syncNow')}</Text>
            </TouchableOpacity>
          )}
        </View>

        <View className="rounded-[30px] bg-white/5 border border-white/10 p-4 mb-5">
          <Text className="text-white font-black text-lg">{t('connected.feedsTitle')}</Text>
          <Text className="text-slate-500 text-xs leading-4 mt-1">
            {t('connected.feedsBody')}
          </Text>
          {[
            { label: t('connected.nativeData'), value: record?.connected ? record.provider : t('common.authorize') },
            { label: t('connected.localContext'), value: localSummary ? t('connected.authorized') : t('connected.notAuthorized') },
            { label: t('connected.automaticListening'), value: agentEnabled ? t('connected.activeByProfile') : t('connected.disabled') },
          ].map(item => (
            <View key={item.label} className="flex-row justify-between border-t border-white/10 py-3 mt-2">
              <Text className="text-slate-400 text-xs font-bold">{item.label}</Text>
              <Text className="text-white text-xs font-black">{item.value}</Text>
            </View>
          ))}
        </View>

        <Text className="text-white font-black text-lg mb-3">{t('connected.availableSources')}</Text>
        {statuses.map(source => {
          const copy = sourceCopy(source);
          return (
          <View key={copy.id} className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-3">
            <View className="flex-row justify-between items-start">
              <View className="flex-1 mr-3">
                <Text className="text-white font-black">{copy.name}</Text>
                <Text className="text-slate-500 text-xs leading-4 mt-1">{copy.detail}</Text>
              </View>
              <Text className={`text-[10px] font-black uppercase ${effectiveStatus(copy.id, copy.status) === 'connected' ? 'text-white' : 'text-slate-500'}`}>
                {statusLabel(effectiveStatus(copy.id, copy.status))}
              </Text>
            </View>
          </View>
        )})}

        <Text className="text-white font-black text-lg mt-3 mb-3">{t('connected.ecosystems')}</Text>
        {deviceEcosystems.map(device => (
          <View key={device.name} className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-3">
            <View className="flex-row items-start">
              <View className="w-12 h-12 rounded-2xl bg-white/10 items-center justify-center mr-4">
                <Ionicons name={device.icon as any} size={23} color="#FFFFFF" />
              </View>
              <View className="flex-1">
                <Text className="text-white font-black">{device.name}</Text>
                <Text className="text-slate-500 text-xs mt-1">{device.source}</Text>
                <Text className="text-slate-400 text-xs leading-4 mt-2">{device.detail}</Text>
                <Text className="text-slate-600 text-[10px] leading-4 mt-2">
                  {t('connected.bluetoothReality')}
                </Text>
              </View>
            </View>
          </View>
        ))}

        <Text className="text-white font-black text-lg mt-3 mb-3">{t('connected.signalsRead')}</Text>
        {localSummary ? (
          <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-3">
            <Text className="text-white font-black">{t('connected.localContextAuthorized')}</Text>
            <Text className="text-slate-400 text-xs leading-4 mt-2">{localSummary}</Text>
          </View>
        ) : null}
        {!(record?.metrics?.length) ? (
          <View className="rounded-[28px] bg-white/5 border border-white/10 p-4">
            <Text className="text-slate-400 text-sm leading-5">
              {t('connected.noSignals')}
            </Text>
          </View>
        ) : record.metrics.map(metric => (
          <View key={metric.id} className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-3">
            <Text className="text-white font-black">{metric.label}</Text>
            <Text className="text-white text-2xl font-black mt-2">{metric.value}</Text>
            <Text className="text-slate-500 text-xs mt-1">{metric.source}{metric.measuredAt ? ` - ${metric.measuredAt}` : ''}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
