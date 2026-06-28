import { BackendUrlService } from './BackendUrlService';
import { auth, child, db, get, ref, set } from './FirebaseService';

const backendUrl = () => BackendUrlService.url({ allowLocalhost: false });

export type BillingStatus = 'prepared' | 'scheduled' | 'paid' | 'withdrawn';
export type PaymentProvider = 'apple_pay' | 'stripe';

export interface BillingConfig {
  payerName: string;
  payerRole: 'account_holder' | 'legal_representative';
  payerLabel: string;
  debitDay: number;
  responsibilityAcceptedAt?: number;
  updatedAt: number;
}

export interface ConsultationBillingEntry {
  id: string;
  caseId: string;
  patientUid?: string;
  doctorUid: string;
  doctorName: string;
  patientName: string;
  priceEuro: number;
  doctorAmountEuro: number;
  platformAmountEuro: number;
  debitDay: number;
  status: BillingStatus;
  paymentProvider?: PaymentProvider;
  applePayTransactionId?: string;
  applePayProcessorReference?: string;
  stripeCheckoutSessionId?: string;
  stripePaymentIntentId?: string;
  doctorTransferReference?: string;
  platformPayoutReference?: string;
  createdAt: number;
  paidAt?: number;
  withdrawnAt?: number;
  platformTransferredAt?: number;
}

export interface BillingSummary {
  count: number;
  preparedCount: number;
  billableCount: number;
  scheduledEuro: number;
  paidEuro: number;
  doctorPendingEuro: number;
  doctorWalletEuro: number;
  platformPendingEuro: number;
  platformRevenueEuro: number;
  platformWalletEuro: number;
  platformTransferredEuro: number;
}

export class ConsultationBillingService {
  static consultationPriceEuro = 14.5;
  static doctorAmountEuro = 11;
  static platformAmountEuro = 3.5;
  static defaultDebitDay = 5;
  static ownerAdminEmail = 'altaycevik@gmail.com';
  static viewerAdminEmail = 'omerarifozkan@gmail.com';

  static formatEuro(value: number) {
    return `${value.toFixed(2).replace('.', ',')} EUR`;
  }

  static patientPriceLabel() {
    return `${this.formatEuro(this.consultationPriceEuro)} / consultation réelle`;
  }

  static canTransferPlatformRevenue(email?: string | null) {
    return (email || '').trim().toLowerCase() === this.ownerAdminEmail;
  }

  static canViewPlatformRevenue(email?: string | null) {
    const normalized = (email || '').trim().toLowerCase();
    return normalized === this.ownerAdminEmail || normalized === this.viewerAdminEmail;
  }

  static async getConfig(uid?: string): Promise<BillingConfig> {
    if (!uid) {
      return {
        payerName: 'Responsable non défini',
        payerRole: 'account_holder',
        payerLabel: 'Titulaire du compte',
        debitDay: this.defaultDebitDay,
        updatedAt: Date.now(),
      };
    }
    const snapshot = await get(child(ref(db), `users/${uid}/billing/config`));
    if (snapshot.exists()) {
      const stored = snapshot.val() as Partial<BillingConfig> & { payerRole?: string };
      const role: BillingConfig['payerRole'] = stored.payerRole === 'legal_representative'
        ? 'legal_representative'
        : 'account_holder';
      return {
        payerName: stored.payerName || 'Compte principal',
        payerRole: role,
        payerLabel: role === 'legal_representative' ? 'Représentant légal déclaré' : 'Titulaire du compte',
        debitDay: stored.debitDay || this.defaultDebitDay,
        responsibilityAcceptedAt: stored.responsibilityAcceptedAt,
        updatedAt: stored.updatedAt || Date.now(),
      };
    }
    return {
      payerName: 'Compte principal',
      payerRole: 'account_holder',
      payerLabel: 'Titulaire du compte',
      debitDay: this.defaultDebitDay,
      updatedAt: Date.now(),
    };
  }

  static async saveConfig(uid: string, config: Omit<BillingConfig, 'updatedAt'>) {
    const safeDay = Math.max(1, Math.min(28, Number(config.debitDay) || this.defaultDebitDay));
    const next: BillingConfig = {
      payerName: config.payerName.trim() || 'Compte principal',
      payerRole: config.payerRole || 'account_holder',
      payerLabel: config.payerRole === 'legal_representative' ? 'Représentant légal déclaré' : 'Titulaire du compte',
      debitDay: safeDay,
      responsibilityAcceptedAt: config.responsibilityAcceptedAt || Date.now(),
      updatedAt: Date.now(),
    };
    await set(ref(db, `users/${uid}/billing/config`), next);
    return next;
  }

  static async createForCase(params: {
    caseId: string;
    patientUid?: string;
    doctorUid: string;
    doctorName: string;
    patientName: string;
  }) {
    const existing = await get(child(ref(db), `doctorPortal/billing/consultations/${params.caseId}`));
    if (existing.exists()) return existing.val() as ConsultationBillingEntry;

    const config = await this.getConfig(params.patientUid);
    const entry: ConsultationBillingEntry = {
      id: params.caseId,
      caseId: params.caseId,
      patientUid: params.patientUid,
      doctorUid: params.doctorUid,
      doctorName: params.doctorName,
      patientName: params.patientName,
      priceEuro: this.consultationPriceEuro,
      doctorAmountEuro: this.doctorAmountEuro,
      platformAmountEuro: this.platformAmountEuro,
      debitDay: config.debitDay,
      status: 'prepared',
      createdAt: Date.now(),
    };
    await set(ref(db, `doctorPortal/billing/consultations/${params.caseId}`), entry);
    return entry;
  }

