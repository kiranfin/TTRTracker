import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { getMeBirthYear, setMeBirthYear } from '@/src/storage/mePlayer';
import { eventChange, expectedResult } from '@/src/utils/ttr';
import { changeConstant, type KReason } from '@/src/utils/ttrFactor';
import { loadMyPlayer, loadOpponent, type PlayerFacts } from './playerFacts';

export type CalculatorOutcome = 'win' | 'loss';

type OpponentState = {
  id: string;
  name: string | null;
  ttrText: string;
  won: boolean;
  /** null: factor derived automatically from the known facts. */
  kOverride: number | null;
  facts: PlayerFacts | null;
  loading: boolean;
  lookupFailed: boolean;
};

export type CalculatorOpponent = OpponentState & {
  index: number;
  ttr: number | null;
  autoK: number;
  reasons: KReason[];
  k: number;
  winChance: number | null;
  /** Points of this single game for a win and for a loss, rounded like an event with one game. */
  winPoints: number | null;
  lossPoints: number | null;
};

function parseTtr(text: string) {
  const value = Number(text.trim().replace(',', '.'));

  return Number.isFinite(value) && value > 0 ? Math.round(value) : null;
}

function emptyOpponent(id: string, ttrText = ''): OpponentState {
  return { id, name: null, ttrText, won: true, kOverride: null, facts: null, loading: false, lookupFailed: false };
}

export type CalculatorResult = NonNullable<ReturnType<typeof useTtrCalculator>['result']>;

export function useTtrCalculator() {
  const params = useLocalSearchParams<Record<string, string>>();

  const nextId = useRef(1);
  const newId = () => `opp-${nextId.current++}`;

  const [ownText, setOwnText] = useState(params.own ?? '');
  const [ownKOverride, setOwnKOverride] = useState<number | null>(null);
  const [ownFacts, setOwnFacts] = useState<PlayerFacts | null>(null);
  const [birthYear, setBirthYearState] = useState<number | null>(null);
  const [opponents, setOpponents] = useState<OpponentState[]>(() => [emptyOpponent(newId(), params.opponent ?? '')]);
  // Which row currently has the player picker or the factor choice open
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const [factorFor, setFactorFor] = useState<string | null>(null);

  // Read the birth year again on return, in case it was changed in the settings.
  useFocusEffect(
      useCallback(() => {
        let active = true;

        getMeBirthYear()
            .then((year) => {
              if (active) setBirthYearState(year);
            })
            .catch(() => undefined);

        return () => {
          active = false;
        };
      }, []),
  );

  // Own TTR (only when none was passed in) and the facts for the automatic factor.
  useEffect(() => {
    let active = true;

    loadMyPlayer()
        .then((me) => {
          if (!active || !me) return;

          if (me.ttr !== null && !params.own) setOwnText((current) => current || String(me.ttr));
          setOwnFacts(me.facts);
        })
        .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [params.own]);

  function patchOpponent(id: string, patch: Partial<OpponentState>) {
    setOpponents((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function addOpponent() {
    const id = newId();

    setOpponents((current) => [...current, emptyOpponent(id)]);

    return id;
  }

  function addOpponentWithPicker() {
    setPickerFor(addOpponent());
  }

  function removeOpponent(id: string) {
    setOpponents((current) => {
      const rest = current.filter((item) => item.id !== id);

      // One row always stays, so the calculator never looks empty.
      return rest.length > 0 ? rest : [emptyOpponent(newId())];
    });
  }

  async function selectOpponent(id: string, selection: { nuid: string; name?: string; clubName?: string }) {
    patchOpponent(id, { name: selection.name ?? null, loading: true, lookupFailed: false, facts: null, kOverride: null });

    try {
      const loaded = await loadOpponent(selection);

      patchOpponent(id, {
        ttrText: loaded.ttr !== null ? String(loaded.ttr) : '',
        facts: loaded.facts,
        loading: false,
        lookupFailed: loaded.ttr === null,
      });
    } catch {
      // Without a connection or a value the field stays for typing by hand.
      patchOpponent(id, { loading: false, lookupFailed: true });
    }
  }

  async function saveBirthYear(year: number | null) {
    try {
      await setMeBirthYear(year);
      setBirthYearState(year);

      return true;
    } catch {
      return false;
    }
  }

  const own = parseTtr(ownText);

  const ownAuto = useMemo(
      () =>
          changeConstant({
            birthYear,
            gamesTotal: ownFacts?.gamesTotal,
            inactiveOverYear: ownFacts?.inactiveOverYear,
            gamesSinceReturn: ownFacts?.gamesSinceReturn,
          }),
      [birthYear, ownFacts],
  );

  const ownK = ownKOverride ?? ownAuto.k;

  const rows = useMemo<CalculatorOpponent[]>(
      () =>
          opponents.map((item, index) => {
            const ttr = parseTtr(item.ttrText);

            // The opponent's birth year is unknown, so only surcharges from games and a break apply.
            const auto = changeConstant({
              gamesTotal: item.facts?.gamesTotal,
              inactiveOverYear: item.facts?.inactiveOverYear,
              gamesSinceReturn: item.facts?.gamesSinceReturn,
            });

            const k = item.kOverride ?? auto.k;
            const rated = own !== null && ttr !== null;

            return {
              ...item,
              index,
              ttr,
              autoK: auto.k,
              reasons: auto.reasons,
              k,
              winChance: rated ? expectedResult(own, ttr) : null,
              winPoints: rated ? eventChange({ own, k: ownK, games: [{ opponent: ttr, won: true }] }) : null,
              lossPoints: rated ? eventChange({ own, k: ownK, games: [{ opponent: ttr, won: false }] }) : null,
            };
          }),
      [opponents, own, ownK],
  );

  const result = useMemo(() => {
    if (own === null) return null;

    const games = rows.filter((row) => row.ttr !== null).map((row) => ({ opponent: row.ttr as number, won: row.won }));

    if (games.length === 0) return null;

    const ownDelta = eventChange({ own, k: ownK, games });

    // With exactly one opponent the opponent's change is shown as well.
    const single = games.length === 1 ? rows.find((row) => row.ttr !== null) : undefined;
    const opponentDelta = single
        ? eventChange({ own: single.ttr as number, k: single.k, games: [{ opponent: own, won: !single.won }] })
        : null;

    return {
      games: games.length,
      won: games.filter((game) => game.won).length,
      ownDelta,
      ownAfter: own + ownDelta,
      opponent:
          single && opponentDelta !== null
              ? { before: single.ttr as number, delta: opponentDelta, after: (single.ttr as number) + opponentDelta }
              : null,
    };
  }, [own, ownK, rows]);

  return {
    ownText,
    setOwnText,
    own,
    ownKOverride,
    setOwnKOverride,
    ownAuto,
    ownK,
    birthYear,
    saveBirthYear,
    rows,
    patchOpponent,
    addOpponent,
    addOpponentWithPicker,
    removeOpponent,
    selectOpponent,
    pickerFor,
    setPickerFor,
    factorFor,
    setFactorFor,
    result,
  };
}
