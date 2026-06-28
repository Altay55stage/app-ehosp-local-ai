import { Platform } from 'react-native';
import Constants from 'expo-constants';

export interface NativeHealthMetric {
  id: string;
  label: string;
  value: string;
  numericValue?: number;
  source: 'HealthKit' | 'Health Connect' | 'eHosp';
  measuredAt?: string;
}

export interface NativeHealthSnapshot {
  connected: boolean;
  provider: 'HealthKit' | 'Health Connect' | 'none';
  metrics: NativeHealthMetric[];
  error?: string;
}

export interface HealthDataSourceStatus {
  id: string;
  name: string;
  status: 'connected' | 'setup_required' | 'unavailable';
  detail: string;
}

export class NativeHealthDataService {
  static isExpoGo() {
    return Constants.appOwnership === 'expo';
  }

  static getSourceStatuses(): HealthDataSourceStatus[] {
    return [
      {
        id: 'ehosp',
        name: 'Données eHosp',
        status: 'connected',
        detail: 'Profil, traitements, allergies, symptômes et mesures saisies dans l’app.',
      },
      {
        id: 'healthkit',
        name: 'Apple Santé',
        status: Platform.OS === 'ios' ? 'setup_required' : 'unavailable',
        detail: Platform.OS === 'ios'
          ? 'Autorisez les catégories Apple Santé pour relier pouls, pas, sommeil et HRV si disponibles.'
          : 'Disponible uniquement sur iPhone.',
      },
      {
        id: 'healthconnect',
        name: 'Health Connect',
        status: Platform.OS === 'android' ? 'setup_required' : 'unavailable',
        detail: Platform.OS === 'android'
          ? 'Autorisez Health Connect pour lire les données partagées par les montres et applications compatibles.'
          : 'Disponible uniquement sur Android.',
      },
    ];
  }

  static async requestAndReadLatest(): Promise<NativeHealthSnapshot> {
    if (this.isExpoGo()) {
      return {
        connected: false,
        provider: 'none',
        metrics: [],
        error: 'La connexion santé native nécessite une installation complète de l’app et l’accord du patient.',
      };
    }

    if (Platform.OS === 'ios') {
      return this.readHealthKit();
    }

    if (Platform.OS === 'android') {
      return this.readHealthConnect();
    }

    return {
      connected: false,
      provider: 'none',
      metrics: [],
      error: 'Les données santé natives ne sont pas disponibles sur cette plateforme.',
    };
  }

  private static friendlyNativeError(provider: 'HealthKit' | 'Health Connect', message?: string) {
    if (/NitroModules|Turbo\/Native|requestAuthorization|native module|could not be found|Cannot find/i.test(message || '')) {
      return `${provider} n’a pas encore fourni de données lisibles. Vérifiez les autorisations santé du profil.`;
    }
    return message || `${provider} demande une autorisation du patient.`;
  }

