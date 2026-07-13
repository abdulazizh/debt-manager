import { registerPlugin } from "@capacitor/core";
import { Capacitor } from "@capacitor/core";

interface NumericKeyboardPlugin {
  show(options: { type: "decimal" | "integer" | "phone" }): Promise<void>;
  hide(): Promise<void>;
}

const NativeKeyboard = registerPlugin<NumericKeyboardPlugin>("NumericKeyboard");

export const numericKeyboard = {
  show(type: "decimal" | "integer" | "phone" = "decimal") {
    if (Capacitor.isNativePlatform()) {
      NativeKeyboard.show({ type }).catch(() => {});
    }
  },
  hide() {
    if (Capacitor.isNativePlatform()) {
      NativeKeyboard.hide().catch(() => {});
    }
  },
};
