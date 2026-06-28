import { NativeModules, Platform } from 'react-native';
import { auth } from './FirebaseService';
import { AccountSubscription, SubscriptionPlanId, SubscriptionService } from './SubscriptionService';

type EHospStoreKitProduct = {
  id: string;
  title: string;
  description: string;
  price: string;
};

type EHospStoreKitPurchase = {
  productId: string;
  transactionId: string;
  originalTransactionId?: string;
  expirationDate?: number;
};

type EHospStoreKitModule = {
  fetchProducts: (ids: string[]) => Promise<EHospStoreKitProduct[]>;
  purchase: (productId: string) => Promise<EHospStoreKitPurchase>;
  restore: () => Promise<EHospStoreKitPurchase[]>;
};

const NativeStoreKit = NativeModules.EHospStoreKit as EHospStoreKitModule | undefined;

function planIdForProduct(productId: string): Exclude<SubscriptionPlanId, 'free'> {
  return productId.includes('annual') ? 'annual_commitment' : 'monthly';
}

function productIdForPlan(planId: Exclude<SubscriptionPlanId, 'free'>) {
  return SubscriptionService.planFor(planId).storeProductId || '';
}

export class AppStoreSubscriptionService {
  static readonly appStoreReviewProductIds = ['ehosp_plus_monthly_1499'];

  static isAvailable() {
    return Platform.OS === 'ios' && Boolean(NativeStoreKit);
  }

  static async products() {
    const ids = this.appStoreReviewProductIds;
    if (!this.isAvailable()) return [];
    return NativeStoreKit!.fetchProducts(ids);
  }

  static async purchase(planId: Exclude<SubscriptionPlanId, 'free'>): Promise<AccountSubscription> {
    if (!auth.currentUser?.uid) throw new Error('Connexion requise.');
    if (!this.isAvailable()) {
      throw new Error('Achats App Store indisponibles sur cet appareil.');
    }
    const productId = productIdForPlan(planId);
    if (!productId) throw new Error('Produit App Store non configuré.');
    if (!this.appStoreReviewProductIds.includes(productId)) {
      throw new Error('Cette offre sera disponible après création dans App Store Connect.');
    }
    await SubscriptionService.markPendingCheckout(auth.currentUser.uid, planId, 'app_store');
    let purchase: EHospStoreKitPurchase;
    try {
      purchase = await NativeStoreKit!.purchase(productId);
    } catch (error: any) {
      if (String(error?.message || '').includes('introuvable') || error?.code === 'storekit_product_not_found') {
        throw new Error(
          'Abonnement App Store introuvable. Vérifiez que eHosp+ est finalisé, attaché à la version iOS et disponible pour ce bundle.'
        );
      }
      throw error;
    }
    return SubscriptionService.activateFromVerifiedPurchase(
      auth.currentUser.uid,
      planIdForProduct(purchase.productId),
      'app_store',
      purchase.originalTransactionId || purchase.transactionId,
      purchase.expirationDate
    );
  }

  static async restore(): Promise<AccountSubscription | null> {
    if (!auth.currentUser?.uid) throw new Error('Connexion requise.');
    if (!this.isAvailable()) {
      throw new Error('Restauration App Store indisponible sur cet appareil.');
    }
    const purchases = await NativeStoreKit!.restore();
    const productIds = SubscriptionService.plans.map(plan => plan.storeProductId).filter(Boolean);
    const active = purchases.find(item => productIds.includes(item.productId));
    if (!active) return null;
    return SubscriptionService.activateFromVerifiedPurchase(
      auth.currentUser.uid,
      planIdForProduct(active.productId),
      'app_store',
      active.originalTransactionId || active.transactionId,
      active.expirationDate
    );
  }
}
