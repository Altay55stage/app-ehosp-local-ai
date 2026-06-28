export class NotificationService {
  static async requestPermissions(): Promise<boolean> {
    return true;
  }

  static async scheduleMedicationReminder(
    medicationName: string,
    hour: number,
    minute: number
  ): Promise<string> {
    return `local-medication-${medicationName}-${hour}-${minute}-${Date.now()}`;
  }

  static async cancelAllReminders(): Promise<void> {
    return;
  }

  static async sendImmediate(_title: string, _body: string): Promise<void> {
    return;
  }

  static async scheduleFollowUp(patientName: string): Promise<void> {
    await this.sendImmediate('Suivi eHosp', `Suivi préparé pour ${patientName}.`);
  }

  static async scheduleMorningBrief(): Promise<string> {
    return `local-sentinel-brief-${Date.now()}`;
  }

  static async sendSentinelNudge(body: string): Promise<void> {
    await this.sendImmediate('eHosp Sentinel', body);
  }
}
