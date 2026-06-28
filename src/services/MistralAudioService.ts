export class MistralAudioService {
  static async transcribe(uri: string, mimeType = 'audio/m4a', language = 'fr'): Promise<string> {
    const key = process.env.EXPO_PUBLIC_MISTRAL_API_KEY || process.env.MISTRAL_API_KEY;
    if (!key) throw new Error('Mistral configuration missing.');

    const form = new FormData();
    form.append('model', 'voxtral-mini-latest');
    form.append('language', language);
    form.append('file', {
      uri,
      name: 'ehosp-voice.m4a',
      type: mimeType,
    } as any);

    const response = await fetch('https://api.mistral.ai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
      },
      body: form,
    });

    if (!response.ok) {
      throw new Error(`Mistral audio transcription error: ${response.status}`);
    }

    const data = await response.json();
    return String(data.text || data.transcription || '').trim();
  }
}
