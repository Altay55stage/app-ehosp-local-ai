import * as Crypto from 'expo-crypto';
import { child, db, get, ref, set } from './FirebaseService';

export interface AuditEntry {
  id: string;
  type: string;
  actorUid: string;
  payloadHash: string;
  previousHash: string;
  chainHash: string;
  createdAt: number;
  note: string;
}

export class BlockchainAuditService {
  static async hashPayload(payload: unknown) {
    return Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      JSON.stringify(payload)
    );
  }

  static async anchor(type: string, actorUid: string, payload: unknown, note: string): Promise<AuditEntry> {
    const snapshot = await get(child(ref(db), 'doctorPortal/auditLedger'));
    const entries = snapshot.exists() ? Object.values(snapshot.val()) as AuditEntry[] : [];
    const previous = entries.sort((a, b) => b.createdAt - a.createdAt)[0];
    const previousHash = previous?.chainHash || 'GENESIS';
    const payloadHash = await this.hashPayload(payload);
    const createdAt = Date.now();
    const chainHash = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      `${type}:${actorUid}:${payloadHash}:${previousHash}:${createdAt}`
    );
    const entry: AuditEntry = {
      id: `${createdAt}`,
      type,
      actorUid,
      payloadHash,
      previousHash,
      chainHash,
      createdAt,
      note,
    };

    await set(ref(db, `doctorPortal/auditLedger/${entry.id}`), entry);
    return entry;
  }

  static async list(): Promise<AuditEntry[]> {
    const snapshot = await get(child(ref(db), 'doctorPortal/auditLedger'));
    if (!snapshot.exists()) return [];
    return (Object.values(snapshot.val()) as AuditEntry[]).sort((a, b) => b.createdAt - a.createdAt);
  }
}
