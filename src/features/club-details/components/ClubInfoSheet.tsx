import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { BottomSheet } from '@/src/components/BottomSheet';
import type { ContactTarget } from '@/src/components/ContactActionSheet';
import { ListGroup } from '@/src/components/ListGroup';
import { ListRow } from '@/src/components/ListRow';
import { SectionHeader } from '@/src/components/SectionHeader';
import { useContactActions } from '@/src/hooks/useContactActions';
import { useI18n } from '@/src/i18n/I18nProvider';
import { searchPlayerByName } from '@/src/navigation/openPlayer';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/typography';
import { formatAddress, openExternalUrl, toWebsiteUrl } from '@/src/utils/links';
import type { ClubAddress, ClubInfo, ClubOfficial } from '../types';
import { formatOfficialRole, formatPersonName } from '../utils';
import { styles } from '../styles';

type IconName = keyof typeof Ionicons.glyphMap;

type OpenContact = (target: ContactTarget) => void;

function RowIcon({ icon }: { icon: IconName }) {
  const { colors } = useTheme();

  return (
      <View style={[styles.infoIcon, { backgroundColor: colors.soft }]}>
        <Ionicons name={icon} size={17} color={colors.text} />
      </View>
  );
}

// Kleiner runder Button für Mail oder Anruf rechts in einer Zeile. Er öffnet das Aktions Sheet.
function ContactButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();

  return (
      <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onPress}
          hitSlop={4}
          style={({ pressed }) => [styles.contactButton, { backgroundColor: colors.primarySoft, opacity: pressed ? 0.6 : 1 }]}
      >
        <Ionicons name={icon} size={17} color={colors.primary} />
      </Pressable>
  );
}

function ContactButtons({ name, email, phone, openContact }: { name?: string; email?: string; phone?: string; openContact: OpenContact }) {
  const { t } = useI18n();

  if (!email && !phone) return null;

  return (
      <View style={styles.contactButtons}>
        {phone ? (
            <ContactButton icon="call-outline" label={t('contact.call')} onPress={() => openContact({ kind: 'phone', number: phone, name })} />
        ) : null}
        {email ? (
            <ContactButton icon="mail-outline" label={t('contact.writeMail')} onPress={() => openContact({ kind: 'email', address: email, name })} />
        ) : null}
      </View>
  );
}

function VenueGroup({ venue, index, total, openContact }: { venue: ClubAddress; index: number; total: number; openContact: OpenContact }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const address = formatAddress(venue);
  const fallbackTitle = total > 1 ? t('club.venueNumber', { number: index + 1 }) : t('club.venue');

  return (
      <View style={styles.sheetSection}>
        <SectionHeader variant="label" title={venue.label ?? fallbackTitle} />
        <ListGroup>
          <ListRow
              leading={<RowIcon icon="location-outline" />}
              title={venue.name ?? venue.city ?? fallbackTitle}
              subtitle={address}
              accessibilityLabel={t('contact.openInMaps')}
              onPress={
                address || venue.name
                    ? () => openContact({ kind: 'address', title: venue.name ?? address ?? fallbackTitle, address: venue })
                    : undefined
              }
          />
          {venue.phone ? (
              <ListRow
                  leading={<RowIcon icon="call-outline" />}
                  title={venue.phone}
                  onPress={() => openContact({ kind: 'phone', number: venue.phone!, name: venue.name, place: true })}
              />
          ) : null}
        </ListGroup>
        {venue.note ? (
            <Text style={[typography.meta, styles.sheetNote, { color: colors.mutedText }]}>{venue.note}</Text>
        ) : null}
      </View>
  );
}

function OfficialRow({ official, onSearchName, openContact }: { official: ClubOfficial; onSearchName: (name: string) => void; openContact: OpenContact }) {
  return (
      <ListRow
          leading={<RowIcon icon="person-outline" />}
          title={official.name}
          subtitle={formatOfficialRole(official.role)}
          trailing={<ContactButtons name={formatPersonName(official.name)} email={official.email} phone={official.phone} openContact={openContact} />}
          chevron={false}
          onPress={official.name ? () => onSearchName(formatPersonName(official.name) ?? official.name) : undefined}
      />
  );
}

type ClubInfoSheetProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  info: ClubInfo | null;
  organization?: string;
  clubNumber?: string;
};

// Alles, was myTT unter "Vereinsinfo" zeigt: Spiellokale mit Kartenlink, Kontaktadresse, Vorstand, Stammdaten.
export function ClubInfoSheet({ visible, onClose, title, info, organization, clubNumber }: ClubInfoSheetProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { openContact, contactSheet } = useContactActions();

  const contact = info?.contact;
  const contactAddress = contact ? formatAddress(contact) : undefined;
  const contactName = formatPersonName(contact?.name);

  // Das Sheet ist ein Modal und liegt über dem Screen: erst schließen, dann zur Suche navigieren.
  function searchName(name: string) {
    onClose();
    searchPlayerByName(name);
  }

  return (
      <BottomSheet visible={visible} title={title} onClose={onClose}>
        <View style={styles.sheetBody}>
          {info?.venues.map((venue, index) => (
              <VenueGroup key={`${venue.label ?? 'venue'}-${index}`} venue={venue} index={index} total={info.venues.length} openContact={openContact} />
          ))}

          {contact ? (
              <View style={styles.sheetSection}>
                <SectionHeader variant="label" title={t('club.contact')} />
                <ListGroup>
                  <ListRow
                      leading={<RowIcon icon="person-outline" />}
                      title={formatPersonName(contact.name) ?? t('club.contact')}
                      trailing={<ContactButtons name={contactName} email={contact.email} phone={contact.phone} openContact={openContact} />}
                      chevron={false}
                      onPress={contactName ? () => searchName(contactName) : undefined}
                  />
                  {contactAddress ? (
                      <ListRow
                          leading={<RowIcon icon="location-outline" />}
                          title={contactAddress}
                          accessibilityLabel={t('contact.openInMaps')}
                          onPress={() =>
                              openContact({
                                kind: 'address',
                                title: contactAddress,
                                address: { street: contact.street, zipcode: contact.zipcode, city: contact.city },
                              })
                          }
                      />
                  ) : null}
                  {contact.website ? (
                      <ListRow
                          leading={<RowIcon icon="globe-outline" />}
                          title={contact.website}
                          trailing={<Ionicons name="open-outline" size={16} color={colors.mutedText} />}
                          chevron={false}
                          onPress={() => openExternalUrl(toWebsiteUrl(contact.website!))}
                      />
                  ) : null}
                </ListGroup>
              </View>
          ) : null}

          {info && info.officials.length > 0 ? (
              <View style={styles.sheetSection}>
                <SectionHeader variant="label" title={t('club.officials')} />
                <ListGroup>
                  {info.officials.map((official, index) => (
                      <OfficialRow key={`${official.name}-${index}`} official={official} onSearchName={searchName} openContact={openContact} />
                  ))}
                </ListGroup>
              </View>
          ) : null}

          <View style={styles.sheetSection}>
            <SectionHeader variant="label" title={t('club.masterData')} />
            <ListGroup>
              {info?.organizationName || organization ? (
                  <ListRow
                      leading={<RowIcon icon="git-branch-outline" />}
                      title={info?.organizationName ?? organization!}
                      subtitle={info?.region ? t('club.regionValue', { region: info.region }) : undefined}
                  />
              ) : null}
              {clubNumber ? (
                  <ListRow leading={<RowIcon icon="pricetag-outline" />} title={t('club.clubNumberShort', { clubNumber })} />
              ) : null}
              {info?.foundationYear ? (
                  <ListRow
                      leading={<RowIcon icon="flag-outline" />}
                      title={t('club.foundedValue', { year: info.foundationYear })}
                  />
              ) : null}
            </ListGroup>
          </View>

          {!info ? (
              <Text style={[typography.meta, styles.sheetNote, { color: colors.mutedText }]}>{t('club.infoUnavailable')}</Text>
          ) : null}

          {/* Ein Modal im Modal: nebeneinander erscheint das zweite auf iOS nicht. */}
          {contactSheet}
        </View>
      </BottomSheet>
  );
}
