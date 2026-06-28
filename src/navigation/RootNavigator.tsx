import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSelector, useDispatch } from 'react-redux';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, db, ref, get, child } from '../services/FirebaseService';
import { setUser, setHasAcceptedConsent, setHasCompletedQuestionnaire, setLoading } from '../store/slices/authSlice';
import { resetChat } from '../store/slices/chatSlice';
import { RootState } from '../store/store';

import MainTabNavigator from './MainTabNavigator';
import AuthNavigator from './AuthNavigator';
import ProfileSelectionScreen from '../screens/auth/ProfileSelectionScreen';
import ConsentScreen from '../screens/onboarding/ConsentScreen';
import HealthQuestionnaireScreen from '../screens/onboarding/HealthQuestionnaireScreen';
import CGUScreen from '../screens/onboarding/CGUScreen';

const Stack = createNativeStackNavigator();

const linking: any = {
  prefixes: ['ehosp-app://'],
  config: {
    screens: {
      Main: {
        screens: {
          Actions: 'actions',
          Triage: 'sos',
          Chat: 'chat',
          Connected: 'connected',
          Home: 'home',
        },
      },
    },
  },
};

export default function RootNavigator() {
  const dispatch = useDispatch();
  const { isAuthenticated, activeProfileId, hasAcceptedConsent, hasCompletedQuestionnaire, loading } =
    useSelector((state: RootState) => state.auth);
  const [isInitializing, setIsInitializing] = useState(true);
  const [profileCalibrationLoading, setProfileCalibrationLoading] = useState(false);

  useEffect(() => {
    const subscriber = onAuthStateChanged(auth, (user) => {
      const initializeUserState = async () => {
        if (user) {
          dispatch(setUser({ uid: user.uid, email: user.email }));
          try {
            const dbRef = ref(db);
            const consentSnapshot = await get(child(dbRef, `users/${user.uid}/onboarding/consent`));
            dispatch(setHasAcceptedConsent(!!consentSnapshot.val()?.accepted));
            dispatch(setHasCompletedQuestionnaire(false));
          } catch {
            dispatch(setHasAcceptedConsent(false));
            dispatch(setHasCompletedQuestionnaire(false));
          } finally {
            dispatch(setLoading(false));
          }
        } else {
          dispatch(resetChat());
          dispatch(setUser(null));
          dispatch(setHasAcceptedConsent(false));
          dispatch(setHasCompletedQuestionnaire(false));
          dispatch(setLoading(false));
        }
        if (isInitializing) setIsInitializing(false);
      };

      initializeUserState();
    });
    return subscriber;
  }, []);

  useEffect(() => {
    const loadProfileCalibration = async () => {
      if (!isAuthenticated || !auth.currentUser?.uid || !activeProfileId) return;
      setProfileCalibrationLoading(true);
      try {
        const dbRef = ref(db);
        const profileQuestionnaire = await get(child(dbRef, `users/${auth.currentUser.uid}/profiles/${activeProfileId}/onboarding/questionnaire`));
        const legacyQuestionnaire = activeProfileId === 'main'
          ? await get(child(dbRef, `users/${auth.currentUser.uid}/onboarding/questionnaire`))
          : null;
        dispatch(setHasCompletedQuestionnaire(Boolean(profileQuestionnaire.val()?.completedAt || legacyQuestionnaire?.val()?.completedAt)));
      } catch {
        dispatch(setHasCompletedQuestionnaire(false));
      } finally {
        setProfileCalibrationLoading(false);
        dispatch(setLoading(false));
      }
    };

    loadProfileCalibration();
  }, [isAuthenticated, activeProfileId, dispatch]);

  if (isInitializing || (isAuthenticated && loading) || profileCalibrationLoading) {
    return (
      <View className="flex-1 justify-center items-center bg-dark">
        <ActivityIndicator size="large" color="#0EA5E9" />
      </View>
    );
  }

  return (
    <NavigationContainer linking={linking}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!isAuthenticated ? (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        ) : !hasAcceptedConsent ? (
          <>
            <Stack.Screen name="Consent" component={ConsentScreen} />
            <Stack.Screen name="CGU" component={CGUScreen} />
          </>
        ) : !activeProfileId ? (
          <Stack.Screen name="ProfileSelection" component={ProfileSelectionScreen} />
        ) : !hasCompletedQuestionnaire ? (
          <Stack.Screen name="HealthQuestionnaire" component={HealthQuestionnaireScreen} />
        ) : (
          <Stack.Screen name="Main" component={MainTabNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
