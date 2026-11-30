'use client';

import { useState, useEffect, useCallback } from 'react';
import { useLocale } from 'use-intl';
import { Globe, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Toggle } from '@/components/settings/Toggle';
import api from '@/lib/api';
import { isAxiosError } from 'axios';
import toast from 'react-hot-toast';

// Inline en/ar dictionary (GULF POS feature, outside the upstream locale gate).
const dict = {
  en: {
    title: 'Online ordering and delivery relay',
    description: 'A public relay lets your website page and delivery platforms reach this POS. This computer pulls the orders over an outbound connection. Website orders are cash only.',
    enabled: 'Enabled',
    baseUrl: 'Relay address (https://...)',
    storeId: 'Store ID',
    token: 'Access token',
    tokenSet: 'Saved (enter a new value to replace)',
    restaurantName: 'Name shown on the order page',
    accepting: 'Accept website orders now',
    pickup: 'Pickup',
    delivery: 'Delivery',
    deliveryFee: 'Delivery fee',
    minOrder: 'Minimum delivery order',
    taxRate: 'Tax rate on website orders (%)',
    save: 'Save',
    test: 'Test connection',
    publish: 'Publish menu now',
    syncNow: 'Check for orders now',
    saved: 'Saved',
    loadFailed: 'Could not load online ordering settings',
    orderPage: 'Order page for your customers',
    hookUrl: 'Webhook address to give a delivery platform',
    lastPoll: 'Last check',
    lastMenu: 'Menu published',
    never: 'never',
    cashNote: 'Website orders are paid in cash on pickup or delivery. No VAT or sales tax applies in Kuwait, so the tax rate is 0 unless you change it.',
    needsSetup: 'Ask GULF CCTV for your relay address, store ID and access token.',
  },
  ar: {
    title: 'الطلب أونلاين وتحويل طلبات التوصيل',
    description: 'يسمح وسيط عام لصفحة موقعك ولتطبيقات التوصيل بالوصول لهذا النظام. يسحب هذا الجهاز الطلبات عبر اتصال صادر. طلبات الموقع نقداً فقط.',
    enabled: 'مفعّل',
    baseUrl: 'عنوان الوسيط (https://...)',
    storeId: 'معرّف المتجر',
    token: 'رمز الوصول',
    tokenSet: 'محفوظ (اكتب قيمة جديدة للاستبدال)',
    restaurantName: 'الاسم الظاهر في صفحة الطلب',
    accepting: 'استقبال طلبات الموقع الآن',
    pickup: 'استلام',
    delivery: 'توصيل',
    deliveryFee: 'رسوم التوصيل',
    minOrder: 'الحد الأدنى لطلب التوصيل',
    taxRate: 'نسبة الضريبة على طلبات الموقع (%)',
    save: 'حفظ',
    test: 'اختبار الاتصال',
    publish: 'نشر القائمة الآن',
    syncNow: 'فحص الطلبات الآن',
    saved: 'تم الحفظ',
    loadFailed: 'تعذر تحميل إعدادات الطلب أونلاين',
    orderPage: 'صفحة الطلب لعملائك',
    hookUrl: 'عنوان الـ Webhook لتعطيه لتطبيق التوصيل',
    lastPoll: 'آخر فحص',
    lastMenu: 'آخر نشر للقائمة',
    never: 'لم يحدث',
    cashNote: 'طلبات الموقع تُدفع نقداً عند الاستلام أو التوصيل. لا توجد ضريبة قيمة مضافة أو مبيعات في الكويت، لذا النسبة 0 ما لم تغيّرها.',
    needsSetup: 'اطلب من GULF CCTV عنوان الوسيط ومعرّف المتجر ورمز الوصول.',
  },
} as const;
type K = keyof (typeof dict)['en'];

interface View {
  enabled: boolean; baseUrl: string; storeId: string; tokenSet: boolean; acceptingOrders: boolean;
  pickupEnabled: boolean; deliveryEnabled: boolean; deliveryFee: number; taxRate: number; minOrder: number; restaurantName: string;
  lastPollAt: string | null; lastMenuAt: string | null; lastError: string | null; orderPageUrl: string | null;
}

