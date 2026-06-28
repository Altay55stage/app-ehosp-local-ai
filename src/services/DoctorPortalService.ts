import { db, ref, get, set, child } from './FirebaseService';
import { HospitalIntakePacket } from './HospitalIntakeService';
import { BlockchainAuditService } from './BlockchainAuditService';
import { ConsultationBillingService } from './ConsultationBillingService';

export type DoctorStatus = 'pending' | 'approved' | 'rejected';

export interface DoctorProfile {
  uid: string;
  email: string;
  name: string;
  specialty: string;
  city: string;
  status: DoctorStatus;
  createdAt: number;
  verification?: DoctorVerification;
  availability?: DoctorAvailability;
  payoutAccountReference?: string;
}

export interface DoctorAvailability {
  accepting: boolean;
  startHour: number;
  endHour: number;
  days: number[];
  updatedAt: number;
}

export interface DoctorDocument {
  id: 'identity' | 'diploma' | 'cv' | 'rpps';
  label: string;
  fileName: string;
  mimeType: string;
  base64?: string;
  hash: string;
  addedAt: number;
}

export interface DoctorVerification {
  documents: DoctorDocument[];
  rppsOrAdeli?: string;
  reviewNote?: string;
  reviewedAt?: number;
  reviewedBy?: string;
}

export interface DoctorCase {
  id: string;
  doctorUid: string;
  doctorName: string;
  patientName: string;
  concern: string;
  requestType?: 'avis' | 'rendezvous' | 'urgence' | 'document' | 'suivi';
  priority?: 'routine' | 'soon' | 'urgent';
  specialty: string;
  packet: HospitalIntakePacket;
  status: 'draft' | 'sent' | 'read' | 'accepted' | 'needs_info' | 'closed';
  createdAt: number;
  patientUid?: string;
  profileId?: string;
  bridgeSummary?: CareBridgeSummary;
  patientConsent?: {
    includeConversation: boolean;
    includeProfile: boolean;
    includeSignals: boolean;
    includeAttachments: boolean;
    consentedAt: number;
  };
  doctorResponse?: string;
  proposedAction?: string;
  nextStep?: string;
  respondedAt?: number;
  readAt?: number;
}

export interface DoctorCaseMessage {
  id: string;
  caseId: string;
  senderUid: string;
  senderRole: 'patient' | 'doctor';
  senderName: string;
  text: string;
  createdAt: number;
  auditHash: string;
  chainHash: string;
}

export interface CareBridgeSummary {
  title: string;
  reason: string;
  aiSummary: string;
  lastConversation: Array<{
    role: 'patient' | 'ehosp';
    text: string;
    agent?: string;
    timestamp?: number;
  }>;
  attachments: Array<{
    name: string;
    kind?: string;
    status?: string;
  }>;
  sources: string[];
  missingForDoctor: string[];
}

export interface SendCaseOptions {
  requestType?: DoctorCase['requestType'];
  priority?: DoctorCase['priority'];
  patientUid?: string;
  profileId?: string;
  includeConversation?: boolean;
  includeProfile?: boolean;
  includeSignals?: boolean;
  includeAttachments?: boolean;
}

export class DoctorPortalService {
  static founderAdminEmails = ['altaycevik@gmail.com', 'omerarifozkan@gmail.com'];
  static founderAdminEmail = this.founderAdminEmails[0];

  static isFounderAdminEmail(email?: string | null) {
    const normalized = (email || '').trim().toLowerCase();
    return this.founderAdminEmails.includes(normalized);
  }

  static isFounderAdminForProfile(email?: string | null, activeProfileId?: string | null) {
    return this.isFounderAdminEmail(email) && activeProfileId === 'main';
  }

  static async registerDoctor(
    uid: string,
    email: string,
    name: string,
    specialty: string,
    city: string,
    verification: DoctorVerification
  ) {
    const doctor: DoctorProfile = {
      uid,
      email,
      name,
      specialty,
      city,
      status: 'pending',
      createdAt: Date.now(),
      verification,
    };
    await set(ref(db, `doctorPortal/doctors/${uid}`), doctor);
    await BlockchainAuditService.anchor('doctor_register', uid, {
      uid,
      email,
      specialty,
      city,
      documentHashes: verification.documents.map(doc => ({ id: doc.id, hash: doc.hash })),
    }, 'Inscription médecin avec documents de vérification.');
    return doctor;
  }

