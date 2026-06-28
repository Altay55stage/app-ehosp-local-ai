import { child, db, get, ref, set } from './FirebaseService';

export interface AIConsentRecord {
  accepted: boolean;
  provider: 'Mistral AI';
  dataShared: string[];
  acceptedAt: number;
  version: string;
}

export class AIConsentService {
  static readonly version = '2026-06-ai-third-party-consent';
  static readonly provider = 'Mistral AI' as const;

  static dataCategories() {
    return [
      'message saisi dans Dr IA',
      'pièces jointes médicales choisies par l’utilisateur',
      'profil santé utile: âge, sexe, pays, traitements, allergies, antécédents',
      'calibration IA et contexte familial si renseignés',
      'signaux connectés seulement si l’utilisateur les a autorisés',
    ];
  }

  static async read(uid: string): Promise<AIConsentRecord | null> {
    const snapshot = await get(child(ref(db), `users/${uid}/privacy/aiThirdPartyConsent`));
    if (!snapshot.exists()) return null;
    return snapshot.val() as AIConsentRecord;
  }

  static async hasValidConsent(uid: string) {
    const consent = await this.read(uid);
    return Boolean(consent?.accepted && consent.provider === this.provider && consent.version === this.version);
  }

  static async accept(uid: string) {
    const record: AIConsentRecord = {
      accepted: true,
      provider: this.provider,
      dataShared: this.dataCategories(),
      acceptedAt: Date.now(),
      version: this.version,
    };
    await set(ref(db, `users/${uid}/privacy/aiThirdPartyConsent`), record);
    return record;
  }
}
