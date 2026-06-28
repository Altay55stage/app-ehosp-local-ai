import { child, db, get, ref, set } from './FirebaseService';

const REVIEW_EMAILS = ['apple.review@ehosp.fr'];

export class AppReviewDemoService {
  static isReviewAccount(email?: string | null) {
    return Boolean(email && REVIEW_EMAILS.includes(email.toLowerCase()));
  }

  static async ensureDemoProfile(uid: string, email?: string | null, activeProfileId = 'main') {
    if (!this.isReviewAccount(email)) return;
    const profileId = activeProfileId || 'main';
    const profilePath = `users/${uid}/profiles/${profileId}`;
    const medicalPath = `${profilePath}/medicalRecord`;
    const profileSnap = await get(child(ref(db), profilePath));
    const medicalSnap = await get(child(ref(db), medicalPath));
    const profile = profileSnap.exists() ? profileSnap.val() : {};
    const medical = medicalSnap.exists() ? medicalSnap.val() : {};

    await set(ref(db, profilePath), {
      ...profile,
      name: profile.name || 'Apple Review',
      relation: profile.relation || 'Compte de vérification',
      language: profile.language || 'fr',
      currentCountry: profile.currentCountry || 'France',
      updatedAt: Date.now(),
    });

    await set(ref(db, medicalPath), {
      ...medical,
      name: medical.name || profile.name || 'Apple Review',
      birthDate: medical.birthDate || '01/01/1990',
      age: medical.age || '36',
      gender: medical.gender || 'Non précisé',
      birthCountry: medical.birthCountry || 'France',
      currentCountry: medical.currentCountry || 'France',
      allergies: medical.allergies || 'Aucune allergie connue déclarée',
      medications: medical.medications || 'Aucun traitement déclaré',
      chronicConditions: medical.chronicConditions || 'Aucun antécédent déclaré',
      updatedAt: Date.now(),
    });
  }
}