  static async createFounderAdmin(uid: string, email: string) {
    if (!this.isFounderAdminEmail(email)) {
      throw new Error('Ce compte ne peut pas devenir admin.');
    }
    await set(ref(db, `doctorPortal/admins/${uid}`), {
      uid,
      email,
      role: 'founder_admin',
      createdAt: Date.now(),
    });
    await BlockchainAuditService.anchor('admin_create', uid, { uid, email }, 'Création admin fondateur.');
  }

  static async isAdmin(uid: string) {
    const snapshot = await get(child(ref(db), `doctorPortal/admins/${uid}`));
    return snapshot.exists();
  }

  static async ensureFounderAdmin(uid: string, email?: string | null) {
    if (!uid || !this.isFounderAdminEmail(email)) return false;
    const existing = await this.isAdmin(uid);
    if (!existing) {
      await this.createFounderAdmin(uid, email || this.founderAdminEmail);
    }
    return true;
  }

  static async listDoctors(): Promise<DoctorProfile[]> {
    const snapshot = await get(child(ref(db), 'doctorPortal/doctors'));
    if (!snapshot.exists()) return [];
    return Object.values(snapshot.val()) as DoctorProfile[];
  }

  static isDoctorOpenNow(doctor: DoctorProfile, at = new Date()) {
    const availability = doctor.availability || {
      accepting: true,
      startHour: 8,
      endHour: 20,
      days: [1, 2, 3, 4, 5],
      updatedAt: 0,
    };
    if (!availability.accepting) return false;
    const day = at.getDay();
    const hour = at.getHours() + at.getMinutes() / 60;
    const isWorkingDay = availability.days.includes(day);
    const isWorkingHour = hour >= availability.startHour && hour < availability.endHour;
    return isWorkingDay && isWorkingHour;
  }

  static visibleApprovedDoctors(doctors: DoctorProfile[]) {
    return doctors.filter(doctor => doctor.status === 'approved' && this.isDoctorOpenNow(doctor));
  }

  static async updateDoctorAvailability(uid: string, availability: Omit<DoctorAvailability, 'updatedAt'>) {
    const snapshot = await get(child(ref(db), `doctorPortal/doctors/${uid}`));
    if (!snapshot.exists()) return;
    const doctor = snapshot.val() as DoctorProfile;
    const next: DoctorProfile = {
      ...doctor,
      availability: {
        accepting: availability.accepting,
        startHour: Math.max(0, Math.min(23, Number(availability.startHour) || 8)),
        endHour: Math.max(1, Math.min(24, Number(availability.endHour) || 20)),
        days: availability.days.length ? availability.days : [1, 2, 3, 4, 5],
        updatedAt: Date.now(),
      },
    };
    await set(ref(db, `doctorPortal/doctors/${uid}`), next);
    await BlockchainAuditService.anchor('doctor_availability_update', uid, next.availability, 'Mise à jour présence et disponibilités médecin.');
  }

  static async updateDoctorStatus(uid: string, status: DoctorStatus, adminUid?: string, reviewNote?: string) {
    const snapshot = await get(child(ref(db), `doctorPortal/doctors/${uid}`));
    if (!snapshot.exists()) return;
    const doctor = snapshot.val() as DoctorProfile;
    const updated: DoctorProfile = {
      ...doctor,
      status,
      verification: {
        ...(doctor.verification || { documents: [] }),
        reviewNote,
        reviewedAt: Date.now(),
        reviewedBy: adminUid,
      },
    };
    await set(ref(db, `doctorPortal/doctors/${uid}`), updated);
    await BlockchainAuditService.anchor('doctor_status_update', adminUid || 'unknown_admin', {
      doctorUid: uid,
      status,
      reviewNote,
    }, `Statut médecin: ${status}.`);
  }

  static async loadLatestConversation(patientUid?: string, profileId?: string) {
    if (!patientUid || !profileId) return [];
    const snapshot = await get(child(ref(db), `users/${patientUid}/profiles/${profileId}/sessions`));
    if (!snapshot.exists()) return [];
    const sessions = Object.values(snapshot.val() || {}) as any[];
    const latest = sessions
      .map(session => session.metadata)
      .filter(Boolean)
      .sort((a, b) => b.timestamp - a.timestamp)[0];
    if (!latest?.id) return [];
    const messagesSnapshot = await get(child(ref(db), `users/${patientUid}/profiles/${profileId}/sessions/${latest.id}/messages`));
    if (!messagesSnapshot.exists()) return [];
    return (Object.values(messagesSnapshot.val()) as any[])
      .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
      .slice(-10);
  }

