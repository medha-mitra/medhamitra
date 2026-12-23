import { useEffect, useState } from 'react';
import type { PlatformSettings } from '@/types';
import { useQuery } from '@/hooks';
import { adminService, testService } from '@/services';
import { inr } from '@/lib/utils';
import { Button, Card, CardHeader, Field, Input, Skeleton, Switch, useToast } from '@/components/ui';
import { DataTransfer } from './data-transfer';
import { AdminHeader } from '@/components/layout/admin-layout';

export function AdminSettingsPage() {
  const { data } = useQuery(() => adminService.getSettings(), []);
  if (!data) return <><AdminHeader title="Settings" /><Skeleton className="h-96 rounded-xl" /></>;
  return <SettingsForm initial={data} />;
}

function SettingsForm({ initial }: { initial: PlatformSettings }) {
  const toast = useToast();
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => { setV(initial); }, [initial]);
  const set = (p: Partial<PlatformSettings>) => setV((s) => ({ ...s, ...p }));
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);

  const save = async () => {
    const e: Record<string, string> = {};
    if (!v.platformName.trim()) e.platformName = 'Enter the platform name.';
    if (!/^\S+@\S+\.\S+$/.test(v.supportEmail)) e.supportEmail = 'Enter a valid support email.';
    if (!Number.isInteger(v.trialDays) || v.trialDays < 0 || v.trialDays > 365) e.trialDays = 'Use a whole number of days from 0 to 365.';
    if (!(v.paidTestPrice >= 1)) e.paidTestPrice = 'Enter at least ₹1.';
    if (v.premiumMockPrice < 1) e.premiumMockPrice = 'Enter at least ₹1.';
    for (const k of ['instagramUrl', 'whatsappUrl', 'facebookUrl'] as const) if (v[k] && !/^https:\/\/\S+$/.test(v[k])) e[k] = 'Use a full link starting with https://';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      await adminService.updateSettings({ ...v });
      // Keep every paid test on the single paid price.
      await testService.repriceAll();
    } catch (x) { toast({ tone: 'error', title: 'Settings not saved', description: (x as Error).message }); return; }
    finally { setSaving(false); }
    toast({ tone: 'success', title: 'Settings saved', description: 'Changes apply across the student site straight away.' });
  };

  const num = (k: keyof PlatformSettings) => (e: React.ChangeEvent<HTMLInputElement>) => set({ [k]: Number(e.target.value) } as Partial<PlatformSettings>);

  return (
    <>
      <AdminHeader title="Settings" description="Platform-wide rules for the trial, pricing and sign-ups."
        actions={<><DataTransfer dataset="settings" /><Button variant="secondary" disabled={!dirty || saving} onClick={() => { setV(initial); setErrors({}); }}>Discard</Button>
          <Button loading={saving} disabled={!dirty} onClick={save}>Save settings</Button></>} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Free trial" description="New registrations can take every test, unlimited, for this many days" />
          <div className="space-y-4 p-5">
            <Field label="Trial length (days)" error={errors.trialDays} hint="Applies to new sign-ups. Free tests stay unlimited after the trial; paid tests need buying.">
              {(p) => <Input {...p} type="number" min={0} value={v.trialDays} onChange={num('trialDays')} className="max-w-[160px]" />}
            </Field>
          </div>
        </Card>
        <Card>
          <CardHeader title="Answer review" description="What students see after submitting a test" />
          <div className="space-y-4 p-5">
            <Switch checked={v.showExplanations} onChange={(showExplanations) => set({ showExplanations })} label="Show explanations to students"
              description="Off for now. Students see their answers beside the correct ones. Explanations you write in the question bank are kept and appear when this is on." />
          </div>
        </Card>
        <Card>
          <CardHeader title="Pricing" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Paid test price (₹)" error={errors.paidTestPrice} hint="Every paid standard test costs this.">{(p) => <Input {...p} type="number" min={1} value={v.paidTestPrice} onChange={num('paidTestPrice')} />}</Field>
            <Field label="Premium mock price (₹)" error={errors.premiumMockPrice} hint={`Currently ${inr(v.premiumMockPrice)}`}>{(p) => <Input {...p} type="number" min={1} value={v.premiumMockPrice} onChange={num('premiumMockPrice')} />}</Field>
          </div>
        </Card>
        <Card>
          <CardHeader title="Platform" />
          <div className="space-y-5 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Platform name" error={errors.platformName}>{(p) => <Input {...p} value={v.platformName} onChange={(e) => set({ platformName: e.target.value })} />}</Field>
              <Field label="Support email" error={errors.supportEmail}>{(p) => <Input {...p} type="email" value={v.supportEmail} onChange={(e) => set({ supportEmail: e.target.value })} />}</Field>
            </div>
            <Switch checked={v.allowRegistrations} onChange={(allowRegistrations) => set({ allowRegistrations })} label="Allow new registrations" description="When off, the sign-up form shows a message instead of creating accounts." />
            <Switch checked={v.showLeaderboards} onChange={(showLeaderboards) => set({ showLeaderboards })} label="Show percentiles on results" description="Compare each score with everyone who took the test." />
            <Switch checked={v.maintenanceMode} onChange={(maintenanceMode) => set({ maintenanceMode })} label="Maintenance mode" description="Students and visitors see a short “back soon” page. Admins can still log in and use everything." />
          </div>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="Social links" description="Shown as icons in the site footer. Leave a field empty to hide that icon." />
          <div className="grid gap-4 p-5 md:grid-cols-3">
            <Field label="Instagram" error={errors.instagramUrl} hint="e.g. https://www.instagram.com/yourhandle">{(p) => <Input {...p} value={v.instagramUrl} onChange={(e) => set({ instagramUrl: e.target.value.trim() })} />}</Field>
            <Field label="WhatsApp" error={errors.whatsappUrl} hint="A channel, group or https://wa.me/91XXXXXXXXXX">{(p) => <Input {...p} value={v.whatsappUrl} onChange={(e) => set({ whatsappUrl: e.target.value.trim() })} />}</Field>
            <Field label="Facebook" error={errors.facebookUrl} hint="e.g. https://www.facebook.com/yourpage">{(p) => <Input {...p} value={v.facebookUrl} onChange={(e) => set({ facebookUrl: e.target.value.trim() })} />}</Field>
          </div>
        </Card>
      </div>
    </>
  );
}
