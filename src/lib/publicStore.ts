import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, generateSafeId, handleFirestoreError, OperationType, stripUndefined } from './firebase';
import { DEFAULT_DISCOUNT_SETTINGS } from './discounts';
import {
  Category,
  Order,
  OrderItem,
  OrderStatus,
  OrderTracking,
  OrderType,
  Product,
  RestaurantSettings,
} from '../types';

export const PUBLIC_DEFAULT_SETTINGS: RestaurantSettings = {
  id: 'default',
  name: 'MUDASSAR KITCHEN',
  address: 'Main Boulevard, Gulberg III, Lahore',
  phone: '+92 300 0000000',
  currency: 'PKR',
  timezone: 'Asia/Karachi',
  taxEnabled: true,
  taxRate: 16,
  invoicePrefix: 'MK',
  nextInvoiceSeq: 1001,
  receiptFooter: 'Thank you for dining with MUDASSAR KITCHEN. Visit us again soon.',
  thermalWidth: '80mm',
  defaultTheme: 'dark',
  ...DEFAULT_DISCOUNT_SETTINGS,
};

export function trackingKeyFromOrderNumber(orderNumber: string): string {
  const clean = orderNumber
    .trim()
    .replace(/^#/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');
  return clean.slice(0, 64) || 'unknown';
}

export async function fetchPublicStorefront(): Promise<{
  settings: RestaurantSettings;
  categories: Category[];
  products: Product[];
}> {
  let settings = PUBLIC_DEFAULT_SETTINGS;
  let categories: Category[] = [];
  let products: Product[] = [];

  try {
    const settingsSnap = await getDoc(doc(db, 'restaurantSettings', 'default'));
    if (settingsSnap.exists()) {
      settings = {
        ...PUBLIC_DEFAULT_SETTINGS,
        ...(settingsSnap.data() as RestaurantSettings),
        id: settingsSnap.id,
      };
    }
  } catch (err) {
    console.warn('Public settings fallback active:', err);
  }

  try {
    const catSnap = await getDocs(
      query(collection(db, 'categories'), where('active', 'in', [true, false]), limit(60))
    );
    categories = catSnap.docs
      .map((d) => ({ ...(d.data() as Omit<Category, 'id'>), id: d.id }))
      .filter((c) => c.active !== false)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'categories');
  }

  try {
    const prodSnap = await getDocs(
      query(collection(db, 'products'), where('available', 'in', [true, false]), limit(250))
    );
    products = prodSnap.docs
      .map((d) => ({ ...(d.data() as Omit<Product, 'id'>), id: d.id }))
      .filter((p) => p.available !== false)
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'products');
  }

  return { settings, categories, products };
}

export interface PlaceOnlineOrderInput {
  orderType: OrderType;
  customerAuthUid?: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress?: string;
  notes?: string;
  items: OrderItem[];
  subtotal: number;
  itemDiscountTotal: number;
  orderDiscount: number;
  discountLabel?: string;
  discountPercent?: number;
  serviceChargeAmount: number;
  deliveryChargeAmount: number;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
  costTotal: number;
  appliedWelcomeDiscount?: boolean;
}

export async function placeOnlineOrder(input: PlaceOnlineOrderInput): Promise<{
  orderId: string;
  orderNumber: string;
  invoiceNumber: string;
  trackingKey: string;
}> {
  const orderId = generateSafeId('onl');
  const shortCode = `${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString(36).slice(-3).toUpperCase()}`;
  const orderNumber = `ONL-${shortCode}`;
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const invoiceNumber = `MK-ONL-${datePart}-${shortCode}`;
  const trackingKey = trackingKeyFromOrderNumber(orderNumber);

  const itemCount = input.items.reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);

  const orderDoc = stripUndefined({
    invoiceNumber: invoiceNumber.slice(0, 60),
    orderNumber: orderNumber.slice(0, 40),
    orderType: input.orderType,
    orderSource: 'online',
    status: 'new' as OrderStatus,
    paymentStatus: 'unpaid',
    customerAuthUid: input.customerAuthUid,
    customerName: input.customerName.trim().slice(0, 120),
    customerPhone: input.customerPhone.trim().slice(0, 40),
    deliveryAddress: input.deliveryAddress?.trim().slice(0, 300) || undefined,
    items: input.items.slice(0, 40),
    subtotal: Math.max(0, input.subtotal),
    itemDiscountTotal: Math.max(0, input.itemDiscountTotal),
    orderDiscount: Math.max(0, input.orderDiscount),
    discountLabel: input.discountLabel?.slice(0, 120) || undefined,
    discountPercent: input.discountPercent && input.discountPercent > 0 ? input.discountPercent : undefined,
    serviceChargeAmount: Math.max(0, input.serviceChargeAmount),
    deliveryChargeAmount: Math.max(0, input.deliveryChargeAmount),
    taxRate: Math.max(0, input.taxRate),
    taxAmount: Math.max(0, input.taxAmount),
    grandTotal: Math.max(0, input.grandTotal),
    costTotal: Math.max(0, input.costTotal),
    notes: input.notes?.trim().slice(0, 500) || undefined,
    cashierId: 'online_storefront',
    cashierName: 'Online Storefront',
    inventoryDeducted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const trackingDoc = {
    orderNumber: orderNumber.slice(0, 40),
    status: 'new' as OrderStatus,
    orderType: input.orderType,
    grandTotal: Math.max(0, input.grandTotal),
    itemCount: Math.max(0, itemCount),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), orderDoc);
    batch.set(doc(db, 'orderTracking', trackingKey), trackingDoc);
    await batch.commit();

    // Mark welcome discount as used ONLY after the order commits successfully
    if (input.appliedWelcomeDiscount && input.customerAuthUid) {
      await updateDoc(doc(db, 'customerAccounts', input.customerAuthUid), {
        welcomeDiscountUsed: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
  }

  return { orderId, orderNumber, invoiceNumber, trackingKey };
}

export async function syncOrderTracking(order: Pick<Order, 'orderNumber' | 'orderType' | 'grandTotal' | 'items'>, status: OrderStatus) {
  const trackingKey = trackingKeyFromOrderNumber(order.orderNumber);
  const itemCount = (order.items || []).reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
  try {
    await setDoc(doc(db, 'orderTracking', trackingKey), {
      orderNumber: order.orderNumber.slice(0, 40),
      status,
      orderType: order.orderType,
      grandTotal: Math.max(0, Number(order.grandTotal) || 0),
      itemCount: Math.max(0, itemCount),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Order tracking sync skipped:', err);
  }
}

export function subscribeOrderTracking(
  orderNumberOrKey: string,
  onData: (tracking: OrderTracking | null) => void,
  onError?: (err: Error) => void
): () => void {
  const key = trackingKeyFromOrderNumber(orderNumberOrKey);
  return onSnapshot(
    doc(db, 'orderTracking', key),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
      } else {
        onData(snap.data() as OrderTracking);
      }
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('Tracking read error:', err);
    }
  );
}
