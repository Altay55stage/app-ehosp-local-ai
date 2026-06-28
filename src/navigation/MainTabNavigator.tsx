import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../store/store';
import { updateProfile, clearProfile } from '../store/slices/healthSlice';
import { db, ref, get, child } from '../services/FirebaseService';
import { ConnectedHealthStoreService } from '../services/ConnectedHealthStoreService';
import { NativeHealthDataService } from '../services/NativeHealthDataService';
import { AppReviewDemoService } from '../services/AppReviewDemoService';

import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HomeScreen from '../screens/home/HomeScreen';
import QuickActionsScreen from '../screens/actions/QuickActionsScreen';
import ConnectedHealthScreen from '../screens/connections/ConnectedHealthScreen';
import ChatScreen from '../screens/chat/ChatScreen';
import MedicalTimelineScreen from '../screens/records/MedicalTimelineScreen';
import FamilyScreen from '../screens/family/FamilyScreen';
import DossierHomeScreen from '../screens/records/DossierHomeScreen';
import ProfileScreen from '../screens/records/ProfileScreen';
import TriageScreen from '../screens/triage/TriageScreen';
import FeaturesScreen from '../screens/features/FeaturesScreen';
import HealthFollowUpScreen from '../screens/followup/HealthFollowUpScreen';
import DoctorPortalScreen from '../screens/doctor/DoctorPortalScreen';
import SentinelScreen from '../screens/sentinel/SentinelScreen';
import HospitalIntakeScreen from '../screens/sentinel/HospitalIntakeScreen';
import RedFlagSentinelScreen from '../screens/sentinel/RedFlagSentinelScreen';
import ReflexScreen from '../screens/reflex/ReflexScreen';
import HealthTwinScreen from '../screens/health/HealthTwinScreen';
import HealthOSAgentScreen from '../screens/health/HealthOSAgentScreen';
import DentalScreen from '../screens/dental/DentalScreen';
import DermatologyScreen from '../screens/dermatology/DermatologyScreen';
import HeartRateSensorScreen from '../screens/sensors/HeartRateSensorScreen';
import MedicationScannerScreen from '../screens/sensors/MedicationScannerScreen';
import SubscriptionScreen from '../screens/subscription/SubscriptionScreen';
import { Ionicons } from '@expo/vector-icons';
import { useEHospTranslation } from '../i18n/useEHospTranslation';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function HomeStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="HomeScreen" component={HomeScreen} />
      <Stack.Screen name="QuickActions" component={QuickActionsScreen} />
      <Stack.Screen name="HeartRate" component={HeartRateSensorScreen} />
      <Stack.Screen name="Scanner" component={MedicationScannerScreen} />
      <Stack.Screen name="Dental" component={DentalScreen} />
      <Stack.Screen name="Dermatology" component={DermatologyScreen} />
      <Stack.Screen name="Reflex" component={ReflexScreen} />
      <Stack.Screen name="HealthTwin" component={HealthTwinScreen} />
      <Stack.Screen name="HealthOSAgent" component={HealthOSAgentScreen} />
      <Stack.Screen name="HealthFollowUp" component={HealthFollowUpScreen} />
      <Stack.Screen name="HospitalIntake" component={HospitalIntakeScreen} />
      <Stack.Screen name="RedFlagSentinel" component={RedFlagSentinelScreen} />
      <Stack.Screen name="Subscription" component={SubscriptionScreen} />
    </Stack.Navigator>
  );
}

function AgentStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="FeaturesHome" component={FeaturesScreen} />
      <Stack.Screen name="HealthFollowUp" component={HealthFollowUpScreen} />
      <Stack.Screen name="DoctorPortal" component={DoctorPortalScreen} />
      <Stack.Screen name="HealthOSAgent" component={HealthOSAgentScreen} />
      <Stack.Screen name="HealthTwin" component={HealthTwinScreen} />
      <Stack.Screen name="SentinelHome" component={SentinelScreen} />
      <Stack.Screen name="Reflex" component={ReflexScreen} />
      <Stack.Screen name="HospitalIntake" component={HospitalIntakeScreen} />
      <Stack.Screen name="RedFlagSentinel" component={RedFlagSentinelScreen} />
      <Stack.Screen name="Scanner" component={MedicationScannerScreen} />
      <Stack.Screen name="Dental" component={DentalScreen} />
      <Stack.Screen name="Dermatology" component={DermatologyScreen} />
      <Stack.Screen name="Triage" component={TriageScreen} />
      <Stack.Screen name="Subscription" component={SubscriptionScreen} />
    </Stack.Navigator>
  );
}

function DossierStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="DossierHome" component={DossierHomeScreen} />
      <Stack.Screen name="Profile" component={ProfileScreen} />
      <Stack.Screen name="Timeline" component={MedicalTimelineScreen} />
      <Stack.Screen name="Family" component={FamilyScreen} />
      <Stack.Screen name="DoctorPortal" component={DoctorPortalScreen} />
      <Stack.Screen name="Subscription" component={SubscriptionScreen} />
    </Stack.Navigator>
  );
}

export default function MainTabNavigator() {
  const dispatch = useDispatch();
  const { user, activeProfileId } = useSelector((state: RootState) => state.auth);
  const { t } = useEHospTranslation();

  useEffect(() => {
    const loadProfileData = async () => {
      if (!user || !activeProfileId) return;
      try {
        dispatch(clearProfile());
        const dbRef = ref(db);
        await AppReviewDemoService.ensureDemoProfile(user.uid, user.email, activeProfileId);

        // Charge le dossier médical
        const snapshot = await get(child(dbRef, `users/${user.uid}/profiles/${activeProfileId}/medicalRecord`));
        if (snapshot.exists()) {
          dispatch(updateProfile(snapshot.val()));
        }

        // Charge le nom du profil (crucial pour le check isProfileIncomplete)
        const profileSnap = await get(child(dbRef, `users/${user.uid}/profiles/${activeProfileId}`));
        if (profileSnap.exists()) {
          const profileValue = profileSnap.val();
          const profilePatch: any = { name: profileValue.name || '' };
          if (profileValue.language) profilePatch.language = profileValue.language;
          if (profileValue.currentCountry) profilePatch.currentCountry = profileValue.currentCountry;
          dispatch(updateProfile(profilePatch));
        }
      } catch (error) {
        console.error("Erreur chargement profil global:", error);
      }
    };

    loadProfileData();
  }, [user, activeProfileId, dispatch]);

  useEffect(() => {
    const refreshAgentSignals = async () => {
      if (!user?.uid || !activeProfileId) return;
      try {
        const agentSnap = await get(child(ref(db), `users/${user.uid}/profiles/${activeProfileId}/agentSettings/sentinel`));
        if (!agentSnap.val()?.enabled) return;
        const snapshot = await NativeHealthDataService.requestAndReadLatest();
        await ConnectedHealthStoreService.save(user.uid, activeProfileId, snapshot);
      } catch (error) {
        console.log('Agent santé: synchronisation silencieuse indisponible', error);
      }
    };

    refreshAgentSignals();
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') refreshAgentSignals();
    }, 60 * 1000);
    return () => clearInterval(interval);
  }, [user?.uid, activeProfileId]);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#0B0B0D',
          borderTopColor: '#262626',
          height: 76,
          paddingTop: 8,
          paddingBottom: 14,
        },
        tabBarLabelStyle: {
          fontSize: 9,
          fontWeight: '700',
        },
        tabBarItemStyle: {
          paddingVertical: 2,
        },
        tabBarActiveTintColor: '#FFFFFF',
        tabBarInactiveTintColor: '#A3A3A3',
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: any;
          if (route.name === 'Home') iconName = focused ? 'home' : 'home-outline';
          else if (route.name === 'Actions') iconName = focused ? 'flash' : 'flash-outline';
          else if (route.name === 'Connected') iconName = focused ? 'watch' : 'watch-outline';
          else if (route.name === 'Agent') iconName = focused ? 'apps' : 'apps-outline';
          else if (route.name === 'Chat') iconName = focused ? 'chatbubble-ellipses' : 'chatbubble-ellipses-outline';
          else if (route.name === 'Triage') iconName = focused ? 'medical' : 'medical-outline';
          else if (route.name === 'Dossier') iconName = focused ? 'folder' : 'folder-outline';
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeStack} options={{ tabBarLabel: t('nav.home') }} />
      <Tab.Screen name="Chat" component={ChatScreen} options={{ tabBarLabel: t('nav.ai') }} />
      <Tab.Screen name="Agent" component={AgentStack} options={{ tabBarLabel: t('nav.hospital') }} />
      <Tab.Screen name="Triage" component={TriageScreen} options={{ tabBarLabel: t('nav.sos') }} />
      <Tab.Screen name="Dossier" component={DossierStack} options={{ tabBarLabel: t('nav.records') }} />
      <Tab.Screen name="Connected" component={ConnectedHealthScreen} options={{ tabBarLabel: t('nav.connected') }} />
    </Tab.Navigator>
  );
}
