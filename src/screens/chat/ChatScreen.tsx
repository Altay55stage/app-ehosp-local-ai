import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView, Platform, Alert, ScrollView, Modal, Linking, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store/store';
import { addMessage, setLoading, setUrgencyScore, clearMessages, setSessions, setActiveSessionId, addSession } from '../../store/slices/chatSlice';
import { AgentOrchestrator } from '../../ai/AgentOrchestrator';
import MessageBubble from '../../components/chat/MessageBubble';
import UrgencyScore from '../../components/chat/UrgencyScore';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Speech from 'expo-speech';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { db, ref, get, set, child } from '../../services/FirebaseService';
import { getAgentDisplayName, SPECIALIST_AGENT_KEYS } from '../../ai/MedicalAgents';
import { MedicalAttachment, MedicalAttachmentService } from '../../services/MedicalAttachmentService';
import { MistralOcrService } from '../../services/MistralOcrService';
import { MistralAudioService } from '../../services/MistralAudioService';
import { AccountSubscription, SubscriptionService } from '../../services/SubscriptionService';
import { AccountPreferencesService, EHospLanguage } from '../../services/AccountPreferencesService';
import { useEHospTranslation } from '../../i18n/useEHospTranslation';
import { AIConsentService } from '../../services/AIConsentService';

const specialists = SPECIALIST_AGENT_KEYS;

