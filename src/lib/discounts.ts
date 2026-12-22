import { OrderItem, OrderType, RestaurantSettings } from '../types';

export const DEFAULT_DISCOUNT_SETTINGS: Pick<
  RestaurantSettings,
  | 'serviceChargeEnabled'
  | 'serviceChargePercent'
  | 'deliveryChargeAmount'
  | 'welcomeDiscountEnabled'
  | 'welcomeDiscountPercent'
  | 'tier10kEnabled'
  | 'tier10kMin'
  | 'tier10kPercent'
  | 'tier20kEnabled'
  | 'tier20kMin'
  | 'tier20kPercent'
  | 'allowDiscountStacking'
> = {
  serviceChargeEnabled: false,
  serviceChargePercent: 5,
  deliveryChargeAmount: 150,
  welcomeDiscountEnabled: true,
  welcomeDiscountPercent: 4,
  tier10kEnabled: true,
  tier10kMin: 10000,
  tier10kPercent: 10,
  tier20kEnabled: true,
  tier20kMin: 20000,
  tier20kPercent: 20,
  allowDiscountStacking: false,
};

export interface DiscountCandidate {
  id: 'welcome' | 'tier10k' | 'tier20k';
  label: string;
  percent: number;
  amount: number;
}

export interface OrderTotalsResult {
  subtotal: number;
  itemDiscountTotal: number;
  autoDiscountAmount: number;
  autoDiscountPercent: number;
  autoDiscountLabel: string;
  appliedWelcomeDiscount: boolean;
  eligibleDiscounts: DiscountCandidate[];
  orderDiscountTotal: number;
  totalDiscount: number;
  serviceChargeAmount: number;
  deliveryChargeAmount: number;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
  costTotal: number;
}

export function roundMoney(val: number): number {
  return Number((Number.isFinite(val) ? val : 0).toFixed(2));
}

