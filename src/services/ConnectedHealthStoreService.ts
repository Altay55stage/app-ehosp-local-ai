import { child, db, get, ref, set } from './FirebaseService';
import { NativeHealthMetric, NativeHealthSnapshot } from './NativeHealthDataService';

export interface ConnectedHealthRecord {
  provider: NativeHealthSnapshot['provider'];
  connected: boolean;
  metrics: NativeHealthMetric[];
  updatedAt: number;
}

export class ConnectedHealthStoreService {
  static async save(uid: string, profileId: string, snapshot: NativeHealthSnapshot) {
    const record: ConnectedHealthRecord = {
      provider: snapshot.provider,
      connected: snapshot.connected,
      metrics: Array.isArray(snapshot.metrics) ? snapshot.metrics : [],
      updatedAt: Date.now(),
    };
    await set(ref(db, `users/${uid}/profiles/${profileId}/connectedHealth/latest`), record);
    return record;
  }

  static async read(uid: string, profileId: string): Promise<ConnectedHealthRecord | null> {
    const snapshot = await get(child(ref(db), `users/${uid}/profiles/${profileId}/connectedHealth/latest`));
    if (!snapshot.exists()) return null;
    const value = snapshot.val() as Partial<ConnectedHealthRecord>;
    return {
      provider: value.provider || 'none',
      connected: Boolean(value.connected),
      metrics: Array.isArray(value.metrics) ? value.metrics : [],
      updatedAt: value.updatedAt || 0,
    };
  }

  static summarize(record: ConnectedHealthRecord | null) {
    const metricsList = Array.isArray(record?.metrics) ? record.metrics : [];
    if (!record || !metricsList.length) {
      return 'Aucun signal HealthKit/Health Connect stocké pour ce profil.';
    }
    const metrics = metricsList
      .map(metric => `${metric.label}: ${metric.value} (${metric.source}${metric.measuredAt ? `, ${metric.measuredAt}` : ''})`)
      .join('; ');
    return `Source connectée: ${record.provider}. Dernière mise à jour: ${new Date(record.updatedAt).toLocaleString('fr-FR')}. Signaux réels: ${metrics}.`;
  }
}
