import { SentinelBrief } from './SentinelService';
import { AccountPreferencesService } from './AccountPreferencesService';

export interface HospitalIntakePacket {
  generatedAt: string;
  identity: Array<{ label: string; value: string }>;
  medicalContext: Array<{ label: string; value: string }>;
  currentSignals: Array<{ label: string; value: string; source: string }>;
  orientation: string[];
  missing: string[];
  languageBridge?: {
    patientLanguage: string;
    hospitalLanguage: string;
    phrase: string;
    needsBridge: boolean;
  };
}

function display(value?: string | number | null) {
  if (value === undefined || value === null || value === '') return 'Non renseigné';
  return String(value);
}

export class HospitalIntakeService {
  static buildPacket(profile: any, vitals: any, brief: SentinelBrief): HospitalIntakePacket {
    const bridge = AccountPreferencesService.bridgeFor(profile);
    const missing = [
      ['Date de naissance', profile.birthDate],
      ['Âge calculé', profile.age],
      ['Sexe', profile.gender],
      ['Allergies', profile.allergies],
      ['Traitements', profile.medications],
      ['Antécédents', profile.chronicConditions],
      ['Pays actuel', profile.currentCountry],
    ]
      .filter(([, value]) => !value)
      .map(([label]) => label as string);

    const orientation = [
      "Présenter cette fiche à l'accueil médical ou au professionnel de santé.",
      "Ne pas utiliser cette fiche comme diagnostic autonome.",
      brief.level === 'urgent'
        ? "Signal prioritaire: appeler les urgences si les symptômes sont sévères ou brutaux."
        : "Aucun diagnostic automatique: la fiche sert à accélérer l'accueil et la transmission.",
    ];

    return {
      generatedAt: new Date().toLocaleString(),
      identity: [
        { label: 'Patient', value: display(profile.name || 'Patient') },
        { label: 'Date de naissance', value: display(profile.birthDate) },
        { label: 'Âge calculé', value: display(profile.age) },
        { label: 'Sexe', value: display(profile.gender) },
        { label: 'Pays actuel', value: display(profile.currentCountry) },
      ],
      medicalContext: [
        { label: 'Allergies', value: display(profile.allergies) },
        { label: 'Traitements', value: display(profile.medications) },
        { label: 'Antécédents', value: display(profile.chronicConditions) },
        { label: 'Poids', value: profile.weight ? `${profile.weight} kg` : 'Non renseigné' },
        { label: 'Taille', value: profile.height ? `${profile.height} cm` : 'Non renseigné' },
      ],
      currentSignals: [
        ...brief.signals.map(signal => ({
          label: signal.label,
          value: `${signal.value} · ${signal.status}`,
          source: signal.source,
        })),
        {
          label: 'Fréquence cardiaque',
          value: vitals?.heartRate ? `${vitals.heartRate} BPM` : 'Non mesurée',
          source: vitals?.heartRate ? 'Mesure eHosp enregistrée' : 'Aucune source réelle connectée',
        },
      ],
      orientation,
      missing,
      languageBridge: {
        patientLanguage: bridge.patientLanguage.nativeLabel,
        hospitalLanguage: bridge.hospitalLanguage.nativeLabel,
        phrase: bridge.hospitalPhrase,
        needsBridge: bridge.needsBridge,
      },
    };
  }
}
