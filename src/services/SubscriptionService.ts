import { child, db, get, ref, set } from './FirebaseService';

export type SubscriptionPlanId = 'free' | 'monthly' | 'annual_commitment';
export type SubscriptionStatus = 'free' | 'active' | 'past_due' | 'canceled' | 'pending';

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  title: string;
  priceLabel: string;
  cadence: string;
  commitment: string;
  storeProductId?: string;
  benefits: string[];
}

export interface AccountSubscription {
  uid: string;
  status: SubscriptionStatus;
  planId: SubscriptionPlanId;
  startedAt?: number;
  renewedAt?: number;
  expiresAt?: number;
  provider?: 'app_store' | 'play_billing' | 'stripe_web' | 'admin';
  providerReference?: string;
  monthlyUse: Record<string, number>;
  badges: SubscriptionBadge[];
  updatedAt: number;
}

export interface SubscriptionBadge {
  id: string;
  label: string;
  earnedAt: number;
  monthKey: string;
}

export interface SubscriptionReadiness {
  value: number;
  label: string;
  detail: string;
  monthsUsed: number;
  nextBadgeDetail: string;
}

export class SubscriptionService {
  static founderPlusEmails = ['altaycevik@gmail.com', 'omerarifozkan@gmail.com'];

  static plans: SubscriptionPlan[] = [
    {
      id: 'free',
      title: 'Base',
      priceLabel: '0 EUR',
      cadence: 'Inclus',
      commitment: 'Sans engagement',
      benefits: [
        'Questions essentielles avec sources visibles',
        'Dossier patient et fiche accueil',
        'SOS et signaux critiques',
        'Limites affichées clairement',
      ],
    },
    {
      id: 'monthly',
      title: 'eHosp Plus',
      priceLabel: '14,99 EUR',
      cadence: 'par mois',
      commitment: 'Sans engagement',
      storeProductId: 'ehosp_plus_monthly_1499',
      benefits: [
        'HealthOS Agent complet',
        'RAG et MCP visibles sur les réponses',
        'Health Twin familial',
        'Dossiers médecin avancés',
        'Badges mensuels de continuité',
      ],
    },
  ];

  static freeLimits = {
    aiQuestionsPerMonth: 5,
    attachmentAnalysesPerMonth: 1,
    doctorHandoffsPerMonth: 1,
    healthOSRefreshPerDay: 1,
  };

  static usageKey(event: 'app_open' | 'ai_message' | 'attachment_analysis' | 'doctor_handoff' | 'healthos_open', date = new Date()) {
    return `${this.monthKey(date)}:${event}`;
  }

  static getMonthlyUse(subscription: AccountSubscription | null | undefined, event: 'app_open' | 'ai_message' | 'attachment_analysis' | 'doctor_handoff' | 'healthos_open') {
    if (!subscription) return 0;
    const eventKey = this.usageKey(event);
    const direct = Number(subscription.monthlyUse?.[eventKey] || 0);
    if (direct) return direct;
    if (event === 'ai_message') {
      return Number(subscription.monthlyUse?.[this.monthKey()] || 0);
    }
    return 0;
  }

  static empty(uid: string): AccountSubscription {
    return {
      uid,
      status: 'free',
      planId: 'free',
      monthlyUse: {},
      badges: [],
      updatedAt: Date.now(),
    };
  }

  static isPremium(subscription?: AccountSubscription | null) {
    if (!subscription) return false;
    if (subscription.status !== 'active') return false;
    if (subscription.expiresAt && subscription.expiresAt < Date.now()) return false;
    return subscription.planId === 'monthly' || subscription.planId === 'annual_commitment';
  }

  static isFounderPlusEmail(email?: string | null) {
    return Boolean(email && this.founderPlusEmails.includes(email.toLowerCase()));
  }

  static founderSubscription(uid: string, email: string): AccountSubscription {
    return {
      uid,
      status: 'active',
      planId: 'monthly',
      provider: 'admin',
      providerReference: `founder-plus:${email.toLowerCase()}`,
      startedAt: 1735686000000,
      renewedAt: Date.now(),
      monthlyUse: {},
      badges: [],
      updatedAt: Date.now(),
    };
  }

