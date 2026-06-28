import * as FileSystem from 'expo-file-system';
import { MedicalAttachment } from './MedicalAttachmentService';

export interface OcrResult {
  ok: boolean;
  text?: string;
  pageCount?: number;
  error?: string;
}

export class MistralOcrService {
  private static getApiKey(): string | undefined {
    return process.env.EXPO_PUBLIC_MISTRAL_API_KEY || process.env.MISTRAL_API_KEY;
  }

  static async extractPdf(attachment: MedicalAttachment): Promise<OcrResult> {
    const key = this.getApiKey();
    if (!key) return { ok: false, error: 'Clé Mistral absente.' };
    if (!attachment.uri) return { ok: false, error: 'Fichier PDF introuvable sur l’appareil.' };

    try {
      const base64 = await FileSystem.readAsStringAsync(attachment.uri, { encoding: 'base64' });
      const response = await fetch('https://api.mistral.ai/v1/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: 'mistral-ocr-latest',
          document: {
            type: 'document_url',
            document_url: `data:${attachment.mimeType || 'application/pdf'};base64,${base64}`,
          },
          table_format: 'markdown',
          include_image_base64: false,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        return { ok: false, error: `OCR Mistral ${response.status}: ${errorText.slice(0, 180)}` };
      }

      const data = await response.json();
      const pages = Array.isArray(data.pages) ? data.pages : [];
      const text = pages
        .map((page: any) => page.markdown)
        .filter(Boolean)
        .join('\n\n--- page suivante ---\n\n')
        .trim();

      if (!text) return { ok: false, error: 'OCR terminé mais aucun texte exploitable.' };
      return { ok: true, text: text.slice(0, 12000), pageCount: pages.length };
    } catch (error: any) {
      return { ok: false, error: error?.message || 'OCR impossible.' };
    }
  }
}
