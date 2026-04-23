import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type { School } from '@/types';

function mapRow(r: Record<string, unknown>): School {
  return {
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
  };
}

export function useSchools() {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    const { data, error } = await supabase
      .from('schools')
      .select('*')
      .order('name', { ascending: true });

    if (error) {
      console.error('[useSchools]', error.message);
      setSchools([]);
    } else {
      setSchools((data ?? []).map(mapRow));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAll();

    // Real-time subscription
    const channel = supabase
      .channel('schools-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'schools' }, () => {
        fetchAll();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [fetchAll]);

  return { schools, loading, refetch: fetchAll };
}