export function OnlineOrderingCard({ isAdmin = true }: { isAdmin?: boolean }) {
  const locale = useLocale();
  const t = useCallback((k: K) => (locale.startsWith('ar') ? dict.ar[k] : dict.en[k]), [locale]);
  const [v, setV] = useState<View | null>(null);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { const r = await api.get('/integrations/order-gateway'); setV(r.data); } catch { toast.error(t('loadFailed')); }
  }, [t]);
  useEffect(() => { const id = setTimeout(() => void load(), 0); return () => clearTimeout(id); }, [load]);

  if (!v) return <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="animate-spin" size={18} /></div>;

  const set = (p: Partial<View>) => setV({ ...v, ...p });
  const errMsg = (e: unknown) => (isAxiosError<{ message?: string; error?: string }>(e) ? e.response?.data?.message ?? e.response?.data?.error : undefined) ?? t('loadFailed');

  const save = async () => {
    setBusy('save');
    try {
      await api.put('/integrations/order-gateway', {
        enabled: v.enabled, baseUrl: v.baseUrl, storeId: v.storeId, ...(token ? { token } : {}),
        acceptingOrders: v.acceptingOrders, pickupEnabled: v.pickupEnabled, deliveryEnabled: v.deliveryEnabled,
        deliveryFee: Number(v.deliveryFee) || 0, taxRate: Number(v.taxRate) || 0, minOrder: Number(v.minOrder) || 0, restaurantName: v.restaurantName,
      });
      setToken(''); toast.success(t('saved')); await load();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); }
  };
  const action = async (name: string, path: string, method: 'post' = 'post') => {
    setBusy(name);
    try {
      const r = await api[method](path);
      if (r.data && typeof r.data.ok === 'boolean') (r.data.ok ? toast.success : toast.error)(r.data.message);
      await load();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); }
  };
  const when = (s: string | null) => (s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleString() : t('never'));
  const input = 'w-full rounded-md border border-border bg-background px-3 py-2 text-sm';

  return (
    <section className="rounded-xl border border-border bg-card p-4 space-y-4" data-testid="online-ordering-card">
      <div className="flex items-center gap-2"><Globe size={18} /><h3 className="font-semibold">{t('title')}</h3></div>
      <p className="text-sm text-muted-foreground">{t('description')}</p>
      {!v.tokenSet && !v.baseUrl && <p className="text-sm text-amber-600">{t('needsSetup')}</p>}
      <div className="flex items-center gap-3"><Toggle value={v.enabled} onChange={(x) => set({ enabled: x })} label={t('enabled')} disabled={!isAdmin} /><span className="text-sm">{t('enabled')}</span></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm sm:col-span-2"><span>{t('baseUrl')}</span><input className={input} dir="ltr" value={v.baseUrl} disabled={!isAdmin} onChange={(e) => set({ baseUrl: e.target.value })} placeholder="https://" /></label>
        <label className="space-y-1 text-sm"><span>{t('storeId')}</span><input className={input} dir="ltr" value={v.storeId} disabled={!isAdmin} onChange={(e) => set({ storeId: e.target.value })} /></label>
        <label className="space-y-1 text-sm"><span>{t('token')}</span><input className={input} dir="ltr" type="password" autoComplete="off" value={token} disabled={!isAdmin} placeholder={v.tokenSet ? t('tokenSet') : ''} onChange={(e) => setToken(e.target.value)} /></label>
        <label className="space-y-1 text-sm sm:col-span-2"><span>{t('restaurantName')}</span><input className={input} value={v.restaurantName} disabled={!isAdmin} onChange={(e) => set({ restaurantName: e.target.value })} /></label>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <div className="flex items-center gap-2"><Toggle value={v.acceptingOrders} onChange={(x) => set({ acceptingOrders: x })} label={t('accepting')} disabled={!isAdmin} /><span className="text-sm">{t('accepting')}</span></div>
        <div className="flex items-center gap-2"><Toggle value={v.pickupEnabled} onChange={(x) => set({ pickupEnabled: x })} label={t('pickup')} disabled={!isAdmin} /><span className="text-sm">{t('pickup')}</span></div>
        <div className="flex items-center gap-2"><Toggle value={v.deliveryEnabled} onChange={(x) => set({ deliveryEnabled: x })} label={t('delivery')} disabled={!isAdmin} /><span className="text-sm">{t('delivery')}</span></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm"><span>{t('taxRate')}</span><input className={input} type="number" step="0.01" min="0" max="30" value={v.taxRate} disabled={!isAdmin} onChange={(e) => set({ taxRate: Number(e.target.value) })} /></label>
      </div>
      {v.deliveryEnabled && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm"><span>{t('deliveryFee')}</span><input className={input} type="number" step="0.001" min="0" value={v.deliveryFee} disabled={!isAdmin} onChange={(e) => set({ deliveryFee: Number(e.target.value) })} /></label>
          <label className="space-y-1 text-sm"><span>{t('minOrder')}</span><input className={input} type="number" step="0.001" min="0" value={v.minOrder} disabled={!isAdmin} onChange={(e) => set({ minOrder: Number(e.target.value) })} /></label>
        </div>
      )}
      <p className="text-xs text-muted-foreground">{t('cashNote')}</p>
      {v.orderPageUrl && (
        <div className="space-y-1 text-sm">
          <div><span className="text-muted-foreground">{t('orderPage')}: </span><span dir="ltr" className="break-all select-all">{v.orderPageUrl}</span></div>
          <div><span className="text-muted-foreground">{t('hookUrl')}: </span><span dir="ltr" className="break-all select-all">{v.baseUrl}/v1/hook/{v.storeId}/talabat</span></div>
        </div>
      )}
      <div className="text-xs text-muted-foreground">{t('lastPoll')}: {when(v.lastPollAt)} · {t('lastMenu')}: {when(v.lastMenuAt)}</div>
      {v.lastError && <p className="text-sm text-red-600" data-testid="gateway-last-error">{v.lastError}</p>}
      {isAdmin && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void save()} disabled={busy !== null}>{busy === 'save' ? <Loader2 className="animate-spin" size={16} /> : t('save')}</Button>
          <Button variant="outline" onClick={() => void action('test', '/integrations/order-gateway/test')} disabled={busy !== null}>{t('test')}</Button>
          <Button variant="outline" onClick={() => void action('menu', '/integrations/order-gateway/publish-menu')} disabled={busy !== null}>{t('publish')}</Button>
          <Button variant="outline" onClick={() => void action('sync', '/integrations/order-gateway/sync')} disabled={busy !== null}><RefreshCw size={14} />{t('syncNow')}</Button>
        </div>
      )}
    </section>
  );
}
