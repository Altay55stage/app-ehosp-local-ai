import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { DoctorCase, DoctorCaseMessage, DoctorDocument, DoctorPortalService, DoctorProfile } from '../../services/DoctorPortalService';
import { HospitalIntakeService } from '../../services/HospitalIntakeService';
import { SentinelService } from '../../services/SentinelService';
import { AuditEntry, BlockchainAuditService } from '../../services/BlockchainAuditService';
import { BillingConfig, BillingSummary, ConsultationBillingEntry, ConsultationBillingService } from '../../services/ConsultationBillingService';
import { StripePaymentService } from '../../services/StripePaymentService';

type PortalMode = 'patient' | 'doctor' | 'admin';

const specialties = ['Généraliste', 'Cardiologie', 'Dentaire', 'Dermatologie', 'Neurologie', 'Pédiatrie', 'Urgences'];
const requestTypes: Array<{ id: NonNullable<DoctorCase['requestType']>; label: string; detail: string }> = [
  { id: 'avis', label: 'Avis', detail: 'Savoir quoi faire ensuite' },
  { id: 'rendezvous', label: 'Rendez-vous', detail: 'Préparer une consultation' },
  { id: 'document', label: 'Document', detail: 'Relire un examen' },
  { id: 'suivi', label: 'Suivi', detail: 'Faire le point' },
  { id: 'urgence', label: 'Prioritaire', detail: 'Besoin rapide' },
];
const concernTemplates = [
  'Relire un résultat médical',
  'Douleur depuis plusieurs jours',
  'Préparer une consultation',
  'Avis rapide avant rendez-vous',
  'Question sur un traitement',
];
const paymentResponsibilityOptions: Array<{ role: BillingConfig['payerRole']; label: string; detail: string }> = [
  { role: 'account_holder', label: 'Titulaire du compte', detail: 'Le compte connecté assume les consultations de ses profils.' },
  { role: 'legal_representative', label: 'Représentant légal', detail: 'Parent ou tuteur légal du patient, déclaré sur ce compte.' },
];
const debitDays = [1, 5, 10, 15, 25];
const weekDays = [
  { id: 1, label: 'Lun' },
  { id: 2, label: 'Mar' },
  { id: 3, label: 'Mer' },
  { id: 4, label: 'Jeu' },
  { id: 5, label: 'Ven' },
  { id: 6, label: 'Sam' },
  { id: 0, label: 'Dim' },
];
const priorityLabels: Record<NonNullable<DoctorCase['priority']>, string> = {
  routine: 'Routine',
  soon: 'À traiter',
  urgent: 'Prioritaire',
};
const statusLabels: Record<DoctorCase['status'], string> = {
  draft: 'Brouillon',
  sent: 'Envoyé',
  read: 'Lu',
  accepted: 'Réponse reçue',
  needs_info: 'Info demandée',
  closed: 'Clôturé',
};
const requiredDocs: Array<{ id: DoctorDocument['id']; label: string }> = [
  { id: 'identity', label: 'Carte d’identité' },
  { id: 'diploma', label: 'Diplôme' },
  { id: 'cv', label: 'CV' },
  { id: 'rpps', label: 'RPPS / ADELI' },
];

