import { apiGet } from '../client';
import type { HealthResponse } from '../../types/tttracker';

export const commonApi = {
  health() {
    return apiGet<HealthResponse>('/health');
  },
};
