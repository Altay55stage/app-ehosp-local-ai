import './global.css';
import { useEffect, useRef, useState } from 'react';
import { Animated, Image, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Provider } from 'react-redux';
import { store } from './src/store/store';
import RootNavigator from './src/navigation/RootNavigator';

const logo = require('./assets/ehosp-logo.png');

export default function App() {
  const [showIntro, setShowIntro] = useState(true);
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.9)).current;
  const ring = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 380, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 7, tension: 70, useNativeDriver: true }),
      Animated.timing(ring, { toValue: 1, duration: 880, useNativeDriver: true }),
    ]).start();
    const timeout = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 260, useNativeDriver: true }).start(() => setShowIntro(false));
    }, 950);
    return () => clearTimeout(timeout);
  }, []);

  return (
    <Provider store={store}>
      <RootNavigator />
      {showIntro && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: '#0B0B0D',
            alignItems: 'center',
            justifyContent: 'center',
            opacity,
          }}
        >
          <Animated.View style={{ alignItems: 'center', transform: [{ scale }] }}>
            <Animated.View
              style={{
                position: 'absolute',
                width: 190,
                height: 190,
                borderRadius: 95,
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.20)',
                opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
                transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.78, 1.22] }) }],
              }}
            />
            <View style={{ width: 156, height: 156, borderRadius: 38, overflow: 'hidden', backgroundColor: '#FFFFFF' }}>
              <Image source={logo} style={{ width: '100%', height: '100%', transform: [{ scale: 1.18 }] }} resizeMode="cover" />
            </View>
            <Text style={{ color: '#FFFFFF', fontSize: 32, fontWeight: '900', textAlign: 'center', marginTop: 22 }}>eHosp</Text>
            <Text style={{ color: '#94A3B8', fontSize: 13, fontWeight: '700', textAlign: 'center', marginTop: 6 }}>
              Préparation santé intelligente
            </Text>
          </Animated.View>
        </Animated.View>
      )}
      <StatusBar style="light" />
    </Provider>
  );
}
