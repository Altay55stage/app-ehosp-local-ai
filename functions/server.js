import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import admin from 'firebase-admin';
import Stripe from 'stripe';

const app = express();
const ownerAdminEmail = 'altaycevik@gmail.com';
const processorChargeUrl = process.env.APPLE_PAY_PROCESSOR_CHARGE_URL;
const processorPayoutUrl = process.env.APPLE_PAY_PROCESSOR_PAYOUT_URL;
const processorApiKey = process.env.APPLE_PAY_PROCESSOR_API_KEY;
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
const mobileReturnUrl = process.env.EHOSP_MOBILE_RETURN_URL || 'ehosp-app://stripe';
const publicAppUrl = process.env.EHOSP_PUBLIC_APP_URL || 'https://ehosp.app';
const stripeMonthlyPriceId = process.env.STRIPE_EHOSP_PLUS_MONTHLY_PRICE_ID;
const stripeAnnualPriceId = process.env.STRIPE_EHOSP_PLUS_ANNUAL_PRICE_ID;

app.use(cors());

app.post('/payments/stripe/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  if (!stripe || !stripeWebhookSecret) return res.status(503).send('stripe_not_configured');
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], stripeWebhookSecret);
  } catch (error) {
    return res.status(400).send(`webhook_error:${error.message}`);
  }
  try {
    if (event.type === 'checkout.session.completed') {
      await handleStripeCheckoutCompleted(event.data.object);
    }
    if (event.type === 'payment_intent.succeeded') {
      await handleStripePaymentIntentSucceeded(event.data.object);
    }
    res.json({ received: true });
  } catch (error) {
    res.status(500).json({ error: error.message || 'webhook_failed' });
  }
});

app.use(express.json({ limit: '2mb' }));

if (!admin.apps.length) {
  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
    ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
    : undefined;
  admin.initializeApp({
    credential: serviceAccount ? admin.credential.cert(serviceAccount) : admin.credential.applicationDefault(),
    databaseURL: process.env.FIREBASE_DATABASE_URL || process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL,
  });
}

const db = admin.database();

async function requireUser(req, res, next) {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) throw new Error('missing_token');
    req.user = await admin.auth().verifyIdToken(token);
    next();
  } catch {
    res.status(401).json({ error: 'Connexion requise.' });
  }
}

async function loadBilling(caseId) {
  const snap = await db.ref(`doctorPortal/billing/consultations/${caseId}`).get();
  if (!snap.exists()) throw new Error('Consultation introuvable.');
  return snap.val();
}

function requireStripe() {
  if (!stripe) throw new Error('Stripe non configuré côté serveur.');
  return stripe;
}

function cents(value) {
  return Math.round(Number(value || 0) * 100);
}

function consultationSuccessUrl(caseId) {
  return `${mobileReturnUrl}/consultation-success?case_id=${encodeURIComponent(caseId)}&session_id={CHECKOUT_SESSION_ID}`;
}

function subscriptionSuccessUrl(planId) {
  return `${mobileReturnUrl}/subscription-success?plan_id=${encodeURIComponent(planId)}&session_id={CHECKOUT_SESSION_ID}`;
}

function cancelUrl() {
  return `${mobileReturnUrl}/cancel`;
}

async function markConsultationPaid(entry, patch) {
  await db.ref(`doctorPortal/billing/consultations/${entry.caseId}`).update({
    status: 'paid',
    paidAt: Date.now(),
    ...patch,
  });
}

async function activateSubscription(uid, planId, payload = {}) {
  const currentSnap = await db.ref(`users/${uid}/accountSubscription`).get();
  const current = currentSnap.exists() ? currentSnap.val() : {};
  await db.ref(`users/${uid}/accountSubscription`).set({
    uid,
    status: 'active',
    planId,
    provider: 'stripe_web',
    startedAt: current.startedAt || Date.now(),
    renewedAt: Date.now(),
    monthlyUse: current.monthlyUse || {},
    badges: current.badges || [],
    updatedAt: Date.now(),
    ...payload,
  });
}