export function calculateOrderTotals({
  items,
  orderType,
  orderDiscountManual = 0,
  customerEligibleForWelcome = false,
  settings,
}: {
  items: OrderItem[];
  orderType: OrderType;
  orderDiscountManual?: number;
  customerEligibleForWelcome?: boolean;
  settings: RestaurantSettings;
}): OrderTotalsResult {
  const subtotal = roundMoney(items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0));
  const itemDiscountTotal = roundMoney(items.reduce((sum, i) => sum + (i.itemDiscount || 0), 0));
  const costTotal = roundMoney(items.reduce((sum, i) => sum + (i.costPrice || 0) * i.quantity, 0));

  const netBeforeOrderDiscount = Math.max(0, roundMoney(subtotal - itemDiscountTotal));

  const cfg = { ...DEFAULT_DISCOUNT_SETTINGS, ...settings };
  const candidates: DiscountCandidate[] = [];

  if (customerEligibleForWelcome && cfg.welcomeDiscountEnabled && (cfg.welcomeDiscountPercent ?? 0) > 0) {
    const pct = Math.min(50, Math.max(0, Number(cfg.welcomeDiscountPercent) || 0));
    candidates.push({
      id: 'welcome',
      label: `Welcome Discount (${pct}%)`,
      percent: pct,
      amount: roundMoney((netBeforeOrderDiscount * pct) / 100),
    });
  }

  const t10Min = Number(cfg.tier10kMin ?? 10000);
  const t10Pct = Math.min(50, Math.max(0, Number(cfg.tier10kPercent ?? 10)));
  if (cfg.tier10kEnabled && t10Pct > 0 && netBeforeOrderDiscount >= t10Min) {
    candidates.push({
      id: 'tier10k',
      label: `VIP Order Discount (${t10Pct}%)`,
      percent: t10Pct,
      amount: roundMoney((netBeforeOrderDiscount * t10Pct) / 100),
    });
  }

  const t20Min = Number(cfg.tier20kMin ?? 20000);
  const t20Pct = Math.min(50, Math.max(0, Number(cfg.tier20kPercent ?? 20)));
  if (cfg.tier20kEnabled && t20Pct > 0 && netBeforeOrderDiscount >= t20Min) {
    candidates.push({
      id: 'tier20k',
      label: `Grand Feast Discount (${t20Pct}%)`,
      percent: t20Pct,
      amount: roundMoney((netBeforeOrderDiscount * t20Pct) / 100),
    });
  }

  let autoDiscountAmount = 0;
  let autoDiscountPercent = 0;
  let autoDiscountLabel = '';
  let appliedWelcomeDiscount = false;

  if (candidates.length > 0 && netBeforeOrderDiscount > 0) {
    if (cfg.allowDiscountStacking) {
      // Combine welcome + highest tier discount only (never double-count both 10k and 20k tiers)
      const welcome = candidates.find((c) => c.id === 'welcome');
      const tiers = candidates.filter((c) => c.id !== 'welcome');
      const bestTier = tiers.sort((a, b) => b.percent - a.percent)[0];
      const chosen = [welcome, bestTier].filter(Boolean) as DiscountCandidate[];

      const combinedPct = Math.min(
        50,
        roundMoney(chosen.reduce((sum, c) => sum + c.percent, 0))
      );
      autoDiscountPercent = combinedPct;
      autoDiscountAmount = roundMoney((netBeforeOrderDiscount * combinedPct) / 100);
      autoDiscountLabel = chosen.map((c) => c.label).join(' + ');
      appliedWelcomeDiscount = Boolean(welcome);
    } else {
      // Pick the single highest eligible discount
      const best = [...candidates].sort((a, b) => b.amount - a.amount)[0];
      autoDiscountAmount = best.amount;
      autoDiscountPercent = best.percent;
      autoDiscountLabel = best.label;
      appliedWelcomeDiscount = best.id === 'welcome';
    }
  }

  const manualDiscount = Math.max(0, roundMoney(orderDiscountManual || 0));
  const rawOrderDiscount = roundMoney(autoDiscountAmount + manualDiscount);
  const orderDiscountTotal = Math.min(netBeforeOrderDiscount, rawOrderDiscount);
  const totalDiscount = roundMoney(itemDiscountTotal + orderDiscountTotal);

  const taxableBase = Math.max(0, roundMoney(netBeforeOrderDiscount - orderDiscountTotal));

  const serviceChargeAmount =
    orderType === 'dine_in' && cfg.serviceChargeEnabled && (cfg.serviceChargePercent ?? 0) > 0
      ? roundMoney((taxableBase * Number(cfg.serviceChargePercent)) / 100)
      : 0;

  const deliveryChargeAmount =
    orderType === 'delivery' && (cfg.deliveryChargeAmount ?? 0) > 0
      ? roundMoney(Number(cfg.deliveryChargeAmount))
      : 0;

  const taxRate = settings.taxEnabled ? Math.max(0, Number(settings.taxRate) || 0) : 0;
  const taxAmount = taxRate > 0 ? roundMoney(((taxableBase + serviceChargeAmount) * taxRate) / 100) : 0;

  const grandTotal = roundMoney(taxableBase + serviceChargeAmount + deliveryChargeAmount + taxAmount);

  return {
    subtotal,
    itemDiscountTotal,
    autoDiscountAmount,
    autoDiscountPercent,
    autoDiscountLabel,
    appliedWelcomeDiscount,
    eligibleDiscounts: candidates,
    orderDiscountTotal,
    totalDiscount,
    serviceChargeAmount,
    deliveryChargeAmount,
    taxRate,
    taxAmount,
    grandTotal,
    costTotal,
  };
}

export function getNextDiscountMilestone(
  netSubtotal: number,
  settings: RestaurantSettings
): { targetAmount: number; percent: number; remaining: number } | null {
  const cfg = { ...DEFAULT_DISCOUNT_SETTINGS, ...settings };
  const milestones: { targetAmount: number; percent: number }[] = [];

  if (cfg.tier10kEnabled && (cfg.tier10kPercent ?? 0) > 0) {
    milestones.push({
      targetAmount: Number(cfg.tier10kMin ?? 10000),
      percent: Number(cfg.tier10kPercent ?? 10),
    });
  }
  if (cfg.tier20kEnabled && (cfg.tier20kPercent ?? 0) > 0) {
    milestones.push({
      targetAmount: Number(cfg.tier20kMin ?? 20000),
      percent: Number(cfg.tier20kPercent ?? 20),
    });
  }

  milestones.sort((a, b) => a.targetAmount - b.targetAmount);
  const next = milestones.find((m) => netSubtotal < m.targetAmount);
  if (!next) return null;

  return {
    ...next,
    remaining: roundMoney(next.targetAmount - netSubtotal),
  };
}
