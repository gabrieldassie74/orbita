import { Capacitor, registerPlugin } from '@capacitor/core';

export interface Sealed { data: string; iv: string }

interface SecurePlugin {
  seal(o: { text: string }): Promise<Sealed>;
  open(o: Sealed): Promise<{ text: string }>;
  copySensitive(o: { text: string }): Promise<void>;
}

export const Secure = registerPlugin<SecurePlugin>('Secure');
export const isAndroid = () => Capacitor.isNativePlatform();
