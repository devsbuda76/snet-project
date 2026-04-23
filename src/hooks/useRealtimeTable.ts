import { useEffect, useState, useCallback, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';

/**
 * Generic hook that fetches all rows from a Supabase table,
 * subscribes to real-time INSERT/UPDATE/DELETE events,
 * and keeps the local state in sync automatically.
 * 
 * When a system engineer is impersonating another user,
 * automatically filters by the impersonated user's school_id.
 */
export function useRealtimeTable<T extends { id: string }>(
  table: string,
  mapRow?: (row: Record<string, unknown>) => T,
  filters?: Record<string, string>
) {
  const { viewAs } = useAuth();
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);

  const identity = useCallback((row: Record<string, unknown>) => row as unknown as T, []);
  const transform = mapRow ?? identity;

  // Memoize merged filters to prevent unnecessary re-renders
  const mergedFilters = useMemo(() => {
    return {
      ...(viewAs?.school?.id ? { school_id: viewAs.school.id } : {}),
      ...filters,
    };
  }, [viewAs?.school?.id, filters]);

  // Stable stringified filters for dep comparison
  const filterKey = useMemo(() => JSON.stringify(mergedFilters), [mergedFilters]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from(table)
      .select('*')
      .order('created_at', { ascending: false });

    if (Object.keys(mergedFilters).length > 0) {
      Object.entries(mergedFilters).forEach(([col, val]) => {
        if (val) query = query.eq(col, val);
      });
    }

    const { data: rows, error } = await query;

    if (error) {
      console.error(`[useRealtimeTable] fetch ${table}:`, error.message);
      setData([]);
    } else {
      setData((rows ?? []).map(r => transform(r as Record<string, unknown>)));
    }
    setLoading(false);
  }, [table, transform, mergedFilters]);

  // Initial fetch
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Real-time subscription — apply same filters as the initial fetch
  useEffect(() => {
    // Build filter entries from merged filters
    const filterEntries = Object.entries(mergedFilters).filter(([, v]) => !!v);
    
    // Build Supabase realtime filter string (only supports one eq filter)
    let realtimeFilter: string | undefined;
    if (filterEntries.length >= 1) {
      // Prioritize school_id filter for impersonation
      const schoolFilterEntry = filterEntries.find(([col]) => col === 'school_id');
      if (schoolFilterEntry) {
        realtimeFilter = `school_id=eq.${schoolFilterEntry[1]}`;
      } else if (filterEntries.length === 1) {
        realtimeFilter = `${filterEntries[0][0]}=eq.${filterEntries[0][1]}`;
      }
    }

    const subscribeOpts: { event: string; schema: string; table: string; filter?: string } = {
      event: '*', schema: 'public', table,
    };
    if (realtimeFilter) subscribeOpts.filter = realtimeFilter;

    const channel = supabase
      .channel(`realtime-${table}-${filterKey}`)
      .on(
        'postgres_changes',
        subscribeOpts as any,
        (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
          const raw = payload.new as Record<string, unknown> | undefined;
          const newRow = raw && Object.keys(raw).length > 0
            ? transform(raw)
            : null;
          const oldRow = payload.old && Object.keys(payload.old).length > 0
            ? (payload.old as { id?: string })
            : null;

          // Double-check filters match for multi-filter cases
          if (newRow && filterEntries.length > 1) {
            const matches = filterEntries.every(([col, val]) => String((raw as any)?.[col]) === val);
            if (!matches) return;
          }

          setData(prev => {
            if (payload.eventType === 'INSERT' && newRow) {
              if (prev.some(item => item.id === newRow.id)) return prev;
              return [newRow, ...prev];
            }
            if (payload.eventType === 'UPDATE' && newRow) {
              return prev.map(item => item.id === newRow.id ? newRow : item);
            }
            if (payload.eventType === 'DELETE' && oldRow?.id) {
              return prev.filter(item => item.id !== oldRow.id);
            }
            return prev;
          });
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [table, transform, filterKey]);

  return { data, loading, refetch: fetchData };
}