async function handleStripeCheckoutCompleted(session) {
  const kind = session.metadata?.kind;
  if (kind === 'consultation') {
    const caseId = session.metadata?.caseId;
    if (!caseId || session.payment_status !== 'paid') return;
    const entry = await loadBilling(caseId);
    await markConsultationPaid(entry, {
      paymentProvider: 'stripe',
      stripeCheckoutSessionId: session.id,
      stripePaymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id,
    });
  }
  if (kind === 'ehosp_plus') {
    const uid = session.client_reference_id || session.metadata?.uid;
    const planId = session.metadata?.planId;
    if (!uid || !['monthly', 'annual_commitment'].includes(planId)) return;
    await activateSubscription(uid, planId, {
      stripeCheckoutSessionId: session.id,
      stripeCustomerId: typeof session.customer === 'string' ? session.customer : session.customer?.id,
      stripeSubscriptionId: typeof session.subscription === 'string' ? session.subscription : session.subscription?.id,
    });
  }
}

async function handleStripePaymentIntentSucceeded(paymentIntent) {
  const caseId = paymentIntent.metadata?.caseId;
  if (!caseId) return;
  const entry = await loadBilling(caseId);
  if (entry.status === 'paid' || entry.status === 'withdrawn') return;
  await markConsultationPaid(entry, {
    paymentProvider: 'stripe',
    stripePaymentIntentId: paymentIntent.id,
  });
}

async function callProcessor(url, payload) {
  if (!url || !processorApiKey) {
    throw new Error('Connecteur bancaire Apple Pay non configuré.');
  }
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${processorApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Le processeur bancaire a refusé la transaction.');
  }
  return data;
}

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'ehosp-payments',
    applePayProcessorConfigured: Boolean(processorChargeUrl && processorPayoutUrl && processorApiKey),
    stripeConfigured: Boolean(stripe),
    stripeWebhookConfigured: Boolean(stripeWebhookSecret),
  });
});

app.post('/payments/consultations/:caseId/stripe-checkout', requireUser, async (req, res) => {
  try {
    const stripeClient = requireStripe();
    const entry = await loadBilling(req.params.caseId);
    if (entry.patientUid !== req.user.uid) {
      return res.status(403).json({ error: 'Cette consultation ne vous appartient pas.' });
    }
    if (entry.status === 'paid' || entry.status === 'withdrawn') {
      return res.json({ paid: true, status: entry.status });
    }
    if (entry.status !== 'scheduled') {
      return res.status(409).json({ error: 'La consultation devient payable après réponse médecin.' });
    }

    const session = await stripeClient.checkout.sessions.create({
      mode: 'payment',
      customer_email: req.user.email,
      client_reference_id: req.user.uid,
      success_url: consultationSuccessUrl(entry.caseId),
      cancel_url: cancelUrl(),
      payment_method_types: ['card'],
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'eur',
            unit_amount: cents(entry.priceEuro),
            product_data: {
              name: `Consultation eHosp - ${entry.doctorName}`,
              description: 'Avis médecin réel après dossier préparé par IA.',
            },
          },
        },
      ],
      metadata: {
        kind: 'consultation',
        caseId: entry.caseId,
        patientUid: entry.patientUid,
        doctorUid: entry.doctorUid,
        doctorAmountCents: String(cents(entry.doctorAmountEuro)),
        platformAmountCents: String(cents(entry.platformAmountEuro)),
      },
      payment_intent_data: {
        metadata: {
          kind: 'consultation',
          caseId: entry.caseId,
          patientUid: entry.patientUid,
          doctorUid: entry.doctorUid,
        },
      },
    });

    await db.ref(`doctorPortal/billing/consultations/${entry.caseId}`).update({
      paymentProvider: 'stripe',
      stripeCheckoutSessionId: session.id,
    });

    res.json({ checkoutUrl: session.url, sessionId: session.id });
  } catch (error) {
    res.status(503).json({ error: error.message || 'Paiement Stripe indisponible.' });
  }
});

