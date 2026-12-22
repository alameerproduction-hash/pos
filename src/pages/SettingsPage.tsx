import React, { useEffect, useState } from 'react';
import { Download, Save, Sparkles } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { initializeStarterCatalog } from '../lib/seed';
import { downloadJson } from '../lib/format';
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
                await initializeStarterCatalog();
                notify('Starter catalog loaded', 'success');
              } catch (err) {
                notify('Seed failed', 'error', err instanceof Error ? err.message : undefined);
              } finally {
                setSeeding(false);
              }
            }}
            className={btnSecondaryClass}
          >
            <Sparkles className="h-4 w-4 text-[#D4AF37]" />
            {seeding ? 'Loading…' : 'Load Starter Menu & Tables'}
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
