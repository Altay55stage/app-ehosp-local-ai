import * as WebBrowser from 'expo-web-browser';
import { auth } from './FirebaseService';
import { BackendUrlService } from './BackendUrlService';
import { ConsultationBillingEntry, ConsultationBillingService } from './ConsultationBillingService';
import { SubscriptionPlanId, SubscriptionService } from './SubscriptionService';

function extractSessionId(url?: string | null) {
  if (!url) return '';
  const match = url.match(/[?&]session_id=([^&]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

export class StripePaymentService {
  static isConfigured() {
    return BackendUrlService.isConfigured({ allowLocalhost: false });
  }

  static async headers() {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Connexion requise.');
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  }

  static async openCheckout(url: string) {
    const result = await WebBrowser.openAuthSessionAsync(url, 'ehosp-app://stripe');
    if (result.type === 'cancel' || result.type === 'dismiss') {
      throw new Error('Paiement annulé.');
    }
    if (result.type !== 'success' || !result.url) {
      throw new Error('Retour Stripe non confirmé.');
    }
    return result.url;
  }

  static async payConsultation(entry: ConsultationBillingEntry) {
    const backendUrl = BackendUrlService.url({ allowLocalhost: false });
    if (!backendUrl) throw new Error('Paiement sécurisé indisponible pour le moment.');
    const checkoutResponse = await fetch(`${backendUrl}/payments/consultations/${entry.caseId}/stripe-checkout`, {
      method: 'POST',
      headers: await this.headers(),
    });
    const checkout = await checkoutResponse.json().catch(() => ({}));
    if (!checkoutResponse.ok) throw new Error(checkout.error || 'Impossible de préparer le paiement Stripe.');
    if (checkout.paid) return { status: 'paid' as const };

    const returnUrl = await this.openCheckout(checkout.checkoutUrl);
    const sessionId = extractSessionId(returnUrl) || checkout.sessionId;
    const confirmResponse = await fetch(`${backendUrl}/payments/consultations/${entry.caseId}/stripe-confirm`, {
      method: 'POST',
      headers: await this.headers(),
      body: JSON.stringify({ sessionId }),
    });
    const confirmed = await confirmResponse.json().catch(() => ({}));
    if (!confirmResponse.ok) throw new Error(confirmed.error || 'Paiement Stripe non confirmé.');
    await ConsultationBillingService.markPaidByStripe(entry.caseId, sessionId, confirmed.paymentIntentId);
    return confirmed;
  }

  static async subscribe(planId: Exclude<SubscriptionPlanId, 'free'>) {
    const backendUrl = BackendUrlService.url({ allowLocalhost: false });
    if (!backendUrl) throw new Error('Paiement sécurisé indisponible pour le moment.');
    const checkoutResponse = await fetch(`${backendUrl}/payments/subscriptions/stripe-checkout`, {
      method: 'POST',
      headers: await this.headers(),
      body: JSON.stringify({ planId }),
    });
    const checkout = await checkoutResponse.json().catch(() => ({}));
    if (!checkoutResponse.ok) throw new Error(checkout.error || 'Impossible de préparer eHosp+.');

    const returnUrl = await this.openCheckout(checkout.checkoutUrl);
    const sessionId = extractSessionId(returnUrl) || checkout.sessionId;
    const confirmResponse = await fetch(`${backendUrl}/payments/subscriptions/stripe-confirm`, {
      method: 'POST',
      headers: await this.headers(),
      body: JSON.stringify({ sessionId }),
    });
    const confirmed = await confirmResponse.json().catch(() => ({}));
    if (!confirmResponse.ok) throw new Error(confirmed.error || 'Abonnement Stripe non confirmé.');
    if (auth.currentUser?.uid) {
      await SubscriptionService.activateFromVerifiedPurchase(auth.currentUser.uid, planId, 'stripe_web', sessionId);
    }
    return confirmed;
  }

  static async openCustomerPortal() {
    const backendUrl = BackendUrlService.url({ allowLocalhost: false });
    if (!backendUrl) throw new Error('Paiement sécurisé indisponible pour le moment.');
    const response = await fetch(`${backendUrl}/payments/subscriptions/stripe-portal`, {
      method: 'POST',
      headers: await this.headers(),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Portail Stripe indisponible.');
    await WebBrowser.openBrowserAsync(payload.portalUrl);
  }

  static async openDoctorOnboarding() {
    const backendUrl = BackendUrlService.url({ allowLocalhost: false });
    if (!backendUrl) throw new Error('Paiement sécurisé indisponible pour le moment.');
    const response = await fetch(`${backendUrl}/payments/doctors/stripe-connect/onboarding`, {
      method: 'POST',
      headers: await this.headers(),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Onboarding Stripe Connect indisponible.');
    await WebBrowser.openAuthSessionAsync(payload.onboardingUrl, 'ehosp-app://stripe');
    return payload;
  }

  static async requestDoctorPayout() {
    const backendUrl = BackendUrlService.url({ allowLocalhost: false });
    if (!backendUrl) throw new Error('Paiement sécurisé indisponible pour le moment.');
    const response = await fetch(`${backendUrl}/payments/doctors/payout`, {
      method: 'POST',
      headers: await this.headers(),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Virement médecin indisponible.');
    return payload as { amountEuro: number; transferId?: string; provider?: string };
  }
}
