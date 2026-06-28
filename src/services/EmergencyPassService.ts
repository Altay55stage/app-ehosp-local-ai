import { HospitalIntakePacket } from './HospitalIntakeService';
import { HealthTwinBrief } from './HealthTwinService';

function line(label: string, value?: string | number | null) {
  return `${label}: ${value || 'Non renseigné'}`;
}

export class EmergencyPassService {
  static buildPayload(profile: any, packet: HospitalIntakePacket, twin: HealthTwinBrief) {
    const emergencyPayload = [
      'EHOSP EMERGENCY PASS',
      line('Généré', packet.generatedAt),
      line('Patient', profile?.name || 'Patient'),
      line('Date de naissance', profile?.birthDate),
      line('Âge calculé', profile?.age),
      line('Sexe', profile?.gender),
      line('Allergies', profile?.allergies),
      line('Traitements', profile?.medications),
      line('Antécédents', profile?.chronicConditions),
      line('Pays actuel', profile?.currentCountry),
      line('Readiness Health Twin', `${twin.readiness}%`),
      '',
      'SIGNAUX',
      ...packet.currentSignals.slice(0, 8).map(item => `${item.label}: ${item.value} (${item.source})`),
      '',
      'NOTE',
      "Ce pass ne diagnostique pas. Il accélère la transmission d'informations utiles à un professionnel de santé.",
    ].join('\n');

    return emergencyPayload.slice(0, 1800);
  }
}