  private static async readHealthKit(): Promise<NativeHealthSnapshot> {
    try {
      const healthkit = await import('@kingstinct/react-native-healthkit');
      const toRead = [
        'HKQuantityTypeIdentifierHeartRate',
        'HKQuantityTypeIdentifierRestingHeartRate',
        'HKQuantityTypeIdentifierStepCount',
        'HKQuantityTypeIdentifierHeartRateVariabilitySDNN',
        'HKQuantityTypeIdentifierOxygenSaturation',
        'HKCategoryTypeIdentifierSleepAnalysis',
      ];

      const granted = await healthkit.requestAuthorization({ toRead: toRead as any });
      if (!granted) {
        return {
          connected: false,
          provider: 'HealthKit',
          metrics: [],
          error: 'Permission HealthKit refusée.',
        };
      }

      const latestHeartRate = await this.latestHealthKitQuantity(
        healthkit,
        'HKQuantityTypeIdentifierHeartRate',
        'count/min'
      );
      const latestRestingHeartRate = await this.latestHealthKitQuantity(
        healthkit,
        'HKQuantityTypeIdentifierRestingHeartRate',
        'count/min'
      );
      const latestSteps = await this.latestHealthKitQuantity(
        healthkit,
        'HKQuantityTypeIdentifierStepCount',
        'count'
      );
      const latestHrv = await this.latestHealthKitQuantity(
        healthkit,
        'HKQuantityTypeIdentifierHeartRateVariabilitySDNN',
        'ms'
      );
      const heartRateAverage7d = await this.aggregateHealthKitQuantity(
        healthkit,
        'HKQuantityTypeIdentifierHeartRate',
        'count/min',
        'average'
      );
      const restingAverage7d = await this.aggregateHealthKitQuantity(
        healthkit,
        'HKQuantityTypeIdentifierRestingHeartRate',
        'count/min',
        'average'
      );
      const steps7d = await this.aggregateHealthKitQuantity(
        healthkit,
        'HKQuantityTypeIdentifierStepCount',
        'count',
        'sum'
      );
      const hrvAverage7d = await this.aggregateHealthKitQuantity(
        healthkit,
        'HKQuantityTypeIdentifierHeartRateVariabilitySDNN',
        'ms',
        'average'
      );
      const oxygen = await this.latestHealthKitQuantity(
        healthkit,
        'HKQuantityTypeIdentifierOxygenSaturation',
        '%'
      );

      const metrics = [
        latestHeartRate && this.metric('heartRate', 'Fréquence cardiaque', latestHeartRate, 'BPM', 'HealthKit'),
        latestRestingHeartRate && this.metric('restingHeartRate', 'Pouls au repos', latestRestingHeartRate, 'BPM', 'HealthKit'),
        latestSteps && this.metric('steps', 'Pas récents', latestSteps, 'pas', 'HealthKit'),
        latestHrv && this.metric('hrv', 'Variabilité cardiaque', latestHrv, 'ms', 'HealthKit'),
        heartRateAverage7d && this.metric('heartRateAverage7d', 'Pouls moyen 7 jours', heartRateAverage7d, 'BPM', 'HealthKit'),
        restingAverage7d && this.metric('restingHeartRateAverage7d', 'Pouls repos moyen 7 jours', restingAverage7d, 'BPM', 'HealthKit'),
        steps7d && this.metric('steps7d', 'Pas cumulés 7 jours', steps7d, 'pas', 'HealthKit'),
        hrvAverage7d && this.metric('hrvAverage7d', 'HRV moyenne 7 jours', hrvAverage7d, 'ms', 'HealthKit'),
        oxygen && this.metric('oxygenSaturation', 'Oxygène sanguin', oxygen.value <= 1 ? { ...oxygen, value: oxygen.value * 100 } : oxygen, '%', 'HealthKit'),
      ].filter(Boolean) as NativeHealthMetric[];

      return { connected: true, provider: 'HealthKit', metrics };
    } catch (error: any) {
      return {
        connected: false,
        provider: 'HealthKit',
        metrics: [],
        error: this.friendlyNativeError('HealthKit', error?.message),
      };
    }
  }

  private static async latestHealthKitQuantity(
    healthkit: any,
    identifier: string,
    unit: string
  ): Promise<{ value: number; measuredAt?: string } | null> {
    const samples = await healthkit.queryQuantitySamples(identifier, {
      limit: 1,
      ascending: false,
      unit,
    });

    const sample = samples?.[0];
    if (!sample) return null;

    return {
      value: Math.round(Number(sample.quantity) * 10) / 10,
      measuredAt: sample.endDate || sample.startDate,
    };
  }

  private static async aggregateHealthKitQuantity(
    healthkit: any,
    identifier: string,
    unit: string,
    mode: 'average' | 'sum'
  ): Promise<{ value: number; measuredAt?: string } | null> {
    const now = new Date();
    const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const samples = await healthkit.queryQuantitySamples(identifier, {
      from: since.toISOString(),
      to: now.toISOString(),
      limit: 250,
      ascending: false,
      unit,
    });
    if (!Array.isArray(samples) || samples.length === 0) return null;
    const values = samples.map((sample: any) => Number(sample.quantity)).filter(Number.isFinite);
    if (!values.length) return null;
    const value = mode === 'sum'
      ? values.reduce((sum: number, item: number) => sum + item, 0)
      : values.reduce((sum: number, item: number) => sum + item, 0) / values.length;
    return {
      value: Math.round(value * 10) / 10,
      measuredAt: `7 derniers jours (${values.length} mesure${values.length > 1 ? 's' : ''})`,
    };
  }

