import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { clearMeClub, getMeClub, setMeClub as saveMeClub, type MeClub } from '@/src/storage/meClub';
import {
  clearMePlayerNuid,
  getMePlayerName,
  getMePlayerNuid,
  setMePlayerName,
  setMePlayerNuid,
} from '@/src/storage/mePlayer';
import type { NormalizedClub } from '@/src/types/tttracker';
import { messageOf } from '@/src/utils/errorText';
import { formatClubId, getClubDisplayName, parseClubIdInput } from '../utils';
import type { Translate } from './types';

/** The "me" profile of the settings screen: own player and own club. */
export function useMeProfileSettings(t: Translate) {
  const [savedMeNuid, setSavedMeNuid] = useState<string | null>(null);
  const [savedMeName, setSavedMeName] = useState<string | null>(null);

  const [clubIdInput, setClubIdInput] = useState('');
  const [clubNameInput, setClubNameInput] = useState('');
  const [savedMeClub, setSavedMeClub] = useState<MeClub | null>(null);
  const [meClubMessage, setMeClubMessage] = useState<string | null>(null);
  const [meClubLoading, setMeClubLoading] = useState<'save' | 'clear' | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      Promise.all([getMePlayerNuid(), getMeClub(), getMePlayerName()])
        .then(([storedNuid, storedClub, storedName]) => {
          if (!active) return;

          setSavedMeNuid(storedNuid);
          setSavedMeName(storedNuid ? storedName : null);

          setSavedMeClub(storedClub);
          setClubIdInput(formatClubId(storedClub));
          setClubNameInput(getClubDisplayName(storedClub));
        })
        .catch(() => {
          if (!active) return;

          setSavedMeNuid(null);
          setSavedMeClub(null);
        });

      return () => {
        active = false;
      };
    }, []),
  );

  async function handleSelectMePlayer(nuid: string, name?: string) {
    const saved = await setMePlayerNuid(nuid);
    await setMePlayerName(name);
    setSavedMeNuid(saved);
    setSavedMeName(name?.trim() || null);
  }

  async function handleClearMeNuid() {
    await clearMePlayerNuid();
    setSavedMeNuid(null);
    setSavedMeName(null);
  }

  function applySavedClub(saved: MeClub) {
    setSavedMeClub(saved);
    setClubIdInput(formatClubId(saved));
    setClubNameInput(getClubDisplayName(saved));
  }

  async function handleSaveMeClub() {
    setMeClubLoading('save');
    setMeClubMessage(null);

    try {
      const parsed = parseClubIdInput(clubIdInput);

      if (!parsed) {
        throw new Error(t('settings.clubFormatError'));
      }

      const displayName = clubNameInput.trim();

      const saved = await saveMeClub({
        organization: parsed.organization,
        clubNumber: parsed.clubNumber,
        title: displayName || undefined,
        clubName: displayName || undefined,
      });

      applySavedClub(saved);
      setMeClubMessage(t('settings.clubSaved'));
    } catch (error) {
      setMeClubMessage(messageOf(error, t, 'settings.clubSaveError'));
    } finally {
      setMeClubLoading(null);
    }
  }

  // Take the club directly from the search
  async function handleSelectMeClub(club: NormalizedClub) {
    if (!club.organization || !club.clubNumber) {
      throw new Error(t('settings.clubSaveError'));
    }

    const saved = await saveMeClub({
      organization: club.organization,
      clubNumber: club.clubNumber,
      title: club.name,
      clubName: club.name,
      state: club.state,
    });

    applySavedClub(saved);
    setMeClubMessage(null);
  }

  async function handleClearMeClub() {
    setMeClubLoading('clear');
    setMeClubMessage(null);

    try {
      await clearMeClub();
      setSavedMeClub(null);
      setClubIdInput('');
      setClubNameInput('');
      setMeClubMessage(t('settings.clubRemoved'));
    } catch (error) {
      setMeClubMessage(messageOf(error, t, 'settings.clubRemoveError'));
    } finally {
      setMeClubLoading(null);
    }
  }

  function openSavedMeClub() {
    if (!savedMeClub) return;

    router.push({
      pathname: '/(tabs)/club/[clubKey]',
      params: {
        clubKey: `${savedMeClub.organization}-${savedMeClub.clubNumber}`,
        organization: savedMeClub.organization,
        clubNumber: savedMeClub.clubNumber,
        title: savedMeClub.title ?? savedMeClub.clubName ?? t('settings.clubSavedTitle'),
        clubName: savedMeClub.clubName ?? savedMeClub.title ?? '',
        state: savedMeClub.state ?? '',
        season: savedMeClub.season ?? '',
      },
    });
  }

  function openSavedMeProfile() {
    if (!savedMeNuid) return;

    router.push({
      pathname: '/(tabs)/player/[nuid]',
      params: {
        nuid: savedMeNuid,
        title: savedMeName ?? t('home.profileFallback'),
        clubName: savedMeClub?.clubName ?? savedMeClub?.title ?? '',
        organization: savedMeClub?.organization ?? '',
        clubNumber: savedMeClub?.clubNumber ?? '',
      },
    });
  }

  return {
    savedMeNuid,
    savedMeName,
    clubIdInput,
    setClubIdInput,
    clubNameInput,
    setClubNameInput,
    savedMeClub,
    meClubMessage,
    meClubLoading,
    handleSelectMePlayer,
    handleClearMeNuid,
    handleSaveMeClub,
    handleSelectMeClub,
    handleClearMeClub,
    openSavedMeClub,
    openSavedMeProfile,
  };
}
