import { Image } from 'expo-image';
import { isValidElement, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { useClubLogo } from '../hooks/useClubLogo';
import { clubLogoRef } from '../storage/clubLogos';
import { useTheme } from '../theme/ThemeProvider';
import { lightPalette } from '../theme/tokens';
import { Avatar } from './Avatar';

type ClubLogoProps = {
  organization?: string;
  clubNumber?: string;
  // Already known URL (club info), saves the fetch
  uri?: string;
  // uri certainly comes from the info of exactly this club (club page) and may be remembered
  trustUri?: boolean;
  size?: number;
  // icon: club crest (lists, header), blank: empty tile so table rows stay aligned,
  // none: nothing (logo next to a text link), or a custom element (initials tile in the match report)
  fallback?: 'icon' | 'blank' | 'none' | ReactElement;
};

// Club logo from click-tt on a white plate. Without a logo, or if loading fails, the fallback shows.
const SQUARE_RADIUS_SCALE = 0.25;

export function ClubLogo(props: ClubLogoProps) {
  // The key resets the state as soon as the row shows another club (recycled list rows)
  const key = clubLogoRef(props.organization, props.clubNumber) ?? props.uri ?? 'none';

  return <ClubLogoInner key={key} {...props} />;
}

function ClubLogoInner({ organization, clubNumber, uri, trustUri, size = 40, fallback = 'icon' }: ClubLogoProps) {
  const { colors } = useTheme();
  const url = useClubLogo(organization, clubNumber, uri, trustUri);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imageKey = clubLogoRef(organization, clubNumber) ?? url;

  const borderRadius = Math.round(size * SQUARE_RADIUS_SCALE);

  if (!url || failedUrl === url) {
    if (fallback === 'none') return null;
    if (isValidElement(fallback)) return fallback;

    return fallback === 'blank' ? (
        <View style={{ width: size, height: size, borderRadius, backgroundColor: colors.surfaceSunken }} />
    ) : (
        <Avatar icon="club" shape="square" size={size} tone="club" />
    );
  }

  return (
      <View
          style={[
            styles.tile,
            {
              width: size,
              height: size,
              borderRadius,
              padding: Math.max(2, Math.round(size * 0.09)),
              borderColor: colors.line,
            },
          ]}
      >
        <Image
            source={{ uri: url }}
            recyclingKey={imageKey}
            style={styles.image}
            contentFit="contain"
            cachePolicy="memory-disk"
            transition={150}
            accessibilityIgnoresInvertColors
            onError={() => setFailedUrl(url)}
        />
      </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    // The logos are JPGs with a white edge: the plate stays white in both themes.
    backgroundColor: lightPalette.surface,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  image: {
    flex: 1,
  },
});
