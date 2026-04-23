import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

export interface EducationalResource {
  id: string;
  type: 'textbook' | 'past_exam';
  title: string;
  subject: string;
  grade: string;
  year: string;
  description: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  createdAt: string;
}

function mapRow(r: Record<string, unknown>): EducationalResource {
  return {
    id: String(r.id),
    type: r.type as 'textbook' | 'past_exam',
    title: String(r.title ?? ''),
    subject: String(r.subject ?? ''),
    grade: String(r.grade ?? ''),
    year: String(r.year ?? ''),
    description: String(r.description ?? ''),
    fileUrl: String(r.file_url ?? ''),
    fileName: String(r.file_name ?? ''),
    fileSize: Number(r.file_size ?? 0),
    createdAt: String(r.created_at ?? ''),
  };
}

export function useResources(type: 'textbook' | 'past_exam') {
  const [resources, setResources] = useState<EducationalResource[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('educational_resources')
      .select('*')
      .eq('type', type)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[useResources]', error.message);
      setResources([]);
    } else {
      setResources((data ?? []).map(r => mapRow(r as Record<string, unknown>)));
    }
    setLoading(false);
  }, [type]);

  useEffect(() => { fetch(); }, [fetch]);

  const upload = async (file: File, meta: { title: string; subject: string; grade: string; year?: string; description?: string }) => {
    const ext = file.name.split('.').pop() ?? 'pdf';
    const path = `${type}s/${crypto.randomUUID()}.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from('educational-resources')
      .upload(path, file);
    if (uploadErr) throw new Error(uploadErr.message);

    const { data: urlData } = supabase.storage
      .from('educational-resources')
      .getPublicUrl(path);

    const { error: insertErr } = await supabase
      .from('educational_resources')
      .insert({
        type,
        title: meta.title,
        subject: meta.subject,
        grade: meta.grade,
        year: meta.year ?? '',
        description: meta.description ?? '',
        file_url: urlData.publicUrl,
        file_name: file.name,
        file_size: file.size,
        uploaded_by: (await supabase.auth.getUser()).data.user?.id,
      });
    if (insertErr) throw new Error(insertErr.message);
    await fetch();
  };

  const remove = async (id: string, fileUrl: string) => {
    // Extract the storage path from the public URL
    const match = fileUrl.match(/educational-resources\/(.+)$/);
    if (match) {
      await supabase.storage.from('educational-resources').remove([match[1]]);
    }
    const { error } = await supabase.from('educational_resources').delete().eq('id', id);
    if (error) throw new Error(error.message);
    await fetch();
  };

  return { resources, loading, upload, remove, refetch: fetch };
}