  static buildBridgeSummary(
    packet: HospitalIntakePacket,
    concern: string,
    messages: any[],
    options: SendCaseOptions = {}
  ): CareBridgeSummary {
    const patientName = packet.identity.find(item => item.label === 'Patient')?.value || 'Patient';
    const readableMessages = options.includeConversation === false ? [] : messages.map(message => ({
      role: message.isUser || message.role === 'user' ? 'patient' as const : 'ehosp' as const,
      text: String(message.text || message.content || '').slice(0, 900),
      agent: message.agent,
      timestamp: message.timestamp,
    })).filter(message => message.text);
    const attachments = options.includeAttachments === false ? [] : messages.flatMap(message => (
      (message.attachments || []).map((attachment: any) => ({
        name: attachment.name || 'Pièce médicale',
        kind: attachment.kind,
        status: attachment.extractionStatus || attachment.status,
      }))
    ));
    const sources = Array.from(new Set(messages.flatMap(message => (
      message.sources ? String(message.sources).split('\n').map((line: string) => line.trim()).filter(Boolean) : []
    )))).slice(0, 8);
    const contextLines = [
      `Patient: ${patientName}`,
      `Demande: ${concern || 'Demande patient préparée par eHosp'}`,
      ...packet.medicalContext
        .filter(item => item.value && item.value !== 'Non renseigné')
        .map(item => `${item.label}: ${item.value}`),
      ...packet.currentSignals
        .filter(item => item.value && !item.value.includes('Non mesurée'))
        .map(item => `${item.label}: ${item.value}`),
    ];
    const lastPatientMessage = [...readableMessages].reverse().find(message => message.role === 'patient')?.text;

    return {
      title: concern ? concern.slice(0, 80) : `Demande médicale de ${patientName}`,
      reason: concern || lastPatientMessage || 'Demande patient préparée par eHosp',
      aiSummary: [
        'eHosp transmet une demande structurée pour éviter au patient de répéter son histoire.',
        contextLines.join('\n'),
        lastPatientMessage ? `Dernier élément patient: ${lastPatientMessage}` : '',
      ].filter(Boolean).join('\n\n'),
      lastConversation: readableMessages,
      attachments,
      sources,
      missingForDoctor: packet.missing,
    };
  }

  static inferPriority(concern: string, packet: HospitalIntakePacket): DoctorCase['priority'] {
    const text = `${concern} ${packet.orientation.join(' ')}`.toLowerCase();
    if (/urgence|thorac|respir|avc|paralys|sang|malaise|allergie grave|prioritaire/.test(text)) return 'urgent';
    if (/douleur|fièvre|fievre|infection|gonflement|scanner|irm|résultat|resultat/.test(text)) return 'soon';
    return 'routine';
  }

  static async sendCaseToDoctor(
    doctor: DoctorProfile,
    packet: HospitalIntakePacket,
    concern: string,
    patientUidOrOptions?: string | SendCaseOptions,
    profileId?: string
  ) {
    const options: SendCaseOptions = typeof patientUidOrOptions === 'string'
      ? { patientUid: patientUidOrOptions, profileId }
      : (patientUidOrOptions || {});
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const messages = await this.loadLatestConversation(options.patientUid, options.profileId);
    const bridgeSummary = this.buildBridgeSummary(packet, concern, messages, options);
    const doctorCase: DoctorCase = {
      id,
      doctorUid: doctor.uid,
      doctorName: doctor.name,
      patientName: packet.identity.find(item => item.label === 'Patient')?.value || 'Patient',
      concern,
      requestType: options.requestType || 'avis',
      priority: options.priority || this.inferPriority(concern, packet),
      specialty: doctor.specialty,
      packet,
      status: 'sent',
      createdAt: Date.now(),
      patientUid: options.patientUid,
      profileId: options.profileId,
      bridgeSummary,
      patientConsent: {
        includeConversation: options.includeConversation !== false,
        includeProfile: options.includeProfile !== false,
        includeSignals: options.includeSignals !== false,
        includeAttachments: options.includeAttachments !== false,
        consentedAt: Date.now(),
      },
    };
    await set(ref(db, `doctorPortal/cases/${doctor.uid}/${id}`), doctorCase);
    if (options.patientUid) {
      await set(ref(db, `doctorPortal/patientCases/${options.patientUid}/${id}`), doctorCase);
    }
    await BlockchainAuditService.anchor('case_sent', options.patientUid || 'unknown_patient', {
      doctorUid: doctor.uid,
      caseId: id,
      concern,
      requestType: doctorCase.requestType,
      priority: doctorCase.priority,
      consent: doctorCase.patientConsent,
      bridgeSummary,
    }, 'Dossier patient préparé transmis au médecin.');
    await ConsultationBillingService.createForCase({
      caseId: id,
      patientUid: options.patientUid,
      doctorUid: doctor.uid,
      doctorName: doctor.name,
      patientName: doctorCase.patientName,
    });
    return doctorCase;
  }

