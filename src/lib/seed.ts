import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { BUILTIN_DISH_IMAGES } from '../types';

export async function initializeStarterCatalog(): Promise<void> {
  const batch = writeBatch(db);
  const now = serverTimestamp();

  // 1. Default Settings
  batch.set(
    doc(db, 'restaurantSettings', 'default'),
    {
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
      updatedAt: now,
    },
    { merge: true }
  );

  // 2. Starter Categories (from brief)
  const categories = [
    { id: 'cat_burgers', name: 'Burgers', description: 'Gourmet smash & charcoal burgers', sortOrder: 1 },
    { id: 'cat_pizza', name: 'Pizza', description: 'Wood-fired sourdough pizzas', sortOrder: 2 },
    { id: 'cat_rice', name: 'Rice', description: 'Saffron biryani & pulao', sortOrder: 3 },
    { id: 'cat_bbq', name: 'BBQ', description: 'Charcoal tikka & seekh platters', sortOrder: 4 },
    { id: 'cat_fastfood', name: 'Fast Food', description: 'Crispy fries, wings & wraps', sortOrder: 5 },
    { id: 'cat_drinks', name: 'Drinks', description: 'Mocktails, coolers & espresso', sortOrder: 6 },
    { id: 'cat_desserts', name: 'Desserts', description: 'Signature sweets & cakes', sortOrder: 7 },
    { id: 'cat_deals', name: 'Special Deals', description: 'Chef-curated family combos', sortOrder: 8 },
  ];
  for (const cat of categories) {
    batch.set(doc(db, 'categories', cat.id), {
      name: cat.name,
      description: cat.description,
      sortOrder: cat.sortOrder,
      active: true,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 3. Starter Supplier
  batch.set(doc(db, 'suppliers', 'sup_prime_meats'), {
    name: 'Prime Halal Foods',
    contactPerson: 'Tariq Mahmood',
    phone: '+92 321 1112233',
    category: 'Meat & Poultry',
    address: 'Industrial Market, Lahore',
    createdAt: now,
    updatedAt: now,
  });

  // 4. Starter Ingredients (for recipe deduction)
  const ingredients = [
    { id: 'ing_beef_patty', name: 'Prime Beef Patty', unit: 'pcs', currentStock: 80, minStock: 15, unitCost: 220 },
    { id: 'ing_brioche_bun', name: 'Brioche Burger Bun', unit: 'pcs', currentStock: 90, minStock: 20, unitCost: 65 },
    { id: 'ing_chicken_fillet', name: 'Marinated Chicken Fillet', unit: 'kg', currentStock: 25, minStock: 5, unitCost: 850 },
    { id: 'ing_basmati_rice', name: 'Sella Basmati Rice', unit: 'kg', currentStock: 50, minStock: 10, unitCost: 340 },
    { id: 'ing_mozzarella', name: 'Mozzarella Cheese', unit: 'kg', currentStock: 18, minStock: 4, unitCost: 1450 },
    { id: 'ing_mint_syrup', name: 'Fresh Mint & Citrus Mix', unit: 'L', currentStock: 12, minStock: 3, unitCost: 420 },
  ];
  for (const ing of ingredients) {
    batch.set(doc(db, 'inventory', ing.id), {
      name: ing.name,
      unit: ing.unit,
      currentStock: ing.currentStock,
      minStock: ing.minStock,
      unitCost: ing.unitCost,
      supplierId: 'sup_prime_meats',
      supplierName: 'Prime Halal Foods',
      updatedAt: now,
    });
  }

  // 5. Starter Signature Menu Products with studio photography + linked recipes
  const products = [
    {
      id: 'prod_signature_smash',
      name: 'MK Double Smash Burger',
      categoryId: 'cat_burgers',
      categoryName: 'Burgers',
      description: 'Double prime beef smash patties, aged cheddar, caramelized onions, house truffle mayo on toasted brioche.',
      price: 1290,
      costPrice: 540,
      imageUrl: BUILTIN_DISH_IMAGES[0].url,
      sku: 'MK-BRG-01',
      variants: [
        { id: 'v_std', name: 'Single', priceDelta: -300 },
        { id: 'v_dbl', name: 'Double (Classic)', priceDelta: 0 },
        { id: 'v_trp', name: 'Triple', priceDelta: 350 },
      ],
      addOns: [
        { id: 'a_cheese', name: 'Extra Cheddar', price: 120 },
        { id: 'a_fries', name: 'Curly Fries', price: 290 },
        { id: 'a_jalapeno', name: 'Pickled Jalapenos', price: 80 },
      ],
      recipe: [
        { ingredientId: 'ing_beef_patty', ingredientName: 'Prime Beef Patty', quantity: 2, unit: 'pcs' },
        { ingredientId: 'ing_brioche_bun', ingredientName: 'Brioche Burger Bun', quantity: 1, unit: 'pcs' },
      ],
    },
    {
      id: 'prod_charcoal_platter',
      name: 'Royal Charcoal BBQ Platter',
      categoryId: 'cat_bbq',
      categoryName: 'BBQ',
      description: 'Flame-grilled chicken tikka, spiced seekh kebabs, charred tomatoes, and stone-ground mint chutney.',
      price: 2450,
      costPrice: 980,
      imageUrl: BUILTIN_DISH_IMAGES[1].url,
      sku: 'MK-BBQ-01',
      variants: [
        { id: 'v_half', name: 'Solo Platter', priceDelta: -850 },
        { id: 'v_full', name: 'Sharing Platter', priceDelta: 0 },
      ],
      addOns: [
        { id: 'a_naan', name: 'Garlic Naan', price: 140 },
        { id: 'a_raita', name: 'Smoked Mint Raita', price: 120 },
      ],
      recipe: [
        { ingredientId: 'ing_chicken_fillet', ingredientName: 'Marinated Chicken Fillet', quantity: 0.45, unit: 'kg' },
      ],
    },
    {
      id: 'prod_tikka_pizza',
      name: 'Wood-Fired Tikka Pizza',
      categoryId: 'cat_pizza',
      categoryName: 'Pizza',
      description: 'Blistered sourdough crust, smoked chicken tikka, fresh mozzarella, roasted peppers, and sweet basil.',
      price: 1890,
      costPrice: 690,
      imageUrl: BUILTIN_DISH_IMAGES[2].url,
      sku: 'MK-PIZ-01',
      variants: [
        { id: 'v_med', name: 'Medium 10"', priceDelta: -400 },
        { id: 'v_lrg', name: 'Large 13"', priceDelta: 0 },
        { id: 'v_fam', name: 'Family 16"', priceDelta: 550 },
      ],
      addOns: [
        { id: 'a_moz', name: 'Extra Mozzarella', price: 220 },
        { id: 'a_olives', name: 'Black Olives', price: 110 },
      ],
      recipe: [
        { ingredientId: 'ing_chicken_fillet', ingredientName: 'Marinated Chicken Fillet', quantity: 0.2, unit: 'kg' },
        { ingredientId: 'ing_mozzarella', ingredientName: 'Mozzarella Cheese', quantity: 0.22, unit: 'kg' },
      ],
    },
    {
      id: 'prod_saffron_biryani',
      name: 'Saffron Chicken Dum Biryani',
      categoryId: 'cat_rice',
      categoryName: 'Rice',
      description: 'Slow-cooked handi biryani layered with long-grain basmati, saffron milk, golden onions, and fresh mint.',
      price: 990,
      costPrice: 360,
      imageUrl: BUILTIN_DISH_IMAGES[3].url,
      sku: 'MK-RIC-01',
      variants: [
        { id: 'v_sgl', name: 'Single Handi', priceDelta: 0 },
        { id: 'v_dbl', name: 'Couple Handi', priceDelta: 760 },
      ],
      addOns: [
        { id: 'a_raita2', name: 'Pomegranate Raita', price: 140 },
        { id: 'a_salad', name: 'Kachumber Salad', price: 120 },
      ],
      recipe: [
        { ingredientId: 'ing_basmati_rice', ingredientName: 'Sella Basmati Rice', quantity: 0.25, unit: 'kg' },
        { ingredientId: 'ing_chicken_fillet', ingredientName: 'Marinated Chicken Fillet', quantity: 0.2, unit: 'kg' },
      ],
    },
    {
      id: 'prod_mint_cooler',
      name: 'Signature Mint Lime Cooler',
      categoryId: 'cat_drinks',
      categoryName: 'Drinks',
      description: 'Chilled sparkling lime, crushed garden mint, Himalayan salt, served over crystal ice.',
      price: 450,
      costPrice: 120,
      imageUrl: BUILTIN_DISH_IMAGES[4].url,
      sku: 'MK-DRK-01',
      variants: [
        { id: 'v_reg', name: 'Regular', priceDelta: 0 },
        { id: 'v_pit', name: 'Table Pitcher', priceDelta: 850 },
      ],
      addOns: [
        { id: 'a_honey', name: 'Raw Honey Drizzle', price: 90 },
      ],
      recipe: [
        { ingredientId: 'ing_mint_syrup', ingredientName: 'Fresh Mint & Citrus Mix', quantity: 0.15, unit: 'L' },
      ],
    },
    {
      id: 'prod_chef_deal',
      name: 'Mudassar Grand Feast Deal',
      categoryId: 'cat_deals',
      categoryName: 'Special Deals',
      description: '1 Sharing BBQ Platter, 1 Large Tikka Pizza, 2 Saffron Biryani & 4 Signature Coolers.',
      price: 5990,
      costPrice: 2520,
      imageUrl: BUILTIN_DISH_IMAGES[1].url,
      sku: 'MK-DEL-01',
      variants: [],
      addOns: [],
      recipe: [],
    },
  ];
  for (const prod of products) {
    const { id: prodId, ...prodFields } = prod;
    batch.set(doc(db, 'products', prodId), {
      ...prodFields,
      available: true,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 6. Dining Tables
  const tables = [
    { id: 'tbl_1', name: 'Table 01', section: 'Main Hall', capacity: 4 },
    { id: 'tbl_2', name: 'Table 02', section: 'Main Hall', capacity: 4 },
    { id: 'tbl_3', name: 'Table 03', section: 'Main Hall', capacity: 2 },
    { id: 'tbl_4', name: 'Table 04', section: 'Main Hall', capacity: 6 },
    { id: 'tbl_5', name: 'VIP Lounge A', section: 'Private Dining', capacity: 8 },
    { id: 'tbl_6', name: 'VIP Lounge B', section: 'Private Dining', capacity: 10 },
    { id: 'tbl_7', name: 'Terrace 01', section: 'Rooftop', capacity: 4 },
    { id: 'tbl_8', name: 'Terrace 02', section: 'Rooftop', capacity: 4 },
  ];
  for (const t of tables) {
    batch.set(doc(db, 'tables', t.id), {
      name: t.name,
      section: t.section,
      capacity: t.capacity,
      status: 'available',
      updatedAt: now,
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'starter_catalog');
  }
}
