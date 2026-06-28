import { onRequest } from 'firebase-functions/v2/https';

process.env.EHOSP_SERVERLESS_IMPORT = 'true';

const { app } = await import('./server.js');

export const api = onRequest(
  {
    region: 'europe-west1',
    memory: '512MiB',
    timeoutSeconds: 60,
    cors: true,
    secrets: [
      'STRIPE_SECRET_KEY',
      'STRIPE_WEBHOOK_SECRET',
      'STRIPE_EHOSP_PLUS_MONTHLY_PRICE_ID',
      'STRIPE_EHOSP_PLUS_ANNUAL_PRICE_ID',
      'EHOSP_MOBILE_RETURN_URL',
      'EHOSP_PUBLIC_APP_URL',
      'FIREBASE_DATABASE_URL'
    ],
  },
  app
);
