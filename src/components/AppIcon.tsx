import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IoniconName = keyof typeof Ionicons.glyphMap;

// Eigene Tischtennis Icons im Stil der Ionicons Outline Icons (runde Enden, gleiche Strichstärke).
// Gezeichnet auf einem 24er Raster, der viewBox schneidet den Rand ab, damit sie so groß wirken wie Ionicons.
const CUSTOM_ICONS = {
  // Vereinswappen mit Schläger
  club: () => (
      <>
        <Path d="M12 3l7 2.6V11c0 4.6-3 8-7 10-4-2-7-5.4-7-10V5.6z" />
        <Circle cx={11} cy={10.4} r={2.9} />
        <Path d="M13.1 12.5l2.3 2.3" strokeWidth={2} />
      </>
  ),
  // Mannschaft als Trikot
  team: () => (
      <>
        <Path d="M8.5 3.5L4 6l1.8 4.2 2.2-.9v11.2h8V9.3l2.2.9L20 6l-4.5-2.5c-.6 1.6-1.9 2.5-3.5 2.5s-2.9-.9-3.5-2.5z" />
        <Path d="M10.2 12.5h3.6" />
      </>
  ),
  // Begegnung: Platte mit Netz und Ball
  match: (color: string) => (
      <>
        <Rect x={2.5} y={10} width={19} height={3} rx={1} />
        <Path d="M12 6.5V10M5 13v6.5M19 13v6.5" />
        <Circle cx={7} cy={5.5} r={1.4} fill={color} stroke="none" />
      </>
  ),
  // TTR Verlauf: Kurve, die im Ball endet
  ttr: () => (
      <>
        <Path d="M3 20.5h18" />
        <Path d="M3.5 16l4.5-4.5 3.5 2.5 4.8-5.2" />
        <Circle cx={18.4} cy={6.8} r={2.1} />
      </>
  ),
  // Live: gepunkteter Ballflug
  live: (color: string) => (
      <>
        <Path d="M3 19c2-9 5-9 7 0 1.5-4.6 3.7-6.2 6.3-5.4" strokeDasharray="0.1 2.6" />
        <Circle cx={18.5} cy={13.2} r={2.2} fill={color} stroke="none" />
      </>
  ),
} satisfies Record<string, (color: string) => ReactNode>;

export type CustomIconName = keyof typeof CUSTOM_ICONS;

// Überall, wo eine Komponente ein Icon annimmt: Ionicons Name oder eines der eigenen Icons.
export type AppIconName = IoniconName | CustomIconName;

export function isCustomIcon(name: AppIconName): name is CustomIconName {
  return Object.prototype.hasOwnProperty.call(CUSTOM_ICONS, name);
}

type AppIconProps = {
  name: AppIconName;
  size: number;
  color: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function AppIcon({ name, size, color, style, accessibilityLabel }: AppIconProps) {
  if (!isCustomIcon(name)) {
    return <Ionicons name={name} size={size} color={color} style={style as never} accessibilityLabel={accessibilityLabel} />;
  }

  return (
      <Svg
          width={size}
          height={size}
          viewBox="1.5 1.5 21 21"
          fill="none"
          stroke={color}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={style}
          accessibilityLabel={accessibilityLabel}
          accessible={Boolean(accessibilityLabel)}
      >
        {CUSTOM_ICONS[name](color)}
      </Svg>
  );
}
