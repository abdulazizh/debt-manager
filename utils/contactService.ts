import { Contacts } from "@capacitor-community/contacts";
import { Capacitor } from "@capacitor/core";

export interface Contact {
  name: string;
  phone: string;
}

export class ContactService {
  /**
   * التحقق من توفر الصلاحيات
   */
  static async checkPermissions() {
    if (!Capacitor.isNativePlatform()) {
      return { granted: false, webSupported: this.isWebContactsSupported() };
    }

    try {
      const permission = await Contacts.checkPermissions();
      return {
        granted: permission.contacts === "granted",
        webSupported: false,
      };
    } catch (error) {
      console.error("خطأ في فحص صلاحيات جهات الاتصال:", error);
      return { granted: false, webSupported: false };
    }
  }

  /**
   * طلب الصلاحيات
   */
  static async requestPermissions() {
    if (!Capacitor.isNativePlatform()) {
      return false;
    }

    try {
      const permission = await Contacts.requestPermissions();
      return permission.contacts === "granted";
    } catch (error) {
      console.error("خطأ في طلب صلاحيات جهات الاتصال:", error);
      return false;
    }
  }

  /**
   * جلب جهات الاتصال من الهاتف
   */
  static async getContacts(): Promise<Contact[]> {
    if (!Capacitor.isNativePlatform()) {
      throw new Error("هذه الميزة متاحة فقط على الهاتف");
    }

    try {
      const result = await Contacts.getContacts({
        projection: {
          name: true,
          phones: true,
        },
      });

      if (!result.contacts || result.contacts.length === 0) {
        return [];
      }

      return result.contacts
        .filter(
          (contact) =>
            contact.name && contact.phones && contact.phones.length > 0
        )
        .map((contact) => ({
          name: this.formatContactName(contact.name),
          phone: contact.phones[0]?.number || "",
        }))
        .filter((contact) => contact.name && contact.phone)
        .sort((a, b) => a.name.localeCompare(b.name, "ar"));
    } catch (error) {
      console.error("خطأ في جلب جهات الاتصال:", error);
      throw new Error("فشل في جلب جهات الاتصال");
    }
  }

  /**
   * البحث في جهات الاتصال
   */
  static async searchContacts(query: string): Promise<Contact[]> {
    const contacts = await this.getContacts();
    const searchTerm = query.toLowerCase().trim();

    if (!searchTerm) {
      return contacts;
    }

    return contacts.filter(
      (contact) =>
        contact.name.toLowerCase().includes(searchTerm) ||
        contact.phone.includes(searchTerm)
    );
  }

  /**
   * تنسيق اسم جهة الاتصال
   */
  private static formatContactName(name: any): string {
    if (!name) return "غير معروف";

    if (name.display) {
      return name.display;
    }

    const parts = [];
    if (name.given) parts.push(name.given);
    if (name.family) parts.push(name.family);

    return parts.length > 0 ? parts.join(" ") : "غير معروف";
  }

  /**
   * التحقق من دعم Web Contacts API
   */
  private static isWebContactsSupported(): boolean {
    // @ts-ignore
    return "contacts" in navigator && "select" in navigator.contacts;
  }

  /**
   * فتح منتقي جهات الاتصال الافتراضي في النظام (Android/iOS)
   */
  static async pickContactFromNative(): Promise<Contact | null> {
    try {
      const result = await Contacts.pickContact({
        projection: {
          name: true,
          phones: true,
        },
      });

      if (!result.contact) return null;

      const contact = result.contact;
      const name = this.formatContactName(contact.name);
      const phone =
        contact.phones && contact.phones.length > 0
          ? contact.phones[0].number || ""
          : "";

      if (!name && !phone) return null;

      return { name, phone };
    } catch (error) {
      console.error("خطأ في اختيار جهة الاتصال:", error);
      throw new Error("فشل في اختيار جهة الاتصال");
    }
  }

  /**
   * استخدام Web Contacts API (للمتصفح)
   */
  static async pickContactFromWeb(): Promise<Contact | null> {
    if (!this.isWebContactsSupported()) {
      throw new Error("متصفحك لا يدعم الوصول إلى جهات الاتصال");
    }

    try {
      // @ts-ignore
      const contacts = await navigator.contacts.select(["name", "tel"], {
        multiple: false,
      });

      if (contacts.length > 0) {
        const contact = contacts[0];
        const contactName =
          contact.name && contact.name.length > 0 ? contact.name[0] : "";
        const contactPhone =
          contact.tel && contact.tel.length > 0 ? contact.tel[0] : "";

        return {
          name: contactName,
          phone: contactPhone,
        };
      }

      return null;
    } catch (error) {
      console.error("خطأ في اختيار جهة الاتصال:", error);
      throw new Error("فشل في اختيار جهة الاتصال");
    }
  }
}
