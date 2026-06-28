const trimSlash = (value: string) => value.replace(/\/+$/, '');

function isLocalUrl(value?: string) {
  return Boolean(value && /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?/i.test(value));
}

function isDevRuntime() {
  return typeof __DEV__ !== 'undefined' && __DEV__;
}

export class BackendUrlService {
  static serverlessUrl() {
    const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim();
    if (!projectId) return '';
    return `https://europe-west1-${projectId}.cloudfunctions.net/api`;
  }

  static url(options: { allowLocalhost?: boolean } = {}) {
    const explicit = process.env.EXPO_PUBLIC_BACKEND_URL?.trim();
    const allowLocalhost = options.allowLocalhost ?? isDevRuntime();

    if (explicit && (!isLocalUrl(explicit) || allowLocalhost)) {
      return trimSlash(explicit);
    }

    const serverless = this.serverlessUrl();
    return serverless ? trimSlash(serverless) : '';
  }

  static isConfigured(options?: { allowLocalhost?: boolean }) {
    return Boolean(this.url(options));
  }
}
