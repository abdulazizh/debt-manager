import { CapacitorNfc, NfcEvent } from '@capgo/capacitor-nfc';
import { Capacitor } from '@capacitor/core';

const textToPayload = (text: string): number[] => {
  const encoder = new TextEncoder();
  const encoded = encoder.encode(text);
  const langBytes = encoder.encode('en');
  const payload = [langBytes.length, ...Array.from(langBytes), ...Array.from(encoded)];
  return payload;
};

const payloadToText = (payload: number[]): string => {
  if (payload.length < 3) return '';
  const langLen = payload[0];
  const textBytes = payload.slice(2 + langLen);
  const decoder = new TextDecoder();
  return decoder.decode(new Uint8Array(textBytes));
};

export const NFCError = {
  NOT_SUPPORTED: 'NFC غير مدعوم على هذا الجهاز',
  DISABLED: 'NFC مقفول. يرجى تفعيل NFC من الإعدادات',
  SCAN_CANCELLED: 'تم إلغاء المسح',
};

const isNative = () => Capacitor.isNativePlatform();

export const nfcService = {
  async isAvailable(): Promise<boolean> {
    if (!isNative()) return false;
    try {
      const { status } = await CapacitorNfc.getStatus();
      if (status === 'NO_NFC') return false;
      return true;
    } catch {
      return false;
    }
  },

  async getStatus(): Promise<'NFC_OK' | 'NO_NFC' | 'NFC_DISABLED' | 'NDEF_PUSH_DISABLED'> {
    if (!isNative()) return 'NO_NFC';
    const { status } = await CapacitorNfc.getStatus();
    return status;
  },

  async shareDebtConfirmation(debtId: number): Promise<void> {
    if (!isNative()) throw new Error(NFCError.NOT_SUPPORTED);
    const data = JSON.stringify({ v: 1, t: 'nfc_confirm', debt_id: debtId });
    const payload = textToPayload(data);
    await CapacitorNfc.share({
      records: [{
        tnf: 1,
        type: [0x54],
        id: [],
        payload,
      }],
    });
  },

  async stopSharing(): Promise<void> {
    if (!isNative()) return;
    await CapacitorNfc.unshare();
  },

  async startScanning(
    onData: (data: any) => void,
    onError?: (error: string) => void,
    onCancel?: () => void
  ): Promise<() => Promise<void>> {
    if (!isNative()) {
      onError?.(NFCError.NOT_SUPPORTED);
      return async () => {};
    }

    const { status } = await CapacitorNfc.getStatus();
    if (status === 'NO_NFC') {
      onError?.(NFCError.NOT_SUPPORTED);
      return async () => {};
    }
    if (status === 'NFC_DISABLED') {
      onError?.(NFCError.DISABLED);
      return async () => {};
    }

    const listener = await CapacitorNfc.addListener('ndefDiscovered', (event: NfcEvent) => {
      const message = event.tag.ndefMessage;
      if (message && message.length > 0) {
        const text = payloadToText(message[0].payload);
        try {
          const parsed = JSON.parse(text);
          onData(parsed);
        } catch {
          onError?.('بيانات NFC غير صالحة');
        }
      }
    });

    await CapacitorNfc.startScanning({
      alertMessage: 'اقرب الهاتف من الطرف الآخر...',
      invalidateAfterFirstRead: true,
    });

    return async () => {
      await listener.remove();
      await CapacitorNfc.stopScanning();
    };
  },

  async stopScanning(): Promise<void> {
    if (!isNative()) return;
    await CapacitorNfc.stopScanning();
  },
};