function ThinkingIndicator({ t }: { t: (key: any) => string }) {
  const pulse = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.35, duration: 650, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  return (
    <View className="px-4 py-3">
      <View className="rounded-[28px] bg-white/5 border border-white/10 p-4">
        <View className="flex-row items-center mb-3">
          <Animated.View style={{ opacity: pulse }} className="w-8 h-8 rounded-full bg-white items-center justify-center mr-3">
            <Text className="text-slate-950 text-xs font-black">IA</Text>
          </Animated.View>
          <View>
            <Text className="text-white font-black">{t('chat.thinking')}</Text>
            <Text className="text-slate-500 text-xs">{t('chat.preparing')}</Text>
          </View>
        </View>
        {[t('chat.stepUnderstanding'), t('chat.stepPatientContext'), t('chat.stepSourcesTools')].map((step, index) => (
          <View key={step} className="flex-row items-center mb-2">
            <Animated.View style={{ opacity: pulse }} className="w-2 h-2 rounded-full bg-white mr-3" />
            <Text className="text-slate-300 text-xs">{step}</Text>
            <Text className="text-slate-600 text-xs ml-auto">{index === 2 ? 'RAG / MCP' : 'OK'}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function removeUndefinedDeep(value: any): any {
  if (Array.isArray(value)) {
    return value
      .map(item => removeUndefinedDeep(item))
      .filter(item => item !== undefined);
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).reduce((acc: any, [key, entry]) => {
      if (entry === undefined) return acc;
      acc[key] = removeUndefinedDeep(entry);
      return acc;
    }, {});
  }
  return value;
}

function isPotentialEmergencyText(text: string) {
  const normalized = text.toLowerCase();
  return [
    'urgence', 'urgent', '15', '112', 'douleur thoracique', 'poitrine', 'respire', 'respiration',
    'avc', 'paralysie', 'malaise', 'perte de connaissance', 'suicide', 'sang', 'allergie',
    'acil', 'göğüs', 'nefes', 'felç', 'bayıl', 'intihar', 'kan', 'alerji',
  ].some(keyword => normalized.includes(keyword));
}

function buildBaseLimitMessage(language: string) {
  if (language === 'tr') {
    return [
      'Base sınırına ulaştınız.',
      '',
      'Bu konuşmayı tam tıbbi asistan gibi devam ettirmek için eHosp+ gerekir: uzun takip, aile profilleri, belge paketleri, ses, HealthOS ve doktor özeti.',
      '',
      'Acil bir belirti varsa yazabilirsiniz: göğüs ağrısı, nefes darlığı, felç belirtisi, bayılma, ağır alerji veya kendine zarar düşüncesi. Bu durumda eHosp sadece güvenlik yönlendirmesini verir.',
    ].join('\n');
  }
  return [
    'Vous avez atteint la limite de la version Base.',
    '',
    'Pour continuer comme un vrai assistant médical complet, eHosp+ débloque le suivi long, les profils famille, les lots de documents, la voix, HealthOS et la synthèse médecin.',
    '',
    'Si vous décrivez un signe d’urgence, vous pouvez continuer: douleur thoracique, gêne respiratoire, signe d’AVC, malaise, allergie grave, saignement important ou danger immédiat. Dans ce cas, eHosp répond uniquement en mode sécurité.',
  ].join('\n');
}

export default function ChatScreen({ navigation, route }: any) {
  const { t, language } = useEHospTranslation();
  const [inputText, setInputText] = useState('');
  const [activeAgentOverride, setActiveAgentOverride] = useState<string | undefined>();
  const [isHistoryModalVisible, setIsHistoryModalVisible] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);
  const [voiceHintShown, setVoiceHintShown] = useState(false);
  const [stagedAttachments, setStagedAttachments] = useState<MedicalAttachment[]>([]);
  const [documentPassword, setDocumentPassword] = useState('');
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [subscription, setSubscription] = useState<AccountSubscription | null>(null);
  const [chatLanguage, setChatLanguage] = useState<EHospLanguage>(AccountPreferencesService.languageFor('fr'));
  const [freeLimitHintShown, setFreeLimitHintShown] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const lastPrefillRef = useRef('');
  
  const { messages, loading, currentUrgencyScore, sessions, activeSessionId } = useSelector((state: RootState) => state.chat);
  const { user, activeProfileId } = useSelector((state: RootState) => state.auth);
  const profile = useSelector((state: RootState) => state.health.profile);
  const dispatch = useDispatch();
  const premium = SubscriptionService.isPremium(subscription);
  const aiUseCount = SubscriptionService.getMonthlyUse(subscription, 'ai_message');
  const attachmentUseCount = SubscriptionService.getMonthlyUse(subscription, 'attachment_analysis');
  const freeMessagesRemaining = Math.max(0, SubscriptionService.freeLimits.aiQuestionsPerMonth - aiUseCount);
  const freeAttachmentsRemaining = Math.max(0, SubscriptionService.freeLimits.attachmentAnalysesPerMonth - attachmentUseCount);

  const isProfileIncomplete = !profile.name || !(profile.birthDate || profile.age) || !profile.gender || !profile.birthCountry || !profile.currentCountry;
  const quickTopics = [
    {
      label: t('chat.topicPain'),
      text: language === 'tr'
        ? 'Ağrım var. Acil doktora görünmem gerekip gerekmediğini anlamama yardım et.'
        : 'J’ai mal. Aide-moi à comprendre si je dois consulter rapidement.',
    },
    {
      label: t('chat.topicDental'),
      text: language === 'tr'
        ? 'Diş veya diş eti sorunum var. Neyi takip etmem ve ne zaman diş hekimine gitmem gerektiğini anlat.'
        : 'J’ai un problème de dent ou de gencive. Aide-moi à savoir quoi surveiller et quand consulter un dentiste.',
    },
    {
      label: t('chat.topicMedication'),
      text: language === 'tr'
        ? 'Bir ilaç, alerji veya tedavim hakkında sorum var.'
        : 'J’ai une question sur un médicament, mes allergies ou mes traitements.',
    },
    {
      label: t('chat.topicAppointment'),
      text: language === 'tr'
        ? 'Doktor randevusunda ne söylemem gerektiğini hazırlamama yardım et.'
        : 'Aide-moi à préparer ce que je dois dire au médecin pendant mon rendez-vous.',
    },
  ];
  const emptyConversationActions = [
    {
      title: language === 'tr' ? 'Dosya analiz et' : 'Analyser un dossier',
      detail: language === 'tr' ? 'MR, tarama, röntgen, reçete veya kan tahlili.' : 'IRM, scanner, radio, ordonnance ou prise de sang.',
      icon: 'albums',
    },
    {
      title: language === 'tr' ? 'Doktora hazırla' : 'Préparer le médecin',
      detail: language === 'tr' ? 'Hasta bağlamı ve kaynaklarla net özet.' : 'Résumé clair avec contexte patient et sources.',
      icon: 'document-text',
    },
    {
      title: language === 'tr' ? 'Doğal konuş' : 'Parler naturellement',
      detail: language === 'tr' ? 'Dikte, sesli okuma ve basit yanıt.' : 'Dictée clavier, lecture vocale et réponse simple.',
      icon: 'mic',
    },
  ];

  interface LocalMessage {
    id: string;
    text: string;
    isUser: boolean;
    timestamp: number;
    imageBase64?: string;
    imageUrl?: string;
    attachments?: MedicalAttachment[];
    documentPassword?: string;
  }

  useEffect(() => {
    dispatch(setActiveSessionId(null));
    dispatch(clearMessages());
    setActiveAgentOverride(undefined);
    loadSessions();
    if (user?.uid) {
      SubscriptionService.readForAccount(user.uid, user.email).then(setSubscription).catch(() => setSubscription(null));
      AccountPreferencesService.resolveLanguage(user.uid, activeProfileId).then(setChatLanguage).catch(() => setChatLanguage(AccountPreferencesService.languageFor('fr')));
    }
  }, [user?.uid, user?.email, activeProfileId]);

  useEffect(() => {
    const prefill = route?.params?.prefill;
    const agent = route?.params?.agent;
    if (agent) setActiveAgentOverride(agent);
    if (prefill && prefill !== lastPrefillRef.current) {
      lastPrefillRef.current = prefill;
      setInputText(prefill);
      setTimeout(() => inputRef.current?.focus(), 250);
    }
  }, [route?.params?.prefill, route?.params?.agent]);

  useEffect(() => {
    if (activeSessionId) {
      loadChatHistory(activeSessionId);
    } else {
      dispatch(clearMessages());
    }
  }, [activeSessionId]);

  const loadSessions = async () => {
    if (!user || !activeProfileId) return;
    try {
      const dbRef = ref(db);
      const snapshot = await get(child(dbRef, `users/${user.uid}/profiles/${activeProfileId}/sessions`));
      if (snapshot.exists()) {
        const data = snapshot.val();
        const loadedSessions = Object.values(data).map((s: any) => s.metadata).filter(Boolean);
        loadedSessions.sort((a: any, b: any) => b.timestamp - a.timestamp); // Descending (newest first)
        dispatch(setSessions(loadedSessions as any));
        
        startNewSession();
      } else {
        dispatch(setSessions([]));
        startNewSession();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const startNewSession = () => {
    const newSessionId = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    dispatch(setActiveSessionId(newSessionId));
    dispatch(clearMessages());
    setActiveAgentOverride(undefined);
    setStagedAttachments([]);
    setDocumentPassword('');
    setIsHistoryModalVisible(false);
  };

  const loadChatHistory = async (sessionId: string) => {
    if (!user || !activeProfileId) return;
    try {
      dispatch(clearMessages());
      const dbRef = ref(db);
      const snapshot = await get(child(dbRef, `users/${user.uid}/profiles/${activeProfileId}/sessions/${sessionId}/messages`));
      if (snapshot.exists()) {
        const data = snapshot.val();
        const loadedMessages = Object.values(data).sort((a: any, b: any) => a.timestamp - b.timestamp);
        loadedMessages.forEach((msg: any) => {
          dispatch(addMessage({ ...msg, isStreaming: false }));
        });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const saveMessageToFirebase = async (msg: any, titleHint?: string) => {
    if (!user || !activeProfileId || !activeSessionId) return;
    try {
      // Create session metadata if it's the first message
      if (messages.length === 0 && msg.isUser) {
        const metadata = {
          id: activeSessionId,
          title: titleHint || msg.text.substring(0, 30) + '...',
          timestamp: Date.now()
        };
        await set(ref(db, `users/${user.uid}/profiles/${activeProfileId}/sessions/${activeSessionId}/metadata`), metadata);
        dispatch(addSession(metadata));
      }

      const dbMsg = removeUndefinedDeep({
        ...msg,
        documentPassword: undefined,
        isStreaming: false,
        role: msg.isUser ? 'user' : 'assistant',
        content: msg.text,
        timestamp: msg.timestamp || Date.now()
      });
      await set(ref(db, `users/${user.uid}/profiles/${activeProfileId}/sessions/${activeSessionId}/messages/${msg.id}`), dbMsg);
    } catch (e) {
      console.error("Erreur sauvegarde message", e);
    }
  };

  const sendMessage = async () => {
    if ((!inputText.trim() && stagedAttachments.length === 0) || isProfileIncomplete || !activeSessionId) return;
    if (!user || !activeProfileId) {
      Alert.alert("Session invalide", "Reconnectez-vous et re-selectionnez un profil.");
      return;
    }
    const currentSubscription = subscription || await SubscriptionService.readForAccount(user.uid, user.email);
    setSubscription(currentSubscription);
    const isPremium = SubscriptionService.isPremium(currentSubscription);
    const currentMonthUse = SubscriptionService.getMonthlyUse(currentSubscription, 'ai_message');
    const visibleText = inputText.trim() || (
      stagedAttachments.length
        ? `Analyse ces ${stagedAttachments.length} pièce(s) jointe(s) médicales.`
        : ''
    );
    const emergencyByText = isPotentialEmergencyText(visibleText);

    if (!isPremium && stagedAttachments.length > 0 && SubscriptionService.getMonthlyUse(currentSubscription, 'attachment_analysis') >= SubscriptionService.freeLimits.attachmentAnalysesPerMonth && !emergencyByText) {
      Alert.alert(
        t('chat.freeAttachmentLimitTitle'),
        t('chat.freeAttachmentLimitBody'),
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('chat.upgrade'), onPress: () => navigation.getParent?.()?.navigate('Agent', { screen: 'HealthOSAgent' }) },
        ]
      );
      return;
    }

    if (!isPremium && currentMonthUse >= SubscriptionService.freeLimits.aiQuestionsPerMonth && !emergencyByText) {
      setFreeLimitHintShown(true);
      const userMsg = {
        id: Date.now().toString(),
        text: visibleText,
        isUser: true,
        timestamp: Date.now(),
      };
      const aiMsg = {
        id: (Date.now() + 1).toString(),
        text: buildBaseLimitMessage(language),
        isUser: false,
        timestamp: Date.now() + 1,
        agent: 'eHosp Base',
        isStreaming: true,
      };
      dispatch(addMessage(userMsg));
      dispatch(addMessage(aiMsg));
      saveMessageToFirebase(userMsg, visibleText);
      saveMessageToFirebase(aiMsg);
      setInputText('');
      return;
    }

    if (!isPremium && !freeLimitHintShown && currentMonthUse >= Math.max(0, SubscriptionService.freeLimits.aiQuestionsPerMonth - 1)) {
      setFreeLimitHintShown(true);
      Alert.alert(t('chat.baseLimitReached'), t('chat.baseLimitBody'), [
        { text: t('chat.continueEssential') },
        { text: t('chat.upgrade'), onPress: () => navigation.getParent?.()?.navigate('Agent', { screen: 'HealthOSAgent' }) },
      ]);
    }

    if (!(await requestAIConsent())) return;

    SubscriptionService.recordUse(user.uid, 'ai_message').catch(() => undefined);
    if (stagedAttachments.length > 0) {
      SubscriptionService.recordUse(user.uid, 'attachment_analysis').catch(() => undefined);
    }

    dispatch(setLoading(true));
    const attachmentsForAI = await prepareAttachmentsForAI(stagedAttachments, documentPassword.trim());
    const attachmentPrompt = MedicalAttachmentService.buildPrompt(attachmentsForAI, documentPassword.trim() || undefined);
    const isAttachmentOnly = stagedAttachments.length > 0 && !inputText.trim();
    const baseModePrompt = !isPremium
      ? [
        'Mode Base eHosp strict.',
        'Réponds court, utile, sans confort premium: maximum 8 lignes sauf urgence.',
        'Toujours donner les signes d’urgence et l’action essentielle.',
        'Ne fais pas de synthèse longue, pas de continuité familiale avancée, pas de dossier médecin complet, pas de suivi HealthOS détaillé, pas de comparaison longue de documents.',
        'Si la demande mérite une analyse longue, dis naturellement que eHosp+ débloque le chat complet du compte, HealthOS, famille, documents avancés, voix et synthèse médecin.',
        'Ne bloque jamais une urgence.',
      ].join(' ')
      : 'Compte eHosp+: utilise toute la continuité disponible du compte et du profil.';
    const languagePrompt = `[LANGUE UTILISATEUR]\n${chatLanguage.promptInstruction}\nCode langue: ${chatLanguage.code}.`;
    const textForAI = [visibleText, attachmentPrompt, baseModePrompt, languagePrompt].filter(Boolean).join('\n\n');
    const firstImage = attachmentsForAI.find(item => item.kind === 'image' && item.base64);
    const userMsg = {
      id: Date.now().toString(),
      text: visibleText,
      isUser: true,
      timestamp: Date.now(),
      imageBase64: firstImage?.base64,
      imageUrl: firstImage?.uri,
      attachments: attachmentsForAI,
      documentPassword: documentPassword.trim() || undefined,
    };
    const forcedAgentForMessage = isAttachmentOnly ? undefined : activeAgentOverride;
    if (isAttachmentOnly) {
      setActiveAgentOverride(undefined);
    }

    dispatch(addMessage(userMsg));
    saveMessageToFirebase(userMsg, visibleText);
    setInputText('');
    setStagedAttachments([]);
    setDocumentPassword('');

    try {
      const history = messages.slice(-10).map(m => ({
        role: m.isUser ? 'user' : 'assistant',
        content: m.text
      }));

      const response = await AgentOrchestrator.processMessage(
        { ...userMsg, text: textForAI }, 
        history, 
        profile, 
        forcedAgentForMessage,
        user.uid,
        activeProfileId
      );

      dispatch(setUrgencyScore(response.urgencyScore));
      
      const aiMsg = {
        id: (Date.now() + 1).toString(),
        text: response.text,
        isUser: false,
        timestamp: Date.now(),
        agent: response.agent,
        urgencyScore: response.urgencyScore,
        xaiExplanation: response.xaiExplanation,
        sources: response.sources,
        isStreaming: true, // Active l'animation lettre par lettre
      };
      dispatch(addMessage(aiMsg));
      saveMessageToFirebase(aiMsg);

      // Alerte urgence critique
      if (response.urgencyScore >= 8) {
        const country = profile.currentCountry || 'France';
        const emergencyNumbers: Record<string, string> = {
          'France': '15', 'Belgique': '112', 'Suisse': '144',
          'Canada': '911', '\u00c9tats-Unis': '911', 'Royaume-Uni': '999',
        };
        const num = emergencyNumbers[country] || '112';
        Alert.alert(
          '🚨 Urgence Détectée',
          `Score d'urgence élevé (${response.urgencyScore}/10). Voulez-vous appeler le ${num} ?`,
          [
            { text: 'Non, continuer', style: 'cancel' },
            { text: `📞 Appeler le ${num}`, style: 'destructive', onPress: () => Linking.openURL(`tel:${num}`) },
          ]
        );
      }

      if (response.recommendedSpecialist && specialists.includes(response.recommendedSpecialist)) {
        setActiveAgentOverride(response.recommendedSpecialist);
        
        const systemMsg = {
          id: (Date.now() + 2).toString(),
          text: `Dr Lina transmet automatiquement ce dossier à ${getAgentDisplayName(response.recommendedSpecialist)} pour continuer l’analyse dans le même fil.`,
          isUser: false,
          timestamp: Date.now() + 1,
          agent: "Coordination eHosp",
          urgencyScore: response.urgencyScore
        };
        dispatch(addMessage(systemMsg));
        saveMessageToFirebase(systemMsg);

        const specialistResponse = await AgentOrchestrator.processMessage(
          {
            ...userMsg,
            text: [
              textForAI,
              `\n[TRANSFERT AUTOMATIQUE]\nTu es maintenant ${getAgentDisplayName(response.recommendedSpecialist)}. Continue l'analyse du même dossier sans demander au patient de confirmer par "oui". Reprends les éléments déjà vus, précise les limites, et donne la prochaine action utile.`,
            ].join('\n'),
          },
          [
            ...history,
            { role: 'user', content: visibleText },
            { role: 'assistant', content: response.text },
            { role: 'assistant', content: systemMsg.text },
          ],
          profile,
          response.recommendedSpecialist,
          user.uid,
          activeProfileId
        );

        const specialistMsg = {
          id: (Date.now() + 3).toString(),
          text: specialistResponse.text,
          isUser: false,
          timestamp: Date.now() + 2,
          agent: specialistResponse.agent,
          urgencyScore: specialistResponse.urgencyScore,
          xaiExplanation: specialistResponse.xaiExplanation,
          sources: specialistResponse.sources,
          isStreaming: true,
        };
        dispatch(addMessage(specialistMsg));
        saveMessageToFirebase(specialistMsg);
      }

      if (voiceMode) {
        Speech.speak(response.text, { language: chatLanguage.speechLocale, rate: 0.95 });
      }

    } catch (error) {
      console.error(error);
    } finally {
      dispatch(setLoading(false));
    }
  };

  const requestAIConsent = async () => {
    if (!user?.uid) return false;
    const hasConsent = await AIConsentService.hasValidConsent(user.uid);
    if (hasConsent) return true;
    const accepted = await new Promise<boolean>((resolve) => {
      Alert.alert(
        language === 'tr' ? 'Harici IA izni' : 'Autorisation IA externe',
        language === 'tr'
          ? 'Dr IA yanıtlamak için mesajınızı, seçtiğiniz tıbbi dosyaları ve gerekli sağlık bağlamını Mistral AI hizmetine gönderir. Bu veriler reklam için kullanılmaz. Kabul ediyor musunuz?'
          : 'Pour répondre, eHosp envoie à Mistral AI votre message, les pièces jointes médicales choisies et le contexte santé utile: profil, traitements, allergies, calibration, famille et signaux connectés autorisés. Ces données servent uniquement à générer l’analyse eHosp, jamais à la publicité. Acceptez-vous cette transmission ?',
        [
          { text: language === 'tr' ? 'Reddet' : 'Refuser', style: 'cancel', onPress: () => resolve(false) },
          { text: language === 'tr' ? 'Kabul ediyorum' : 'J’accepte', onPress: () => resolve(true) },
        ]
      );
    });
    if (!accepted) return false;
    await AIConsentService.accept(user.uid);
    return true;
  };

  const useQuickTopic = (text: string) => {
    setInputText(text);
    if (text.includes('dent') || text.includes('gencive')) {
      setActiveAgentOverride('🦷 Dentaire');
    }
  };

  const startVoiceDictation = async () => {
    if (isProfileIncomplete) return;
    const currentSubscription = subscription || (user?.uid ? await SubscriptionService.readForAccount(user.uid, user.email) : null);
    if (!SubscriptionService.isPremium(currentSubscription)) {
      Alert.alert(t('chat.freeVoiceLimitTitle'), t('chat.freeVoiceLimitBody'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('chat.upgrade'), onPress: () => navigation.getParent?.()?.navigate('Agent', { screen: 'HealthOSAgent' }) },
      ]);
      return;
    }
    try {
      if (recording) {
        setIsTranscribing(true);
        await recording.stopAndUnloadAsync();
        const uri = recording.getURI();
        setRecording(null);
        if (!uri) return;
        if (!(await requestAIConsent())) return;
        const text = await MistralAudioService.transcribe(uri, 'audio/m4a', chatLanguage.transcriptionCode);
        if (!text) {
          Alert.alert('Voix non reconnue', 'Je n’ai pas assez bien compris. Rapprochez le téléphone et réessayez.');
          return;
        }
        setInputText(prev => [prev.trim(), text].filter(Boolean).join(prev.trim() ? ' ' : ''));
        return;
      }

      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Micro non autorisé',
          'Autorisez le micro pour parler naturellement à Dr IA.',
          [
            { text: 'Plus tard', style: 'cancel' },
            { text: 'Réglages', onPress: () => Linking.openSettings() },
          ]
        );
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });
      let result;
      try {
        result = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      } catch {
        result = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.LOW_QUALITY);
      }
      setRecording(result.recording);
      if (!voiceHintShown) {
        setVoiceHintShown(true);
        Alert.alert('Micro eHosp', 'Parlez naturellement. Touchez de nouveau le micro pour arrêter et transcrire.');
      }
    } catch (error: any) {
      const detail = String(error?.message || '');
      Alert.alert(
        'Micro à vérifier',
        detail.includes('permission') || detail.includes('denied')
          ? 'Le micro semble bloqué dans les réglages du téléphone.'
          : 'Fermez les autres apps qui utilisent le micro, puis réessayez. Vous pouvez aussi dicter avec le clavier du téléphone dans la zone de message.',
        [
          { text: 'OK', style: 'cancel' },
          { text: 'Réglages', onPress: () => Linking.openSettings() },
        ]
      );
    } finally {
      setIsTranscribing(false);
    }
  };

  const addAttachments = async () => {
    if (isProfileIncomplete || !activeSessionId) return;
    const currentSubscription = subscription || (user?.uid ? await SubscriptionService.readForAccount(user.uid, user.email) : null);
    if (!SubscriptionService.isPremium(currentSubscription) && SubscriptionService.getMonthlyUse(currentSubscription, 'attachment_analysis') >= SubscriptionService.freeLimits.attachmentAnalysesPerMonth) {
      Alert.alert(t('chat.freeAttachmentLimitTitle'), t('chat.freeAttachmentLimitBody'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('chat.upgrade'), onPress: () => navigation.getParent?.()?.navigate('Agent', { screen: 'HealthOSAgent' }) },
      ]);
      return;
    }

    Alert.alert(
      "Ajouter au dossier",
      "Ajoutez plusieurs éléments dans la même conversation. L’analyse partira en un seul message.",
      [
        {
          text: "Prendre une photo",
          onPress: () => launchImageSource('camera'),
        },
        {
          text: "Galerie multi-images",
          onPress: () => launchImageSource('gallery'),
        },
        {
          text: "Fichier médical",
          onPress: pickDocument,
        },
        { text: "Annuler", style: "cancel" },
      ]
    );
  };

  const appendAttachments = (items: MedicalAttachment[]) => {
    setStagedAttachments(prev => {
      const next = [...prev, ...items];
      const images = next.filter(item => item.kind === 'image').slice(0, MedicalAttachmentService.maxImagesPerBatch);
      const others = next.filter(item => item.kind !== 'image').slice(0, MedicalAttachmentService.maxDocumentsPerBatch);
      return [...images, ...others];
    });
  };

  const removeAttachment = (id: string) => {
    setStagedAttachments(prev => prev.filter(item => item.id !== id));
  };

  const prepareAttachmentsForAI = async (attachments: MedicalAttachment[], password: string) => {
    const prepared: MedicalAttachment[] = [];
    for (const attachment of attachments) {
      if (attachment.kind === 'pdf') {
        const ocr = await MistralOcrService.extractPdf(attachment);
        prepared.push({
          ...attachment,
          pages: ocr.pageCount,
          extractedText: ocr.text,
          extractionStatus: ocr.ok
            ? 'ocr_success'
            : password
              ? 'requires_backend_decrypt'
              : 'ocr_failed',
          extractionError: ocr.ok ? undefined : ocr.error,
        });
      } else {
        prepared.push({
          ...attachment,
          extractionStatus: attachment.kind === 'image' ? 'not_needed' : attachment.extractionStatus,
        });
      }
    }
    return prepared;
  };

  const launchImageSource = async (source: 'camera' | 'gallery') => {
    try {
      let result;
      const options = {
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: source === 'camera',
        allowsMultipleSelection: source === 'gallery',
        selectionLimit: MedicalAttachmentService.maxImagesPerBatch,
        quality: 0.5 as const,
        base64: true,
      };

      if (source === 'camera') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert("Permission refusée", "Autorisez l'accès à la caméra dans les Réglages.");
          return;
        }
        result = await ImagePicker.launchCameraAsync(options);
      } else {
        result = await ImagePicker.launchImageLibraryAsync(options);
      }

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const mapped: MedicalAttachment[] = result.assets.slice(0, MedicalAttachmentService.maxImagesPerBatch).map((asset, index) => ({
          id: `${Date.now()}-${index}`,
          name: asset.fileName || `Image médicale ${index + 1}`,
          uri: asset.uri,
          mimeType: asset.mimeType || 'image/jpeg',
          size: asset.fileSize,
          kind: 'image',
          status: asset.base64 ? 'ready' : 'metadata_only',
          base64: asset.base64 || undefined,
          dataUrl: asset.base64 ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}` : undefined,
        }));
        appendAttachments(mapped);
      }
    } catch (e) {
      Alert.alert("Erreur", "Impossible de charger l'image.");
    }
  };

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        multiple: true,
        copyToCacheDirectory: true,
        type: ['application/pdf', 'text/plain', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/*', 'audio/*'],
      });

      if (result.canceled || !result.assets?.length) return;

      const mapped = await Promise.all(result.assets.slice(0, MedicalAttachmentService.maxDocumentsPerBatch).map(async (asset, index) => {
        const kind = MedicalAttachmentService.classify(asset.name, asset.mimeType || '');
        const isImage = kind === 'image';
        let base64: string | undefined;
        if (isImage && asset.uri) {
          try {
            base64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: 'base64' });
          } catch {}
        }

        return {
          id: `${Date.now()}-doc-${index}`,
          name: asset.name || `Fichier médical ${index + 1}`,
          uri: asset.uri,
          mimeType: asset.mimeType,
          size: asset.size,
          kind,
          status: MedicalAttachmentService.statusFor(kind, Boolean(base64)),
          base64,
          dataUrl: base64 ? `data:${asset.mimeType || 'image/jpeg'};base64,${base64}` : undefined,
        } as MedicalAttachment;
      }));

      appendAttachments(mapped);
    } catch {
      Alert.alert('Fichier', 'Impossible de sélectionner ce fichier.');
    }
  };

  const processImageWithAI = async (userMsg: LocalMessage) => {
    dispatch(setLoading(true));
    try {
      const history = messages.slice(-5).map(m => ({
        role: m.isUser ? 'user' : 'assistant',
        content: m.text
      }));

      // On passe le message en entier (qui contient imageBase64) à l'orchestrateur
      const response = await AgentOrchestrator.processMessage(
        userMsg, 
        history, 
        profile, 
        activeAgentOverride,
        user?.uid,
        activeProfileId ?? undefined
      );

      dispatch(setUrgencyScore(response.urgencyScore));
      
      const aiMsg = {
        id: (Date.now() + 1).toString(),
        text: response.text,
        isUser: false,
        timestamp: Date.now(),
        agent: response.agent,
        urgencyScore: response.urgencyScore,
        xaiExplanation: response.xaiExplanation,
        sources: response.sources,
      };
      dispatch(addMessage(aiMsg));
      saveMessageToFirebase(aiMsg);

      if (response.recommendedSpecialist && specialists.includes(response.recommendedSpecialist)) {
        setActiveAgentOverride(response.recommendedSpecialist);
        const systemMsg = {
          id: (Date.now() + 2).toString(),
          text: `L’image a été orientée vers ${getAgentDisplayName(response.recommendedSpecialist)}.`,
          isUser: false,
          timestamp: Date.now() + 1,
          agent: "Coordination eHosp",
          urgencyScore: response.urgencyScore
        };
        dispatch(addMessage(systemMsg));
        saveMessageToFirebase(systemMsg);
      }

      if (voiceMode) {
        Speech.speak(response.text, { language: chatLanguage.speechLocale, rate: 0.95 });
      }
    } catch (error) {
      console.error(error);
    } finally {
      dispatch(setLoading(false));
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <View className="px-4 pt-4 pb-3 border-b border-white/10 bg-dark">
          <View className="flex-row justify-between items-center">
            <TouchableOpacity onPress={() => setIsHistoryModalVisible(true)} className="w-11 h-11 rounded-2xl bg-white/10 border border-white/10 items-center justify-center">
              <Text className="text-white text-lg">☰</Text>
            </TouchableOpacity>
            <View className="items-center">
              <Text className="text-xl text-white font-black">Dr. IA</Text>
              <Text className="text-slate-500 text-[10px] uppercase font-bold">{t('chat.sourcesVisible')}</Text>
            </View>
            <TouchableOpacity
              onPress={() => setVoiceMode(prev => !prev)}
              className={`w-11 h-11 rounded-2xl items-center justify-center ${voiceMode ? 'bg-white' : 'bg-white/10 border border-white/10'}`}
              accessibilityRole="button"
              accessibilityLabel={voiceMode ? 'Désactiver la lecture vocale' : 'Activer la lecture vocale'}
            >
              <Ionicons name={voiceMode ? 'volume-high' : 'volume-medium-outline'} size={22} color={voiceMode ? '#0B0B0D' : '#FFFFFF'} />
            </TouchableOpacity>
          </View>
          {messages.length > 0 && (
            <TouchableOpacity
              onPress={() => navigation.navigate('Agent', { screen: 'DoctorPortal' })}
              className="bg-white/10 border border-white/10 rounded-2xl px-4 py-3 mt-3 flex-row items-center justify-center"
            >
              <Ionicons name="business-outline" size={18} color="#FFFFFF" />
              <Text className="text-white font-black text-xs ml-2">{t('chat.sendToDoctor')}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => navigation.getParent?.()?.navigate('Agent', { screen: 'HealthOSAgent' })}
            className={`rounded-2xl px-4 py-3 mt-3 border ${premium ? 'bg-yellow-400/15 border-yellow-300/30' : 'bg-white/5 border-white/10'}`}
          >
            <View className="flex-row items-center justify-between">
              <View className="flex-1 mr-3">
                <Text className={`text-xs font-black uppercase ${premium ? 'text-yellow-200' : 'text-slate-400'}`}>
                  {premium ? t('chat.plusPlan') : t('chat.basePlan')}
                </Text>
                <Text className="text-white text-xs font-bold mt-1">
                  {premium
                    ? t('chat.secureHealthData')
                    : `${freeMessagesRemaining}/${SubscriptionService.freeLimits.aiQuestionsPerMonth} ${t('chat.baseRemaining')} · ${freeAttachmentsRemaining}/${SubscriptionService.freeLimits.attachmentAnalysesPerMonth} dossier`}
                </Text>
              </View>
              <View className={`${premium ? 'bg-yellow-200' : 'bg-white'} rounded-xl px-3 py-2`}>
                <Text className="text-slate-950 text-[10px] font-black">{premium ? 'PLUS' : t('chat.upgrade')}</Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {messages.length === 0 && (
          <ScrollView className="bg-dark" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8 }}>
            <View className="rounded-[34px] bg-white p-5 mb-4">
              <Text className="text-slate-500 text-xs font-black uppercase">{t('chat.newConversation')}</Text>
              <Text className="text-slate-950 text-3xl font-black mt-1">{t('chat.whatAnalyze')}</Text>
              <Text className="text-slate-600 text-sm leading-5 mt-2">
                {t('chat.emptySubtitle')}
              </Text>
              <TouchableOpacity onPress={addAttachments} className="bg-slate-950 rounded-2xl p-4 mt-5 flex-row items-center">
                <Ionicons name="attach" size={22} color="#FFFFFF" />
                <View className="flex-1 ml-3">
                  <Text className="text-white font-black">{t('chat.addFiles')}</Text>
                  <Text className="text-slate-400 text-xs mt-1">{t('chat.maxImages')}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <View className="flex-row mb-4" style={{ gap: 10 }}>
              {emptyConversationActions.map(item => (
                <View key={item.title} className="flex-1 rounded-[24px] bg-white/5 border border-white/10 p-3">
                  <View className="w-9 h-9 rounded-2xl bg-white/10 items-center justify-center mb-3">
                    <Ionicons name={item.icon as any} size={18} color="#FFFFFF" />
                  </View>
                  <Text className="text-white text-xs font-black">{item.title}</Text>
                  <Text className="text-slate-500 text-[10px] leading-4 mt-1">{item.detail}</Text>
                </View>
              ))}
            </View>

            <View className="flex-row flex-wrap">
              {quickTopics.map(topic => (
                <TouchableOpacity
                  key={topic.label}
                  onPress={() => useQuickTopic(topic.text)}
                  className="bg-white/10 border border-white/10 rounded-2xl px-4 py-3 mr-2 mb-2"
                >
                  <Text className="text-white text-sm font-bold">{topic.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        )}

        {/* Bandeau urgence critique */}
        {currentUrgencyScore >= 8 && (
          <TouchableOpacity
            onPress={() => {
              const country = profile.currentCountry || 'France';
              const nums: Record<string, string> = { 'France': '15', 'Belgique': '112', 'Suisse': '144', 'Canada': '911' };
              Linking.openURL(`tel:${nums[country] || '112'}`);
            }}
            className="mx-4 mb-2 bg-red-600 rounded-xl p-3 flex-row items-center justify-center border border-red-400"
          >
            <Text className="text-white font-black text-base">📞 Appeler le 15 — Urgence Détectée</Text>
          </TouchableOpacity>
        )}

        <FlatList
          className="flex-1 px-4"
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <MessageBubble message={item} />}
          ListHeaderComponent={() => <UrgencyScore score={currentUrgencyScore} />}
          ListFooterComponent={() => loading ? <ThinkingIndicator t={t} /> : null}
          contentContainerStyle={{ paddingVertical: 16 }}
        />

        {isProfileIncomplete ? (
          <View className="p-4 bg-urgent/20 border border-urgent m-4 rounded-xl">
            <Text className="text-white text-center font-bold mb-2">{t('chat.incompleteProfileTitle')}</Text>
            <Text className="text-slate-300 text-center text-sm">{t('chat.incompleteProfileBody')}</Text>
          </View>
        ) : (
          <View className="p-4 border-t border-white/10 bg-dark">
          {stagedAttachments.length > 0 && (
            <View className="rounded-[28px] bg-white/5 border border-white/10 p-3 mb-3">
              <View className="flex-row items-center justify-between mb-3">
                <View>
                  <Text className="text-white font-black">{t('chat.readyFolder')}</Text>
                  <Text className="text-slate-500 text-[10px] mt-1">
                    {stagedAttachments.filter(item => item.kind === 'image' && item.base64).length}/6 images analysables · {stagedAttachments.length} pièce(s)
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setStagedAttachments([])} className="bg-white/10 rounded-xl px-3 py-2">
                  <Text className="text-white text-xs font-black">{t('chat.clear')}</Text>
                </TouchableOpacity>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {stagedAttachments.map(item => (
                  <View key={item.id} className="w-32 bg-black/25 border border-white/10 rounded-2xl p-2 mr-2">
                    <View className="h-16 rounded-xl bg-white/10 items-center justify-center mb-2 overflow-hidden">
                      {item.kind === 'image' && item.base64 ? (
                        <Animated.Image
                          source={{ uri: `data:image/jpeg;base64,${item.base64}` }}
                          style={{ width: '100%', height: '100%' }}
                          resizeMode="cover"
                        />
                      ) : (
                        <Ionicons name={item.kind === 'pdf' ? 'document-text' : item.kind === 'audio' ? 'mic' : 'attach'} size={22} color="#FFFFFF" />
                      )}
                    </View>
                    <Text className="text-white text-[10px] font-black" numberOfLines={1}>{item.name}</Text>
                    <Text className="text-slate-500 text-[9px] mt-1" numberOfLines={1}>
                      {item.extractionStatus === 'ocr_success' ? 'OCR extrait' : item.status === 'ready' ? 'Prêt IA' : 'Métadonnées'}
                    </Text>
                    <TouchableOpacity onPress={() => removeAttachment(item.id)} className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-white items-center justify-center">
                      <Ionicons name="close" size={15} color="#020617" />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
              {stagedAttachments.some(item => item.kind === 'pdf' || item.kind === 'document' || item.kind === 'lab') && (
                <TextInput
                  className="bg-white text-slate-950 rounded-2xl px-4 py-3 mt-3"
                  placeholder={t('chat.passwordPlaceholder')}
                  placeholderTextColor="#64748B"
                  value={documentPassword}
                  onChangeText={setDocumentPassword}
                  secureTextEntry
                />
              )}
              <Text className="text-slate-500 text-[10px] leading-4 mt-3">
                {t('chat.protectedPdfHelp')}
              </Text>
            </View>
          )}
          <View className="flex-row items-end">
            <TouchableOpacity 
              onPress={addAttachments}
              className="w-11 h-11 bg-white/10 rounded-2xl items-center justify-center mr-2 border border-white/10"
              accessibilityRole="button"
              accessibilityLabel="Ajouter une pièce jointe médicale"
            >
              <Ionicons name="attach-outline" size={23} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity 
              onPress={startVoiceDictation}
              className={`w-11 h-11 rounded-2xl items-center justify-center mr-3 border ${recording ? 'bg-red-600 border-red-400' : 'bg-white/10 border-white/10'}`}
              accessibilityRole="button"
              accessibilityLabel="Dicter un message à Dr IA"
            >
              <Ionicons name={isTranscribing ? 'hourglass-outline' : recording ? 'stop' : 'mic-outline'} size={23} color="#FFFFFF" />
            </TouchableOpacity>

            <TextInput
              ref={inputRef}
              className="flex-1 bg-white text-slate-950 rounded-3xl px-4 py-3 mr-3 border border-white min-h-[46px] max-h-[120px]"
              placeholder={t('chat.inputPlaceholder')}
              placeholderTextColor="#64748B"
              accessibilityLabel="Message à Dr IA"
              value={inputText}
              onChangeText={setInputText}
              multiline
            />
            <TouchableOpacity 
              onPress={sendMessage}
              disabled={loading}
              className={`w-12 h-12 rounded-2xl items-center justify-center ${loading || (!inputText.trim() && stagedAttachments.length === 0) ? 'bg-white/20' : 'bg-white'}`}
            >
              <Text className="text-slate-950 font-black">{loading ? "..." : "↑"}</Text>
            </TouchableOpacity>
          </View>
          </View>
        )}

        <Modal
          visible={isHistoryModalVisible}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setIsHistoryModalVisible(false)}
        >
          <View className="flex-1 bg-black/80 flex-row">
            <View className="flex-1" />
            <View className="w-4/5 bg-dark h-full border-l border-white/10 pt-12 px-4 shadow-2xl">
              <View className="flex-row justify-between items-center mb-6">
                <Text className="text-xl text-white font-bold">{t('chat.consultations')}</Text>
                <TouchableOpacity onPress={() => setIsHistoryModalVisible(false)}>
                  <Text className="text-slate-400 font-bold text-lg">X</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity 
                onPress={startNewSession}
                className="bg-primary/20 border border-primary p-4 rounded-xl mb-6 items-center"
              >
              <Text className="text-primary font-bold">{t('chat.newSession')}</Text>
              </TouchableOpacity>

              <FlatList
                data={sessions}
                keyExtractor={item => item.id}
                renderItem={({ item }) => (
                  <TouchableOpacity 
                    className={`p-4 rounded-xl mb-2 border ${item.id === activeSessionId ? 'border-secondary bg-secondary/10' : 'border-white/5 bg-white/5'}`}
                    onPress={() => {
                      dispatch(setActiveSessionId(item.id));
                      setIsHistoryModalVisible(false);
                    }}
                  >
                    <Text className="text-white font-semibold" numberOfLines={1}>{item.title}</Text>
                    <Text className="text-slate-500 text-xs mt-1">{new Date(item.timestamp).toLocaleDateString()}</Text>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={<Text className="text-slate-500 text-center mt-10">{t('chat.noHistory')}</Text>}
              />
            </View>
          </View>
        </Modal>

      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