  static async listCasesForDoctor(uid: string): Promise<DoctorCase[]> {
    const snapshot = await get(child(ref(db), `doctorPortal/cases/${uid}`));
    if (!snapshot.exists()) return [];
    return (Object.values(snapshot.val()) as DoctorCase[]).sort((a, b) => b.createdAt - a.createdAt);
  }

  static async markCaseRead(doctorUid: string, doctorCase: DoctorCase) {
    if (doctorCase.status !== 'sent') return;
    const updated: DoctorCase = {
      ...doctorCase,
      status: 'read',
      readAt: Date.now(),
    };
    await set(ref(db, `doctorPortal/cases/${doctorUid}/${doctorCase.id}`), updated);
    if (doctorCase.patientUid) {
      await set(ref(db, `doctorPortal/patientCases/${doctorCase.patientUid}/${doctorCase.id}`), updated);
    }
  }

  static async respondToCase(doctorUid: string, doctorCase: DoctorCase, doctorResponse: string, proposedAction: string, nextStep?: string, status: DoctorCase['status'] = 'accepted') {
    const updated: DoctorCase = {
      ...doctorCase,
      status,
      doctorResponse,
      proposedAction,
      nextStep,
      respondedAt: Date.now(),
    };
    await set(ref(db, `doctorPortal/cases/${doctorUid}/${doctorCase.id}`), updated);
    if (doctorCase.patientUid) {
      await set(ref(db, `doctorPortal/patientCases/${doctorCase.patientUid}/${doctorCase.id}`), updated);
    }
    await BlockchainAuditService.anchor('doctor_case_response', doctorUid, {
      caseId: doctorCase.id,
      doctorResponse,
      proposedAction,
      nextStep,
      status,
    }, 'Réponse médecin à un dossier patient.');
    await ConsultationBillingService.markBillable(doctorCase.id);
  }

  static async sendCaseMessage(
    actorUid: string,
    doctorCase: DoctorCase,
    senderRole: DoctorCaseMessage['senderRole'],
    text: string
  ): Promise<DoctorCaseMessage> {
    const cleanText = text.trim();
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const audit = await BlockchainAuditService.anchor('doctor_case_message', actorUid, {
      caseId: doctorCase.id,
      doctorUid: doctorCase.doctorUid,
      patientUid: doctorCase.patientUid,
      senderRole,
      text: cleanText,
    }, 'Message patient-médecin réel ancré dans le registre.');
    const message: DoctorCaseMessage = {
      id,
      caseId: doctorCase.id,
      senderUid: actorUid,
      senderRole,
      senderName: senderRole === 'doctor' ? doctorCase.doctorName : doctorCase.patientName,
      text: cleanText,
      createdAt: Date.now(),
      auditHash: audit.payloadHash,
      chainHash: audit.chainHash,
    };
    await set(ref(db, `doctorPortal/caseThreads/${doctorCase.id}/messages/${id}`), message);

    const updated: DoctorCase = {
      ...doctorCase,
      status: senderRole === 'doctor' ? 'needs_info' : doctorCase.status,
    };
    await set(ref(db, `doctorPortal/cases/${doctorCase.doctorUid}/${doctorCase.id}`), updated);
    if (doctorCase.patientUid) {
      await set(ref(db, `doctorPortal/patientCases/${doctorCase.patientUid}/${doctorCase.id}`), updated);
    }
    return message;
  }

  static async listCaseMessages(caseId: string): Promise<DoctorCaseMessage[]> {
    const snapshot = await get(child(ref(db), `doctorPortal/caseThreads/${caseId}/messages`));
    if (!snapshot.exists()) return [];
    return (Object.values(snapshot.val()) as DoctorCaseMessage[]).sort((a, b) => a.createdAt - b.createdAt);
  }

  static async listCasesForPatient(uid: string): Promise<DoctorCase[]> {
    const snapshot = await get(child(ref(db), `doctorPortal/patientCases/${uid}`));
    if (!snapshot.exists()) return [];
    return (Object.values(snapshot.val()) as DoctorCase[]).sort((a, b) => b.createdAt - a.createdAt);
  }

  static countBySpecialty(doctors: DoctorProfile[]) {
    return doctors.reduce<Record<string, number>>((acc, doctor) => {
      acc[doctor.specialty] = (acc[doctor.specialty] || 0) + 1;
      return acc;
    }, {});
  }
}