app.post('/payments/consultations/:caseId/stripe-confirm', requireUser, async (req, res) => {
  try {
    const stripeClient = requireStripe();
    const entry = await loadBilling(req.params.caseId);
    if (entry.patientUid !== req.user.uid) {
      return res.status(403).json({ error: 'Cette consultation ne vous appartient pas.' });
    }
    const sessionId = req.body.sessionId || entry.stripeCheckoutSessionId;
    if (!sessionId) return res.status(400).json({ error: 'Session Stripe manquante.' });
    const session = await stripeClient.checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== 'paid') {
      return res.status(409).json({ error: 'Paiement Stripe non confirmé.' });
    }
    await markConsultationPaid(entry, {
      paymentProvider: 'stripe',
      stripeCheckoutSessionId: session.id,
      stripePaymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id,
    });
    res.json({ status: 'paid', sessionId: session.id });
  } catch (error) {
    res.status(503).json({ error: error.message || 'Confirmation Stripe impossible.' });
  }
});

app.post('/payments/subscriptions/stripe-checkout', requireUser, async (req, res) => {
  try {
    const stripeClient = requireStripe();
    const planId = req.body.planId === 'annual_commitment' ? 'annual_commitment' : 'monthly';
    const priceId = planId === 'annual_commitment' ? stripeAnnualPriceId : stripeMonthlyPriceId;
    const unitAmount = planId === 'annual_commitment' ? 999 : 1499;
    const session = await stripeClient.checkout.sessions.create({
      mode: 'subscription',
      customer_email: req.user.email,
      client_reference_id: req.user.uid,
      success_url: subscriptionSuccessUrl(planId),
      cancel_url: cancelUrl(),
      line_items: [
        priceId
          ? { price: priceId, quantity: 1 }
          : {
              quantity: 1,
              price_data: {
                currency: 'eur',
                unit_amount: unitAmount,
                recurring: { interval: 'month' },
                product_data: {
                  name: planId === 'annual_commitment' ? 'eHosp+ Annuel' : 'eHosp+',
                  description: planId === 'annual_commitment' ? 'Engagement interne 12 mois eHosp+' : 'Abonnement eHosp+ mensuel',
                },
              },
            },
      ],
      metadata: {
        kind: 'ehosp_plus',
        uid: req.user.uid,
        email: req.user.email || '',
        planId,
      },
      subscription_data: {
        metadata: {
          kind: 'ehosp_plus',
          uid: req.user.uid,
          planId,
        },
      },
    });
    await db.ref(`users/${req.user.uid}/accountSubscription`).update({
      status: 'pending',
      planId,
      provider: 'stripe_web',
      stripeCheckoutSessionId: session.id,
      updatedAt: Date.now(),
    });
    res.json({ checkoutUrl: session.url, sessionId: session.id });
  } catch (error) {
    res.status(503).json({ error: error.message || 'Checkout eHosp+ indisponible.' });
  }
});

app.post('/payments/subscriptions/stripe-confirm', requireUser, async (req, res) => {
  try {
    const stripeClient = requireStripe();
    const session = await stripeClient.checkout.sessions.retrieve(req.body.sessionId);
    if (session.client_reference_id !== req.user.uid) {
      return res.status(403).json({ error: 'Cette session ne vous appartient pas.' });
    }
    if (session.payment_status !== 'paid') {
      return res.status(409).json({ error: 'Abonnement non confirmé.' });
    }
    const planId = session.metadata?.planId === 'annual_commitment' ? 'annual_commitment' : 'monthly';
    await activateSubscription(req.user.uid, planId, {
      stripeCheckoutSessionId: session.id,
      stripeCustomerId: typeof session.customer === 'string' ? session.customer : session.customer?.id,
      stripeSubscriptionId: typeof session.subscription === 'string' ? session.subscription : session.subscription?.id,
    });
    res.json({ status: 'active', planId });
  } catch (error) {
    res.status(503).json({ error: error.message || 'Confirmation eHosp+ impossible.' });
  }
});

