import { ClubLogo } from '@/src/components/ClubLogo';
import { ListRow } from '@/src/components/ListRow';
import { StarButton } from '@/src/components/StarButton';
import { useI18n } from '@/src/i18n/I18nProvider';
import type { NormalizedClub } from '@/src/types/tttracker';

type ClubRowProps = {
  club: NormalizedClub;
  favorite: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
};

/** Search result for a club: logo, name, state and association, and the favorite star. */
export function ClubRow({ club, favorite, onPress, onToggleFavorite }: ClubRowProps) {
  const { t } = useI18n();

  const subtitle =
      [club.state, club.organizationName ?? club.organization]
          .filter(Boolean)
          .join(' · ') || t('search.associationUnknown');

  return (
      <ListRow
          leading={<ClubLogo organization={club.organization} clubNumber={club.clubNumber} />}
          title={club.name}
          subtitle={subtitle}
          chevron={false}
          onPress={onPress}
          trailing={<StarButton active={favorite} onPress={onToggleFavorite} />}
      />
  );
}
