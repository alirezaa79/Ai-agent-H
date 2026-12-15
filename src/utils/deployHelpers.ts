export function generateSecureSecret(length: number): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let result = '';
  for (let i = 0; i < length; i++) {
    result += alphabet[bytes[i] % alphabet.length];
  }
  return result;
}

export function normalizeWorkerUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return 'https://telegram-edge-agent.YOUR-SUBDOMAIN.workers.dev';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function buildWebhookUrls(params: {
  botToken: string;
  workerUrl: string;
  botSecret: string;
}): {
  setWebhookUrl: string;
  getWebhookInfoUrl: string;
  deleteWebhookUrl: string;
} {
  const token = params.botToken.trim() || '<BOT_TOKEN>';
  const url = normalizeWorkerUrl(params.workerUrl);
  const secret = params.botSecret.trim() || '<BOT_SECRET>';

  return {
    setWebhookUrl: `https://api.telegram.org/bot${token}/setWebhook?url=${encodeURIComponent(url)}&secret_token=${encodeURIComponent(secret)}`,
    getWebhookInfoUrl: `https://api.telegram.org/bot${token}/getWebhookInfo`,
    deleteWebhookUrl: `https://api.telegram.org/bot${token}/deleteWebhook`,
  };
}

export async function encryptDemoKeyInBrowser(plainKey: string): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    return `AES-GCM:demo_${plainKey.slice(-6)}`;
  }
  const encoder = new TextEncoder();
  const keyMat = await crypto.subtle.digest('SHA-256', encoder.encode('studio-local-demo-key-32-chars!!'));
  const aesKey = await crypto.subtle.importKey('raw', keyMat, { name: 'AES-GCM' }, false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoder.encode(plainKey));
  const toB64 = (arr: Uint8Array) => btoa(String.fromCharCode(...arr));
  return `${toB64(iv).slice(0, 12)}.${toB64(new Uint8Array(cipher)).slice(0, 20)}...`;
}