  static async listEntries(): Promise<ConsultationBillingEntry[]> {
    const snapshot = await get(child(ref(db), 'doctorPortal/billing/consultations'));
    if (!snapshot.exists()) return [];
    return Object.values(snapshot.val()) as ConsultationBillingEntry[];
  }

  static async listForPatient(uid?: string) {
    if (!uid) return [];
    return (await this.listEntries()).filter(entry => entry.patientUid === uid);
  }

  static async listForDoctor(uid?: string) {
    if (!uid) return [];
    return (await this.listEntries()).filter(entry => entry.doctorUid === uid);
  }

  static summarize(entries: ConsultationBillingEntry[]): BillingSummary {
    return entries.reduce<BillingSummary>((acc, entry) => {
      acc.count += 1;
      if (entry.status === 'prepared') acc.preparedCount += 1;
      if (entry.status === 'scheduled' || entry.status === 'paid' || entry.status === 'withdrawn') acc.billableCount += 1;
      if (entry.status === 'scheduled') {
        acc.scheduledEuro += entry.priceEuro;
        acc.doctorPendingEuro += entry.doctorAmountEuro;
        acc.platformPendingEuro += entry.platformAmountEuro;
      }
      if (entry.status === 'paid' || entry.status === 'withdrawn') acc.paidEuro += entry.priceEuro;
      if (entry.status === 'paid') acc.doctorWalletEuro += entry.doctorAmountEuro;
      if (entry.status === 'paid' || entry.status === 'withdrawn') {
        acc.platformRevenueEuro += entry.platformAmountEuro;
        if (entry.platformTransferredAt) acc.platformTransferredEuro += entry.platformAmountEuro;
        else acc.platformWalletEuro += entry.platformAmountEuro;
      }
      return acc;
    }, {
      count: 0,
      preparedCount: 0,
      billableCount: 0,
      scheduledEuro: 0,
      paidEuro: 0,
      doctorPendingEuro: 0,
      doctorWalletEuro: 0,
      platformPendingEuro: 0,
      platformRevenueEuro: 0,
      platformWalletEuro: 0,
      platformTransferredEuro: 0,
    });
  }

  static async markBillable(caseId: string) {
    const snapshot = await get(child(ref(db), `doctorPortal/billing/consultations/${caseId}`));
    if (!snapshot.exists()) return null;
    const entry = snapshot.val() as ConsultationBillingEntry;
    if (entry.status !== 'prepared') return entry;
    const next: ConsultationBillingEntry = {
      ...entry,
      status: 'scheduled',
    };
    await set(ref(db, `doctorPortal/billing/consultations/${caseId}`), next);
    return next;
  }

  static async markPaidByApplePay(caseId: string, transactionId: string, processorReference?: string) {
    const snapshot = await get(child(ref(db), `doctorPortal/billing/consultations/${caseId}`));
    if (!snapshot.exists()) return null;
    const entry = snapshot.val() as ConsultationBillingEntry;
    const next: ConsultationBillingEntry = {
      ...entry,
      status: 'paid',
      paymentProvider: 'apple_pay',
      applePayTransactionId: transactionId,
      applePayProcessorReference: processorReference,
      paidAt: Date.now(),
    };
    await set(ref(db, `doctorPortal/billing/consultations/${caseId}`), next);
    return next;
  }

  static async markPaidByStripe(caseId: string, checkoutSessionId?: string, paymentIntentId?: string) {
    const snapshot = await get(child(ref(db), `doctorPortal/billing/consultations/${caseId}`));
    if (!snapshot.exists()) return null;
    const entry = snapshot.val() as ConsultationBillingEntry;
    const next: ConsultationBillingEntry = {
      ...entry,
      status: 'paid',
      paymentProvider: 'stripe',
      stripeCheckoutSessionId: checkoutSessionId || entry.stripeCheckoutSessionId,
      stripePaymentIntentId: paymentIntentId || entry.stripePaymentIntentId,
      paidAt: Date.now(),
    };
    await set(ref(db, `doctorPortal/billing/consultations/${caseId}`), next);
    return next;
  }

  static async withdrawDoctorWallet(uid?: string) {
    if (!uid) return 0;
    const entries = await this.listForDoctor(uid);
    let total = 0;
    for (const entry of entries.filter(item => item.status === 'paid')) {
      total += entry.doctorAmountEuro;
      await set(ref(db, `doctorPortal/billing/consultations/${entry.id}`), {
        ...entry,
        status: 'withdrawn',
        withdrawnAt: Date.now(),
      } as ConsultationBillingEntry);
    }
    return total;
  }

  static async backendHeaders() {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Connexion requise.');
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  }

  static async requestPlatformPayout(adminEmail?: string | null) {
    if (!this.canTransferPlatformRevenue(adminEmail)) {
      throw new Error('Seul l’admin propriétaire peut transférer les fonds eHosp.');
    }
    const url = backendUrl();
    if (!url) {
      throw new Error('Paiement sécurisé indisponible pour le moment.');
    }
    const response = await fetch(`${url}/payments/platform/payout`, {
      method: 'POST',
      headers: await this.backendHeaders(),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.error || 'Impossible de déclencher le virement eHosp.');
    }
    return payload as { amountEuro: number; payoutId?: string };
  }

  static async transferPlatformRevenue(adminEmail?: string | null) {
    const payout = await this.requestPlatformPayout(adminEmail);
    const entries = await this.listEntries();
    let total = 0;
    for (const entry of entries.filter(item => (item.status === 'paid' || item.status === 'withdrawn') && !item.platformTransferredAt)) {
      total += entry.platformAmountEuro;
      await set(ref(db, `doctorPortal/billing/consultations/${entry.id}`), {
        ...entry,
        platformTransferredAt: Date.now(),
        platformPayoutReference: payout.payoutId,
      } as ConsultationBillingEntry);
    }
    return total || payout.amountEuro || 0;
  }
}
