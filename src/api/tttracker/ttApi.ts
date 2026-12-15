import { commonApi } from './common';
import { playerApi } from './player';
import { leagueApi } from './league';
import { clubApi } from './club';
import { meetingApi } from './meeting';
import { teamApi } from './team';

export const ttApi = {
  ...commonApi,
  ...playerApi,
  ...leagueApi,
  ...clubApi,
  ...meetingApi,
  ...teamApi,
};
