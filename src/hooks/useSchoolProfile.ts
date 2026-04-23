import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type { School } from '@/types';

/**
 * Fetches the full school row (including profile fields) by school ID.
 * Returns fresh data so documents always reflect the latest profile.
 */
export function useSchoolProfile(schoolId: string | undefined) {
  const [school, setSchool] = useState<School | null>(null);
  const [loading, setLoading] = useState(!!schoolId);

  const fetch = useCallback(async () => {
    if (!schoolId) { setSchool(null); setLoading(false); return; }
    setLoading(true);
    const { data, error } = await supabase
      .from('schools')
      .select('*')
      .eq('id', schoolId)
      .single();
    if (!error && data) {
      const r = data as Record<string, unknown>;
      setSchool({
        id: String(r.id),
        name: String(r.name),
        code: String(r.code ?? ''),
        type: r.type as School['type'],
        province: String(r.province ?? ''),
        city: String(r.city ?? ''),
        logo: String(r.logo ?? ''),
        address: r.address ? String(r.address) : undefined,
        postalCode: r.postal_code ? String(r.postal_code) : undefined,
        phone: r.phone ? String(r.phone) : undefined,
        email: r.email ? String(r.email) : undefined,
        website: r.website ? String(r.website) : undefined,
        registrationNumber: r.registration_number ? String(r.registration_number) : undefined,
        principalName: r.principal_name ? String(r.principal_name) : undefined,
        logoUrl: r.logo_url ? String(r.logo_url) : undefined,
        createdAt: String(r.created_at ?? ''),
      });
    }
    setLoading(false);
  }, [schoolId]);

  useEffect(() => { fetch(); }, [fetch]);

  return { school, loading, refetch: fetch };
}
