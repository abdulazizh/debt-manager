import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';

const isNative = () => Capacitor.isNativePlatform();

export const hapticFeedback = {
  light: async () => {
    if (isNative()) Haptics.impact({ style: ImpactStyle.Light });
  },
  medium: async () => {
    if (isNative()) Haptics.impact({ style: ImpactStyle.Medium });
  },
  heavy: async () => {
    if (isNative()) Haptics.impact({ style: ImpactStyle.Heavy });
  },
  success: async () => {
    if (isNative()) Haptics.notification({ type: NotificationType.Success });
  },
  error: async () => {
    if (isNative()) Haptics.notification({ type: NotificationType.Error });
  },
};
