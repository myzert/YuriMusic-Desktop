export interface YuriPalette {
  isLight: boolean;
  // Core YuriMusic aliases
  background: string;
  surface: string;
  surfaceElevated: string;
  accent: string;
  onAccent: string;
  ink: string;
  muted: string;
  border: string;
  alertRed: string;
  // Material 3 Tonal Surface & Color Roles
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  outline: string;
  outlineVariant: string;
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

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(166, 250, 4, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function buildYuriPalette(isLight: boolean, accentHex: string): YuriPalette {
  const validAccent = /^#[0-9A-Fa-f]{6}$/.test(accentHex) ? accentHex : '#A6FA04';
  const onAccent = hexLuminance(validAccent) > 0.45 ? '#0D0D0D' : '#FFFFFF';
  if (isLight) {
    return {
      isLight: true,
      background: '#F6F7F2',
      surface: '#FFFFFF',
      surfaceElevated: '#EAECE3',
      accent: validAccent,
      onAccent,
      ink: '#111311',
      muted: '#5F635B',
      border: '#D7DAD0',
      alertRed: '#BA1A1A',
      surfaceContainerLowest: '#FFFFFF',
      surfaceContainerLow: '#F2F4EC',
      surfaceContainer: '#ECEEE5',
      surfaceContainerHigh: '#E4E7DC',
      surfaceContainerHighest: '#DCE0D3',
      primary: validAccent,
      onPrimary: onAccent,
      primaryContainer: hexToRgba(validAccent, 0.22),
      onPrimaryContainer: '#111311',
      secondaryContainer: '#E2E6D9',
      onSecondaryContainer: '#191C16',
      outline: '#74786D',
      outlineVariant: '#D7DAD0',
    };
  }
  return {
    isLight: false,
    background: '#0A0B0A',
    surface: '#121312',
    surfaceElevated: '#222421',
    accent: validAccent,
    onAccent,
    ink: '#F2F4F0',
    muted: '#A3A89E',
    border: '#2A2D28',
    alertRed: '#FFB4AB',
    surfaceContainerLowest: '#070807',
    surfaceContainerLow: '#121312',
    surfaceContainer: '#181A18',
    surfaceContainerHigh: '#222421',
    surfaceContainerHighest: '#2C2F2B',
    primary: validAccent,
    onPrimary: onAccent,
    primaryContainer: hexToRgba(validAccent, 0.18),
    onPrimaryContainer: validAccent,
    secondaryContainer: '#262924',
    onSecondaryContainer: '#E3E6DE',
    outline: '#8D9287',
    outlineVariant: '#2A2D28',
  };
}

/**
 * Samples dominant color from cover artwork (like ArtworkColor.kt on Android)
 * for subtle Material 3 / Spotify ambient tinting in Full Player & Now Playing.
 */
export function extractArtworkColor(imageUrl: string): Promise<string | null> {
  return new Promise((resolve) => {
    if (!imageUrl) return resolve(null);
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 16;
        canvas.height = 16;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, 16, 16);
        const data = ctx.getImageData(0, 0, 16, 16).data;
        let r = 0, g = 0, b = 0, count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          if (lum > 25 && lum < 230) {
            r += data[i];
            g += data[i + 1];
            b += data[i + 2];
            count++;
          }
        }
        if (count === 0) return resolve(null);
        resolve(`rgb(${Math.round(r / count)}, ${Math.round(g / count)}, ${Math.round(b / count)})`);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = imageUrl;
  });
}
