import React, { useEffect, useState } from 'react';
import { Download, Save, Sparkles } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { initializeStarterCatalog } from '../lib/seed';
import { downloadJson } from '../lib/format';
import { DEFAULT_DISCOUNT_SETTINGS } from '../lib/discounts';
import { ThermalWidth } from '../types';
import { btnPrimaryClass, btnSecondaryClass, Field, inputClass, PageHeader, Surface } from '../components/ui/Primitives';

export function SettingsPage() {
  const { settings, saveSettings, categories, products, tables, orders, ingredients, expenses, customers } =
    useData();
  const { theme, setTheme } = useTheme();
  const { notify } = useToast();

  const [name, setName] = useState(settings.name);
  const [address, setAddress] = useState(settings.address || '');
  const [phone, setPhone] = useState(settings.phone || '');
  const [currency, setCurrency] = useState(settings.currency || 'PKR');
  const [timezone, setTimezone] = useState(settings.timezone || 'Asia/Karachi');
  const [taxEnabled, setTaxEnabled] = useState(settings.taxEnabled);
  const [taxRate, setTaxRate] = useState(String(settings.taxRate));
  const [invoicePrefix, setInvoicePrefix] = useState(settings.invoicePrefix || 'MK');
  const [nextInvoiceSeq, setNextInvoiceSeq] = useState(String(settings.nextInvoiceSeq || 1001));
  const [receiptFooter, setReceiptFooter] = useState(settings.receiptFooter || '');
  const [thermalWidth, setThermalWidth] = useState<ThermalWidth>(settings.thermalWidth || '80mm');
  const [welcomeEnabled, setWelcomeEnabled] = useState(
    settings.welcomeDiscountEnabled ?? DEFAULT_DISCOUNT_SETTINGS.welcomeDiscountEnabled ?? true
  );
  const [welcomePct, setWelcomePct] = useState(
    String(settings.welcomeDiscountPercent ?? DEFAULT_DISCOUNT_SETTINGS.welcomeDiscountPercent ?? 4)
  );
  const [tier10kEnabled, setTier10kEnabled] = useState(
    settings.tier10kEnabled ?? DEFAULT_DISCOUNT_SETTINGS.tier10kEnabled ?? true
  );
  const [tier10kMin, setTier10kMin] = useState(
    String(settings.tier10kMin ?? DEFAULT_DISCOUNT_SETTINGS.tier10kMin ?? 10000)
  );
  const [tier10kPct, setTier10kPct] = useState(
    String(settings.tier10kPercent ?? DEFAULT_DISCOUNT_SETTINGS.tier10kPercent ?? 10)
  );
  const [tier20kEnabled, setTier20kEnabled] = useState(
    settings.tier20kEnabled ?? DEFAULT_DISCOUNT_SETTINGS.tier20kEnabled ?? true
  );
  const [tier20kMin, setTier20kMin] = useState(
    String(settings.tier20kMin ?? DEFAULT_DISCOUNT_SETTINGS.tier20kMin ?? 20000)
  );
  const [tier20kPct, setTier20kPct] = useState(
    String(settings.tier20kPercent ?? DEFAULT_DISCOUNT_SETTINGS.tier20kPercent ?? 20)
  );
  const [allowStacking, setAllowStacking] = useState(
    settings.allowDiscountStacking ?? DEFAULT_DISCOUNT_SETTINGS.allowDiscountStacking ?? false
  );
  const [serviceEnabled, setServiceEnabled] = useState(
    settings.serviceChargeEnabled ?? DEFAULT_DISCOUNT_SETTINGS.serviceChargeEnabled ?? false
  );
  const [servicePct, setServicePct] = useState(
    String(settings.serviceChargePercent ?? DEFAULT_DISCOUNT_SETTINGS.serviceChargePercent ?? 5)
  );
  const [deliveryCharge, setDeliveryCharge] = useState(
    String(settings.deliveryChargeAmount ?? DEFAULT_DISCOUNT_SETTINGS.deliveryChargeAmount ?? 150)
  );
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    setName(settings.name);
    setAddress(settings.address || '');
    setPhone(settings.phone || '');
    setCurrency(settings.currency);
    setTimezone(settings.timezone);
    setTaxEnabled(settings.taxEnabled);
    setTaxRate(String(settings.taxRate));
    setInvoicePrefix(settings.invoicePrefix);
    setNextInvoiceSeq(String(settings.nextInvoiceSeq));
    setReceiptFooter(settings.receiptFooter || '');
    setThermalWidth(settings.thermalWidth || '80mm');
    setWelcomeEnabled(settings.welcomeDiscountEnabled ?? true);
    setWelcomePct(String(settings.welcomeDiscountPercent ?? 4));
    setTier10kEnabled(settings.tier10kEnabled ?? true);
    setTier10kMin(String(settings.tier10kMin ?? 10000));
    setTier10kPct(String(settings.tier10kPercent ?? 10));
    setTier20kEnabled(settings.tier20kEnabled ?? true);
    setTier20kMin(String(settings.tier20kMin ?? 20000));
    setTier20kPct(String(settings.tier20kPercent ?? 20));
    setAllowStacking(settings.allowDiscountStacking ?? false);
    setServiceEnabled(settings.serviceChargeEnabled ?? false);
    setServicePct(String(settings.serviceChargePercent ?? 5));
    setDeliveryCharge(String(settings.deliveryChargeAmount ?? 150));
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSettings({
        name: name.trim().slice(0, 120) || 'MUDASSAR KITCHEN',
        address: address.trim().slice(0, 240),
        phone: phone.trim().slice(0, 40),
        currency: currency.trim().toUpperCase().slice(0, 10) || 'PKR',
        timezone: timezone.trim().slice(0, 60) || 'Asia/Karachi',
        taxEnabled,
        taxRate: Math.max(0, Math.min(50, Number(taxRate) || 0)),
        invoicePrefix: invoicePrefix.trim().toUpperCase().slice(0, 16) || 'MK',
        nextInvoiceSeq: Math.max(1, Number(nextInvoiceSeq) || 1001),
        receiptFooter: receiptFooter.trim().slice(0, 240),
        thermalWidth,
        defaultTheme: theme,
        welcomeDiscountEnabled: welcomeEnabled,
        welcomeDiscountPercent: Math.max(0, Math.min(50, Number(welcomePct) || 0)),
        tier10kEnabled,
        tier10kMin: Math.max(0, Number(tier10kMin) || 0),
        tier10kPercent: Math.max(0, Math.min(50, Number(tier10kPct) || 0)),
        tier20kEnabled,
        tier20kMin: Math.max(0, Number(tier20kMin) || 0),
        tier20kPercent: Math.max(0, Math.min(50, Number(tier20kPct) || 0)),
        allowDiscountStacking: allowStacking,
        serviceChargeEnabled: serviceEnabled,
        serviceChargePercent: Math.max(0, Math.min(50, Number(servicePct) || 0)),
        deliveryChargeAmount: Math.max(0, Number(deliveryCharge) || 0),
      });
      notify('Settings saved', 'success');
    } catch (err) {
      notify('Failed to save settings', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const handleBackup = () => {
    downloadJson(`mudassar-kitchen-backup-${new Date().toISOString().slice(0, 10)}.json`, {
      exportedAt: new Date().toISOString(),
      settings,
      categories,
      products,
      tables,
      ingredients,
      customers,
      expenses,
      orders,
    });
    notify('Backup exported', 'success');
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeader
        title="Settings"
        subtitle="Configure restaurant profile, tax rules, invoice numbering, printing, and backups"
        actions={
          <button type="button" onClick={handleBackup} className={btnSecondaryClass}>
            <Download className="h-4 w-4" />
            Export JSON Backup
          </button>
        }
      />

      <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
        <Surface className="p-6 space-y-4">
          <h2 className="text-sm font-semibold">Restaurant Profile</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Restaurant Name" required>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Phone Number">
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
            </Field>
          </div>
          <Field label="Address">
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Currency Code" required>
              <input type="text" required value={currency} onChange={(e) => setCurrency(e.target.value)} className={`${inputClass} font-mono`} />
            </Field>
            <Field label="Time Zone" required>
              <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className={inputClass}>
                <option value="Asia/Karachi">Asia/Karachi (PKT)</option>
                <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                <option value="Asia/Riyadh">Asia/Riyadh (AST)</option>
                <option value="Europe/London">Europe/London (GMT/BST)</option>
                <option value="UTC">UTC</option>
              </select>
            </Field>
          </div>
        </Surface>

        <Surface className="p-6 space-y-4">
          <h2 className="text-sm font-semibold">Tax, Invoicing &amp; Receipts</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Sales Tax">
              <select value={taxEnabled ? 'yes' : 'no'} onChange={(e) => setTaxEnabled(e.target.value === 'yes')} className={inputClass}>
                <option value="yes">Enabled</option>
                <option value="no">Disabled</option>
              </select>
            </Field>
            <Field label="Tax Rate (%)">
              <input type="number" min="0" max="50" step="0.1" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className={`${inputClass} font-mono`} />
            </Field>
            <Field label="Default Printer Width">
              <select value={thermalWidth} onChange={(e) => setThermalWidth(e.target.value as ThermalWidth)} className={inputClass}>
                <option value="80mm">80mm Thermal</option>
                <option value="58mm">58mm Thermal</option>
                <option value="a4">A4 Invoice</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Invoice Prefix">
              <input type="text" value={invoicePrefix} onChange={(e) => setInvoicePrefix(e.target.value)} className={`${inputClass} font-mono`} />
            </Field>
            <Field label="Next Invoice Sequence">
              <input type="number" min="1" value={nextInvoiceSeq} onChange={(e) => setNextInvoiceSeq(e.target.value)} className={`${inputClass} font-mono`} />
            </Field>
          </div>
          <Field label="Receipt Footer Message">
            <input type="text" value={receiptFooter} onChange={(e) => setReceiptFooter(e.target.value)} className={inputClass} />
          </Field>
        </Surface>

        <Surface className="p-6 space-y-5">
          <div>
            <h2 className="text-sm font-semibold">Automatic Discount Engine &amp; Charges</h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Applied automatically across Front Desk POS billing.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Welcome Discount (New Customers)">
              <select
                value={welcomeEnabled ? 'yes' : 'no'}
                onChange={(e) => setWelcomeEnabled(e.target.value === 'yes')}
                className={inputClass}
              >
                <option value="yes">Enabled</option>
                <option value="no">Disabled</option>
              </select>
            </Field>
            <Field label="Welcome Percent (%)">
              <input
                type="number"
                min="0"
                max="50"
                step="0.5"
                value={welcomePct}
                onChange={(e) => setWelcomePct(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Stack Discounts">
              <select
                value={allowStacking ? 'yes' : 'no'}
                onChange={(e) => setAllowStacking(e.target.value === 'yes')}
                className={inputClass}
              >
                <option value="no">Highest Only (Default)</option>
                <option value="yes">Stack Welcome + Tier</option>
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Tier 1 Discount">
              <select
                value={tier10kEnabled ? 'yes' : 'no'}
                onChange={(e) => setTier10kEnabled(e.target.value === 'yes')}
                className={inputClass}
              >
                <option value="yes">Enabled</option>
                <option value="no">Disabled</option>
              </select>
            </Field>
            <Field label={`Tier 1 Minimum (${currency})`}>
              <input
                type="number"
                min="0"
                value={tier10kMin}
                onChange={(e) => setTier10kMin(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Tier 1 Percent (%)">
              <input
                type="number"
                min="0"
                max="50"
                step="0.5"
                value={tier10kPct}
                onChange={(e) => setTier10kPct(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Tier 2 Discount">
              <select
                value={tier20kEnabled ? 'yes' : 'no'}
                onChange={(e) => setTier20kEnabled(e.target.value === 'yes')}
                className={inputClass}
              >
                <option value="yes">Enabled</option>
                <option value="no">Disabled</option>
              </select>
            </Field>
            <Field label={`Tier 2 Minimum (${currency})`}>
              <input
                type="number"
                min="0"
                value={tier20kMin}
                onChange={(e) => setTier20kMin(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Tier 2 Percent (%)">
              <input
                type="number"
                min="0"
                max="50"
                step="0.5"
                value={tier20kPct}
                onChange={(e) => setTier20kPct(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-black/[0.06] dark:border-white/[0.06]">
            <Field label="Dine-In Service Charge">
              <select
                value={serviceEnabled ? 'yes' : 'no'}
                onChange={(e) => setServiceEnabled(e.target.value === 'yes')}
                className={inputClass}
              >
                <option value="yes">Enabled</option>
                <option value="no">Disabled</option>
              </select>
            </Field>
            <Field label="Service Charge (%)">
              <input
                type="number"
                min="0"
                max="50"
                step="0.5"
                value={servicePct}
                onChange={(e) => setServicePct(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label={`Flat Delivery Charge (${currency})`}>
              <input
                type="number"
                min="0"
                value={deliveryCharge}
                onChange={(e) => setDeliveryCharge(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </Field>
          </div>
        </Surface>

        <Surface className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">Appearance</h2>
            <p className="text-xs text-neutral-500 mt-0.5">Choose your preferred workspace contrast mode.</p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-black/5 dark:bg-white/5">
            {(['dark', 'light'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTheme(mode)}
                className={`px-4 py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                  theme === mode ? 'bg-white dark:bg-[#1E1E24] text-[#111114] dark:text-[#E8C96A] shadow-sm' : 'text-neutral-500'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </Surface>

        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={seeding}
            onClick={async () => {
              setSeeding(true);
              try {
                const res = await initializeStarterCatalog();
                notify(
                  '14-category catalog loaded',
                  'success',
                  `${res.categoriesCount} categories & ${res.productsCount} sample dishes ready to customize.`
                );
              } catch (err) {
                notify('Seed failed', 'error', err instanceof Error ? err.message : undefined);
              } finally {
                setSeeding(false);
              }
            }}
            className={btnSecondaryClass}
          >
            <Sparkles className="h-4 w-4 text-[#D4AF37]" />
            {seeding ? 'Loading…' : 'Load Full 14-Category Catalog'}
          </button>

          <button type="submit" disabled={saving} className={btnPrimaryClass}>
            <Save className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save Configuration'}
          </button>
        </div>
      </form>
    </div>
  );
}
