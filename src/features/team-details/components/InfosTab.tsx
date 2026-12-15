import { Image, Text, View } from 'react-native';
import { Card } from '@/src/components/Card';
import type { ContactTarget } from '@/src/components/ContactActionSheet';
import { ListGroup } from '@/src/components/ListGroup';
import { SectionHeader } from '@/src/components/SectionHeader';
import { useContactActions } from '@/src/hooks/useContactActions';
import { useI18n } from '@/src/i18n/I18nProvider';
import { searchPlayerByName } from '@/src/navigation/openPlayer';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typeStyles } from '@/src/theme/typography';
import type { TeamContext, TeamInfo, ScheduleSummary } from '../types';
import { formatDateLabel, getOpponentName, isProbablyUrl, joinParts } from '../utils';
import { styles } from '../styles';
import { filterInfoItems, InfoRow, type InfoItem } from './InfoRow';

function InfoSection({
                        title,
                        items,
                        emptyText,
                        openContact,
                      }: {
  title: string;
  items: InfoItem[];
  emptyText?: string;
  openContact?: (target: ContactTarget) => void;
}) {
  const { colors } = useTheme();
  const visible = filterInfoItems(items);

  if (visible.length === 0 && !emptyText) return null;

  return (
      <View style={styles.section}>
        <SectionHeader title={title} />
        {visible.length > 0 ? (
            <ListGroup>
              {visible.map((item) => (
                  <InfoRow key={`${item.label}-${item.value}`} item={item} openContact={openContact} />
              ))}
            </ListGroup>
        ) : (
            <Card style={styles.emptyCard}>
              <Text style={[typeStyles.body, { color: colors.inkMuted }]}>{emptyText}</Text>
            </Card>
        )}
      </View>
  );
}

