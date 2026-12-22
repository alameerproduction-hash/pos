import { Timestamp } from 'firebase/firestore';

export type UserRole = 'owner' | 'manager' | 'cashier' | 'kitchen';
export type AccountStatus = 'active' | 'disabled';
export type OrderType = 'dine_in' | 'takeaway' | 'delivery';
export type OrderSource = 'pos' | 'online';
export type OrderStatus =
  | 'held'
  | 'new'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'delivered'
  | 'completed'
  | 'cancelled';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';
export type PaymentMethod = 'cash' | 'card' | 'bank_transfer';
export type TableStatus = 'available' | 'occupied' | 'reserved';
export type ThermalWidth = '80mm' | '58mm' | 'a4';
export type ExpenseCategory =
  | 'Rent'
  | 'Electricity'
  | 'Gas'
  | 'Salaries'
  | 'Purchases'
  | 'Maintenance'
  | 'Delivery'
  | 'Other';
export type InventoryLogType =
  | 'stock_in'
  | 'stock_out'
  | 'adjustment'
  | 'wastage'
  | 'order_deduction';

export type PageRoute =
  | 'dashboard'
  | 'pos'
  | 'orders'
  | 'delivery'
  | 'kds'
  | 'tables'
  | 'menu'
  | 'inventory'
  | 'expenses'
  | 'customers'
  | 'staff'
  | 'reports'
  | 'settings';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  role: UserRole;
  status: AccountStatus;
  joiningDate?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CustomerAccount {
  uid: string;
  fullName: string;
  email?: string;
  phone?: string;
  savedAddresses?: string[];
  welcomeDiscountUsed: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StaffInvite {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  status: AccountStatus;
  invitedById: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
  sortOrder: number;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ProductVariant {
  id: string;
  name: string;
  priceDelta: number;
}

export interface ProductAddOn {
  id: string;
  name: string;
  price: number;
}

export interface RecipeItem {
  ingredientId: string;
  ingredientName: string;
  quantity: number;
  unit: string;
}

export interface Product {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  description?: string;
  price: number;
  costPrice: number;
  imageUrl?: string;
  available: boolean;
  popular?: boolean;
  recommended?: boolean;
  sku?: string;
  variants?: ProductVariant[];
  addOns?: ProductAddOn[];
  recipe?: RecipeItem[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DiningTable {
  id: string;
  name: string;
  section: string;
  capacity: number;
  status: TableStatus;
  currentOrderId?: string;
  currentOrderNumber?: string;
  updatedAt?: Timestamp;
}

export interface OrderItem {
  lineId: string;
  productId: string;
  name: string;
  categoryName: string;
  unitPrice: number;
  costPrice: number;
  quantity: number;
  variantName?: string;
  variantDelta?: number;
  addOns?: { name: string; price: number }[];
  itemDiscount: number;
  note?: string;
  lineTotal: number;
}

export interface PaymentEntry {
  method: PaymentMethod;
  amount: number;
  reference?: string;
}

export interface Order {
  id: string;
  invoiceNumber: string;
  orderNumber: string;
  orderType: OrderType;
  orderSource?: OrderSource;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  tableId?: string;
  tableName?: string;
  customerId?: string;
  customerAuthUid?: string;
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  items: OrderItem[];
  payments?: PaymentEntry[];
  subtotal: number;
  itemDiscountTotal?: number;
  orderDiscount?: number;
  discountLabel?: string;
  discountPercent?: number;
  serviceChargeAmount?: number;
  deliveryChargeAmount?: number;
  taxRate?: number;
  taxAmount?: number;
  grandTotal: number;
  costTotal?: number;
  cashReceived?: number;
  changeDue?: number;
  notes?: string;
  cancelledReason?: string;
  riderName?: string;
  riderPhone?: string;
  isPriority?: boolean;
  cashierId: string;
  cashierName: string;
  shiftId?: string;
  inventoryDeducted?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  completedAt?: Timestamp;
}

export interface OrderTracking {
  orderNumber: string;
  status: OrderStatus;
  orderType: OrderType;
  grandTotal: number;
  itemCount: number;
  updatedAt?: Timestamp;
}

export interface Ingredient {
  id: string;
  name: string;
  unit: string;
  currentStock: number;
  minStock: number;
  unitCost: number;
  supplierId?: string;
  supplierName?: string;
  updatedAt?: Timestamp;
}

export interface InventoryLog {
  id: string;
  ingredientId: string;
  ingredientName: string;
  type: InventoryLogType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  unitCost?: number;
  reason?: string;
  orderId?: string;
  performedById: string;
  performedByName: string;
  createdAt?: Timestamp;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  category?: string;
  address?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Expense {
  id: string;
  category: ExpenseCategory;
  title: string;
  amount: number;
  expenseDate: string;
  paymentMethod: PaymentMethod;
  notes?: string;
  createdById: string;
  createdByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  notes?: string;
  totalOrders: number;
  totalSpent: number;
  loyaltyPoints: number;
  lastOrderAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Shift {
  id: string;
  openedById: string;
  openedByName: string;
  openingFloat: number;
  expectedCash: number;
  closingCash?: number;
  variance?: number;
  totalSales: number;
  totalOrders: number;
  status: 'open' | 'closed';
  notes?: string;
  openedAt?: Timestamp;
  closedAt?: Timestamp;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  module: string;
  targetId?: string;
  summary: string;
  createdAt?: Timestamp;
}

export interface RestaurantSettings {
  id?: string;
  name: string;
  address?: string;
  phone?: string;
  currency: string;
  timezone: string;
  taxEnabled: boolean;
  taxRate: number;
  invoicePrefix: string;
  nextInvoiceSeq: number;
  receiptFooter?: string;
  thermalWidth?: ThermalWidth;
  defaultTheme?: 'dark' | 'light';
  serviceChargeEnabled?: boolean;
  serviceChargePercent?: number;
  deliveryChargeAmount?: number;
  welcomeDiscountEnabled?: boolean;
  welcomeDiscountPercent?: number;
  tier10kEnabled?: boolean;
  tier10kMin?: number;
  tier10kPercent?: number;
  tier20kEnabled?: boolean;
  tier20kMin?: number;
  tier20kPercent?: number;
  allowDiscountStacking?: boolean;
  updatedAt?: Timestamp;
}

export const ROLE_ROUTES: Record<UserRole, PageRoute[]> = {
  owner: [
    'dashboard',
    'pos',
    'orders',
    'delivery',
    'kds',
    'tables',
    'menu',
    'inventory',
    'expenses',
    'customers',
    'staff',
    'reports',
    'settings',
  ],
  manager: [
    'dashboard',
    'pos',
    'orders',
    'delivery',
    'kds',
    'tables',
    'menu',
    'inventory',
    'expenses',
    'customers',
    'reports',
  ],
  cashier: ['pos', 'orders', 'delivery', 'tables', 'customers', 'kds'],
  kitchen: ['kds', 'orders'],
};

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Owner',
  manager: 'Manager',
  cashier: 'Cashier',
  kitchen: 'Kitchen Staff',
};

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; tone: 'neutral' | 'blue' | 'amber' | 'green' | 'red' | 'gold' }
> = {
  held: { label: 'Held', tone: 'neutral' },
  new: { label: 'New Order', tone: 'blue' },
  confirmed: { label: 'Confirmed', tone: 'gold' },
  preparing: { label: 'Preparing', tone: 'amber' },
  ready: { label: 'Ready', tone: 'green' },
  out_for_delivery: { label: 'Out for Delivery', tone: 'blue' },
  delivered: { label: 'Delivered', tone: 'green' },
  completed: { label: 'Completed', tone: 'green' },
  cancelled: { label: 'Cancelled', tone: 'red' },
};

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Rent',
  'Electricity',
  'Gas',
  'Salaries',
  'Purchases',
  'Maintenance',
  'Delivery',
  'Other',
];

export const BUILTIN_DISH_IMAGES = [
  {
    label: 'Gourmet Burger',
    url: '/src/assets/images/dish_gourmet_burger_1797970846753.jpg',
  },
  {
    label: 'Charcoal BBQ Platter',
    url: '/src/assets/images/dish_charcoal_bbq_1797970846904.jpg',
  },
  {
    label: 'Wood-Fired Pizza',
    url: '/src/assets/images/dish_artisan_pizza_1797970847606.jpg',
  },
  {
    label: 'Saffron Dum Biryani',
    url: '/src/assets/images/dish_royal_biryani_1797970848442.jpg',
  },
  {
    label: 'Craft Cooler & Espresso',
    url: '/src/assets/images/dish_signature_drink_1797970848686.jpg',
  },
];

export const HERO_KITCHEN_IMAGE = '/src/assets/images/auth_hero_kitchen_1797970847099.jpg';
