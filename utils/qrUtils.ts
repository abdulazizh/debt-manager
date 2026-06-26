import { Profile, QRData, QRProfileData } from '../types';

export const encodeProfileQR = (profile: Profile): string => {
  const data: QRProfileData = {
    v: 1,
    t: 'p',
    i: profile.id,
    n: profile.full_name || '',
    p: profile.phone || '',
  };
  return JSON.stringify(data);
};

export const decodeQR = (data: string): QRData | null => {
  try {
    const parsed = JSON.parse(data);
    if (parsed.v === 1 && (parsed.t === 'p' || parsed.t === 'd')) return parsed as QRData;
    return null;
  } catch {
    return null;
  }
};