/** Info tab: team facts, leadership contact, venues and documents, each as a group of rows. */
export function InfosTab({
                           team,
                           info,
                           summary,
                         }: {
  team: TeamContext;
  info: TeamInfo | null;
  summary: ScheduleSummary;
}) {
  const { t, language } = useI18n();
  const { openContact, contactSheet } = useContactActions();

  const contact = info?.contact;
  const headInfos = info?.headInfos;
  const venues = info?.venues?.length ? info.venues : info?.venue ? [info.venue] : [];
  const contactAddress = joinParts([contact?.street, contact?.zipcode, contact?.city]);

  // Phone and mail open the contact sheet, the team captain is the name when saving.
  function phoneAction(number?: string | null, name = contact?.contact_name, place = false): ContactTarget | undefined {
    const cleaned = number?.trim();
    return cleaned ? { kind: 'phone', number: cleaned, name: name ?? undefined, place } : undefined;
  }

  function mailAction(address?: string | null): ContactTarget | undefined {
    const cleaned = address?.trim();
    return cleaned ? { kind: 'email', address: cleaned, name: contact?.contact_name ?? undefined } : undefined;
  }

  function venueName(venue: (typeof venues)[number]) {
    return venue.contact_name ?? venue.name ?? venue.label ?? undefined;
  }

  function venueAddress(venue: (typeof venues)[number]): ContactTarget | undefined {
    const address = joinParts([venue.street, venue.zipcode, venue.city]);
    if (!address) return undefined;

    return {
      kind: 'address',
      title: venueName(venue) ?? address,
      address: { name: venueName(venue), street: venue.street ?? undefined, zipcode: venue.zipcode ?? undefined, city: venue.city ?? undefined },
    };
  }

  return (
      <View style={styles.stack}>
        {info?.teamPhotoUrl ? (
            <Card style={styles.imageCard}>
              <Image source={{ uri: info.teamPhotoUrl }} style={styles.teamImage} resizeMode="cover" />
            </Card>
        ) : null}

        <InfoSection
            title={t('team.teamInfos')}
            items={[
              { icon: 'trophy-outline', label: t('team.league'), value: team.leagueTitle ?? headInfos?.league_name },
              { icon: 'calendar-outline', label: t('common.season'), value: headInfos?.season ?? team.season },
              { icon: 'git-branch-outline', label: t('team.association'), value: headInfos?.organization_short ?? team.association },
              { icon: 'map-outline', label: t('team.region'), value: headInfos?.region },
              { icon: 'club', label: t('team.club'), value: headInfos?.club_name },
              { icon: 'albums-outline', label: t('team.playMode'), value: headInfos?.play_mode },
              { icon: 'person-outline', label: t('team.ageGroup'), value: headInfos?.gender_age_group },
              {
                icon: 'time-outline',
                label: t('team.nextMatch'),
                value: summary.nextMatch
                    ? t('team.nextMatchValue', {
                      date: formatDateLabel(summary.nextMatch.date, language),
                      opponent: getOpponentName(summary.nextMatch, team),
                    })
                    : undefined,
              },
            ]}
        />

        <InfoSection
            title={t('team.teamLeadership')}
            emptyText={t('team.leadershipEmpty')}
            openContact={openContact}
            items={[
              {
                icon: 'person-outline',
                label: t('team.contact'),
                value: contact?.contact_name,
                onPress: contact?.contact_name ? () => searchPlayerByName(contact.contact_name!) : undefined,
              },
              {
                icon: 'location-outline',
                label: t('team.address'),
                value: contactAddress,
                action: contactAddress
                    ? {
                      kind: 'address',
                      title: contactAddress,
                      address: { street: contact?.street ?? undefined, zipcode: contact?.zipcode ?? undefined, city: contact?.city ?? undefined },
                    }
                    : undefined,
              },
              { icon: 'call-outline', label: t('team.privatePhone'), value: contact?.phone_home, action: phoneAction(contact?.phone_home) },
              { icon: 'briefcase-outline', label: t('team.workPhone'), value: contact?.phone_work, action: phoneAction(contact?.phone_work) },
              { icon: 'phone-portrait-outline', label: t('team.mobile'), value: contact?.phone_mobile, action: phoneAction(contact?.phone_mobile) },
              { icon: 'mail-outline', label: t('team.privateEmail'), value: contact?.email_home, action: mailAction(contact?.email_home) },
              { icon: 'mail-unread-outline', label: t('team.workEmail'), value: contact?.email_work, action: mailAction(contact?.email_work) },
            ]}
        />

        {venues.length === 0 ? (
            <InfoSection title={t('team.venue')} emptyText={t('team.venueEmpty')} items={[]} />
        ) : (
            venues.map((venue, index) => (
                <InfoSection
                    key={`${venue.label ?? 'venue'}-${venue.street ?? ''}-${index}`}
                    title={venues.length > 1 ? venue.label ?? t('team.venueWithNumber', { number: index + 1 }) : t('team.venue')}
                    openContact={openContact}
                    items={[
                      { icon: 'business-outline', label: t('team.name'), value: venueName(venue) },
                      {
                        icon: 'location-outline',
                        label: t('team.address'),
                        value: joinParts([venue.street, venue.zipcode, venue.city]),
                        action: venueAddress(venue),
                      },
                      isProbablyUrl(venue.website)
                          ? { icon: 'globe-outline', label: t('team.website'), value: venue.website, link: true }
                          : { icon: 'chatbox-ellipses-outline', label: t('team.note'), value: venue.website },
                      {
                        icon: 'call-outline',
                        label: t('team.phone'),
                        value: venue.phone_home ?? venue.phone_mobile,
                        action: phoneAction(venue.phone_home ?? venue.phone_mobile, venueName(venue), true),
                      },
                    ]}
                />
            ))
        )}

        <InfoSection
            title={t('team.documents')}
            items={[
              { icon: 'chatbox-ellipses-outline', label: t('team.remarks'), value: info?.remarks },
              { icon: 'document-outline', label: t('team.schedulePdf'), value: info?.pdfVersionUrl, link: true },
              { icon: 'documents-outline', label: t('team.materialsPdf'), value: info?.pdfMaterialsUrl, link: true },
            ]}
        />

        {contactSheet}
      </View>
  );
}
