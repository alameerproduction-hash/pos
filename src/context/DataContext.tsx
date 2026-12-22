import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, generateSafeId, handleFirestoreError, OperationType, stripUndefined } from '../lib/firebase';
import { logAudit } from '../lib/audit';
import { DEFAULT_DISCOUNT_SETTINGS } from '../lib/discounts';
import { syncOrderTracking } from '../lib/publicStore';
import { useAuth } from './AuthContext';
import {
  AuditLog,
  Category,
  Customer,
  CustomerAccount,
  DiningTable,
  Expense,
  Ingredient,
  InventoryLog,
  Order,
  OrderStatus,
  Product,
  RestaurantSettings,
  Shift,
  StaffInvite,
  Supplier,
  UserProfile,
} from '../types';

const DEFAULT_SETTINGS: RestaurantSettings = {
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

interface DataContextValue {
  settings: RestaurantSettings;
  categories: Category[];
  products: Product[];
  tables: DiningTable[];
  orders: Order[];
  ingredients: Ingredient[];
  inventoryLogs: InventoryLog[];
  suppliers: Supplier[];
  expenses: Expense[];
  customers: Customer[];
  customerAccounts: CustomerAccount[];
  shifts: Shift[];
  activeShift: Shift | null;
  staffUsers: UserProfile[];
  staffInvites: StaffInvite[];
  auditLogs: AuditLog[];
  loading: boolean;
  createOrUpdateOrder: (
    orderData: Omit<Order, 'id' | 'invoiceNumber' | 'orderNumber' | 'createdAt' | 'updatedAt'>,
    existingOrderId?: string,
    finalizeNow?: boolean
  ) => Promise<Order>;
  updateOrderStatus: (orderId: string, nextStatus: OrderStatus, reason?: string) => Promise<void>;
  updateOrderMeta: (orderId: string, patch: { riderName?: string; riderPhone?: string; isPriority?: boolean; notes?: string }) => Promise<void>;
  completeOrderPayment: (orderId: string, paymentPatch: Partial<Order>) => Promise<void>;
  refundOrder: (orderId: string, reason: string) => Promise<void>;
  saveSettings: (patch: Partial<RestaurantSettings>) => Promise<void>;
  openShift: (openingFloat: number, notes?: string) => Promise<void>;
  closeShift: (shiftId: string, closingCash: number, notes?: string) => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { profile, accessState } = useAuth();
  const [settings, setSettings] = useState<RestaurantSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [inventoryLogs, setInventoryLogs] = useState<InventoryLog[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerAccounts, setCustomerAccounts] = useState<CustomerAccount[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [staffUsers, setStaffUsers] = useState<UserProfile[]>([]);
  const [staffInvites, setStaffInvites] = useState<StaffInvite[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  const isAuthorized = accessState === 'authorized' && !!profile;
  const role = profile?.role;
  const uid = profile?.uid;
  const canCashier = role === 'owner' || role === 'manager' || role === 'cashier';
  const canManager = role === 'owner' || role === 'manager';
  const canOwner = role === 'owner';

  useEffect(() => {
    if (!isAuthorized || !uid || !role) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubs: (() => void)[] = [];

    // Restaurant Settings doc
    unsubs.push(
      onSnapshot(
        doc(db, 'restaurantSettings', 'default'),
        (snap) => {
          if (snap.exists()) {
            setSettings({ ...DEFAULT_SETTINGS, ...(snap.data() as RestaurantSettings), id: snap.id });
          } else {
            setSettings(DEFAULT_SETTINGS);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'restaurantSettings/default')
      )
    );

    // Categories
    unsubs.push(
      onSnapshot(
        query(collection(db, 'categories'), where('active', 'in', [true, false]), limit(60)),
        (snap) => {
          const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Category, 'id'>), id: d.id }));
          list.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
          setCategories(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'categories')
      )
    );

    // Products
    unsubs.push(
      onSnapshot(
        query(collection(db, 'products'), where('available', 'in', [true, false]), limit(400)),
        (snap) => {
          const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Product, 'id'>), id: d.id }));
          list.sort((a, b) => a.name.localeCompare(b.name));
          setProducts(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'products')
      )
    );

    // Tables
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'tables'),
          where('status', 'in', ['available', 'occupied', 'reserved']),
          limit(100)
        ),
        (snap) => {
          const list = snap.docs.map((d) => ({ ...(d.data() as Omit<DiningTable, 'id'>), id: d.id }));
          list.sort((a, b) => a.name.localeCompare(b.name));
          setTables(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'tables')
      )
    );

    // Orders (live POS & KDS sync)
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'orders'),
          where('status', 'in', [
            'held',
            'new',
            'confirmed',
            'preparing',
            'ready',
            'out_for_delivery',
            'delivered',
            'completed',
            'cancelled',
          ]),
          limit(250)
        ),
        (snap) => {
          const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Order, 'id'>), id: d.id }));
          list.sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? 0;
            const tb = b.createdAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
          setOrders(list);
          setLoading(false);
        },
        (err) => {
          setLoading(false);
          handleFirestoreError(err, OperationType.LIST, 'orders');
        }
      )
    );

    // Inventory ingredients (all staff can read for recipe visibility / stock check)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'inventory'), where('name', '>=', ''), limit(200)),
        (snap) => {
          const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Ingredient, 'id'>), id: d.id }));
          list.sort((a, b) => a.name.localeCompare(b.name));
          setIngredients(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'inventory')
      )
    );

    // Cashier+ collections
    if (canCashier) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'customers'), where('phone', '>=', ''), limit(250)),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Customer, 'id'>), id: d.id }));
            list.sort((a, b) => a.name.localeCompare(b.name));
            setCustomers(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'customers')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'shifts'), where('status', 'in', ['open', 'closed']), limit(50)),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Shift, 'id'>), id: d.id }));
            list.sort((a, b) => (b.openedAt?.toMillis?.() ?? 0) - (a.openedAt?.toMillis?.() ?? 0));
            setShifts(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'shifts')
        )
      );
    }

    // Manager+ collections
    if (canManager) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'suppliers'), where('name', '>=', ''), limit(100)),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Supplier, 'id'>), id: d.id }));
            list.sort((a, b) => a.name.localeCompare(b.name));
            setSuppliers(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'suppliers')
        )
      );

      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'expenses'),
            where('category', 'in', [
              'Rent',
              'Electricity',
              'Gas',
              'Salaries',
              'Purchases',
              'Maintenance',
              'Delivery',
              'Other',
            ]),
            limit(200)
          ),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Expense, 'id'>), id: d.id }));
            list.sort((a, b) => (b.expenseDate || '').localeCompare(a.expenseDate || ''));
            setExpenses(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'expenses')
        )
      );

      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'inventoryLogs'),
            where('type', 'in', ['stock_in', 'stock_out', 'adjustment', 'wastage', 'order_deduction']),
            limit(150)
          ),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Omit<InventoryLog, 'id'>), id: d.id }));
            list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
            setInventoryLogs(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'inventoryLogs')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(100)),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as UserProfile);
            list.sort((a, b) => a.fullName.localeCompare(b.fullName));
            setStaffUsers(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'customerAccounts'), where('uid', '>=', ''), limit(250)),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as CustomerAccount);
            setCustomerAccounts(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'customerAccounts')
        )
      );
    }

    // Owner-only collections
    if (canOwner) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'staffInvites'), limit(100)),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Omit<StaffInvite, 'id'>), id: d.id }));
            list.sort((a, b) => a.email.localeCompare(b.email));
            setStaffInvites(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'staffInvites')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'auditLogs'), where('actorId', '>=', ''), limit(150)),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Omit<AuditLog, 'id'>), id: d.id }));
            list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
            setAuditLogs(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [isAuthorized, uid, role, canCashier, canManager, canOwner]);

  const activeShift = useMemo(
    () => shifts.find((s) => s.status === 'open') ?? null,
    [shifts]
  );

  // Helper to deduct product recipes inside a batch after order finalization
  const deductInventoryForOrder = useCallback(
    async (orderId: string, order: Order) => {
      if (!profile || order.inventoryDeducted) return;
      const requirements = new Map<string, { name: string; qty: number }>();

      for (const item of order.items) {
        const product = products.find((p) => p.id === item.productId);
        if (!product?.recipe || product.recipe.length === 0) continue;
        for (const r of product.recipe) {
          const prev = requirements.get(r.ingredientId);
          const addQty = r.quantity * item.quantity;
          requirements.set(r.ingredientId, {
            name: r.ingredientName,
            qty: (prev?.qty ?? 0) + addQty,
          });
        }
      }

      if (requirements.size === 0) {
        await updateDoc(doc(db, 'orders', orderId), {
          inventoryDeducted: true,
          updatedAt: serverTimestamp(),
        });
        return;
      }

      try {
        await runTransaction(db, async (tx) => {
          const entries = Array.from(requirements.entries());
          const snaps = await Promise.all(
            entries.map(([ingId]) => tx.get(doc(db, 'inventory', ingId)))
          );

          snaps.forEach((snap, idx) => {
            if (!snap.exists()) return;
            const [ingId, info] = entries[idx];
            const data = snap.data() as Ingredient;
            const prevStock = Number(data.currentStock) || 0;
            const nextStock = Number((prevStock - info.qty).toFixed(3));
            tx.update(doc(db, 'inventory', ingId), {
              currentStock: nextStock,
              updatedAt: serverTimestamp(),
            });
            const logId = generateSafeId('invlog');
            tx.set(doc(db, 'inventoryLogs', logId), {
              ingredientId: ingId,
              ingredientName: info.name.slice(0, 120),
              type: 'order_deduction',
              quantityDelta: -Number(info.qty.toFixed(3)),
              previousStock: prevStock,
              newStock: nextStock,
              unitCost: data.unitCost ?? 0,
              reason: `Order ${order.orderNumber}`,
              orderId,
              performedById: profile.uid,
              performedByName: profile.fullName.slice(0, 120),
              createdAt: serverTimestamp(),
            });
          });

          tx.update(doc(db, 'orders', orderId), {
            inventoryDeducted: true,
            updatedAt: serverTimestamp(),
          });
        });
      } catch (error) {
        console.error('Recipe deduction skipped or failed:', error);
      }
    },
    [products, profile]
  );

  const createOrUpdateOrder = useCallback(
    async (
      orderData: Omit<Order, 'id' | 'invoiceNumber' | 'orderNumber' | 'createdAt' | 'updatedAt'>,
      existingOrderId?: string,
      finalizeNow = false
    ): Promise<Order> => {
      if (!profile) throw new Error('Not signed in');
      const orderId = existingOrderId || generateSafeId('ord');
      let invoiceNumber = '';
      let orderNumber = '';

      try {
        await runTransaction(db, async (tx) => {
          // ── All reads MUST happen before any writes ──────────────────────
          const settingsRef = doc(db, 'restaurantSettings', 'default');
          const settingsSnap = await tx.get(settingsRef);

          const existingOrderSnap = existingOrderId
            ? await tx.get(doc(db, 'orders', existingOrderId))
            : null;

          const custRef =
            finalizeNow && orderData.customerId
              ? doc(db, 'customers', orderData.customerId)
              : null;
          const custSnap = custRef ? await tx.get(custRef) : null;

          const shiftRef =
            finalizeNow && activeShift
              ? doc(db, 'shifts', activeShift.id)
              : null;
          const shiftSnap = shiftRef ? await tx.get(shiftRef) : null;

          // ── All writes happen after all reads ────────────────────────────
          if (!existingOrderId) {
            let prefix = DEFAULT_SETTINGS.invoicePrefix;
            let seq = DEFAULT_SETTINGS.nextInvoiceSeq;

            if (settingsSnap.exists()) {
              const s = settingsSnap.data() as RestaurantSettings;
              prefix = s.invoicePrefix || 'MK';
              seq = Number(s.nextInvoiceSeq) || 1001;
              tx.update(settingsRef, {
                nextInvoiceSeq: seq + 1,
                updatedAt: serverTimestamp(),
              });
            }
            const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
            invoiceNumber = `${prefix}-${datePart}-${seq}`;
            orderNumber = `#${seq}`;
          } else if (existingOrderSnap?.exists()) {
            const ex = existingOrderSnap.data() as Order;
            invoiceNumber = ex.invoiceNumber;
            orderNumber = ex.orderNumber;
          }

          const payload = stripUndefined({
            ...orderData,
            invoiceNumber,
            orderNumber,
            shiftId: activeShift?.id || orderData.shiftId,
            updatedAt: serverTimestamp(),
            ...(existingOrderId ? {} : { createdAt: serverTimestamp() }),
            ...(finalizeNow ? { completedAt: serverTimestamp() } : {}),
          });

          if (existingOrderId) {
            tx.update(doc(db, 'orders', orderId), payload);
          } else {
            tx.set(doc(db, 'orders', orderId), payload);
          }

          // Table occupancy update
          if (orderData.orderType === 'dine_in' && orderData.tableId) {
            const tableRef = doc(db, 'tables', orderData.tableId);
            if (finalizeNow || orderData.status === 'completed' || orderData.status === 'cancelled') {
              tx.update(tableRef, {
                status: 'available',
                currentOrderId: '',
                currentOrderNumber: '',
                updatedAt: serverTimestamp(),
              });
            } else {
              tx.update(tableRef, {
                status: 'occupied',
                currentOrderId: orderId,
                currentOrderNumber: orderNumber,
                updatedAt: serverTimestamp(),
              });
            }
          }

          // Customer spend & loyalty update when paid & finalized
          if (custRef && custSnap?.exists()) {
            const c = custSnap.data() as Customer;
            const earnedPts = Math.floor((orderData.grandTotal || 0) / 100);
            tx.update(custRef, {
              totalOrders: (Number(c.totalOrders) || 0) + 1,
              totalSpent: Number(((Number(c.totalSpent) || 0) + (orderData.grandTotal || 0)).toFixed(2)),
              loyaltyPoints: (Number(c.loyaltyPoints) || 0) + earnedPts,
              lastOrderAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          // Shift totals update when paid & finalized
          if (shiftRef && shiftSnap?.exists() && shiftSnap.data().status === 'open') {
            const sh = shiftSnap.data() as Shift;
            const cashPortion = (orderData.payments || [])
              .filter((p) => p.method === 'cash')
              .reduce((acc, p) => acc + p.amount, 0);
            tx.update(shiftRef, {
              totalSales: Number(((Number(sh.totalSales) || 0) + (orderData.grandTotal || 0)).toFixed(2)),
              totalOrders: (Number(sh.totalOrders) || 0) + 1,
              expectedCash: Number(((Number(sh.expectedCash) || 0) + cashPortion).toFixed(2)),
            });
          }
        });
      } catch (error) {
        handleFirestoreError(error, existingOrderId ? OperationType.UPDATE : OperationType.CREATE, `orders/${orderId}`);
      }

      const finalOrder: Order = {
        ...orderData,
        id: orderId,
        invoiceNumber,
        orderNumber,
      };

      if (finalizeNow && !orderData.inventoryDeducted) {
        await deductInventoryForOrder(orderId, finalOrder);
      }

      void syncOrderTracking(finalOrder, finalOrder.status);

      void logAudit(
        profile,
        finalizeNow ? 'order_paid' : existingOrderId ? 'order_updated' : 'order_created',
        'POS',
        `${orderNumber} (${orderData.orderType}) total ${settings.currency} ${orderData.grandTotal}`,
        orderId
      );

      return finalOrder;
    },
    [profile, activeShift, deductInventoryForOrder, settings.currency]
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, nextStatus: OrderStatus, reason?: string) => {
      if (!profile) return;
      const target = orders.find((o) => o.id === orderId);
      const patch: Record<string, unknown> = {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'completed') {
        patch.completedAt = serverTimestamp();
      }
      if (reason) {
        patch.cancelledReason = reason.slice(0, 300);
      }
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'orders', orderId), patch);
        if ((nextStatus === 'completed' || nextStatus === 'cancelled') && target?.tableId) {
          batch.update(doc(db, 'tables', target.tableId), {
            status: 'available',
            currentOrderId: '',
            currentOrderNumber: '',
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();

        if ((nextStatus === 'completed' || nextStatus === 'delivered') && target && !target.inventoryDeducted) {
          await deductInventoryForOrder(orderId, target);
        }
        if (target) {
          void syncOrderTracking(target, nextStatus);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
      }

      void logAudit(
        profile,
        `order_${nextStatus}`,
        'KDS',
        `Changed order ${target?.orderNumber || orderId} to ${nextStatus}${reason ? `: ${reason}` : ''}`,
        orderId
      );
    },
    [profile, orders, deductInventoryForOrder]
  );

  const updateOrderMeta = useCallback(
    async (
      orderId: string,
      patch: { riderName?: string; riderPhone?: string; isPriority?: boolean; notes?: string }
    ) => {
      if (!profile) return;
      const safePatch = stripUndefined({
        ...(patch.riderName !== undefined ? { riderName: patch.riderName.trim().slice(0, 120) } : {}),
        ...(patch.riderPhone !== undefined ? { riderPhone: patch.riderPhone.trim().slice(0, 40) } : {}),
        ...(patch.isPriority !== undefined ? { isPriority: Boolean(patch.isPriority) } : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes.trim().slice(0, 500) } : {}),
        updatedAt: serverTimestamp(),
      });
      try {
        await updateDoc(doc(db, 'orders', orderId), safePatch);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [profile]
  );

  const completeOrderPayment = useCallback(
    async (orderId: string, paymentPatch: Partial<Order>) => {
      if (!profile) return;
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;

      const merged = { ...target, ...paymentPatch };
      try {
        await runTransaction(db, async (tx) => {
          // ── All reads before any writes ──────────────────────────────────
          const shiftRef = activeShift ? doc(db, 'shifts', activeShift.id) : null;
          const shSnap = shiftRef ? await tx.get(shiftRef) : null;

          // ── All writes after reads ───────────────────────────────────────
          tx.update(
            doc(db, 'orders', orderId),
            stripUndefined({
              ...paymentPatch,
              status: 'completed',
              paymentStatus: 'paid',
              completedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
          if (target.tableId) {
            tx.update(doc(db, 'tables', target.tableId), {
              status: 'available',
              currentOrderId: '',
              currentOrderNumber: '',
              updatedAt: serverTimestamp(),
            });
          }
          if (shiftRef && shSnap?.exists() && shSnap.data().status === 'open') {
            const sh = shSnap.data() as Shift;
            const cashPortion = (paymentPatch.payments || [])
              .filter((p) => p.method === 'cash')
              .reduce((acc, p) => acc + p.amount, 0);
            tx.update(shiftRef, {
              totalSales: Number(((Number(sh.totalSales) || 0) + (merged.grandTotal || 0)).toFixed(2)),
              totalOrders: (Number(sh.totalOrders) || 0) + 1,
              expectedCash: Number(((Number(sh.expectedCash) || 0) + cashPortion).toFixed(2)),
            });
          }
        });
        if (!target.inventoryDeducted) {
          await deductInventoryForOrder(orderId, merged);
        }
        void syncOrderTracking(merged, 'completed');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
      }
      void logAudit(profile, 'order_settled', 'POS', `Settled ${target.orderNumber}`, orderId);
    },
    [profile, orders, activeShift, deductInventoryForOrder]
  );

  const refundOrder = useCallback(
    async (orderId: string, reason: string) => {
      if (!profile) return;
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'orders', orderId), {
          status: 'cancelled',
          paymentStatus: 'refunded',
          cancelledReason: (reason || 'Refunded by staff').slice(0, 300),
          updatedAt: serverTimestamp(),
        });
        if (target.tableId) {
          batch.update(doc(db, 'tables', target.tableId), {
            status: 'available',
            currentOrderId: '',
            currentOrderNumber: '',
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        void syncOrderTracking(target, 'cancelled');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
      }
      void logAudit(
        profile,
        'order_refunded',
        'Orders',
        `Refunded ${target.orderNumber}: ${reason || 'Refunded by staff'}`,
        orderId
      );
    },
    [profile, orders]
  );

  const saveSettings = useCallback(
    async (patch: Partial<RestaurantSettings>) => {
      if (!profile) return;
      const merged = stripUndefined({
        name: settings.name,
        address: settings.address || '',
        phone: settings.phone || '',
        currency: settings.currency,
        timezone: settings.timezone,
        taxEnabled: settings.taxEnabled,
        taxRate: settings.taxRate,
        invoicePrefix: settings.invoicePrefix,
        nextInvoiceSeq: settings.nextInvoiceSeq,
        receiptFooter: settings.receiptFooter || '',
        thermalWidth: settings.thermalWidth || '80mm',
        defaultTheme: settings.defaultTheme || 'dark',
        serviceChargeEnabled: settings.serviceChargeEnabled ?? DEFAULT_DISCOUNT_SETTINGS.serviceChargeEnabled,
        serviceChargePercent: settings.serviceChargePercent ?? DEFAULT_DISCOUNT_SETTINGS.serviceChargePercent,
        deliveryChargeAmount: settings.deliveryChargeAmount ?? DEFAULT_DISCOUNT_SETTINGS.deliveryChargeAmount,
        welcomeDiscountEnabled: settings.welcomeDiscountEnabled ?? DEFAULT_DISCOUNT_SETTINGS.welcomeDiscountEnabled,
        welcomeDiscountPercent: settings.welcomeDiscountPercent ?? DEFAULT_DISCOUNT_SETTINGS.welcomeDiscountPercent,
        tier10kEnabled: settings.tier10kEnabled ?? DEFAULT_DISCOUNT_SETTINGS.tier10kEnabled,
        tier10kMin: settings.tier10kMin ?? DEFAULT_DISCOUNT_SETTINGS.tier10kMin,
        tier10kPercent: settings.tier10kPercent ?? DEFAULT_DISCOUNT_SETTINGS.tier10kPercent,
        tier20kEnabled: settings.tier20kEnabled ?? DEFAULT_DISCOUNT_SETTINGS.tier20kEnabled,
        tier20kMin: settings.tier20kMin ?? DEFAULT_DISCOUNT_SETTINGS.tier20kMin,
        tier20kPercent: settings.tier20kPercent ?? DEFAULT_DISCOUNT_SETTINGS.tier20kPercent,
        allowDiscountStacking: settings.allowDiscountStacking ?? DEFAULT_DISCOUNT_SETTINGS.allowDiscountStacking,
        ...patch,
        updatedAt: serverTimestamp(),
      });
      try {
        await setDoc(doc(db, 'restaurantSettings', 'default'), merged);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'restaurantSettings/default');
      }
      void logAudit(profile, 'settings_updated', 'Settings', 'Updated restaurant configuration', 'default');
    },
    [profile, settings]
  );

  const openShift = useCallback(
    async (openingFloat: number, notes?: string) => {
      if (!profile) return;
      const id = generateSafeId('shift');
      try {
        await setDoc(
          doc(db, 'shifts', id),
          stripUndefined({
            openedById: profile.uid,
            openedByName: profile.fullName.slice(0, 120),
            openingFloat: Math.max(0, openingFloat),
            expectedCash: Math.max(0, openingFloat),
            totalSales: 0,
            totalOrders: 0,
            status: 'open',
            notes: notes?.slice(0, 400),
            openedAt: serverTimestamp(),
          })
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `shifts/${id}`);
      }
      void logAudit(profile, 'shift_opened', 'Shifts', `Opened shift with float ${openingFloat}`, id);
    },
    [profile]
  );

  const closeShift = useCallback(
    async (shiftId: string, closingCash: number, notes?: string) => {
      if (!profile) return;
      const target = shifts.find((s) => s.id === shiftId);
      const expected = target?.expectedCash ?? 0;
      const variance = Number((closingCash - expected).toFixed(2));
      try {
        await updateDoc(
          doc(db, 'shifts', shiftId),
          stripUndefined({
            closingCash: Math.max(0, closingCash),
            variance,
            status: 'closed',
            notes: notes?.slice(0, 400),
            closedAt: serverTimestamp(),
          })
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `shifts/${shiftId}`);
      }
      void logAudit(
        profile,
        'shift_closed',
        'Shifts',
        `Closed shift. Closing cash ${closingCash}, variance ${variance}`,
        shiftId
      );
    },
    [profile, shifts]
  );

  const value = useMemo(
    () => ({
      settings,
      categories,
      products,
      tables,
      orders,
      ingredients,
      inventoryLogs,
      suppliers,
      expenses,
      customers,
      customerAccounts,
      shifts,
      activeShift,
      staffUsers,
      staffInvites,
      auditLogs,
      loading,
      createOrUpdateOrder,
      updateOrderStatus,
      updateOrderMeta,
      completeOrderPayment,
      refundOrder,
      saveSettings,
      openShift,
      closeShift,
    }),
    [
      settings,
      categories,
      products,
      tables,
      orders,
      ingredients,
      inventoryLogs,
      suppliers,
      expenses,
      customers,
      customerAccounts,
      shifts,
      activeShift,
      staffUsers,
      staffInvites,
      auditLogs,
      loading,
      createOrUpdateOrder,
      updateOrderStatus,
      updateOrderMeta,
      completeOrderPayment,
      refundOrder,
      saveSettings,
      openShift,
      closeShift,
    ]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