app.post('/payments/subscriptions/stripe-portal', requireUser, async (req, res) => {
  try {
    const stripeClient = requireStripe();
    const snap = await db.ref(`users/${req.user.uid}/accountSubscription`).get();
    const stripeCustomerId = snap.exists() ? snap.val()?.stripeCustomerId : undefined;
    if (!stripeCustomerId) return res.status(404).json({ error: 'Aucun client Stripe relié.' });
    const session = await stripeClient.billingPortal.sessions.create({
      customer: stripeCustomerId,
      return_url: `${publicAppUrl}/account`,
    });
    res.json({ portalUrl: session.url });
  } catch (error) {
    res.status(503).json({ error: error.message || 'Portail Stripe indisponible.' });
  }
});

app.post('/payments/doctors/stripe-connect/onboarding', requireUser, async (req, res) => {
  try {
    const stripeClient = requireStripe();
    const doctorSnap = await db.ref(`doctorPortal/doctors/${req.user.uid}`).get();
    if (!doctorSnap.exists()) return res.status(404).json({ error: 'Profil médecin introuvable.' });
    const doctor = doctorSnap.val();
    if (doctor.status !== 'approved') return res.status(403).json({ error: 'Médecin non validé.' });
    let accountId = doctor.stripeConnectAccountId || doctor.payoutAccountReference;
    if (!accountId) {
      const account = await stripeClient.accounts.create({
        type: 'express',
        country: 'FR',
        email: req.user.email,
        business_type: 'individual',
        capabilities: {
          transfers: { requested: true },
        },
        metadata: {
          uid: req.user.uid,
          kind: 'ehosp_doctor',
        },
      });
      accountId = account.id;
      await db.ref(`doctorPortal/doctors/${req.user.uid}`).update({
        stripeConnectAccountId: accountId,
        payoutAccountReference: accountId,
      });
    }
    const link = await stripeClient.accountLinks.create({
      account: accountId,
      refresh_url: `${mobileReturnUrl}/doctor-connect-refresh`,
      return_url: `${mobileReturnUrl}/doctor-connect-return`,
      type: 'account_onboarding',
    });
    res.json({ onboardingUrl: link.url, accountId });
  } catch (error) {
    res.status(503).json({ error: error.message || 'Onboarding Stripe Connect indisponible.' });
  }
});

app.post('/payments/consultations/:caseId/apple-pay-token', requireUser, async (req, res) => {
  try {
    const entry = await loadBilling(req.params.caseId);
    if (entry.patientUid !== req.user.uid) {
      return res.status(403).json({ error: 'Cette consultation ne vous appartient pas.' });
    }
    if (entry.status !== 'scheduled') {
      return res.status(409).json({ error: 'La consultation sera payable après réponse médecin.' });
    }

    const amountCents = Math.round(Number(entry.priceEuro) * 100);
    const payment = await callProcessor(processorChargeUrl, {
      type: 'apple_pay_consultation',
      caseId: entry.caseId,
      amountCents,
      currency: 'EUR',
      doctorUid: entry.doctorUid,
      patientUid: entry.patientUid,
      merchantIdentifier: req.body.merchantIdentifier,
      applePayToken: req.body.applePayToken,
      split: {
        doctorAmountCents: Math.round(Number(entry.doctorAmountEuro) * 100),
        platformAmountCents: Math.round(Number(entry.platformAmountEuro) * 100),
      },
    });

    if (payment.status !== 'paid' && payment.status !== 'succeeded') {
      return res.status(409).json({ error: 'Paiement non confirmé par le processeur bancaire.' });
    }

    await db.ref(`doctorPortal/billing/consultations/${entry.caseId}`).update({
      status: 'paid',
      paymentProvider: 'apple_pay',
      applePayTransactionId: req.body.applePayToken?.transactionIdentifier || payment.transactionId || payment.id,
      applePayProcessorReference: payment.processorReference || payment.id,
      doctorTransferReference: payment.doctorTransferReference || null,
      paidAt: Date.now(),
    });

    res.json({
      status: 'paid',
      transactionId: req.body.applePayToken?.transactionIdentifier || payment.transactionId || payment.id,
      processorReference: payment.processorReference || payment.id,
    });
  } catch (error) {
    res.status(503).json({ error: error.message || 'Paiement Apple Pay indisponible.' });
  }
});