  static async read(uid: string): Promise<AccountSubscription> {
    const snapshot = await get(child(ref(db), `users/${uid}/accountSubscription`));
    if (!snapshot.exists()) return this.empty(uid);
    const value = snapshot.val() as AccountSubscription;
    return {
      ...this.empty(uid),
      ...value,
      monthlyUse: value.monthlyUse || {},
      badges: value.badges || [],
    };
  }

  static async readForAccount(uid: string, email?: string | null): Promise<AccountSubscription> {
    const subscription = await this.read(uid);
    if (this.isPremium(subscription)) return subscription;
    if (this.isFounderPlusEmail(email)) {
      return {
        ...this.founderSubscription(uid, email as string),
        monthlyUse: subscription.monthlyUse || {},
        badges: subscription.badges || [],
      };
    }
    return subscription;
  }

  static async save(uid: string, subscription: AccountSubscription) {
    const next = { ...subscription, uid, updatedAt: Date.now() };
    await set(ref(db, `users/${uid}/accountSubscription`), next);
    return next;
  }

  static async markPendingCheckout(uid: string, planId: SubscriptionPlanId, provider: AccountSubscription['provider']) {
    const current = await this.read(uid);
    return this.save(uid, {
      ...current,
      status: 'pending',
      planId,
      provider,
      updatedAt: Date.now(),
    });
  }

  static async activateFromVerifiedPurchase(
    uid: string,
    planId: SubscriptionPlanId,
    provider: AccountSubscription['provider'],
    providerReference: string,
    expiresAt?: number
  ) {
    const current = await this.read(uid);
    return this.save(uid, {
      ...current,
      status: 'active',
      planId,
      provider,
      providerReference,
      startedAt: current.startedAt || Date.now(),
      renewedAt: Date.now(),
      expiresAt,
    });
  }

  static monthKey(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  static async recordUse(uid: string, event: 'app_open' | 'ai_message' | 'attachment_analysis' | 'doctor_handoff' | 'healthos_open') {
    const subscription = await this.read(uid);
    const key = this.monthKey();
    const eventKey = this.usageKey(event);
    const currentCount = Number(subscription.monthlyUse?.[key] || 0);
    const currentEventCount = Number(subscription.monthlyUse?.[eventKey] || 0);
    const monthlyUse = {
      ...subscription.monthlyUse,
      [key]: currentCount + 1,
      [eventKey]: currentEventCount + 1,
    };
    let badges = subscription.badges || [];
    if (this.isPremium(subscription) && currentCount === 0) {
      const badge: SubscriptionBadge = {
        id: `continuity-${key}`,
        label: `Mois santé ${badges.length + 1}`,
        earnedAt: Date.now(),
        monthKey: key,
      };
      badges = [...badges.filter(item => item.id !== badge.id), badge];
    }
    await set(ref(db, `users/${uid}/accountSubscription`), {
      ...subscription,
      monthlyUse,
      badges,
      lastEvent: event,
      updatedAt: Date.now(),
    });
    return { ...subscription, monthlyUse, badges, updatedAt: Date.now() };
  }

  static readiness(subscription: AccountSubscription): SubscriptionReadiness {
    const premium = this.isPremium(subscription);
    const monthsUsed = (subscription.badges || []).length;
    if (!premium) {
      return {
        value: 18,
        label: 'Base limitée',
        detail: 'Les fonctions vitales restent accessibles. eHosp+ débloque l’application complète: chat confortable, HealthOS avancé, continuité familiale, documents, voix et synthèses longues.',
        monthsUsed,
        nextBadgeDetail: 'eHosp+ active la vraie continuité du compte et les badges mensuels.',
      };
    }
    const value = Math.min(100, 35 + monthsUsed * 6);
    return {
      value,
      label: monthsUsed >= 12 ? 'Fidélité annuelle atteinte' : 'Continuité eHosp Plus',
      detail: monthsUsed >= 12
        ? 'Le compte a atteint le palier 12 mois: surprise annuelle à préparer côté eHosp.'
        : `${monthsUsed}/12 mois validés. Un mois compte quand le compte utilise eHosp au moins une fois.`,
      monthsUsed,
      nextBadgeDetail: monthsUsed >= 12 ? 'Palier annuel atteint.' : `Encore ${12 - monthsUsed} mois pour le palier annuel.`,
    };
  }

  static planFor(planId: SubscriptionPlanId) {
    return this.plans.find(plan => plan.id === planId) || this.plans[0];
  }
}
