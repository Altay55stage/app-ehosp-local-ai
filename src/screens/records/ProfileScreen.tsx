import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Alert, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { MedicationPlan, updateProfile, clearProfile } from '../../store/slices/healthSlice';
import { setActiveProfileId } from '../../store/slices/authSlice';
import Input from '../../components/ui/Input';
import SelectInput from '../../components/ui/SelectInput';
import GradientButton from '../../components/ui/GradientButton';
import { db, ref, get, set, child } from '../../services/FirebaseService';
import { NotificationService } from '../../services/NotificationService';
import { Ionicons } from '@expo/vector-icons';
import BackButton from '../../components/ui/BackButton';
import { AccountPreferencesService } from '../../services/AccountPreferencesService';

const genders = ["Homme", "Femme", "Autre"];
const days = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const years = Array.from({ length: 121 }, (_, i) => String(new Date().getFullYear() - i));
const countries = [
  "France", "Belgique", "Suisse", "Canada", "Maroc", "Algérie", "Tunisie", 
  "Sénégal", "Côte d'Ivoire", "Cameroun", "Mali", "Madagascar", "Brésil", 
  "États-Unis", "Royaume-Uni", "Allemagne", "Espagne", "Italie", "Portugal", "Autre"
];

const medicationMoments = ['Matin', 'Midi', 'Soir', 'Coucher', 'Si besoin'];
const foodRules = ['Peu importe', 'Avant repas', 'Pendant repas', 'Après repas', 'À jeun'];
const frequencies = ['Tous les jours', '1 jour sur 2', 'Chaque semaine', 'Seulement si besoin', 'Selon ordonnance'];
const reminderTimes = ['Aucun', '07:00', '08:00', '12:00', '18:00', '20:00', '22:00'];
const languageOptions = AccountPreferencesService.languages.map(item => item.nativeLabel);

