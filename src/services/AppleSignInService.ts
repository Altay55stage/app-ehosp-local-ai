import { NativeModules, Platform } from 'react-native';
import * as Crypto from 'expo-crypto';
import { auth, OAuthProvider, signInWithCredential } from './FirebaseService';

type EHospAppleAuthResponse = {
  identityToken: string;
  authorizationCode?: string;
  email?: string;
  fullName?: string;
};

type EHospAppleAuthModule = {
  signIn: (hashedNonce: string) => Promise<EHospAppleAuthResponse>;
};

const NativeAppleAuth = NativeModules.EHospAppleAuth as EHospAppleAuthModule | undefined;
const NONCE_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnopqrstuvwxyz-._';

function randomNonce(length = 32) {
  let nonce = '';
  for (let i = 0; i < length; i += 1) {
    nonce += NONCE_CHARS[Math.floor(Math.random() * NONCE_CHARS.length)];
  }
  return nonce;
}

export class AppleSignInService {
  static isAvailable() {
    return Platform.OS === 'ios' && Boolean(NativeAppleAuth);
  }

  static async signIn() {
    if (!this.isAvailable()) {
      throw new Error('Connexion Apple disponible sur iPhone et iPad.');
    }
    const rawNonce = randomNonce();
    const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
    const apple = await NativeAppleAuth!.signIn(hashedNonce);
    if (!apple.identityToken) {
      throw new Error('Apple n’a pas retourné de jeton sécurisé.');
    }
    const provider = new OAuthProvider('apple.com');
    const credential = provider.credential({
      idToken: apple.identityToken,
      rawNonce,
    });
    return signInWithCredential(auth, credential);
  }
}
