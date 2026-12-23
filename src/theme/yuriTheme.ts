export interface YuriPalette {
  isLight: boolean;
  background: string;
  surface: string;
  surfaceElevated: string;
  accent: string;
  onAccent: string;
  ink: string;
  muted: string;
  border: string;
  alertRed: string;
}

export const ACCENT_COLOR_PRESETS: { name: string; hex: string }[] = [
  { name: 'Manga Lime', hex: '#A6FA04' },
  { name: 'Classic Green', hex: '#1ED760' },
  { name: 'Acid Lime', hex: '#8AE800' },
  { name: 'Electric Blue', hex: '#00B4FF' },
  { name: 'Cyber Pink', hex: '#FF2E93' },
  { name: 'Crimson Red', hex: '#FF3B30' },
  { name: 'Royal Purple', hex: '#9D4EDD' },
  { name: 'Solar Orange', hex: '#FF9500' },
  { name: 'Mint Cyan', hex: '#00F5D4' },
  { name: 'Pure Gold', hex: '#FFD60A' },
];

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.6;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function buildYuriPalette(isLight: boolean, accentHex: string): YuriPalette {
  const validAccent = /^#[0-9A-Fa-f]{6}$/.test(accentHex) ? accentHex : '#A6FA04';
  const onAccent = hexLuminance(validAccent) > 0.45 ? '#0D0D0D' : '#FFFFFF';
  if (isLight) {
    return {
      isLight: true,
      background: '#FCFCF8',
      surface: '#F2F3EC',
      surfaceElevated: '#E6E8DE',
      accent: validAccent,
      onAccent,
      ink: '#111111',
      muted: '#63665C',
      border: '#D9DBD0',
      alertRed: '#E22134',
    };
  }
  return {
    isLight: false,
    background: '#101110',
    surface: '#181A17',
    surfaceElevated: '#262923',
    accent: validAccent,
    onAccent,
    ink: '#FFFFFF',
    muted: '#ADB1A6',
    border: '#2E312B',
    alertRed: '#F15E6C',
  };
}
