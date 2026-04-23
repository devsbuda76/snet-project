import { supabase } from '@/lib/supabase';

/**
 * Generic CRUD operations for any Supabase table.
 * snake_case mapping is handled by the caller.
 * Pass schoolId to automatically scope inserts.
 */

export async function insertRow(table: string, row: Record<string, unknown>, schoolId?: string) {
  const payload = schoolId ? { ...row, school_id: schoolId } : row;
  const { error } = await supabase.from(table).insert(payload);
  if (error) throw new Error(`[${table}] ${error.message}`);
}

export async function updateRow(table: string, id: string, updates: Record<string, unknown>) {
  const { error } = await supabase.from(table).update(updates).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteRow(table: string, id: string) {
  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) throw new Error(error.message);
}