app.post('/payments/platform/payout', requireUser, async (req, res) => {
  try {
    if ((req.user.email || '').toLowerCase() !== ownerAdminEmail) {
      return res.status(403).json({ error: 'Retrait réservé au propriétaire eHosp.' });
    }
    const snap = await db.ref('doctorPortal/billing/consultations').get();
    const entries = snap.exists() ? Object.values(snap.val()) : [];
    const unpaid = entries.filter((entry) => ['paid', 'withdrawn'].includes(entry.status) && !entry.platformTransferredAt);
    const amountEuro = unpaid.reduce((sum, entry) => sum + Number(entry.platformAmountEuro || 0), 0);

    if (amountEuro <= 0) {
      return res.json({ amountEuro: 0 });
    }

    if (stripe) {
      const payout = await stripe.payouts.create({
        amount: Math.round(amountEuro * 100),
        currency: 'eur',
        metadata: {
          kind: 'ehosp_platform_payout',
          ownerAdminEmail,
          cases: unpaid.map((entry) => entry.caseId).join(',').slice(0, 500),
        },
      });
      return res.json({
        amountEuro,
        payoutId: payout.id,
        provider: 'stripe',
      });
    }

    const payout = await callProcessor(processorPayoutUrl, {
      type: 'ehosp_platform_payout',
      amountCents: Math.round(amountEuro * 100),
      currency: 'EUR',
      ownerAdminEmail,
      cases: unpaid.map((entry) => entry.caseId),
    });

    res.json({
      amountEuro,
      payoutId: payout.payoutId || payout.id || payout.reference,
    });
  } catch (error) {
    res.status(503).json({ error: error.message || 'Virement eHosp indisponible.' });
  }
});

app.post('/payments/doctors/payout', requireUser, async (req, res) => {
  try {
    const stripeClient = requireStripe();
    const doctorSnap = await db.ref(`doctorPortal/doctors/${req.user.uid}`).get();
    if (!doctorSnap.exists()) return res.status(404).json({ error: 'Profil médecin introuvable.' });
    const doctor = doctorSnap.val();
    if (doctor.status !== 'approved') return res.status(403).json({ error: 'Médecin non validé.' });
    const accountId = doctor.stripeConnectAccountId || doctor.payoutAccountReference;
    if (!accountId) return res.status(409).json({ error: 'Compte Stripe Connect médecin non relié.' });

    const snap = await db.ref('doctorPortal/billing/consultations').get();
    const entries = snap.exists() ? Object.values(snap.val()) : [];
    const payable = entries.filter((entry) => entry.doctorUid === req.user.uid && entry.status === 'paid');
    const amountEuro = payable.reduce((sum, entry) => sum + Number(entry.doctorAmountEuro || 0), 0);
    if (amountEuro <= 0) return res.json({ amountEuro: 0 });

    const transfer = await stripeClient.transfers.create({
      amount: Math.round(amountEuro * 100),
      currency: 'eur',
      destination: accountId,
      metadata: {
        kind: 'ehosp_doctor_payout',
        doctorUid: req.user.uid,
        cases: payable.map((entry) => entry.caseId).join(',').slice(0, 500),
      },
    });

    await Promise.all(payable.map((entry) => db.ref(`doctorPortal/billing/consultations/${entry.caseId}`).update({
      status: 'withdrawn',
      withdrawnAt: Date.now(),
      doctorTransferReference: transfer.id,
    })));

    res.json({ amountEuro, transferId: transfer.id, provider: 'stripe_connect' });
  } catch (error) {
    res.status(503).json({ error: error.message || 'Virement médecin indisponible.' });
  }
});

const port = Number(process.env.PORT || 3000);
if (process.env.EHOSP_SERVERLESS_IMPORT !== 'true') {
  app.listen(port, () => {
    console.log(`eHosp payments backend listening on ${port}`);
  });
}

export { app };
