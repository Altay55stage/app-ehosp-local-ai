import { child, db, get, ref, set } from './FirebaseService';

export type EHospLanguageCode = 'fr' | 'tr';

export interface EHospLanguage {
  code: EHospLanguageCode;
  label: string;
  nativeLabel: string;
  hospitalLabel: string;
  speechLocale: string;
  transcriptionCode: string;
  promptInstruction: string;
}

export interface AccountPreferences {
  uid: string;
  language: EHospLanguageCode;
  updatedAt: number;
}

export class AccountPreferencesService {
  static languages: EHospLanguage[] = [
    {
      code: 'fr',
      label: 'Français',
      nativeLabel: 'Français',
      hospitalLabel: 'français',
      speechLocale: 'fr-FR',
      transcriptionCode: 'fr',
      promptInstruction: 'Réponds en français clair, simple et rassurant.',
    },
    {
      code: 'tr',
      label: 'Turc',
      nativeLabel: 'Türkçe',
      hospitalLabel: 'turc',
      speechLocale: 'tr-TR',
      transcriptionCode: 'tr',
      promptInstruction: 'Türkçe, sade, anlaşılır ve güven verici bir dille yanıt ver.',
    },
  ];

  static defaultLanguage: EHospLanguageCode = 'fr';

  static languageFor(code?: string | null): EHospLanguage {
    return this.languages.find(item => item.code === code) || this.languages[0];
  }

  static countryLanguageFor(country?: string | null): EHospLanguage {
    const normalized = (country || '').trim().toLowerCase();
    if (['turquie', 'turkey', 'türkiye'].includes(normalized)) return this.languageFor('tr');
    return this.languageFor('fr');
  }

  static bridgeFor(profile?: any, accountLanguage?: EHospLanguage) {
    const patientLanguage = this.languageFor(profile?.language || accountLanguage?.code || this.defaultLanguage);
    const hospitalLanguage = this.countryLanguageFor(profile?.currentCountry);
    const needsBridge = patientLanguage.code !== hospitalLanguage.code;
    const patientName = profile?.name || 'Patient';

    return {
      patientLanguage,
      hospitalLanguage,
      needsBridge,
      title: needsBridge
        ? `${patientLanguage.nativeLabel} → ${hospitalLanguage.nativeLabel}`
        : hospitalLanguage.nativeLabel,
      patientInstruction: needsBridge
        ? `Explique d'abord en ${patientLanguage.hospitalLabel} pour le patient, puis prépare une phrase courte en ${hospitalLanguage.hospitalLabel} que le patient peut montrer à l'hôpital ou au médecin réel.`
        : `Réponds en ${patientLanguage.hospitalLabel} clair.`,
      hospitalPhrase: needsBridge
        ? `Bonjour, je m'appelle ${patientName}. Je parle mieux ${patientLanguage.hospitalLabel}. Voici le résumé eHosp en ${hospitalLanguage.hospitalLabel} pour faciliter l'accueil médical.`
        : `Bonjour, je m'appelle ${patientName}. Voici mon résumé eHosp pour faciliter l'accueil médical.`,
    };
  }

  static empty(uid: string): AccountPreferences {
    return {
      uid,
      language: this.defaultLanguage,
      updatedAt: Date.now(),
    };
  }

  static async read(uid: string): Promise<AccountPreferences> {
    const snapshot = await get(child(ref(db), `users/${uid}/accountPreferences`));
    if (!snapshot.exists()) return this.empty(uid);
    const value = snapshot.val() as Partial<AccountPreferences>;
    return {
      ...this.empty(uid),
      ...value,
      language: this.languageFor(value.language).code,
    };
  }

  static async saveLanguage(uid: string, language: EHospLanguageCode) {
    const current = await this.read(uid);
    const next = {
      ...current,
      language: this.languageFor(language).code,
      updatedAt: Date.now(),
    };
    await set(ref(db, `users/${uid}/accountPreferences`), next);
    return next;
  }

  static async resolveLanguage(uid?: string, activeProfileId?: string | null): Promise<EHospLanguage> {
    if (!uid) return this.languageFor(this.defaultLanguage);
    const account = await this.read(uid);
    if (!activeProfileId) return this.languageFor(account.language);

    const profileSnap = await get(child(ref(db), `users/${uid}/profiles/${activeProfileId}`));
    const profileLanguage = profileSnap.exists() ? profileSnap.val()?.language : undefined;
    return this.languageFor(profileLanguage || account.language);
  }
}
