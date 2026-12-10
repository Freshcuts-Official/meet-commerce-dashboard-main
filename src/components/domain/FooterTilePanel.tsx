import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save, Upload, Smartphone } from 'lucide-react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { footerTileService, type FooterTileTargetType } from '../../services/footerTileService';
import { catalogPickerService } from '../../services/catalogPickerService';
import { uploadImage } from '../../services/uploads.service';

const inputClass =
  'w-full px-3 py-2 text-xs rounded-[10px] border border-border bg-white focus:outline-none focus:ring-2 focus:ring-rose-300 focus:border-rose-400';
const labelClass = 'block text-[11px] font-bold text-ink mb-1';
const QUERY_KEY = ['footer-tile'] as const;

interface Form {
  enabled: boolean;
  label: string;
  imageUrl: string;
  backgroundColor: string;
  targetType: FooterTileTargetType;
  targetId: string;
}

const emptyForm: Form = {
  enabled: true,
  label: 'READY TO COOK',
  imageUrl: '',
  backgroundColor: '#C32D2E',
  targetType: 'tab',
  targetId: '',
};

const TARGET_LABELS: Record<FooterTileTargetType, string> = {
  category: 'Category',
  tab: 'Home theme tab',
  product: 'Product',
  url: 'URL / app route',
};

/**
 * Controls the centre tile of the mobile app's bottom navigation:
 * on/off, image and where a tap goes. Live on mobile within
 * its cache window — no app update needed.
 */
export const FooterTilePanel: React.FC = () => {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<Form>(emptyForm);
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({ queryKey: QUERY_KEY, queryFn: footerTileService.get });
  const { data: categories = [] } = useQuery({
    queryKey: ['categories', 'flat'],
    queryFn: () => catalogPickerService.listCategories(),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!data) return;
    setForm({
      enabled: data.enabled,
      label: data.label,
      imageUrl: data.imageUrl ?? '',
      backgroundColor: data.backgroundColor,
      targetType: data.targetType,
      targetId: data.targetId ?? '',
    });
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: () => footerTileService.save({
      enabled: form.enabled,
      label: form.label,
      imageUrl: form.imageUrl,
      backgroundColor: form.backgroundColor,
      targetType: form.targetType,
      targetId: form.targetId,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    },
  });

  const onPickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const uploaded = await uploadImage(file);
      setForm((f) => ({ ...f, imageUrl: uploaded.url }));
    } catch (err) {
      setUploadError((err as Error).message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const setType = (t: FooterTileTargetType) => setForm((f) => ({ ...f, targetType: t, targetId: '' }));

  return (
    <Card
      title="Bottom Navigation Centre Tile"
      subtitle="The raised button in the middle of the app's footer (e.g. Ready to Cook): upload the finished design (text, strips and all) and choose where it opens."
      action={
        <div className="flex items-center gap-2">
          <Badge variant="success" icon={<Smartphone className="w-3 h-3" />}>Live on mobile</Badge>
          <Button variant="primary" size="sm" icon={<Save className="w-3.5 h-3.5" />} onClick={() => saveMutation.mutate()} isLoading={saveMutation.isPending}>
            Save
          </Button>
        </div>
      }
    >
      {error ? (
        <p className="text-xs text-status-danger p-3">Failed to load: {(error as Error).message}</p>
      ) : isLoading ? (
        <p className="text-xs text-status-neutral p-3">Loading…</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-[1fr_200px] gap-5">
          <div className="space-y-3">
            {saveMutation.error && (
              <p className="text-xs text-status-danger bg-status-danger/10 border border-status-danger/30 rounded-[10px] p-2.5">
                {(saveMutation.error as Error).message}
              </p>
            )}
            {saved && (
              <p className="text-xs text-status-success bg-status-success/10 border border-status-success/30 rounded-[10px] p-2.5">
                Saved — live on the mobile app now.
              </p>
            )}

            <label className="flex items-center gap-2 text-xs font-semibold text-ink">
              <input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />
              Show this tile in the app footer
            </label>

            <div>
              <label className={labelClass}>Image</label>
              <div className="flex items-center gap-2">
                <input className={inputClass} value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://… (blank = built-in artwork)" />
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickImage} />
                <Button variant="secondary" size="sm" icon={<Upload className="w-3.5 h-3.5" />} onClick={() => fileRef.current?.click()} isLoading={uploading}>
                  Upload
                </Button>
              </div>
              {uploadError && <p className="mt-1 text-[10px] text-status-danger">{uploadError}</p>}
              <p className="mt-1 text-[10px] text-status-neutral">Upload the complete tile design as a square PNG (transparent corners). Leave blank to use the app's built-in artwork. No text or colour is added on top.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>When tapped, open</label>
                <select className={inputClass} value={form.targetType} onChange={(e) => setType(e.target.value as FooterTileTargetType)}>
                  {(Object.keys(TARGET_LABELS) as FooterTileTargetType[]).map((t) => (
                    <option key={t} value={t}>{TARGET_LABELS[t]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>
                  {form.targetType === 'category' ? 'Category' : form.targetType === 'tab' ? 'Theme tab key' : form.targetType === 'product' ? 'Product ID' : 'URL / route'}
                </label>
                {form.targetType === 'category' ? (
                  <select className={inputClass} value={form.targetId} onChange={(e) => setForm({ ...form, targetId: e.target.value })}>
                    <option value="">Select a category…</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.parent_id ? '— ' : ''}{c.name}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    className={inputClass}
                    value={form.targetId}
                    onChange={(e) => setForm({ ...form, targetId: e.target.value })}
                    placeholder={form.targetType === 'tab' ? 'e.g. ready_to_cook' : form.targetType === 'product' ? 'Product UUID' : 'https://… or /categories'}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Live preview */}
          <div>
            <p className={labelClass}>Preview</p>
            <div className="rounded-[14px] border border-border bg-white p-4 flex flex-col items-center justify-end h-[170px]">
              {form.enabled ? (
                <img
                  src={form.imageUrl || '/ready-to-cook-builtin.png'}
                  alt=""
                  className="w-20 h-20 object-contain"
                />
              ) : (
                <span className="text-[11px] text-status-neutral">Tile hidden</span>
              )}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
};