export default function ProfileScreen({ navigation }: any) {
  const dispatch = useDispatch();
  const profile = useSelector((state: RootState) => state.health.profile);
  const { user, activeProfileId } = useSelector((state: RootState) => state.auth);
  const [medDraft, setMedDraft] = useState<Omit<MedicationPlan, 'id'>>({
    name: '',
    dose: '',
    moment: 'Matin',
    foodRule: 'Peu importe',
    frequency: 'Tous les jours',
    reminderTime: 'Aucun',
  });

  useEffect(() => {
    loadMedicalRecord();
  }, [activeProfileId]);

  const loadMedicalRecord = async () => {
    if (!user || !activeProfileId) return;
    dispatch(clearProfile()); // Empêche le chevauchement des dossiers
    try {
      const dbRef = ref(db);
      // Load Medical Record
      const snapshot = await get(child(dbRef, `users/${user.uid}/profiles/${activeProfileId}/medicalRecord`));
      if (snapshot.exists()) {
        const data = snapshot.val();
        Object.keys(data).forEach(key => {
          dispatch(updateProfile({ [key]: data[key] }));
        });
      }
      
      // Load Profile Name
      const profileSnap = await get(child(dbRef, `users/${user.uid}/profiles/${activeProfileId}`));
      if (profileSnap.exists()) {
        const rawProfile = profileSnap.val();
        const profileUpdate: any = { name: rawProfile.name || '' };
        if (rawProfile.language) profileUpdate.language = rawProfile.language;
        dispatch(updateProfile(profileUpdate));
      }
    } catch (error) {
      console.error("Erreur chargement dossier médical", error);
    }
  };

  const formatBirthDate = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 8);
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
  };

  const calculateAge = (birthDate: string) => {
    const match = birthDate.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!match) return '';
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return '';
    const today = new Date();
    let age = today.getFullYear() - year;
    const hasBirthdayPassed = today.getMonth() > month - 1 || (today.getMonth() === month - 1 && today.getDate() >= day);
    if (!hasBirthdayPassed) age -= 1;
    return age >= 0 && age <= 120 ? String(age) : '';
  };

  const handleChange = (field: string, value: string) => {
    dispatch(updateProfile({ [field]: value }));
  };

  const medicationPlans = profile.medicationPlans || [];
  const medicationSummary = medicationPlans.length
    ? medicationPlans
      .map(item => `${item.name}${item.dose ? ` ${item.dose}` : ''} - ${item.moment}, ${item.frequency}, ${item.foodRule}${item.reminderTime && item.reminderTime !== 'Aucun' ? `, rappel ${item.reminderTime}` : ''}`)
      .join('; ')
    : profile.medications || '';

  const addMedicationPlan = () => {
    if (!medDraft.name.trim()) {
      Alert.alert('Traitement', 'Ajoutez au moins le nom du médicament.');
      return;
    }
    const nextPlan: MedicationPlan = {
      id: `${Date.now()}`,
      ...medDraft,
      name: medDraft.name.trim(),
      dose: medDraft.dose.trim(),
    };
    const nextPlans = [...medicationPlans, nextPlan];
    const nextSummary = nextPlans
      .map(item => `${item.name}${item.dose ? ` ${item.dose}` : ''} - ${item.moment}, ${item.frequency}, ${item.foodRule}${item.reminderTime && item.reminderTime !== 'Aucun' ? `, rappel ${item.reminderTime}` : ''}`)
      .join('; ');
    dispatch(updateProfile({ medicationPlans: nextPlans, medications: nextSummary }));
    setMedDraft({
      name: '',
      dose: '',
      moment: 'Matin',
      foodRule: 'Peu importe',
      frequency: 'Tous les jours',
      reminderTime: 'Aucun',
    });
  };

  const removeMedicationPlan = (id: string) => {
    const nextPlans = medicationPlans.filter(item => item.id !== id);
    const nextSummary = nextPlans
      .map(item => `${item.name}${item.dose ? ` ${item.dose}` : ''} - ${item.moment}, ${item.frequency}, ${item.foodRule}${item.reminderTime && item.reminderTime !== 'Aucun' ? `, rappel ${item.reminderTime}` : ''}`)
      .join('; ');
    dispatch(updateProfile({ medicationPlans: nextPlans, medications: nextSummary }));
  };

  const handleBirthDateChange = (value: string) => {
    const birthDate = formatBirthDate(value);
    dispatch(updateProfile({ birthDate, age: calculateAge(birthDate) }));
  };

  const birthDateParts = (profile.birthDate || '').split('/');
  const birthDay = birthDateParts[0] || '';
  const birthMonth = birthDateParts[1] || '';
  const birthYear = birthDateParts[2] || '';
  const languageBridge = AccountPreferencesService.bridgeFor(profile);

  const handleBirthDatePart = (part: 'day' | 'month' | 'year', value: string) => {
    const nextDay = part === 'day' ? value : birthDay;
    const nextMonth = part === 'month' ? value : birthMonth;
    const nextYear = part === 'year' ? value : birthYear;
    const birthDate = [nextDay, nextMonth, nextYear].filter(Boolean).join('/');
    dispatch(updateProfile({ birthDate, age: calculateAge(birthDate) }));
  };

  const handleSave = async () => {
    if (!user || !activeProfileId) return;
    try {
      // Save Medical Record
      if (profile.birthDate && !calculateAge(profile.birthDate)) {
        Alert.alert('Date de naissance', 'Entrez une date valide au format JJ/MM/AAAA, par exemple 28/07/2004.');
        return;
      }
      await set(ref(db, `users/${user.uid}/profiles/${activeProfileId}/medicalRecord`), {
        age: profile.age || '',
        birthDate: profile.birthDate || '',
        gender: profile.gender || '',
        weight: profile.weight || '',
        height: profile.height || '',
        chronicConditions: profile.chronicConditions || '',
        allergies: profile.allergies || '',
        medications: profile.medications || '',
        medicationPlans: profile.medicationPlans || [],
        birthCountry: profile.birthCountry || '',
        currentCountry: profile.currentCountry || '',
        language: profile.language || ''
      });

      // Update Profile Name
      const profileRef = ref(db, `users/${user.uid}/profiles/${activeProfileId}/name`);
      await set(profileRef, profile.name || '');
      await set(ref(db, `users/${user.uid}/profiles/${activeProfileId}/language`), profile.language || '');

      Alert.alert("Dossier enregistré", "Vos informations santé sont à jour.");
    } catch (error) {
      Alert.alert("Erreur", "Impossible d’enregistrer votre dossier pour le moment.");
    }
  };

  const handleSwitchProfile = () => {
    dispatch(setActiveProfileId(null));
  };

  const scheduleReminder = () => {
    const reminders = medicationPlans.filter(item => item.reminderTime && item.reminderTime !== 'Aucun');
    if (!reminders.length) {
      Alert.alert('Aucun rappel', 'Ajoutez une heure de rappel sur un traitement.');
      return;
    }
    Alert.alert(
      'Rappels de traitement',
      `Activer ${reminders.length} rappel(s) selon les heures choisies ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Activer',
          onPress: async () => {
            const granted = await NotificationService.requestPermissions();
            if (!granted) {
              Alert.alert('Permission refusée', 'Autorisez les notifications dans les Réglages.');
              return;
            }
            await Promise.all(reminders.map(item => {
              const [hour, minute] = (item.reminderTime || '08:00').split(':').map(Number);
              const body = `${item.name}${item.dose ? ` ${item.dose}` : ''} - ${item.foodRule}`;
              return NotificationService.scheduleMedicationReminder(body, hour, minute);
            }));
            Alert.alert('Rappels activés', 'eHosp utilisera les heures choisies pour chaque traitement.');
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0B0D' }}>
      <ScrollView className="flex-1 px-4">
        <View className="mt-5">
          <BackButton navigation={navigation} className="mb-0" />
        </View>
        <View className="rounded-[32px] bg-white p-5 mt-5 mb-5">
          <View className="flex-row items-start justify-between">
            <View className="flex-1 mr-4">
              <Text className="text-slate-500 text-xs font-black uppercase">Informations patient</Text>
              <Text className="text-slate-950 text-3xl font-black mt-1">Mon profil santé</Text>
              <Text className="text-slate-600 text-sm leading-5 mt-2">
                Remplissez seulement ce que vous connaissez. Ces infos aident à préparer une consultation.
              </Text>
            </View>
            <View className="w-14 h-14 rounded-2xl bg-slate-950 items-center justify-center">
              <Ionicons name="person-circle" size={28} color="#FFFFFF" />
            </View>
          </View>

          <TouchableOpacity onPress={handleSwitchProfile} className="bg-slate-950 rounded-2xl p-3 mt-5 flex-row items-center justify-center">
            <Ionicons name="swap-horizontal" size={18} color="#FFFFFF" />
            <Text className="text-white text-sm font-black ml-2">Changer de personne</Text>
          </TouchableOpacity>
        </View>

        <View className="bg-white/5 border border-white/10 rounded-3xl p-4 mb-5">
          <Text className="text-white font-black mb-1">Pourquoi remplir ce dossier ?</Text>
          <Text className="text-slate-400 text-sm leading-5">
            Allergies, traitements et antécédents sont les informations que l’accueil médical demande souvent en premier.
          </Text>
        </View>

        <Input 
          label="Nom" 
          placeholder="Ex: Jean" 
          value={profile.name}
          onChangeText={(val) => handleChange('name', val)}
        />
        
        <Text className="text-white mb-2 text-sm font-semibold ml-1">Date de naissance</Text>
        <View className="flex-row" style={{ gap: 8 }}>
          <View className="flex-1">
            <SelectInput
              label="Jour"
              placeholder="JJ"
              value={birthDay}
              options={days}
              onSelect={(val) => handleBirthDatePart('day', val)}
            />
          </View>
          <View className="flex-1">
            <SelectInput
              label="Mois"
              placeholder="MM"
              value={birthMonth}
              options={months}
              onSelect={(val) => handleBirthDatePart('month', val)}
            />
          </View>
          <View className="flex-1">
            <SelectInput
              label="Année"
              placeholder="AAAA"
              value={birthYear}
              options={years}
              onSelect={(val) => handleBirthDatePart('year', val)}
            />
          </View>
        </View>
        {profile.age ? (
          <Text className="text-slate-500 text-xs font-bold -mt-3 mb-4 ml-1">
            Âge calculé automatiquement: {profile.age} ans
          </Text>
        ) : null}
        
        <SelectInput 
          label="Sexe" 
          placeholder="Sélectionner le sexe" 
          value={profile.gender}
          options={genders}
          onSelect={(val) => handleChange('gender', val)}
        />

        <View className="flex-row justify-between">
          <View className="flex-1 mr-2">
            <SelectInput 
              label="Pays de Naissance" 
              placeholder="Sélectionner" 
              value={profile.birthCountry || ''}
              options={countries}
              onSelect={(val) => handleChange('birthCountry', val)}
            />
          </View>
          <View className="flex-1 ml-2">
            <SelectInput 
              label="Résidence Actuelle" 
              placeholder="Sélectionner" 
              value={profile.currentCountry || ''}
              options={countries}
              onSelect={(val) => handleChange('currentCountry', val)}
            />
          </View>
        </View>

        <SelectInput
          label="Langue IA de ce profil"
          placeholder="Utiliser la langue du compte"
          value={AccountPreferencesService.languageFor(profile.language).nativeLabel}
          options={languageOptions}
          onSelect={(label) => {
            const selected = AccountPreferencesService.languages.find(item => item.nativeLabel === label);
            handleChange('language', selected?.code || '');
          }}
        />
        <View className="rounded-3xl bg-white/5 border border-white/10 p-4 mb-5">
          <View className="flex-row items-start">
            <View className="w-11 h-11 rounded-2xl bg-white/10 items-center justify-center mr-3">
              <Ionicons name="language" size={21} color="#FFFFFF" />
            </View>
            <View className="flex-1">
              <Text className="text-white font-black">Pont langue hôpital</Text>
              <Text className="text-slate-400 text-xs leading-4 mt-1">
                {languageBridge.needsBridge
                  ? `eHosp vous explique en ${languageBridge.patientLanguage.nativeLabel}, puis prépare le résumé en ${languageBridge.hospitalLanguage.nativeLabel} pour l’accueil ou un médecin réel.`
                  : `eHosp utilisera ${languageBridge.patientLanguage.nativeLabel} pour le patient et les documents de transmission.`}
              </Text>
              <Text className="text-slate-500 text-xs leading-4 mt-2">{languageBridge.hospitalPhrase}</Text>
            </View>
          </View>
        </View>

        <View className="flex-row justify-between mt-2">
          <View className="flex-1 mr-2">
            <Input 
              label="Poids (kg)" 
              placeholder="Ex: 75" 
              keyboardType="numeric"
              value={profile.weight}
              onChangeText={(val) => handleChange('weight', val)}
            />
          </View>
          <View className="flex-1 ml-2">
            <Input 
              label="Taille (cm)" 
              placeholder="Ex: 180" 
              keyboardType="numeric"
              value={profile.height}
              onChangeText={(val) => handleChange('height', val)}
            />
          </View>
        </View>

        <Input 
          label="Maladies Chroniques" 
          placeholder="Ex: Diabète type 2, Asthme..." 
          value={profile.chronicConditions}
          onChangeText={(val) => handleChange('chronicConditions', val)}
        />

        <Input 
          label="Allergies Médicamenteuses" 
          placeholder="Ex: Pénicilline, Ibuprofène..." 
          value={profile.allergies}
          onChangeText={(val) => handleChange('allergies', val)}
        />

        <View className="mt-6 mb-12">
          <View className="bg-white/5 border border-white/10 rounded-3xl p-4 mt-4">
            <View className="flex-row items-start">
              <View className="w-12 h-12 rounded-2xl bg-white/10 items-center justify-center mr-4">
                <Ionicons name="medical" size={24} color="#FFFFFF" />
              </View>
              <View className="flex-1">
                <Text className="text-white font-black text-base">Mes traitements</Text>
                <Text className="text-slate-400 text-xs leading-4 mt-1">
                  Ajoutez les médicaments avec le bon moment, la dose et la consigne repas. Dr IA et la fiche médecin utiliseront ce résumé.
                </Text>
              </View>
            </View>

            <View className="bg-black/25 border border-white/10 rounded-3xl p-4 mt-4">
              <Input
                label="Médicament"
                placeholder="Ex: Metformine"
                value={medDraft.name}
                onChangeText={(value) => setMedDraft({ ...medDraft, name: value })}
              />
              <Input
                label="Dose"
                placeholder="Ex: 500 mg, 1 comprimé"
                value={medDraft.dose}
                onChangeText={(value) => setMedDraft({ ...medDraft, dose: value })}
              />
              <View className="flex-row" style={{ gap: 8 }}>
                <View className="flex-1">
                  <SelectInput
                    label="Moment"
                    value={medDraft.moment}
                    options={medicationMoments}
                    onSelect={(value) => setMedDraft({ ...medDraft, moment: value })}
                  />
                </View>
                <View className="flex-1">
                  <SelectInput
                    label="Fréquence"
                    value={medDraft.frequency}
                    options={frequencies}
                    onSelect={(value) => setMedDraft({ ...medDraft, frequency: value })}
                  />
                </View>
              </View>
              <View className="flex-row" style={{ gap: 8 }}>
                <View className="flex-1">
                  <SelectInput
                    label="Repas"
                    value={medDraft.foodRule}
                    options={foodRules}
                    onSelect={(value) => setMedDraft({ ...medDraft, foodRule: value })}
                  />
                </View>
                <View className="flex-1">
                  <SelectInput
                    label="Rappel"
                    value={medDraft.reminderTime || 'Aucun'}
                    options={reminderTimes}
                    onSelect={(value) => setMedDraft({ ...medDraft, reminderTime: value })}
                  />
                </View>
              </View>
              <TouchableOpacity onPress={addMedicationPlan} className="bg-white rounded-2xl p-4 items-center">
                <Text className="text-slate-950 font-black">Ajouter ce traitement</Text>
              </TouchableOpacity>
            </View>

            <View className="bg-black/25 border border-white/10 rounded-2xl p-3 mt-4">
              <Text className="text-slate-500 text-xs uppercase font-black mb-1">Traitements enregistrés</Text>
              {medicationPlans.length === 0 ? (
                <Text className="text-white text-sm leading-5">
                  {profile.medications || 'Aucun traitement renseigné pour le moment.'}
                </Text>
              ) : medicationPlans.map(item => (
                <View key={item.id} className="border-t border-white/10 py-3">
                  <View className="flex-row justify-between items-start">
                    <View className="flex-1 mr-3">
                      <Text className="text-white font-black">{item.name}</Text>
                      <Text className="text-slate-400 text-xs mt-1">{item.dose || 'Dose non précisée'}</Text>
                    </View>
                    <TouchableOpacity onPress={() => removeMedicationPlan(item.id)} className="bg-white/10 rounded-xl px-3 py-2">
                      <Ionicons name="trash-outline" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                  <View className="flex-row flex-wrap mt-3">
                    {[item.moment, item.frequency, item.foodRule, item.reminderTime && item.reminderTime !== 'Aucun' ? `Rappel ${item.reminderTime}` : 'Sans rappel'].map(chip => (
                      <View key={chip} className="bg-white/10 rounded-full px-2.5 py-1 mr-2 mb-2">
                        <Text className="text-white text-[10px] font-bold">{chip}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
            </View>

            <View className="bg-white rounded-2xl p-3 mt-4">
              <Text className="text-slate-500 text-xs uppercase font-black mb-1">Résumé pour Dr IA</Text>
              <Text className="text-slate-950 text-sm leading-5">
                {medicationSummary || 'Aucun traitement structuré.'}
              </Text>
            </View>

            <TouchableOpacity
              onPress={scheduleReminder}
              className="bg-white/10 border border-white/10 rounded-2xl p-4 items-center mt-4"
            >
              <Text className="text-white font-black">Activer les rappels choisis</Text>
              <Text className="text-slate-500 text-xs mt-1">Chaque traitement utilise son heure</Text>
            </TouchableOpacity>
          </View>

          <View className="mt-6">
            <GradientButton title="Enregistrer mon dossier" onPress={handleSave} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
