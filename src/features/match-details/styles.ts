import { StyleSheet } from 'react-native';
import { radius, size, space, TAB_BAR_CLEARANCE } from '@/src/theme/spacing';

export const LOGO_SIZE = 40;
// The score is the one number of the screen that sets its own size, like the scoreboard hero in the mockup.
export const SCORE_SIZE = 56;
export const NUMBER_WIDTH = 28;
export const SCORE_MIN_WIDTH = 56;

export const styles = StyleSheet.create({
  content: {
    paddingHorizontal: space[4],
    paddingTop: space[1],
    paddingBottom: TAB_BAR_CLEARANCE,
    gap: space[4],
  },
  actions: {
    flexDirection: 'row',
    gap: space[2],
  },
  // Each button takes an equal share, a lone button fills the row.
  action: {
    flex: 1,
  },
  facts: {
    gap: space[2],
  },
  infoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: size.touch,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: space[3],
    paddingVertical: space[2],
  },
  infoText: {
    flex: 1,
  },

  heroGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    marginTop: space[2],
  },
  heroTeamWrap: {
    flex: 1,
    alignItems: 'center',
    gap: space[2],
  },
  heroTeam: {
    textAlign: 'center',
  },
  heroBadge: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroScore: {
    alignItems: 'center',
  },
  heroProgress: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space[2],
    justifyContent: 'center',
  },

  section: {
    gap: space[2],
  },
  matchLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    minHeight: size.row,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  matchNumber: {
    width: NUMBER_WIDTH,
  },
  matchTeams: {
    flex: 1,
    minWidth: 0,
    gap: space.half,
  },
  playerNames: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  trophy: {
    marginRight: space[1],
  },
  matchScore: {
    minWidth: SCORE_MIN_WIDTH,
    alignItems: 'flex-end',
  },

  strengthCard: {
    padding: space[4],
    gap: space[3],
  },
  strengthHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: space[3],
  },
  strengthBar: {
    height: space[3],
    flexDirection: 'row',
    gap: space.half,
  },
  strengthSide: {
    flex: 1,
    gap: space.half,
  },
  strengthSideEnd: {
    alignItems: 'flex-end',
  },
  strengthLegend: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
