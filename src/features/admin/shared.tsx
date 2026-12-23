import { useRef, useState } from 'react';
import { LuImagePlus, LuTrash2 } from 'react-icons/lu';
import type { TransactionStatus } from '@/types';
import { Badge, Button } from '@/components/ui';
import { cn } from '@/lib/utils';

export function TxnStatus({ status }: { status: TransactionStatus }) {
  const map = { success: ['right', 'Success'], failed: ['wrong', 'Failed'], pending: ['neutral', 'Pending'] } as const;
  const [tone, label] = map[status];
  return <Badge tone={tone}>{label}</Badge>;
}

export function PublishStatus({ status }: { status: 'published' | 'draft' }) {
  return status === 'published'
    ? <Badge tone="right"><span className="h-1.5 w-1.5 rounded-full bg-ok" />Published</Badge>
    : <Badge tone="neutral"><span className="h-1.5 w-1.5 rounded-full bg-ink-4" />Draft</Badge>;
}

export const fileSize = (b: number) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`);

/** Reads an image into a data URL. Phase 2: upload to storage and keep the returned URL instead. */
export function ImageUpload({ value, onChange, label = 'Upload image', className }: { value?: string; onChange: (v: string | undefined) => void; label?: string; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const pick = (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) return setError('Choose a PNG, JPG, SVG or WebP image.');
    if (f.size > 2 * 1024 * 1024) return setError('Images must be 2 MB or smaller.');
    setError(null);
    const r = new FileReader();
    r.onload = () => onChange(String(r.result));
    r.readAsDataURL(f);
  };
  return (
    <div className={className}>
      <input ref={input} type="file" accept="image/*" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      {value ? (
        <div className="flex items-center gap-3">
          <img src={value} alt="Uploaded preview" className="h-16 w-16 rounded-lg border border-line object-cover" />
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => input.current?.click()}>Replace</Button>
            <Button size="sm" variant="danger-ghost" icon={<LuTrash2 className="h-3.5 w-3.5" />} onClick={() => onChange(undefined)}>Remove</Button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}
          className={cn('flex w-full items-center gap-3 rounded-lg border border-dashed border-line-strong px-4 py-3 text-left text-sm text-ink-3 hover:border-pen hover:text-pen')}>
          <LuImagePlus className="h-5 w-5" /><span><span className="font-medium">{label}</span><span className="block text-[12.5px] text-ink-4">PNG, JPG or SVG up to 2 MB. Drop a file or click.</span></span>
        </button>
      )}
      {error && <p className="mt-1.5 text-[13px] text-wrong">{error}</p>}
    </div>
  );
}
