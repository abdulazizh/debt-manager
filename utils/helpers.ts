import { Settings } from '../types';

export const formatCurrency = (amount: number, settings: Settings): string => {
    const options: Intl.NumberFormatOptions = {
        style: 'decimal',
        minimumFractionDigits: settings.showDecimals ? 2 : 0,
        maximumFractionDigits: settings.showDecimals ? 2 : 0,
    };
    return `${new Intl.NumberFormat('ar-EG', options).format(amount)} ${settings.currency}`;
};

export const formatDate = (dateString: string): string => {
    const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'numeric', day: 'numeric' };
    return new Date(dateString).toLocaleDateString('ar-EG', options);
};

export const formatCurrencyForWhatsapp = (amount: number, settings: Settings): string => {
    // FIX: Cast options to `any` to allow the `numberingSystem` property, which is valid in modern JS runtimes
    // but may be missing from the TypeScript declaration file (lib.d.ts) in this project's configuration.
    const options: any = {
        style: 'decimal',
        minimumFractionDigits: settings.showDecimals ? 2 : 0,
        maximumFractionDigits: settings.showDecimals ? 2 : 0,
        numberingSystem: 'latn' // Use Western numerals (0, 1, 2...) for better compatibility
    };
    // Using 'ar' locale for formatting rules but with Latin numbers
    return `${new Intl.NumberFormat('ar', options).format(amount)} ${settings.currency}`;
};

export const formatDateForWhatsapp = (dateString: string): string => {
    const options: Intl.DateTimeFormatOptions = { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric',
        numberingSystem: 'latn' // Use Western numerals for better compatibility
    };
     // Using 'ar-EG' locale for month names but with Latin numbers
    return new Date(dateString).toLocaleDateString('ar-EG', options);
};


export const getDaysUntilDue = (dueDate: string): { days: number; isOverdue: boolean } => {
    const due = new Date(dueDate);
    const today = new Date();
    // Reset time to midnight for accurate day difference calculation
    due.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);

    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return {
        days: Math.abs(diffDays),
        isOverdue: diffDays < 0,
    };
};

/**
 * Normalizes an Iraqi phone number to the international E.164 format (+964...).
 * It handles local formats like 07... and 7...
 * @param phoneNumber The phone number to format.
 * @returns The formatted phone number in E.164 format, or the original if not recognized.
 */
export const formatIraqiPhoneNumber = (phoneNumber: string): string => {
    if (!phoneNumber) return '';
    let cleanNumber = phoneNumber.trim().replace(/\s+/g, '');
    
    if (cleanNumber.startsWith('+9647') && cleanNumber.length === 14) {
        return cleanNumber;
    }
    if (cleanNumber.startsWith('9647') && cleanNumber.length === 13) {
        return `+${cleanNumber}`;
    }
    if (cleanNumber.startsWith('07') && cleanNumber.length === 11) {
        return `+964${cleanNumber.substring(1)}`;
    }
    if (cleanNumber.startsWith('7') && cleanNumber.length === 10) {
        return `+964${cleanNumber}`;
    }
    
    // Fallback for numbers that might be international but missing the '+'
    if (cleanNumber.length > 10 && !cleanNumber.startsWith('+')) {
        return `+${cleanNumber}`;
    }

    return phoneNumber; // Return original if it doesn't match known patterns
};


/**
 * Extracts the core 10-digit local part of an Iraqi phone number.
 * e.g., from "+9647712345678" or "07712345678", it returns "7712345678".
 * This is a helper function and is not exported.
 * @param phoneNumber The phone number to parse.
 * @returns The 10-digit local part or null if not a valid Iraqi number format.
 */
const getLocalPart = (phoneNumber: string): string | null => {
    if (!phoneNumber) return null;
    const cleanNumber = phoneNumber.trim().replace(/\s+/g, '').replace(/^\+/, '');

    if (cleanNumber.startsWith('9647') && cleanNumber.length === 13) {
        return cleanNumber.substring(3); // from '96477...' returns '77...'
    }
    if (cleanNumber.startsWith('07') && cleanNumber.length === 11) {
        return cleanNumber.substring(1); // from '077...' returns '77...'
    }
    if (cleanNumber.startsWith('7') && cleanNumber.length === 10) {
        return cleanNumber; // is '77...'
    }
    return null; // Not a recognized Iraqi format
};


/**
 * Generates an exhaustive list of possible formats for an Iraqi phone number
 * to ensure a match in the database regardless of the stored format.
 * @param phoneNumber The input phone number from the user.
 * @returns An array of unique phone number formats to check against.
 */
export const getPhoneVariationsForSearch = (phoneNumber: string): string[] => {
    const localPart = getLocalPart(phoneNumber);

    if (!localPart) {
        // Fallback for non-standard numbers or numbers from other countries.
        const cleanNumber = phoneNumber.trim().replace(/\s+/g, '');
        const variations = new Set<string>();
        variations.add(cleanNumber);
        if (cleanNumber.startsWith('+')) {
            variations.add(cleanNumber.substring(1));
        } else if (cleanNumber) { // ensure not adding '+' to empty string
            variations.add(`+${cleanNumber}`);
        }
        return Array.from(variations);
    }
    
    // From the local part (e.g., 7712345678), construct all possible valid formats.
    return Array.from(new Set([
        `+964${localPart}`, // E.164 standard: +9647712345678
        `964${localPart}`,  // International without plus: 9647712345678
        `0${localPart}`,     // Local with leading zero: 07712345678
        localPart,           // Local without leading zero: 7712345678
    ]));
};


/**
 * Sanitizes a string intended to represent a monetary amount.
 * Keeps only digits and a single decimal point, removing any other characters
 * (letters, symbols, extra decimal points, spaces, etc.).
 * @param value The raw input string from an amount field.
 * @returns A cleaned string containing only digits and at most one decimal point.
 */
export const sanitizeAmount = (value: string): string => {
    // Remove anything that is not a digit or a decimal point
    let cleaned = value.replace(/[^0-9.]/g, '');
    // Ensure at most one decimal point (e.g., "1.2.3" -> "1.23")
    const parts = cleaned.split('.');
    if (parts.length > 2) {
        cleaned = parts[0] + '.' + parts.slice(1).join('');
    }
    return cleaned;
};