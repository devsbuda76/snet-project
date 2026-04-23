import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';

/* ─── Field definition for dynamic forms ───────────────────────── */

export interface FormField {
  key: string;
  label: string;
  type?: 'text' | 'email' | 'number' | 'select' | 'textarea';
  options?: { label: string; value: string }[];
  placeholder?: string;
  required?: boolean;
  min?: number;
  max?: number;
}

/* ─── Form Modal ───────────────────────────────────────────────── */

interface FormModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  fields: FormField[];
  initial: Record<string, unknown>;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
}

export function FormModal({ open, onClose, title, description, fields, initial, onSubmit }: FormModalProps) {
  const [form, setForm] = useState<Record<string, unknown>>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Sync form state whenever modal opens or initial data changes
  useEffect(() => {
    if (open) {
      setForm(initial);
      setError('');
    }
  }, [open, initial]);

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) onClose();
  };

  const set = (key: string, value: unknown) => setForm(prev => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSubmit(form);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-3xl w-full">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 py-4">
            {fields.map(f => (
              <div key={f.key} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{f.label}</label>
                {f.type === 'select' ? (
                  <select
                    value={String(form[f.key] ?? '')}
                    onChange={e => set(f.key, e.target.value)}
                    required={f.required}
                    className="lumina-input mt-1 text-sm"
                  >
                    <option value="">Select...</option>
                    {f.options?.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                ) : f.type === 'textarea' ? (
                  <textarea
                    value={String(form[f.key] ?? '')}
                    onChange={e => set(f.key, e.target.value)}
                    placeholder={f.placeholder}
                    required={f.required}
                    rows={3}
                    className="lumina-input mt-1 text-sm"
                  />
                ) : (
                  <input
                    type={f.type || 'text'}
                    value={String(form[f.key] ?? '')}
                    onChange={e => set(f.key, f.type === 'number' ? Number(e.target.value) : e.target.value)}
                    placeholder={f.placeholder}
                    required={f.required}
                    min={f.min}
                    max={f.max}
                    className="lumina-input mt-1 text-sm"
                  />
                )}
              </div>
            ))}
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>

          <DialogFooter>
            <button type="button" onClick={onClose} className="lumina-btn-ghost text-sm" disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="lumina-btn-primary text-sm" disabled={saving}>
              {saving && <Loader2 size={14} className="animate-spin" />}
              {saving ? 'Saving...' : 'Save'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Delete Confirmation ──────────────────────────────────────── */

interface DeleteDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  title?: string;
  description?: string;
}

export function DeleteDialog({ open, onClose, onConfirm, title, description }: DeleteDialogProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setDeleting(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (e: any) {
      setError(e?.message || 'Failed to delete. The record may be referenced by other data.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={v => { if (!v) { onClose(); setError(null); } }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title || 'Delete record?'}</AlertDialogTitle>
          <AlertDialogDescription>
            {description || 'This action cannot be undone. The record will be permanently removed.'}
          </AlertDialogDescription>
          {error && (
            <p className="text-sm text-destructive mt-2 bg-destructive/10 rounded-md px-3 py-2">{error}</p>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={deleting}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {deleting ? <Loader2 size={14} className="animate-spin mr-1" /> : null}
            {deleting ? 'Deleting...' : 'Delete'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
