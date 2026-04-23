import { useAuth } from '@/contexts/AuthContext';

/**
 * Hook that returns school_id filter when system engineer is impersonating another user.
 * This ensures "View As" doesn't bypass RLS — data is filtered to the impersonated school only.
 */
export function useImpersonationFilter(): Record<string, string> | undefined {
  const { viewAs } = useAuth();

  // If impersonating, force filter by the impersonated school
  if (viewAs?.school?.id) {
    return { school_id: viewAs.school.id };
  }

  // If not impersonating, don't force any filter (RLS will handle it)
  return undefined;
}