  private static async readHealthConnect(): Promise<NativeHealthSnapshot> {
    try {
      const healthConnect = await import('react-native-health-connect');
      const initialized = await healthConnect.initialize();
      if (!initialized) {
        return {
          connected: false,
          provider: 'Health Connect',
          metrics: [],
          error: 'Health Connect non initialisé sur cet appareil.',
        };
      }

      await healthConnect.requestPermission([
        { accessType: 'read', recordType: 'HeartRate' },
        { accessType: 'read', recordType: 'RestingHeartRate' },
        { accessType: 'read', recordType: 'Steps' },
        { accessType: 'read', recordType: 'SleepSession' },
        { accessType: 'read', recordType: 'RespiratoryRate' },
        { accessType: 'read', recordType: 'OxygenSaturation' },
      ]);

      const now = new Date();
      const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const range = { timeRangeFilter: { operator: 'between' as const, startTime: since.toISOString(), endTime: now.toISOString() } };

      const heartRate = await healthConnect.readRecords('HeartRate', range);
      const restingHeartRate = await healthConnect.readRecords('RestingHeartRate', range);
      const steps = await healthConnect.readRecords('Steps', range);
      const respiratoryRate = await healthConnect.readRecords('RespiratoryRate', range);
      const oxygenSaturation = await healthConnect.readRecords('OxygenSaturation', range);

      const latestHeartRate = heartRate.records?.flatMap((record: any) => record.samples || []).slice(-1)[0];
      const heartRateSamples = heartRate.records?.flatMap((record: any) => record.samples || []) || [];
      const latestResting = restingHeartRate.records?.slice(-1)[0] as any;
      const restingSamples = restingHeartRate.records || [];
      const totalSteps = steps.records?.reduce((sum: number, record: any) => sum + Number(record.count || 0), 0);
      const latestRespiratory = respiratoryRate.records?.slice(-1)[0] as any;
      const latestOxygen = oxygenSaturation.records?.slice(-1)[0] as any;
      const average = (values: number[]) => values.length
        ? Math.round((values.reduce((sum, item) => sum + item, 0) / values.length) * 10) / 10
        : null;
      const heartRateAverage = average(heartRateSamples.map((sample: any) => Number(sample.beatsPerMinute)).filter(Number.isFinite));
      const restingAverage = average(restingSamples.map((record: any) => Number(record.beatsPerMinute)).filter(Number.isFinite));

      const metrics = [
        latestHeartRate && this.metric('heartRate', 'Fréquence cardiaque', { value: latestHeartRate.beatsPerMinute, measuredAt: latestHeartRate.time }, 'BPM', 'Health Connect'),
        latestResting && this.metric('restingHeartRate', 'Pouls au repos', { value: latestResting.beatsPerMinute, measuredAt: latestResting.time }, 'BPM', 'Health Connect'),
        totalSteps ? this.metric('steps', 'Pas 7 derniers jours', { value: totalSteps }, 'pas', 'Health Connect') : null,
        latestRespiratory && this.metric('respiratoryRate', 'Fréquence respiratoire', { value: latestRespiratory.rate, measuredAt: latestRespiratory.time }, '/min', 'Health Connect'),
        latestOxygen && this.metric('oxygenSaturation', 'Oxygène sanguin', { value: latestOxygen.percentage ? Number(latestOxygen.percentage) * 100 : Number(latestOxygen.value), measuredAt: latestOxygen.time }, '%', 'Health Connect'),
        heartRateAverage && this.metric('heartRateAverage7d', 'Pouls moyen 7 jours', { value: heartRateAverage, measuredAt: `7 derniers jours (${heartRateSamples.length} mesure${heartRateSamples.length > 1 ? 's' : ''})` }, 'BPM', 'Health Connect'),
        restingAverage && this.metric('restingHeartRateAverage7d', 'Pouls repos moyen 7 jours', { value: restingAverage, measuredAt: `7 derniers jours (${restingSamples.length} mesure${restingSamples.length > 1 ? 's' : ''})` }, 'BPM', 'Health Connect'),
      ].filter(Boolean) as NativeHealthMetric[];

      return { connected: true, provider: 'Health Connect', metrics };
    } catch (error: any) {
      return {
        connected: false,
        provider: 'Health Connect',
        metrics: [],
        error: this.friendlyNativeError('Health Connect', error?.message),
      };
    }
  }

  private static metric(
    id: string,
    label: string,
    measurement: { value: number; measuredAt?: string },
    unit: string,
    source: 'HealthKit' | 'Health Connect'
  ): NativeHealthMetric {
    const rounded = Math.round(Number(measurement.value) * 10) / 10;
    return {
      id,
      label,
      numericValue: rounded,
      value: `${rounded} ${unit}`,
      source,
      measuredAt: measurement.measuredAt,
    };
  }
}
