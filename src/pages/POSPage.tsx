import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Clock,
  CreditCard,
  Flame,
  History,
  MapPin,
  Minus,
  PauseCircle,
  Plus,
  Printer,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { db, generateSafeId, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatCurrency, formatDateTime } from '../lib/format';
import { calculateOrderTotals } from '../lib/discounts';
import {
  Order,
  OrderItem,
  OrderType,
  PaymentEntry,
  PaymentMethod,
  Product,
  ProductAddOn,
  ProductVariant,
} from '../types';
import { ReceiptModal } from '../components/pos/ReceiptModal';
import {
  btnDangerClass,
  btnPrimaryClass,
  btnSecondaryClass,
  DishImage,
  Field,
  inputClass,
  Modal,
  StatusText,
} from '../components/ui/Primitives';

export function POSPage() {
  const { profile } = useAuth();
  const {
    settings,
    categories,
    products,
    tables,
    customers,
    orders,
    createOrUpdateOrder,
    updateOrderStatus,
  } = useData();
  const { notify, confirm } = useToast();

  const currency = settings.currency || 'PKR';

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('dine_in');
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [deliveryAddress, setDeliveryAddress] = useState<string>('');
  const [isPriority, setIsPriority] = useState<boolean>(false);
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [orderDiscount, setOrderDiscount] = useState<number>(0);
  const [orderNote, setOrderNote] = useState('');
  const [editingOrderId, setEditingOrderId] = useState<string | undefined>(undefined);

  // Modals / Drawers
  const [customizingProduct, setCustomizingProduct] = useState<Product | null>(null);
  const [chosenVariant, setChosenVariant] = useState<ProductVariant | null>(null);
  const [chosenAddOns, setChosenAddOns] = useState<ProductAddOn[]>([]);
  const [itemNote, setItemNote] = useState('');
  const [itemDiscount, setItemDiscount] = useState(0);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [payments, setPayments] = useState<PaymentEntry[]>([]);
  const [cashTendered, setCashTendered] = useState<string>('');
  const [processing, setProcessing] = useState(false);

  const [heldDrawerOpen, setHeldDrawerOpen] = useState(false);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active),
    [categories]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.available) return false;
      if (selectedCategory === 'signature') {
        if (!p.popular && !p.recommended) return false;
      } else if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) {
        return false;
      }
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !(p.sku || '').toLowerCase().includes(q) &&
        !p.categoryName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [products, selectedCategory, search]);

  const totals = useMemo(() => {
    const normalizedItems: OrderItem[] = cart.map((item) => ({
      ...item,
      unitPrice:
        item.unitPrice +
        (item.variantDelta || 0) +
        (item.addOns || []).reduce((a, b) => a + b.price, 0),
    }));
    const res = calculateOrderTotals({
      items: normalizedItems,
      orderType,
      orderDiscountManual: orderDiscount,
      customerEligibleForWelcome: false,
      settings,
    });
    return {
      subtotal: res.subtotal,
      itemDiscountTotal: res.itemDiscountTotal,
      autoDiscountAmount: res.autoDiscountAmount,
      autoDiscountLabel: res.autoDiscountLabel,
      autoDiscountPercent: res.autoDiscountPercent,
      orderDiscount: res.orderDiscountTotal,
      serviceChargeAmount: res.serviceChargeAmount,
      deliveryChargeAmount: res.deliveryChargeAmount,
      taxRate: res.taxRate,
      taxAmount: res.taxAmount,
      grandTotal: res.grandTotal,
      costTotal: res.costTotal,
    };
  }, [cart, orderType, orderDiscount, settings]);

  const heldOrders = useMemo(
    () => orders.filter((o) => o.status === 'held'),
    [orders]
  );

  const recentOrders = useMemo(() => orders.slice(0, 35), [orders]);

  const handleProductClick = (product: Product) => {
    const hasCustom =
      (product.variants && product.variants.length > 0) ||
      (product.addOns && product.addOns.length > 0);
    if (!hasCustom) {
      addCartLine(product, null, [], '', 0);
      return;
    }
    setCustomizingProduct(product);
    setChosenVariant(product.variants?.[0] ?? null);
    setChosenAddOns([]);
    setItemNote('');
    setItemDiscount(0);
  };

  const addCartLine = (
    product: Product,
    variant: ProductVariant | null,
    addOns: ProductAddOn[],
    note: string,
    discount: number
  ) => {
    const addOnSum = addOns.reduce((s, a) => s + a.price, 0);
    const unitEffective = product.price + (variant?.priceDelta ?? 0) + addOnSum;

    const mergeKey = `${product.id}_${variant?.name || ''}_${addOns.map((a) => a.name).sort().join(',')}_${note}_${discount}`;
    setCart((prev) => {
      const idx = prev.findIndex(
        (l) =>
          `${l.productId}_${l.variantName || ''}_${(l.addOns || []).map((a) => a.name).sort().join(',')}_${l.note || ''}_${l.itemDiscount}` ===
          mergeKey
      );
      if (idx >= 0 && !note && discount === 0) {
        const next = [...prev];
        const qty = next[idx].quantity + 1;
        next[idx] = {
          ...next[idx],
          quantity: qty,
          lineTotal: Math.max(0, unitEffective * qty - next[idx].itemDiscount),
        };
        return next;
      }
      return [
        ...prev,
        {
          lineId: generateSafeId('line'),
          productId: product.id,
          name: product.name,
          categoryName: product.categoryName,
          unitPrice: product.price,
          costPrice: product.costPrice,
          quantity: 1,
          ...(variant?.name ? { variantName: variant.name } : {}),
          variantDelta: variant?.priceDelta ?? 0,
          addOns: addOns.map((a) => ({ name: a.name, price: a.price })),
          itemDiscount: Math.max(0, discount),
          ...(note.trim() ? { note: note.trim() } : {}),
          lineTotal: Math.max(0, unitEffective - Math.max(0, discount)),
        },
      ];
    });
  };

  const updateLineQty = (lineId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.lineId !== lineId) return line;
          const nextQty = line.quantity + delta;
          if (nextQty <= 0) return null;
          const unitEff =
            line.unitPrice +
            (line.variantDelta || 0) +
            (line.addOns || []).reduce((a, b) => a + b.price, 0);
          return {
            ...line,
            quantity: nextQty,
            lineTotal: Math.max(0, unitEff * nextQty - line.itemDiscount),
          };
        })
        .filter(Boolean) as OrderItem[]
    );
  };

  const removeLine = (lineId: string) => {
    setCart((prev) => prev.filter((l) => l.lineId !== lineId));
  };

  const resetCart = () => {
    setCart([]);
    setOrderDiscount(0);
    setOrderNote('');
    setEditingOrderId(undefined);
    setSelectedTableId('');
    setSelectedCustomerId('');
    setDeliveryAddress('');
    setIsPriority(false);
  };

  const buildOrderBase = (status: Order['status'], paymentStatus: Order['paymentStatus']) => {
    if (!profile) throw new Error('Not signed in');
    const tbl = tables.find((t) => t.id === selectedTableId);
    const cust = customers.find((c) => c.id === selectedCustomerId);
    return {
      orderType,
      orderSource: 'pos' as const,
      status,
      paymentStatus,
      tableId: orderType === 'dine_in' ? tbl?.id : undefined,
      tableName: orderType === 'dine_in' ? tbl?.name : undefined,
      customerId: cust?.id,
      customerName: cust?.name,
      customerPhone: cust?.phone,
      deliveryAddress: orderType === 'delivery' ? deliveryAddress.trim() || undefined : undefined,
      isPriority: isPriority || undefined,
      items: cart,
      subtotal: totals.subtotal,
      itemDiscountTotal: totals.itemDiscountTotal,
      orderDiscount: totals.orderDiscount,
      discountLabel: totals.autoDiscountLabel || undefined,
      discountPercent: totals.autoDiscountPercent || undefined,
      serviceChargeAmount: totals.serviceChargeAmount,
      deliveryChargeAmount: totals.deliveryChargeAmount,
      taxRate: totals.taxRate,
      taxAmount: totals.taxAmount,
      grandTotal: totals.grandTotal,
      costTotal: totals.costTotal,
      notes: orderNote.trim() || undefined,
      cashierId: profile.uid,
      cashierName: profile.fullName,
    };
  };

  const handleHoldOrder = async () => {
    if (cart.length === 0) return;
    setProcessing(true);
    try {
      const saved = await createOrUpdateOrder(buildOrderBase('held', 'unpaid'), editingOrderId, false);
      notify(`Order ${saved.orderNumber} placed on hold`, 'info');
      resetCart();
    } catch (err) {
      notify('Could not hold order', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setProcessing(false);
    }
  };

  const handleSendToKitchen = async () => {
    if (cart.length === 0) return;
    if (orderType === 'dine_in' && !selectedTableId) {
      notify('Select a table for dine-in order', 'error');
      return;
    }
    if (orderType === 'delivery' && !deliveryAddress.trim()) {
      notify('Enter a delivery address for this order', 'error');
      return;
    }
    setProcessing(true);
    try {
      const saved = await createOrUpdateOrder(buildOrderBase('new', 'unpaid'), editingOrderId, false);
      notify(`Sent ${saved.orderNumber} to Kitchen Display`, 'success');
      resetCart();
    } catch (err) {
      notify('Failed to send order', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setProcessing(false);
    }
  };

  const openPaymentModal = () => {
    if (cart.length === 0) {
      notify('Add at least one item to bill', 'error');
      return;
    }
    setPayments([{ method: 'cash', amount: totals.grandTotal }]);
    setCashTendered(String(totals.grandTotal));
    setPaymentModalOpen(true);
  };

  const addSplitRow = () => {
    const used = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const remaining = Math.max(0, totals.grandTotal - used);
    setPayments((prev) => [...prev, { method: 'card', amount: remaining }]);
  };

  const paymentPaidTotal = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const cashEntryTotal = payments
    .filter((p) => p.method === 'cash')
    .reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const cashReceivedNum = Number(cashTendered) || 0;
  const changeDue = cashEntryTotal > 0 ? Math.max(0, cashReceivedNum - cashEntryTotal) : 0;

  const handleCompletePayment = async () => {
    if (paymentPaidTotal < totals.grandTotal) {
      notify('Payment total is less than Grand Total', 'error');
      return;
    }
    setProcessing(true);
    try {
      const saved = await createOrUpdateOrder(
        {
          ...buildOrderBase('completed', 'paid'),
          payments: payments.filter((p) => p.amount > 0),
          cashReceived: cashEntryTotal > 0 ? Math.max(cashReceivedNum, cashEntryTotal) : 0,
          changeDue,
        },
        editingOrderId,
        true
      );
      setPaymentModalOpen(false);
      setReceiptOrder(saved);
      notify(`Bill settled · ${saved.invoiceNumber}`, 'success');
      resetCart();
    } catch (err) {
      notify('Payment failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setProcessing(false);
    }
  };

  const resumeOrder = (order: Order) => {
    setCart(order.items || []);
    setOrderType(order.orderType);
    setSelectedTableId(order.tableId || '');
    setSelectedCustomerId(order.customerId || '');
    setDeliveryAddress(order.deliveryAddress || '');
    setIsPriority(Boolean(order.isPriority));
    setOrderDiscount(order.orderDiscount || 0);
    setOrderNote(order.notes || '');
    setEditingOrderId(order.id);
    setHeldDrawerOpen(false);
    setHistoryDrawerOpen(false);
    notify(`Resumed ${order.orderNumber}`, 'info');
  };

  const handleCancelOrder = async (order: Order) => {
    const canCancel =
      profile?.role === 'owner' ||
      profile?.role === 'manager' ||
      order.status === 'held';
    if (!canCancel) {
      notify('Manager or Owner permission required to cancel submitted orders', 'error');
      return;
    }
    const ok = await confirm({
      title: `Cancel ${order.orderNumber}?`,
      message: 'This will mark the order cancelled and release any assigned table.',
      confirmLabel: 'Cancel Order',
      danger: true,
    });
    if (!ok) return;
    await updateOrderStatus(order.id, 'cancelled', `Cancelled by ${profile?.fullName}`);
    notify(`${order.orderNumber} cancelled`, 'info');
  };

  const handleQuickCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim() || !custPhone.trim()) return;
    const id = generateSafeId('cust');
    try {
      await setDoc(doc(db, 'customers', id), {
        name: custName.trim().slice(0, 120),
        phone: custPhone.trim().slice(0, 40),
        totalOrders: 0,
        totalSpent: 0,
        loyaltyPoints: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSelectedCustomerId(id);
      setCustName('');
      setCustPhone('');
      setQuickCustOpen(false);
      notify('Customer added and attached', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `customers/${id}`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[calc(100vh-6rem)]">
      {/* Left: Compact High-Density Menu Grid */}
      <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-3 min-w-0">
        {/* Search & Quick Drawers */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dishes, category, or SKU…"
              className={`${inputClass} pl-10 py-2 rounded-xl`}
            />
          </div>
          <button
            type="button"
            onClick={() => setHeldDrawerOpen(true)}
            className={btnSecondaryClass}
          >
            <PauseCircle className="h-4 w-4" />
            Held ({heldOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setHistoryDrawerOpen(true)}
            className={btnSecondaryClass}
          >
            <History className="h-4 w-4" />
            History
          </button>
        </div>

        {/* Category Filter Tabs (14 categories + All + Signature) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              selectedCategory === 'all'
                ? 'gold-btn'
                : 'glass-surface text-neutral-600 dark:text-neutral-300 hover:border-[#D4AF37]/45'
            }`}
          >
            All ({products.filter((p) => p.available).length})
          </button>
          <button
            type="button"
            onClick={() => setSelectedCategory('signature')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1 transition-all cursor-pointer ${
              selectedCategory === 'signature'
                ? 'gold-btn'
                : 'glass-surface text-[#9F7A13] dark:text-[#F0D67D] hover:border-[#D4AF37]/50'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            Signature
          </button>
          {activeCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                selectedCategory === cat.id
                  ? 'gold-btn'
                  : 'glass-surface text-neutral-600 dark:text-neutral-300 hover:border-[#D4AF37]/45'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Compact Luxury Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="flex-1 rounded-2xl glass-surface border-dashed flex flex-col items-center justify-center p-10 text-center">
            <ShoppingBag className="h-8 w-8 text-neutral-400 mb-3" />
            <p className="font-display text-sm font-bold">No available products found</p>
            <p className="text-xs text-neutral-500 mt-1">
              Load the 14-category catalog from Dashboard or adjust your filter.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5 content-start overflow-y-auto pr-0.5 pb-4">
            {filteredProducts.map((prod) => (
              <motion.button
                key={prod.id}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => handleProductClick(prod)}
                className="group text-left rounded-2xl overflow-hidden glass-surface glass-card-interactive flex flex-col cursor-pointer"
              >
                <div className="relative h-20 w-full overflow-hidden bg-[#121319] shrink-0">
                  <DishImage
                    src={prod.imageUrl}
                    alt={prod.name}
                    className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                  />
                  {(prod.popular || prod.recommended) && (
                    <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-black/65 border border-[#D4AF37]/60 flex items-center justify-center text-[#F0D67D]">
                      <Sparkles className="h-2.5 w-2.5" />
                    </span>
                  )}
                </div>
                <div className="p-2.5 flex-1 flex flex-col justify-between gap-1">
                  <div>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                      {prod.categoryName}
                    </p>
                    <p className="text-xs font-bold text-[#0E0F14] dark:text-white leading-snug line-clamp-2 mt-0.5">
                      {prod.name}
                    </p>
                  </div>
                  <p className="num-font text-xs font-extrabold text-[#9F7A13] dark:text-[#F0D67D]">
                    {formatCurrency(prod.price, currency)}
                  </p>
                </div>
              </motion.button>
            ))}
          </div>
        )}
      </div>

      {/* Right: Floating Glass Ticket & Checkout */}
      <div className="lg:col-span-5 xl:col-span-4 rounded-3xl glass-surface flex flex-col overflow-hidden lg:sticky lg:top-[5.25rem] lg:h-[calc(100vh-6.25rem)]">
        {/* Order Type & Metadata */}
        <div className="p-4 border-b border-black/[0.07] dark:border-white/[0.08] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold">
              {editingOrderId ? 'Editing Ticket' : 'Current Ticket'}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPriority((p) => !p)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-all ${
                  isPriority
                    ? 'bg-[#E63946] text-white shadow-[0_0_16px_-2px_rgba(230,57,70,0.65)]'
                    : 'border border-black/10 dark:border-white/12 text-neutral-500 hover:text-[#E63946]'
                }`}
                title="Mark kitchen ticket as priority"
              >
                <Flame className="h-3 w-3" />
                Priority
              </button>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={resetCart}
                  className="text-xs font-semibold text-[#E63946] hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/[0.05] dark:bg-white/[0.05]">
            {([
              { id: 'dine_in', label: 'Dine-in' },
              { id: 'takeaway', label: 'Takeaway' },
              { id: 'delivery', label: 'Delivery' },
            ] as { id: OrderType; label: string }[]).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setOrderType(t.id)}
                className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  orderType === t.id
                    ? 'bg-white dark:bg-[#1E202B] text-[#0E0F14] dark:text-[#F0D67D] shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {orderType === 'dine_in' && (
              <select
                value={selectedTableId}
                onChange={(e) => setSelectedTableId(e.target.value)}
                className={`${inputClass} py-2 text-xs`}
                aria-label="Select table"
              >
                <option value="">Select Table…</option>
                {tables.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.status})
                  </option>
                ))}
              </select>
            )}
            <div className={`flex items-center gap-1.5 ${orderType !== 'dine_in' ? 'sm:col-span-2' : ''}`}>
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className={`${inputClass} py-2 text-xs flex-1`}
                aria-label="Select customer"
              >
                <option value="">Walk-in Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.phone}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setQuickCustOpen(true)}
                className="p-2 rounded-xl border border-black/10 dark:border-white/12 hover:border-[#D4AF37] text-neutral-600 dark:text-neutral-300 cursor-pointer shrink-0"
                title="Quick add customer"
                aria-label="Quick add customer"
              >
                <UserPlus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {orderType === 'delivery' && (
            <div className="relative">
              <MapPin className="h-3.5 w-3.5 text-[#D4AF37] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Delivery address / street / landmark…"
                className={`${inputClass} pl-8 py-2 text-xs`}
              />
            </div>
          )}
        </div>

        {/* Animated Cart Items */}
        <div className="flex-1 overflow-y-auto px-4 py-2 divide-y divide-black/[0.06] dark:divide-white/[0.06]">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-10 text-neutral-500">
              <ShoppingBag className="h-7 w-7 opacity-35 mb-2" />
              <p className="text-xs">Tap dishes to build a ticket.</p>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {cart.map((line) => (
                <motion.div
                  key={line.lineId}
                  layout
                  initial={{ opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.18 }}
                  className="py-2.5 flex flex-col gap-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold leading-tight truncate">{line.name}</p>
                      {(line.variantName || (line.addOns && line.addOns.length > 0)) && (
                        <p className="text-[10px] text-neutral-500 mt-0.5">
                          {[line.variantName, ...(line.addOns || []).map((a) => `+ ${a.name}`)]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                      {line.note && (
                        <p className="text-[10px] italic text-amber-600 dark:text-amber-400 mt-0.5">
                          {line.note}
                        </p>
                      )}
                    </div>
                    <span className="num-font text-xs font-bold shrink-0">
                      {formatCurrency(line.lineTotal, currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1 rounded-lg border border-black/10 dark:border-white/10 p-0.5">
                      <button
                        type="button"
                        onClick={() => updateLineQty(line.lineId, -1)}
                        className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center num-font text-xs font-bold">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateLineQty(line.lineId, 1)}
                        className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      {line.itemDiscount > 0 && (
                        <span className="text-[10px] num-font text-[#E63946] font-semibold">
                          -{formatCurrency(line.itemDiscount, currency)}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeLine(line.lineId)}
                        className="p-1 text-neutral-400 hover:text-[#E63946] transition-colors cursor-pointer"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>

        {/* Totals & Checkout Controls */}
        <div className="p-4 border-t border-black/[0.07] dark:border-white/[0.08] bg-black/[0.025] dark:bg-black/25 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0"
              value={orderDiscount || ''}
              onChange={(e) => setOrderDiscount(Math.max(0, Number(e.target.value) || 0))}
              placeholder={`Disc (${currency})`}
              className={`${inputClass} py-1.5 text-xs num-font`}
            />
            <input
              type="text"
              value={orderNote}
              onChange={(e) => setOrderNote(e.target.value)}
              placeholder="Kitchen note…"
              className={`${inputClass} py-1.5 text-xs`}
            />
          </div>

          <div className="space-y-1 text-xs num-font">
            <div className="flex justify-between text-neutral-500">
              <span>Subtotal</span>
              <span>{formatCurrency(totals.subtotal, currency)}</span>
            </div>
            {(totals.itemDiscountTotal + totals.orderDiscount) > 0 && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                <span className="truncate pr-2">{totals.autoDiscountLabel || 'Discount'}</span>
                <span>-{formatCurrency(totals.itemDiscountTotal + totals.orderDiscount, currency)}</span>
              </div>
            )}
            {totals.serviceChargeAmount > 0 && (
              <div className="flex justify-between text-neutral-500">
                <span>Service Charge</span>
                <span>{formatCurrency(totals.serviceChargeAmount, currency)}</span>
              </div>
            )}
            {totals.deliveryChargeAmount > 0 && (
              <div className="flex justify-between text-neutral-500">
                <span>Delivery Fee</span>
                <span>{formatCurrency(totals.deliveryChargeAmount, currency)}</span>
              </div>
            )}
            {settings.taxEnabled && (
              <div className="flex justify-between text-neutral-500">
                <span>Tax ({totals.taxRate}%)</span>
                <span>{formatCurrency(totals.taxAmount, currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold pt-2 border-t border-black/[0.08] dark:border-white/[0.08] text-[#0E0F14] dark:text-white">
              <span>Total</span>
              <span className="text-[#9F7A13] dark:text-[#F0D67D]">
                {formatCurrency(totals.grandTotal, currency)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={cart.length === 0 || processing}
              onClick={() => void handleHoldOrder()}
              className={btnSecondaryClass}
            >
              <PauseCircle className="h-4 w-4" />
              Hold
            </button>
            <button
              type="button"
              disabled={cart.length === 0 || processing}
              onClick={() => void handleSendToKitchen()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1d4fd8] text-white px-4 py-2 text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Send KOT
            </button>
          </div>
          <button
            type="button"
            disabled={cart.length === 0 || processing}
            onClick={openPaymentModal}
            className={`${btnPrimaryClass} w-full py-2.5`}
          >
            <CreditCard className="h-4 w-4" />
            Pay &amp; Generate Bill
          </button>
        </div>
      </div>

      {/* Customize Variant / Add-on Modal */}
      <Modal
        open={!!customizingProduct}
        onClose={() => setCustomizingProduct(null)}
        title={customizingProduct?.name || ''}
        subtitle={customizingProduct?.description}
      >
        {customizingProduct && (
          <div className="space-y-5">
            {customizingProduct.variants && customizingProduct.variants.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-neutral-500 mb-2">Choose Variant</p>
                <div className="grid grid-cols-2 gap-2">
                  {customizingProduct.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setChosenVariant(v)}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        chosenVariant?.id === v.id
                          ? 'border-[#D4AF37] bg-[#D4AF37]/12'
                          : 'border-black/10 dark:border-white/10 hover:border-[#D4AF37]/40'
                      }`}
                    >
                      <p className="text-sm font-semibold">{v.name}</p>
                      <p className="text-xs num-font text-neutral-500 mt-0.5">
                        {formatCurrency(customizingProduct.price + v.priceDelta, currency)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {customizingProduct.addOns && customizingProduct.addOns.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-neutral-500 mb-2">Extra Add-ons</p>
                <div className="space-y-2">
                  {customizingProduct.addOns.map((a) => {
                    const checked = chosenAddOns.some((c) => c.id === a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() =>
                          setChosenAddOns((prev) =>
                            checked ? prev.filter((i) => i.id !== a.id) : [...prev, a]
                          )
                        }
                        className={`w-full p-3 rounded-xl border flex items-center justify-between text-sm transition-colors cursor-pointer ${
                          checked
                            ? 'border-[#D4AF37] bg-[#D4AF37]/12'
                            : 'border-black/10 dark:border-white/10'
                        }`}
                      >
                        <span>{a.name}</span>
                        <span className="num-font text-xs">
                          +{formatCurrency(a.price, currency)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={`Item Discount (${currency})`}>
                <input
                  type="number"
                  min="0"
                  value={itemDiscount || ''}
                  onChange={(e) => setItemDiscount(Math.max(0, Number(e.target.value) || 0))}
                  className={`${inputClass} num-font`}
                  placeholder="0"
                />
              </Field>
              <Field label="Special Note">
                <input
                  type="text"
                  value={itemNote}
                  onChange={(e) => setItemNote(e.target.value)}
                  className={inputClass}
                  placeholder="Less spicy, no onions…"
                />
              </Field>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCustomizingProduct(null)}
                className={btnSecondaryClass}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  addCartLine(customizingProduct, chosenVariant, chosenAddOns, itemNote, itemDiscount);
                  setCustomizingProduct(null);
                }}
                className={btnPrimaryClass}
              >
                Add to Ticket
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Split Payment Modal */}
      <Modal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title="Process Payment"
        subtitle={`Grand Total: ${formatCurrency(totals.grandTotal, currency)}`}
      >
        <div className="space-y-4">
          <div className="space-y-2.5">
            {payments.map((p, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <select
                  value={p.method}
                  onChange={(e) => {
                    const next = [...payments];
                    next[idx] = { ...next[idx], method: e.target.value as PaymentMethod };
                    setPayments(next);
                  }}
                  className={`${inputClass} w-40`}
                >
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
                <input
                  type="number"
                  min="0"
                  value={p.amount || ''}
                  onChange={(e) => {
                    const next = [...payments];
                    next[idx] = { ...next[idx], amount: Math.max(0, Number(e.target.value) || 0) };
                    setPayments(next);
                  }}
                  className={`${inputClass} flex-1 num-font`}
                  placeholder="Amount"
                />
                {payments.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setPayments((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-2 text-neutral-400 hover:text-[#E63946] cursor-pointer"
                    aria-label="Remove payment method"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
            {payments.length < 5 && (
              <button
                type="button"
                onClick={addSplitRow}
                className="text-xs font-bold text-[#9F7A13] dark:text-[#F0D67D] hover:underline cursor-pointer"
              >
                + Split Payment Method
              </button>
            )}
          </div>

          {cashEntryTotal > 0 && (
            <Field label={`Cash Received from Customer (${currency})`}>
              <input
                type="number"
                min="0"
                value={cashTendered}
                onChange={(e) => setCashTendered(e.target.value)}
                className={`${inputClass} num-font text-base`}
              />
            </Field>
          )}

          <div className="rounded-xl bg-black/[0.04] dark:bg-white/[0.05] p-4 space-y-1.5 num-font text-xs">
            <div className="flex justify-between">
              <span className="text-neutral-500">Order Total</span>
              <span className="font-bold">{formatCurrency(totals.grandTotal, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Allocated</span>
              <span className={paymentPaidTotal >= totals.grandTotal ? 'text-emerald-500 font-bold' : 'text-[#E63946] font-bold'}>
                {formatCurrency(paymentPaidTotal, currency)}
              </span>
            </div>
            {cashEntryTotal > 0 && (
              <div className="flex justify-between pt-1.5 border-t border-black/10 dark:border-white/10 text-sm font-extrabold">
                <span>Change Due</span>
                <span className="text-[#9F7A13] dark:text-[#F0D67D]">
                  {formatCurrency(changeDue, currency)}
                </span>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setPaymentModalOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button
              type="button"
              disabled={processing || paymentPaidTotal < totals.grandTotal}
              onClick={() => void handleCompletePayment()}
              className={btnPrimaryClass}
            >
              {processing ? 'Finalizing…' : 'Complete & Print Receipt'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Quick Add Customer Modal */}
      <Modal
        open={quickCustOpen}
        onClose={() => setQuickCustOpen(false)}
        title="Quick Add Customer"
      >
        <form onSubmit={(e) => void handleQuickCustomer(e)} className="space-y-4">
          <Field label="Full Name" required>
            <input
              type="text"
              required
              value={custName}
              onChange={(e) => setCustName(e.target.value)}
              className={inputClass}
              placeholder="Customer name"
            />
          </Field>
          <Field label="Phone Number" required>
            <input
              type="tel"
              required
              value={custPhone}
              onChange={(e) => setCustPhone(e.target.value)}
              className={`${inputClass} num-font`}
              placeholder="+92 300 0000000"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setQuickCustOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryClass}>
              <Users className="h-4 w-4" />
              Save Customer
            </button>
          </div>
        </form>
      </Modal>

      {/* Held Orders Modal */}
      <Modal
        open={heldDrawerOpen}
        onClose={() => setHeldDrawerOpen(false)}
        title="Held Orders"
        subtitle="Resume a saved draft ticket to continue billing."
      >
        {heldOrders.length === 0 ? (
          <p className="text-sm text-neutral-500 py-8 text-center">No held orders right now.</p>
        ) : (
          <div className="space-y-3">
            {heldOrders.map((o) => (
              <div
                key={o.id}
                className="p-4 rounded-2xl border border-black/[0.08] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="num-font text-sm font-bold">{o.orderNumber} · {o.tableName || o.orderType}</p>
                  <p className="text-xs text-neutral-500 mt-0.5 flex items-center gap-1.5">
                    <Clock className="h-3 w-3" />
                    {formatDateTime(o.createdAt, settings.timezone)} · {o.items.length} items · {formatCurrency(o.grandTotal, currency)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => resumeOrder(o)} className={btnPrimaryClass}>
                    Resume
                  </button>
                  <button type="button" onClick={() => void handleCancelOrder(o)} className={btnDangerClass}>
                    Cancel
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Recent Order History Modal */}
      <Modal
        open={historyDrawerOpen}
        onClose={() => setHistoryDrawerOpen(false)}
        title="Recent Order History"
        maxWidth="max-w-3xl"
      >
        {recentOrders.length === 0 ? (
          <p className="text-sm text-neutral-500 py-8 text-center">No orders recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-black/[0.08] dark:border-white/[0.08] text-neutral-500 text-left">
                  <th className="py-2.5 pr-3">Invoice</th>
                  <th className="py-2.5 px-2">Type</th>
                  <th className="py-2.5 px-2">Status</th>
                  <th className="py-2.5 px-2 text-right">Total</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
                {recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 pr-3 num-font font-bold">
                      <div>{o.invoiceNumber}</div>
                      <div className="text-[10px] font-normal text-neutral-500">{formatDateTime(o.createdAt, settings.timezone)}</div>
                    </td>
                    <td className="py-3 px-2 capitalize">{o.orderType.replace('_', '-')}</td>
                    <td className="py-3 px-2">
                      <StatusText
                        label={o.status}
                        tone={
                          o.status === 'completed' || o.status === 'ready' || o.status === 'delivered'
                            ? 'green'
                            : o.status === 'cancelled'
                              ? 'red'
                              : o.status === 'preparing'
                                ? 'amber'
                                : 'blue'
                        }
                      />
                    </td>
                    <td className="py-3 px-2 text-right num-font font-bold">
                      {formatCurrency(o.grandTotal, currency)}
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {o.status !== 'completed' && o.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => resumeOrder(o)}
                            className="px-2.5 py-1 rounded-lg border border-black/10 dark:border-white/15 hover:border-[#D4AF37] cursor-pointer"
                          >
                            Edit
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setHistoryDrawerOpen(false);
                            setReceiptOrder(o);
                          }}
                          className="p-1.5 rounded-lg border border-black/10 dark:border-white/15 hover:border-[#D4AF37] cursor-pointer"
                          title="Print receipt"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                        {o.status !== 'cancelled' && o.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => void handleCancelOrder(o)}
                            className="px-2 py-1 rounded-lg text-[#E63946] hover:bg-[#E63946]/10 cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      <ReceiptModal
        order={receiptOrder}
        settings={settings}
        onClose={() => setReceiptOrder(null)}
      />
    </div>
  );
}