export default function DoctorPortalScreen({ navigation }: any) {
  const { user, activeProfileId } = useSelector((state: RootState) => state.auth);
  const profile = useSelector((state: RootState) => state.health.profile);
  const vitals = useSelector((state: RootState) => state.health.vitals);
  const [mode, setMode] = useState<PortalMode>('patient');
  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [cases, setCases] = useState<DoctorCase[]>([]);
  const [patientCases, setPatientCases] = useState<DoctorCase[]>([]);
  const [patientBillingEntries, setPatientBillingEntries] = useState<ConsultationBillingEntry[]>([]);
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [specialty, setSpecialty] = useState('Généraliste');
  const [rpps, setRpps] = useState('');
  const [documents, setDocuments] = useState<DoctorDocument[]>([]);
  const [concern, setConcern] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [responseDraft, setResponseDraft] = useState('');
  const [actionDraft, setActionDraft] = useState('');
  const [nextStepDraft, setNextStepDraft] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('Généraliste');
  const [requestType, setRequestType] = useState<NonNullable<DoctorCase['requestType']>>('avis');
  const [priority, setPriority] = useState<NonNullable<DoctorCase['priority']>>('routine');
  const [includeConversation, setIncludeConversation] = useState(true);
  const [includeAttachments, setIncludeAttachments] = useState(true);
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>(null);
  const [threadMessages, setThreadMessages] = useState<Record<string, DoctorCaseMessage[]>>({});
  const [threadDrafts, setThreadDrafts] = useState<Record<string, string>>({});
  const [acceptingPatients, setAcceptingPatients] = useState(true);
  const [startHour, setStartHour] = useState('8');
  const [endHour, setEndHour] = useState('20');
  const [availableDays, setAvailableDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [billingConfig, setBillingConfig] = useState<BillingConfig>({
    payerName: 'Compte principal',
    payerRole: 'account_holder',
    payerLabel: 'Titulaire du compte',
    debitDay: 5,
    updatedAt: Date.now(),
  });
  const [doctorBilling, setDoctorBilling] = useState<BillingSummary>({
    count: 0,
    preparedCount: 0,
    billableCount: 0,
    scheduledEuro: 0,
    paidEuro: 0,
    doctorPendingEuro: 0,
    doctorWalletEuro: 0,
    platformPendingEuro: 0,
    platformRevenueEuro: 0,
    platformWalletEuro: 0,
    platformTransferredEuro: 0,
  });
  const [adminBilling, setAdminBilling] = useState<BillingSummary>({
    count: 0,
    preparedCount: 0,
    billableCount: 0,
    scheduledEuro: 0,
    paidEuro: 0,
    doctorPendingEuro: 0,
    doctorWalletEuro: 0,
    platformPendingEuro: 0,
    platformRevenueEuro: 0,
    platformWalletEuro: 0,
    platformTransferredEuro: 0,
  });
  const [processingPaymentCaseId, setProcessingPaymentCaseId] = useState<string | null>(null);

  const currentDoctor = doctors.find(doctor => doctor.uid === user?.uid);
  const approvedDoctors = doctors.filter(doctor => doctor.status === 'approved');
  const pendingDoctors = doctors.filter(doctor => doctor.status === 'pending');
  const canSeeAdmin = DoctorPortalService.isFounderAdminForProfile(user?.email, activeProfileId);
  const canTransferAdminFunds = canSeeAdmin && ConsultationBillingService.canTransferPlatformRevenue(user?.email);
  const availableModes: PortalMode[] = canSeeAdmin ? ['patient', 'doctor', 'admin'] : ['patient', 'doctor'];
  const counts = useMemo(() => DoctorPortalService.countBySpecialty(approvedDoctors), [approvedDoctors]);
  const visibleApprovedDoctors = DoctorPortalService.visibleApprovedDoctors(approvedDoctors);
  const suggestedDoctors = visibleApprovedDoctors.filter(doctor => doctor.specialty === selectedSpecialty);
  const visibleDoctors = suggestedDoctors.length ? suggestedDoctors : visibleApprovedDoctors;
  const packet = useMemo(() => {
    const sentinel = SentinelService.buildBrief(profile, vitals);
    return HospitalIntakeService.buildPacket(profile, vitals, sentinel);
  }, [profile, vitals]);

  const refresh = async () => {
    const loaded = await DoctorPortalService.listDoctors();
    setDoctors(loaded);
    if (user?.uid) {
      const adminReady = canSeeAdmin ? await DoctorPortalService.ensureFounderAdmin(user.uid, user.email) : false;
      setIsAdmin(adminReady || await DoctorPortalService.isAdmin(user.uid));
      const doctorCases = await DoctorPortalService.listCasesForDoctor(user.uid);
      const patientCaseList = await DoctorPortalService.listCasesForPatient(user.uid);
      const patientBillingList = await ConsultationBillingService.listForPatient(user.uid);
      setCases(doctorCases);
      setPatientCases(patientCaseList);
      setPatientBillingEntries(patientBillingList);
      setBillingConfig(await ConsultationBillingService.getConfig(user.uid));
      setDoctorBilling(ConsultationBillingService.summarize(await ConsultationBillingService.listForDoctor(user.uid)));
      setAdminBilling(ConsultationBillingService.summarize(ConsultationBillingService.canViewPlatformRevenue(user.email) ? await ConsultationBillingService.listEntries() : []));
      const allCases = [...doctorCases, ...patientCaseList];
      const messagePairs = await Promise.all(
        allCases.map(async item => [item.id, await DoctorPortalService.listCaseMessages(item.id)] as const)
      );
      setThreadMessages(Object.fromEntries(messagePairs));
    }
    setAuditEntries(await BlockchainAuditService.list());
  };

  useEffect(() => {
    refresh();
  }, [user?.uid]);

  useEffect(() => {
    if (mode === 'admin' && !canSeeAdmin) {
      setMode('patient');
    }
  }, [mode, canSeeAdmin]);

  useEffect(() => {
    if (!currentDoctor?.availability) return;
    setAcceptingPatients(currentDoctor.availability.accepting);
    setStartHour(String(currentDoctor.availability.startHour));
    setEndHour(String(currentDoctor.availability.endHour));
    setAvailableDays(currentDoctor.availability.days);
  }, [currentDoctor?.availability?.updatedAt]);

  const pickDocument = async (doc: { id: DoctorDocument['id']; label: string }) => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.45,
      base64: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    const base64 = asset.base64 || '';
    const hash = await BlockchainAuditService.hashPayload({ id: doc.id, base64 });
    const nextDoc: DoctorDocument = {
      id: doc.id,
      label: doc.label,
      fileName: asset.fileName || `${doc.id}.jpg`,
      mimeType: asset.mimeType || 'image/jpeg',
      base64,
      hash,
      addedAt: Date.now(),
    };
    setDocuments(prev => [...prev.filter(item => item.id !== doc.id), nextDoc]);
  };

  const registerDoctor = async () => {
    if (!user?.uid || !user.email) return;
    if (!name.trim() || !city.trim() || !rpps.trim()) {
      Alert.alert('Informations manquantes', 'Ajoutez nom, ville et numéro RPPS/ADELI.');
      return;
    }
    const missingDocs = requiredDocs.filter(doc => !documents.some(item => item.id === doc.id));
    if (missingDocs.length) {
      Alert.alert('Documents manquants', `Ajoutez: ${missingDocs.map(doc => doc.label).join(', ')}.`);
      return;
    }
    await DoctorPortalService.registerDoctor(user.uid, user.email, name.trim(), specialty, city.trim(), {
      documents,
      rppsOrAdeli: rpps.trim(),
    });
    Alert.alert('Demande envoyée', 'Le médecin est en attente de validation admin.');
    refresh();
  };

  const validateDoctor = async (doctor: DoctorProfile, status: 'approved' | 'rejected') => {
    await DoctorPortalService.updateDoctorStatus(doctor.uid, status, user?.uid, reviewNote);
    setReviewNote('');
    refresh();
  };

  const sendCase = async (doctor: DoctorProfile) => {
    if (!billingConfig.responsibilityAcceptedAt) {
      Alert.alert(
        'Paiement responsable requis',
        'Confirmez d’abord le responsable de paiement du compte. Aucune facture ne peut être attribuée à un autre profil familial.'
      );
      return;
    }
    const caseConcern = concern.trim() || 'Demande patient préparée par eHosp';
    await DoctorPortalService.sendCaseToDoctor(doctor, packet, caseConcern, {
      patientUid: user?.uid,
      profileId: activeProfileId || undefined,
      requestType,
      priority,
      includeConversation,
      includeProfile: true,
      includeSignals: true,
      includeAttachments,
    });
    Alert.alert('Dossier envoyé', `Le dossier a été transmis à ${doctor.name}.`);
    setConcern('');
    refresh();
  };

  const respondToCase = async (doctorCase: DoctorCase) => {
    if (!user?.uid) return;
    if (!responseDraft.trim() || !actionDraft.trim()) {
      Alert.alert('Réponse incomplète', 'Ajoutez une réponse et une action proposée.');
      return;
    }
    await DoctorPortalService.respondToCase(
      user.uid,
      doctorCase,
      responseDraft.trim(),
      actionDraft.trim(),
      nextStepDraft.trim(),
      nextStepDraft.trim() ? 'needs_info' : 'accepted'
    );
    setResponseDraft('');
    setActionDraft('');
    setNextStepDraft('');
    Alert.alert('Réponse envoyée', 'La réponse médecin est enregistrée et auditée.');
    refresh();
  };

  const toggleCase = async (doctorCase: DoctorCase) => {
    setExpandedCaseId(prev => prev === doctorCase.id ? null : doctorCase.id);
    if (user?.uid && doctorCase.status === 'sent') {
      await DoctorPortalService.markCaseRead(user.uid, doctorCase);
      refresh();
    }
  };

  const priorityColor = (value?: DoctorCase['priority']) => {
    if (value === 'urgent') return '#EF4444';
    if (value === 'soon') return '#F97316';
    return '#FFFFFF';
  };

  const sendThreadMessage = async (doctorCase: DoctorCase, senderRole: DoctorCaseMessage['senderRole']) => {
    if (!user?.uid) return;
    const draft = (threadDrafts[doctorCase.id] || '').trim();
    if (!draft) return;
    await DoctorPortalService.sendCaseMessage(user.uid, doctorCase, senderRole, draft);
    setThreadDrafts(prev => ({ ...prev, [doctorCase.id]: '' }));
    refresh();
  };

  const saveBillingConfig = async () => {
    if (!user?.uid) return;
    const saved = await ConsultationBillingService.saveConfig(user.uid, {
      ...billingConfig,
      responsibilityAcceptedAt: Date.now(),
    });
    setBillingConfig(saved);
    Alert.alert('Responsable confirmé', `Les consultations seront rattachées à ce compte. Le paiement sera demandé seulement quand un médecin aura répondu.`);
  };

  const toggleAvailableDay = (day: number) => {
    setAvailableDays(prev => prev.includes(day) ? prev.filter(item => item !== day) : [...prev, day].sort());
  };

  const saveAvailability = async () => {
    if (!user?.uid) return;
    await DoctorPortalService.updateDoctorAvailability(user.uid, {
      accepting: acceptingPatients,
      startHour: Number(startHour) || 8,
      endHour: Number(endHour) || 20,
      days: availableDays,
    });
    Alert.alert('Disponibilités enregistrées', acceptingPatients ? 'Vous êtes visible pendant vos horaires.' : 'Vous êtes absent et invisible pour les patients.');
    refresh();
  };

  const withdrawWallet = async () => {
    try {
      const payout = await StripePaymentService.requestDoctorPayout();
      Alert.alert('Virement Stripe', payout.amountEuro ? `${payout.amountEuro} EUR envoyés via Stripe Connect.` : 'Aucun montant disponible.');
      refresh();
    } catch (error: any) {
      Alert.alert('Virement indisponible', error.message || 'Connectez Stripe Connect avant de demander un virement.');
    }
  };

  const transferAdminRevenue = async () => {
    try {
      const amount = await ConsultationBillingService.transferPlatformRevenue(user?.email);
      Alert.alert('Transfert eHosp', amount ? `${amount} EUR marqués pour virement vers le compte bancaire eHosp.` : 'Aucun revenu eHosp disponible.');
      refresh();
    } catch (error: any) {
      Alert.alert('Accès refusé', error.message || 'Seul l’admin propriétaire peut retirer les fonds eHosp.');
    }
  };

  const payCaseWithStripe = async (doctorCase: DoctorCase) => {
    const entry = patientBillingEntries.find(item => item.caseId === doctorCase.id);
    if (!entry) {
      Alert.alert('Paiement indisponible', 'Aucune ligne de paiement trouvée pour cette consultation.');
      return;
    }
    if (entry.status === 'paid' || entry.status === 'withdrawn') {
      Alert.alert('Déjà réglé', 'Cette consultation est déjà payée.');
      return;
    }
    if (entry.status !== 'scheduled') {
      Alert.alert('Pas encore facturable', 'Stripe sera disponible après la réponse du médecin.');
      return;
    }
    try {
      setProcessingPaymentCaseId(doctorCase.id);
      await StripePaymentService.payConsultation(entry);
      Alert.alert('Paiement confirmé', 'La consultation est réglée par Stripe.');
      refresh();
    } catch (error: any) {
      Alert.alert('Stripe indisponible', error.message || 'Impossible de payer cette consultation maintenant.');
    } finally {
      setProcessingPaymentCaseId(null);
    }
  };

  const openDoctorStripeOnboarding = async () => {
    try {
      await StripePaymentService.openDoctorOnboarding();
      Alert.alert('Stripe Connect', 'Terminez ou vérifiez votre compte Stripe Connect. Revenez ensuite dans eHosp.');
      refresh();
    } catch (error: any) {
      Alert.alert('Stripe Connect', error.message || 'Impossible d’ouvrir l’onboarding Stripe.');
    }
  };

  const renderCaseThread = (doctorCase: DoctorCase, senderRole: DoctorCaseMessage['senderRole']) => (
    <View className="rounded-2xl border border-white/10 bg-black/25 p-3 mt-3">
      <View className="flex-row items-center justify-between mb-2">
        <Text className="text-white font-black text-sm">Conversation protégée</Text>
        <Text className="text-slate-500 text-[10px] font-black uppercase">hash audit</Text>
      </View>
      {(threadMessages[doctorCase.id] || []).length === 0 ? (
        <Text className="text-slate-500 text-xs leading-4 mb-3">Aucun message encore. Le fil démarre ici, lié au dossier transmis.</Text>
      ) : (
        (threadMessages[doctorCase.id] || []).map(message => (
          <View key={message.id} className={`rounded-2xl p-3 mb-2 ${message.senderRole === senderRole ? 'bg-white' : 'bg-white/10'}`}>
            <Text className={`text-[10px] font-black uppercase ${message.senderRole === senderRole ? 'text-slate-500' : 'text-slate-400'}`}>
              {message.senderRole === 'doctor' ? 'Médecin réel' : 'Patient'}
            </Text>
            <Text className={`text-sm leading-5 mt-1 ${message.senderRole === senderRole ? 'text-slate-950' : 'text-white'}`}>{message.text}</Text>
            <Text className={`text-[9px] mt-2 ${message.senderRole === senderRole ? 'text-slate-500' : 'text-slate-600'}`}>
              hash {message.chainHash.slice(0, 14)}...
            </Text>
          </View>
        ))
      )}
      <TextInput
        value={threadDrafts[doctorCase.id] || ''}
        onChangeText={text => setThreadDrafts(prev => ({ ...prev, [doctorCase.id]: text }))}
        placeholder={senderRole === 'doctor' ? 'Message au patient...' : 'Répondre au médecin...'}
        placeholderTextColor="#64748B"
        multiline
        className="bg-white text-slate-950 rounded-2xl px-4 py-3 mt-2"
      />
      <TouchableOpacity onPress={() => sendThreadMessage(doctorCase, senderRole)} className="bg-white rounded-2xl p-3 items-center mt-2">
        <Text className="text-slate-950 font-black text-xs">Envoyer dans le fil</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24, paddingBottom: 120 }}>
        <TouchableOpacity onPress={() => navigation.goBack()} className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 items-center justify-center mb-5">
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <View className="rounded-[34px] bg-white p-5 mb-5">
          <Text className="text-slate-500 text-xs font-black uppercase">Médecins réels</Text>
          <Text className="text-slate-950 text-3xl font-black mt-1">Portail pro eHosp</Text>
          <Text className="text-slate-600 text-sm leading-5 mt-2">
            Patient, médecin et admin dans le même portail: accès patient, inscription pro, validation, dossier préparé, réponse auditée.
          </Text>
        </View>

        <View className="flex-row gap-x-2 mb-5">
          {availableModes.map(item => (
            <TouchableOpacity key={item} onPress={() => setMode(item)} className={`flex-1 rounded-2xl border p-3 items-center ${mode === item ? 'bg-white border-white' : 'bg-white/5 border-white/10'}`}>
              <Text className={`text-xs font-black ${mode === item ? 'text-slate-950' : 'text-white'}`}>
                {item === 'patient' ? 'Patient' : item === 'doctor' ? 'Médecin' : 'Admin'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {mode === 'patient' && (
          <>
            <View className="rounded-[34px] bg-white p-5 mb-5">
              <Text className="text-slate-500 text-xs font-black uppercase">Care Bridge</Text>
              <Text className="text-slate-950 text-3xl font-black mt-1">Transmettre sans répéter</Text>
              <Text className="text-slate-600 text-sm leading-5 mt-2">
                eHosp prépare un dossier lisible pour un médecin réel: problème actuel, profil, signaux, conversation récente et pièces utiles si vous l’autorisez.
              </Text>
              <View className="flex-row mt-5" style={{ gap: 8 }}>
                {['Préparer', 'Envoyer', 'Réponse'].map((step, index) => (
                  <View key={step} className="flex-1 rounded-2xl bg-slate-950 p-3 items-center">
                    <Text className="text-white text-lg font-black">{index + 1}</Text>
                    <Text className="text-slate-300 text-[10px] font-black mt-1">{step}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
              <Text className="text-white font-black text-lg mb-2">Responsable de paiement</Text>
              <Text className="text-slate-400 text-sm leading-5 mb-3">
                Stripe sera demandé uniquement après réponse d’un médecin réel. Aucun autre profil familial ne peut recevoir la facture à votre place.
              </Text>
              <TextInput
                value={billingConfig.payerName}
                onChangeText={payerName => setBillingConfig(prev => ({ ...prev, payerName, responsibilityAcceptedAt: undefined }))}
                placeholder="Nom du responsable de paiement"
                placeholderTextColor="#64748B"
                className="bg-black/25 border border-white/10 rounded-2xl text-white px-4 py-3 mb-2"
              />
              <View className="mb-3">
                {paymentResponsibilityOptions.map(option => (
                  <TouchableOpacity
                    key={option.role}
                    onPress={() => setBillingConfig(prev => ({
                      ...prev,
                      payerRole: option.role,
                      payerLabel: option.label,
                      responsibilityAcceptedAt: undefined,
                    }))}
                    className={`rounded-2xl border p-3 mb-2 ${billingConfig.payerRole === option.role ? 'bg-white border-white' : 'bg-white/5 border-white/10'}`}
                  >
                    <Text className={`text-sm font-black ${billingConfig.payerRole === option.role ? 'text-slate-950' : 'text-white'}`}>{option.label}</Text>
                    <Text className={`text-xs leading-4 mt-1 ${billingConfig.payerRole === option.role ? 'text-slate-600' : 'text-slate-500'}`}>{option.detail}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                value={String(billingConfig.debitDay)}
                onChangeText={day => setBillingConfig(prev => ({ ...prev, debitDay: Number(day.replace(/\D/g, '').slice(0, 2)) || 5, responsibilityAcceptedAt: undefined }))}
                keyboardType="number-pad"
                placeholder="Jour préféré du mois"
                placeholderTextColor="#64748B"
                className="bg-black/25 border border-white/10 rounded-2xl text-white px-4 py-3 mb-3"
              />
              <View className="flex-row mb-3" style={{ gap: 8 }}>
                {debitDays.map(day => (
                  <TouchableOpacity key={day} onPress={() => setBillingConfig(prev => ({ ...prev, debitDay: day, responsibilityAcceptedAt: undefined }))} className={`flex-1 rounded-2xl border p-2 items-center ${billingConfig.debitDay === day ? 'bg-white border-white' : 'bg-white/5 border-white/10'}`}>
                    <Text className={`text-[10px] font-black ${billingConfig.debitDay === day ? 'text-slate-950' : 'text-white'}`}>{day} du mois</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View className="rounded-2xl border border-white/10 bg-black/25 p-3 mb-3">
                <Text className="text-white font-black text-sm">Règle éthique</Text>
                <Text className="text-slate-400 text-xs leading-4 mt-1">
                  Les profils famille servent au suivi médical. Ils ne peuvent pas recevoir une facture à la place du titulaire ou représentant légal du compte.
                </Text>
              </View>
              <View className="rounded-2xl bg-white p-3 mb-3">
                <Text className="text-slate-500 text-[10px] font-black uppercase">Prix conseillé</Text>
                <Text className="text-slate-950 text-xl font-black mt-1">{ConsultationBillingService.formatEuro(ConsultationBillingService.consultationPriceEuro)} / consultation</Text>
                <Text className="text-slate-600 text-xs leading-4 mt-1">Rapport IA préparé + avis médecin réel. Paiement Stripe après réponse médecin.</Text>
              </View>
              <TouchableOpacity onPress={saveBillingConfig} className="bg-white rounded-2xl p-3 items-center">
                <Text className="text-slate-950 text-xs font-black">
                  {billingConfig.responsibilityAcceptedAt ? 'Responsabilité confirmée' : 'Confirmer le responsable'}
                </Text>
              </TouchableOpacity>
            </View>

            <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
              <Text className="text-white font-black text-lg mb-2">1. Votre demande</Text>
              <TextInput
                value={concern}
                onChangeText={setConcern}
                placeholder="Ex: douleur dentaire depuis hier, IRM à relire, fatigue persistante..."
                placeholderTextColor="#64748B"
                multiline
                className="bg-black/25 border border-white/10 rounded-2xl text-white px-4 py-3 min-h-[92px]"
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-3">
                {concernTemplates.map(template => (
                  <TouchableOpacity key={template} onPress={() => setConcern(template)} className="rounded-full border border-white/10 bg-white/5 px-3 py-2 mr-2">
                    <Text className="text-white text-xs font-bold">{template}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <Text className="text-white font-black text-sm mt-4 mb-2">Type de demande</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {requestTypes.map(item => (
                  <TouchableOpacity key={item.id} onPress={() => setRequestType(item.id)} className={`w-32 rounded-2xl border p-3 mr-2 ${requestType === item.id ? 'bg-white border-white' : 'bg-white/5 border-white/10'}`}>
                    <Text className={`text-xs font-black ${requestType === item.id ? 'text-slate-950' : 'text-white'}`}>{item.label}</Text>
                    <Text className={`text-[10px] mt-1 leading-3 ${requestType === item.id ? 'text-slate-600' : 'text-slate-500'}`}>{item.detail}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <Text className="text-white font-black text-sm mt-4 mb-2">Priorité ressentie</Text>
              <View className="flex-row" style={{ gap: 8 }}>
                {(['routine', 'soon', 'urgent'] as const).map(item => (
                  <TouchableOpacity key={item} onPress={() => setPriority(item)} className={`flex-1 rounded-2xl border p-3 items-center ${priority === item ? 'bg-white border-white' : 'bg-white/5 border-white/10'}`}>
                    <Text className={`text-xs font-black ${priority === item ? 'text-slate-950' : 'text-white'}`}>{priorityLabels[item]}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
              <Text className="text-white font-black text-lg mb-2">2. Ce que vous autorisez</Text>
              {[
                { label: 'Conversation IA récente', value: includeConversation, action: () => setIncludeConversation(prev => !prev) },
                { label: 'Pièces jointes médicales', value: includeAttachments, action: () => setIncludeAttachments(prev => !prev) },
                { label: 'Profil, traitements, allergies', value: true, action: undefined },
                { label: 'Signaux santé disponibles', value: true, action: undefined },
              ].map(item => (
                <TouchableOpacity key={item.label} onPress={item.action} disabled={!item.action} className="flex-row items-center justify-between border-b border-white/10 py-3">
                  <Text className="text-slate-200 text-sm font-bold flex-1 pr-3">{item.label}</Text>
                  <View className={`w-12 h-7 rounded-full p-1 ${item.value ? 'bg-white' : 'bg-white/10'}`}>
                    <View className={`w-5 h-5 rounded-full ${item.value ? 'bg-slate-950 ml-auto' : 'bg-slate-500'}`} />
                  </View>
                </TouchableOpacity>
              ))}
              <Text className="text-slate-500 text-xs leading-4 mt-3">
                Le médecin reçoit seulement ce paquet. eHosp garde une trace d’audit de l’envoi.
              </Text>
            </View>

            <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
              <Text className="text-white font-black text-lg mb-3">3. Choisir le bon médecin</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
                {specialties.map(item => (
                  <TouchableOpacity key={item} onPress={() => setSelectedSpecialty(item)} className={`rounded-full border px-3 py-2 mr-2 ${selectedSpecialty === item ? 'bg-white border-white' : 'bg-white/5 border-white/10'}`}>
                    <Text className={`text-xs font-bold ${selectedSpecialty === item ? 'text-slate-950' : 'text-white'}`}>{item}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              {visibleDoctors.map(doctor => (
              <View key={doctor.uid} className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-3">
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-white font-black">{doctor.name}</Text>
                    <Text className="text-slate-500 text-xs mt-1">{doctor.specialty} · {doctor.city}</Text>
                  </View>
                  <View className="rounded-full bg-white/10 px-3 py-1">
                    <Text className="text-white text-[10px] font-black">VALIDÉ</Text>
                  </View>
                </View>
                <TouchableOpacity onPress={() => sendCase(doctor)} className="bg-white rounded-2xl p-3 items-center mt-3">
                  <Text className="text-slate-950 font-black text-xs">Envoyer le dossier intelligent</Text>
                </TouchableOpacity>
              </View>
              ))}
              {visibleDoctors.length === 0 && (
                <Text className="text-slate-500 text-sm leading-5">
                  Aucun médecin présent dans cette spécialité maintenant. Les médecins redeviennent visibles automatiquement pendant leurs horaires.
                </Text>
              )}
            </View>
            {approvedDoctors.length === 0 && <Text className="text-slate-500 text-sm">Aucun médecin validé pour le moment.</Text>}

            <Text className="text-white font-black text-lg mt-6 mb-3">Mes demandes envoyées</Text>
            {patientCases.map(doctorCase => (
              <View key={doctorCase.id} className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-3">
                <View className="flex-row justify-between items-start">
                  <View className="flex-1 pr-3">
                    <Text className="text-white font-black">{doctorCase.doctorName}</Text>
                    <Text className="text-slate-500 text-xs mt-1">{doctorCase.specialty} · {statusLabels[doctorCase.status]}</Text>
                  </View>
                  <Text style={{ color: priorityColor(doctorCase.priority) }} className="text-[10px] font-black uppercase">
                    {doctorCase.priority ? priorityLabels[doctorCase.priority] : 'Routine'}
                  </Text>
                </View>
                <Text className="text-slate-300 text-sm leading-5 mt-3">{doctorCase.concern}</Text>
                <View className="flex-row mt-3" style={{ gap: 6 }}>
                  {(['sent', 'read', 'accepted'] as DoctorCase['status'][]).map(step => (
                    <View key={step} className={`flex-1 h-2 rounded-full ${doctorCase.status === step || (step === 'sent' && ['read', 'accepted', 'needs_info'].includes(doctorCase.status)) || (step === 'read' && ['accepted', 'needs_info'].includes(doctorCase.status)) ? 'bg-white' : 'bg-white/10'}`} />
                  ))}
                </View>
                {doctorCase.doctorResponse && (
                  <View className="bg-white rounded-2xl p-3 mt-3">
                    <Text className="text-slate-500 text-xs font-black uppercase">Réponse médecin</Text>
                    <Text className="text-slate-950 text-sm leading-5 mt-1">{doctorCase.doctorResponse}</Text>
                    <Text className="text-slate-500 text-xs font-black uppercase mt-3">Action proposée</Text>
                    <Text className="text-slate-950 text-sm leading-5 mt-1">{doctorCase.proposedAction}</Text>
                    {doctorCase.nextStep && (
                      <>
                        <Text className="text-slate-500 text-xs font-black uppercase mt-3">Information demandée</Text>
                        <Text className="text-slate-950 text-sm leading-5 mt-1">{doctorCase.nextStep}</Text>
                      </>
                    )}
                  </View>
                )}
                {(() => {
                  const billing = patientBillingEntries.find(item => item.caseId === doctorCase.id);
                  if (!billing) return null;
                  const alreadyPaid = billing.status === 'paid' || billing.status === 'withdrawn';
                  const payable = billing.status === 'scheduled';
                  return (
                    <View className="rounded-2xl border border-white/10 bg-black/25 p-3 mt-3">
                      <View className="flex-row justify-between items-center">
                        <View className="flex-1 mr-3">
                          <Text className="text-white font-black text-sm">Paiement consultation</Text>
                          <Text className="text-slate-500 text-xs mt-1">
                            {alreadyPaid ? 'Réglée par Stripe' : payable ? 'Paiement disponible après réponse médecin' : 'En attente de réponse médecin'}
                          </Text>
                        </View>
                        <Text className="text-white font-black">{ConsultationBillingService.formatEuro(billing.priceEuro)}</Text>
                      </View>
                      {alreadyPaid ? (
                        <Text className="text-slate-500 text-xs mt-3">
                          Référence Stripe: {billing.stripeCheckoutSessionId || billing.stripePaymentIntentId || billing.applePayTransactionId || 'confirmée'}
                        </Text>
                      ) : (
                        <TouchableOpacity
                          onPress={() => payCaseWithStripe(doctorCase)}
                          disabled={!payable || processingPaymentCaseId === doctorCase.id}
                          className={`rounded-2xl p-3 items-center mt-3 ${payable ? 'bg-white' : 'bg-white/10 border border-white/10'}`}
                        >
                          <Text className={`text-xs font-black ${payable ? 'text-slate-950' : 'text-slate-500'}`}>
                            {processingPaymentCaseId === doctorCase.id ? 'Paiement...' : 'Payer avec Stripe'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })()}
                {renderCaseThread(doctorCase, 'patient')}
              </View>
            ))}
            {patientCases.length === 0 && <Text className="text-slate-500 text-sm">Aucune demande envoyée.</Text>}
          </>
        )}

        {mode === 'doctor' && (
          <>
            {currentDoctor?.status === 'approved' && (
              <>
                <View className="rounded-[28px] bg-white border border-white p-4 mb-5">
                  <Text className="text-slate-500 text-xs font-black uppercase">Wallet médecin</Text>
                  <Text className="text-slate-950 text-3xl font-black mt-1">{doctorBilling.doctorWalletEuro} EUR</Text>
                  <Text className="text-slate-600 text-xs leading-4 mt-1">
                    Montant disponible après consultations réglées. Les virements réels passent par Stripe Connect.
                  </Text>
                  <TouchableOpacity onPress={openDoctorStripeOnboarding} className="bg-slate-100 rounded-2xl p-3 items-center mt-4">
                    <Text className="text-slate-950 text-xs font-black">
                      {currentDoctor?.payoutAccountReference ? 'Vérifier Stripe Connect' : 'Connecter mon compte Stripe'}
                    </Text>
                  </TouchableOpacity>
                  <View className="flex-row mt-4" style={{ gap: 10 }}>
                    <View className="flex-1 rounded-2xl bg-slate-950 p-3">
                      <Text className="text-slate-400 text-[10px] font-black uppercase">Consultations</Text>
                      <Text className="text-white text-xl font-black mt-1">{doctorBilling.billableCount}</Text>
                    </View>
                    <View className="flex-1 rounded-2xl bg-slate-950 p-3">
                      <Text className="text-slate-400 text-[10px] font-black uppercase">En attente</Text>
                      <Text className="text-white text-xl font-black mt-1">{doctorBilling.doctorPendingEuro} EUR</Text>
                    </View>
                  </View>
                  <TouchableOpacity onPress={withdrawWallet} className="bg-slate-950 rounded-2xl p-3 items-center mt-4">
                    <Text className="text-white text-xs font-black">Demander un virement</Text>
                  </TouchableOpacity>
                </View>

                <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
                  <View className="flex-row justify-between items-start mb-3">
                    <View className="flex-1 mr-3">
                      <Text className="text-white font-black text-lg">Présence médecin</Text>
                      <Text className="text-slate-400 text-xs leading-4 mt-1">
                        Visible pour les patients seulement si vous êtes présent et dans vos horaires.
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => setAcceptingPatients(prev => !prev)} className={`rounded-2xl px-4 py-3 ${acceptingPatients ? 'bg-white' : 'bg-white/10 border border-white/10'}`}>
                      <Text className={`text-xs font-black ${acceptingPatients ? 'text-slate-950' : 'text-white'}`}>{acceptingPatients ? 'PRÉSENT' : 'ABSENT'}</Text>
                    </TouchableOpacity>
                  </View>
                  <View className="flex-row mb-3" style={{ gap: 8 }}>
                    <TextInput value={startHour} onChangeText={setStartHour} keyboardType="number-pad" placeholder="Début" placeholderTextColor="#64748B" className="flex-1 bg-black/25 border border-white/10 rounded-2xl text-white px-4 py-3" />
                    <TextInput value={endHour} onChangeText={setEndHour} keyboardType="number-pad" placeholder="Fin" placeholderTextColor="#64748B" className="flex-1 bg-black/25 border border-white/10 rounded-2xl text-white px-4 py-3" />
                  </View>
                  <View className="flex-row flex-wrap mb-3" style={{ gap: 8 }}>
                    {weekDays.map(day => (
                      <TouchableOpacity key={day.id} onPress={() => toggleAvailableDay(day.id)} className={`rounded-2xl border px-3 py-2 ${availableDays.includes(day.id) ? 'bg-white border-white' : 'bg-white/5 border-white/10'}`}>
                        <Text className={`text-xs font-black ${availableDays.includes(day.id) ? 'text-slate-950' : 'text-white'}`}>{day.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TouchableOpacity onPress={saveAvailability} className="bg-white rounded-2xl p-3 items-center">
                    <Text className="text-slate-950 text-xs font-black">Enregistrer ma présence</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
              <Text className="text-white font-black text-lg mb-3">Inscription médecin</Text>
              <View className="bg-white rounded-2xl p-3 mb-3">
                <Text className="text-slate-950 font-black text-sm">Compte professionnel séparé</Text>
                <Text className="text-slate-600 text-xs leading-4 mt-1">
                  Le médecin se connecte avec son email eHosp. Une fois validé par l’admin, ce même compte garde son accès pro à chaque connexion. Son espace médecin n’est pas mélangé avec un dossier patient.
                </Text>
              </View>
              <TextInput value={name} onChangeText={setName} placeholder="Nom complet" placeholderTextColor="#64748B" className="bg-black/25 border border-white/10 rounded-2xl text-white px-4 py-3 mb-3" />
              <TextInput value={city} onChangeText={setCity} placeholder="Ville" placeholderTextColor="#64748B" className="bg-black/25 border border-white/10 rounded-2xl text-white px-4 py-3 mb-3" />
              <TextInput value={rpps} onChangeText={setRpps} placeholder="Numéro RPPS / ADELI" placeholderTextColor="#64748B" className="bg-black/25 border border-white/10 rounded-2xl text-white px-4 py-3 mb-3" />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
                {specialties.map(item => (
                  <TouchableOpacity key={item} onPress={() => setSpecialty(item)} className={`rounded-full border px-3 py-2 mr-2 ${specialty === item ? 'bg-white border-white' : 'bg-white/5 border-white/10'}`}>
                    <Text className={`text-xs font-bold ${specialty === item ? 'text-slate-950' : 'text-white'}`}>{item}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              {requiredDocs.map(doc => {
                const uploaded = documents.find(item => item.id === doc.id);
                return (
                  <TouchableOpacity key={doc.id} onPress={() => pickDocument(doc)} className="border border-white/10 bg-white/5 rounded-2xl p-3 mb-2 flex-row justify-between items-center">
                    <Text className="text-white font-bold text-sm">{doc.label}</Text>
                    <Text className={`text-xs font-black ${uploaded ? 'text-white' : 'text-slate-500'}`}>{uploaded ? 'AJOUTÉ' : 'À AJOUTER'}</Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity onPress={registerDoctor} className="bg-white rounded-2xl p-4 items-center mt-2">
                <Text className="text-slate-950 font-black">Envoyer à l’admin</Text>
              </TouchableOpacity>
              {currentDoctor && (
                <Text className="text-slate-400 text-xs mt-3">Statut actuel: {currentDoctor.status}</Text>
              )}
            </View>

            <Text className="text-white font-black text-lg mb-3">Dossiers reçus</Text>
            {cases.map(doctorCase => (
              <View key={doctorCase.id} className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-3">
                <TouchableOpacity onPress={() => toggleCase(doctorCase)}>
                  <View className="flex-row items-start justify-between">
                    <View className="flex-1 pr-3">
                      <Text className="text-white font-black">{doctorCase.patientName}</Text>
                      <Text className="text-slate-400 text-xs mt-1">{doctorCase.concern}</Text>
                      <Text className="text-slate-500 text-xs mt-1">
                        {doctorCase.requestType || 'avis'} · {statusLabels[doctorCase.status]}
                      </Text>
                    </View>
                    <View className="items-end">
                      <Text style={{ color: priorityColor(doctorCase.priority) }} className="text-[10px] font-black uppercase">
                        {doctorCase.priority ? priorityLabels[doctorCase.priority] : 'Routine'}
                      </Text>
                      <Ionicons name={expandedCaseId === doctorCase.id ? 'chevron-up' : 'chevron-down'} size={20} color="#FFFFFF" />
                    </View>
                  </View>
                </TouchableOpacity>

                {expandedCaseId === doctorCase.id && (
                  <View className="mt-4">
                    <View className="bg-white rounded-2xl p-3 mb-3">
                      <Text className="text-slate-500 text-xs font-black uppercase">Résumé eHosp</Text>
                      <Text className="text-slate-950 text-sm leading-5 mt-1">
                        {doctorCase.bridgeSummary?.aiSummary || doctorCase.concern}
                      </Text>
                    </View>

                    <View className="rounded-2xl border border-white/10 bg-black/25 p-3 mb-3">
                      <Text className="text-white font-black text-sm mb-2">Contexte patient transmis</Text>
                      {doctorCase.packet.identity.map(item => (
                        <Text key={item.label} className="text-slate-300 text-xs mb-1">{item.label}: {item.value}</Text>
                      ))}
                      {doctorCase.packet.medicalContext.slice(0, 5).map(item => (
                        <Text key={item.label} className="text-slate-400 text-xs mb-1">{item.label}: {item.value}</Text>
                      ))}
                    </View>

                    {!!doctorCase.bridgeSummary?.lastConversation?.length && (
                      <View className="rounded-2xl border border-white/10 bg-black/25 p-3 mb-3">
                        <Text className="text-white font-black text-sm mb-2">Derniers échanges IA</Text>
                        {doctorCase.bridgeSummary.lastConversation.slice(-5).map((message, index) => (
                          <View key={`${message.timestamp || index}`} className="border-t border-white/10 py-2">
                            <Text className="text-slate-500 text-[10px] font-black uppercase">{message.role === 'patient' ? 'Patient' : message.agent || 'eHosp IA'}</Text>
                            <Text className="text-slate-300 text-xs leading-4 mt-1">{message.text}</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {!!doctorCase.bridgeSummary?.attachments?.length && (
                      <View className="rounded-2xl border border-white/10 bg-black/25 p-3 mb-3">
                        <Text className="text-white font-black text-sm mb-2">Pièces jointes déclarées</Text>
                        {doctorCase.bridgeSummary.attachments.map((attachment, index) => (
                          <Text key={`${attachment.name}-${index}`} className="text-slate-300 text-xs mb-1">
                            {attachment.name} · {attachment.kind || 'document'} · {attachment.status || 'reçu'}
                          </Text>
                        ))}
                      </View>
                    )}

                    {renderCaseThread(doctorCase, 'doctor')}
                  </View>
                )}

                <TextInput value={responseDraft} onChangeText={setResponseDraft} placeholder="Réponse au patient" placeholderTextColor="#64748B" className="bg-black/25 border border-white/10 rounded-2xl text-white px-4 py-3 mt-3" />
                <TextInput value={actionDraft} onChangeText={setActionDraft} placeholder="Action proposée: consultation, urgence, examen..." placeholderTextColor="#64748B" className="bg-black/25 border border-white/10 rounded-2xl text-white px-4 py-3 mt-2" />
                <TextInput value={nextStepDraft} onChangeText={setNextStepDraft} placeholder="Optionnel: information ou document manquant" placeholderTextColor="#64748B" className="bg-black/25 border border-white/10 rounded-2xl text-white px-4 py-3 mt-2" />
                <TouchableOpacity onPress={() => respondToCase(doctorCase)} className="bg-white rounded-2xl p-3 items-center mt-3">
                  <Text className="text-slate-950 font-black text-xs">Répondre</Text>
                </TouchableOpacity>
              </View>
            ))}
            {cases.length === 0 && <Text className="text-slate-500 text-sm">Aucun dossier reçu.</Text>}
          </>
        )}

        {mode === 'admin' && (
          <>
            <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
              <View className="flex-row justify-between items-center mb-3">
                <Text className="text-white font-black text-lg">Admin plateforme</Text>
                <Text className={`text-xs font-black ${isAdmin ? 'text-white' : 'text-slate-500'}`}>{isAdmin ? 'ACTIF' : 'NON CRÉÉ'}</Text>
              </View>
              <Text className="text-slate-500 text-xs leading-4 mt-3">
                Accès réservé aux admins fondateurs sur leur profil principal. Les autres comptes et profils secondaires ne voient pas cet espace.
              </Text>
            </View>

            <View className="rounded-[28px] bg-white border border-white p-4 mb-5">
              <Text className="text-slate-500 text-xs font-black uppercase">Revenus eHosp</Text>
              <Text className="text-slate-950 text-3xl font-black mt-1">{adminBilling.platformWalletEuro} EUR</Text>
              <Text className="text-slate-600 text-xs leading-4 mt-1">
                {canTransferAdminFunds
                  ? `Fonds eHosp disponibles. Déjà transféré: ${adminBilling.platformTransferredEuro} EUR. À venir: ${adminBilling.platformPendingEuro} EUR.`
                  : `Lecture seule: fonds eHosp visibles, retrait réservé à ${ConsultationBillingService.ownerAdminEmail}.`}
              </Text>
              <TouchableOpacity
                onPress={transferAdminRevenue}
                disabled={!canTransferAdminFunds}
                className={`rounded-2xl p-3 items-center mt-4 ${canTransferAdminFunds ? 'bg-slate-950' : 'bg-slate-200'}`}
              >
                <Text className={`text-xs font-black ${canTransferAdminFunds ? 'text-white' : 'text-slate-500'}`}>
                  {canTransferAdminFunds ? 'Transférer vers le compte bancaire eHosp' : 'Retrait réservé au propriétaire'}
                </Text>
              </TouchableOpacity>
            </View>

            <Text className="text-white font-black text-lg mb-3">Médecins en attente</Text>
            {isAdmin && pendingDoctors.map(doctor => (
              <View key={doctor.uid} className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-3">
                <Text className="text-white font-bold">{doctor.name}</Text>
                <Text className="text-slate-500 text-xs">{doctor.specialty} · {doctor.city} · {doctor.email}</Text>
                <Text className="text-slate-500 text-xs mt-2">RPPS/ADELI: {doctor.verification?.rppsOrAdeli || 'Non renseigné'}</Text>
                {(doctor.verification?.documents || []).map(doc => (
                  <Text key={doc.id} className="text-slate-400 text-xs mt-1">{doc.label}: hash {doc.hash.slice(0, 12)}...</Text>
                ))}
                <TextInput value={reviewNote} onChangeText={setReviewNote} placeholder="Note admin" placeholderTextColor="#64748B" className="bg-black/25 border border-white/10 rounded-2xl text-white px-4 py-3 mt-3" />
                <View className="flex-row gap-x-2 mt-3">
                  <TouchableOpacity onPress={() => validateDoctor(doctor, 'approved')} className="flex-1 bg-white rounded-2xl p-3 items-center">
                    <Text className="text-slate-950 font-black text-xs">Valider</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => validateDoctor(doctor, 'rejected')} className="flex-1 bg-white/10 border border-white/10 rounded-2xl p-3 items-center">
                    <Text className="text-white font-black text-xs">Refuser</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            <Text className="text-white font-black text-lg mt-4 mb-3">Médecins validés par spécialité</Text>
            <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
              {Object.keys(counts).length === 0 ? (
                <Text className="text-slate-500 text-sm">Aucun médecin validé.</Text>
              ) : (
                Object.entries(counts).map(([key, count]) => (
                  <View key={key} className="flex-row justify-between border-b border-white/10 py-2">
                    <Text className="text-white font-bold">{key}</Text>
                    <Text className="text-slate-400">{count}</Text>
                  </View>
                ))
              )}
            </View>

            <Text className="text-white font-black text-lg mt-2 mb-3">Registre blockchain</Text>
            <View className="rounded-[28px] bg-white/5 border border-white/10 p-4 mb-5">
              <Text className="text-slate-400 text-xs leading-4 mb-3">
                Chaque inscription, validation, envoi de dossier et réponse est ancré dans une chaîne de hash SHA-256. C’est un registre d’audit local prêt à être relié à une blockchain publique.
              </Text>
              {auditEntries.slice(0, 6).map(entry => (
                <View key={entry.id} className="border-t border-white/10 py-2">
                  <Text className="text-white text-xs font-black">{entry.type}</Text>
                  <Text className="text-slate-500 text-xs mt-1">hash {entry.chainHash.slice(0, 18)}...</Text>
                </View>
              ))}
              {auditEntries.length === 0 && <Text className="text-slate-500 text-sm">Aucun événement audité.</Text>}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
