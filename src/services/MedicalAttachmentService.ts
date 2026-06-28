export type MedicalAttachmentKind = 'image' | 'pdf' | 'document' | 'audio' | 'lab' | 'unknown';
export type MedicalAttachmentStatus = 'ready' | 'metadata_only' | 'password_required' | 'unsupported';

export interface MedicalAttachment {
  id: string;
  name: string;
  uri?: string;
  mimeType?: string;
  size?: number;
  kind: MedicalAttachmentKind;
  status: MedicalAttachmentStatus;
  base64?: string;
  dataUrl?: string;
  passwordHint?: string;
  pages?: number;
  extractedText?: string;
  extractionStatus?: 'not_needed' | 'ocr_success' | 'ocr_failed' | 'requires_backend_decrypt';
  extractionError?: string;
}

export class MedicalAttachmentService {
  static maxImagesPerBatch = 6;
  static maxDocumentsPerBatch = 8;

  static classify(name = '', mimeType = ''): MedicalAttachmentKind {
    const lowerName = name.toLowerCase();
    const lowerMime = mimeType.toLowerCase();
    if (lowerMime.startsWith('image/')) return 'image';
    if (lowerMime.startsWith('audio/')) return 'audio';
    if (lowerMime.includes('pdf') || lowerName.endsWith('.pdf')) return 'pdf';
    if (/prise|sang|labo|laboratoire|biologie|analyse|resultat|résultat/.test(lowerName)) return 'lab';
    if (/doc|word|text|plain|rtf/.test(lowerMime) || /\.(docx?|txt|rtf)$/i.test(lowerName)) return 'document';
    return 'unknown';
  }

  static statusFor(kind: MedicalAttachmentKind, hasBase64: boolean): MedicalAttachmentStatus {
    if (kind === 'image' && hasBase64) return 'ready';
    if (kind === 'pdf' || kind === 'document' || kind === 'lab') return 'metadata_only';
    if (kind === 'audio') return 'metadata_only';
    return 'unsupported';
  }

  static formatSize(size?: number) {
    if (!size) return 'taille inconnue';
    if (size < 1024 * 1024) return `${Math.round(size / 1024)} Ko`;
    return `${(size / (1024 * 1024)).toFixed(1)} Mo`;
  }

  static buildPrompt(attachments: MedicalAttachment[], password?: string) {
    if (!attachments.length) return '';
    const imageCount = attachments.filter(item => item.kind === 'image' && item.base64).length;
    const metadata = attachments.map((item, index) => (
      [
        `${index + 1}. ${item.name} - type ${item.kind}, statut ${item.status}, ${this.formatSize(item.size)}${item.mimeType ? `, mime ${item.mimeType}` : ''}`,
        item.extractionStatus ? `extraction ${item.extractionStatus}` : '',
        item.pages ? `${item.pages} page(s)` : '',
        item.extractionError ? `erreur extraction: ${item.extractionError}` : '',
      ].filter(Boolean).join(', ')
    )).join('\n');
    const extracted = attachments
      .filter(item => item.extractedText)
      .map(item => `[CONTENU OCR EXTRAIT - ${item.name}]\n${item.extractedText}`)
      .join('\n\n');

    return [
      '[PIÈCES JOINTES MÉDICALES]',
      `${attachments.length} pièce(s) jointe(s), dont ${imageCount} image(s) analysable(s) par vision IA dans ce lot.`,
      metadata,
      password
        ? 'Un mot de passe a été fourni par le patient pour un document protégé. Ne dis pas que le mot de passe manque. Si extractionStatus vaut requires_backend_decrypt ou ocr_failed, explique que le mot de passe a été reçu mais que le fichier n’a pas encore été extrait. Propose alors une solution simple: ouvrir le PDF avec le mot de passe, faire une capture d’écran de chaque page importante, puis envoyer les captures dans cette conversation pour analyse image.'
        : 'Si un PDF, une prise de sang ou un document est protégé par mot de passe, demande le mot de passe. Si le document reste illisible, propose d’ouvrir le PDF, faire une capture d’écran de chaque page importante, puis joindre ces captures. Ne déduis rien du contenu non lu.',
      extracted || 'Aucun contenu texte OCR extrait pour les documents non-image.',
      'Ne pose pas de diagnostic définitif sur une IRM, un scanner, une radio ou une prise de sang. Décris ce qui est visible ou disponible, puis conseille la vérification par un professionnel.',
    ].join('\n');
  }
}
