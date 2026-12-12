import { useQuery } from '@tanstack/react-query';
import { fetchSystemHealth } from '../services/api.js';

export function useSystemHealth() {
  return useQuery({
    queryKey: ['system-health'],
    queryFn: fetchSystemHealth,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
