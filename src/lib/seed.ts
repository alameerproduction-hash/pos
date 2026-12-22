import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { BUILTIN_DISH_IMAGES } from '../types';

const IMG_BURGER = BUILTIN_DISH_IMAGES[0].url;
const IMG_BBQ = BUILTIN_DISH_IMAGES[1].url;
const IMG_PIZZA = BUILTIN_DISH_IMAGES[2].url;
const IMG_RICE = BUILTIN_DISH_IMAGES[3].url;
const IMG_DRINK = BUILTIN_DISH_IMAGES[4].url;

interface SeedProductDef {
  name: string;
  price: number;
  cost: number;
  desc: string;
  popular?: boolean;
  recommended?: boolean;
  img?: string;
}

interface SeedCategoryDef {
  id: string;
  code: string;
  name: string;
  desc: string;
  img: string;
  items: SeedProductDef[];
}

const CATALOG_CATEGORIES: SeedCategoryDef[] = [
  {
    id: 'cat_burgers',
    code: 'BRG',
    name: 'Burgers',
    desc: 'Gourmet smash, crispy & charcoal-grilled burgers',
    img: IMG_BURGER,
    items: [
      { name: 'Zinger Burger', price: 620, cost: 280, desc: 'Crispy golden fillet, house mayo & iceberg lettuce.', popular: true },
      { name: 'Classic Chicken Burger', price: 480, cost: 220, desc: 'Tender seasoned chicken patty on toasted bun.' },
      { name: 'Crispy Chicken Burger', price: 580, cost: 260, desc: 'Extra-crunch spiced breast fillet with tangy sauce.' },
      { name: 'Beef Burger', price: 690, cost: 310, desc: 'Juicy char-grilled prime beef patty & cheddar.' },
      { name: 'Double Beef Burger', price: 980, cost: 450, desc: 'Two beef patties layered with melted cheese & onions.', popular: true },
      { name: 'Smash Burger', price: 890, cost: 390, desc: 'Caramelized laced-edge smash patty on brioche.', recommended: true },
      { name: 'Cheese Burger', price: 650, cost: 290, desc: 'Classic beef patty topped with double aged cheddar.' },
      { name: 'Double Cheese Burger', price: 820, cost: 370, desc: 'Rich cheddar melt over twin seasoned patties.' },
      { name: 'Chicken Steak Burger', price: 760, cost: 340, desc: 'Grilled fillet glazed in peppercorn mushroom sauce.' },
      { name: 'BBQ Burger', price: 790, cost: 360, desc: 'Smoky hickory BBQ glaze, crispy onion & cheese.' },
      { name: 'Grilled Chicken Burger', price: 620, cost: 270, desc: 'Flame-grilled marinated chicken breast & herb mayo.' },
      { name: 'Tower Burger', price: 920, cost: 410, desc: 'Double crunch chicken, hash brown & double cheese.' },
      { name: 'Special Signature Burger', price: 1190, cost: 520, desc: 'House truffle sauce, double smash & caramelized shallots.', popular: true, recommended: true },
    ],
  },
  {
    id: 'cat_pizza',
    code: 'PIZ',
    name: 'Pizza',
    desc: 'Hand-tossed & wood-fired artisan pizzas',
    img: IMG_PIZZA,
    items: [
      { name: 'Chicken Tikka Pizza', price: 1450, cost: 580, desc: 'Smoked chicken tikka, onions & mozzarella.', popular: true },
      { name: 'Chicken Fajita Pizza', price: 1490, cost: 600, desc: 'Spiced fajita strips, bell peppers & jalapenos.' },
      { name: 'BBQ Chicken Pizza', price: 1550, cost: 620, desc: 'Tangy smoky BBQ base with roasted chicken.' },
      { name: 'Malai Boti Pizza', price: 1650, cost: 660, desc: 'Creamy malai boti chunks & rich white sauce.', popular: true, recommended: true },
      { name: 'Creamy Cheese Pizza', price: 1390, cost: 560, desc: 'Velvety cheese blend baked to golden blister.' },
      { name: 'Pepperoni Pizza', price: 1690, cost: 700, desc: 'Crisp halal beef pepperoni & oregano tomato sauce.' },
      { name: 'Afghani Pizza', price: 1590, cost: 640, desc: 'Mild spiced Afghani chicken with creamy drizzle.' },
      { name: 'Supreme Pizza', price: 1750, cost: 720, desc: 'Loaded with chicken, olives, mushrooms & peppers.' },
      { name: 'Fajita Special', price: 1650, cost: 670, desc: 'Extra fajita chicken, sweet corn & black olives.' },
      { name: 'Signature Pizza', price: 1890, cost: 760, desc: 'Chef special stuffed crust with premium toppings.', recommended: true },
      { name: 'Extra Cheese Pizza', price: 1490, cost: 600, desc: 'Double mozzarella & cheddar pull on crisp crust.' },
    ],
  },
  {
    id: 'cat_shawarma',
    code: 'SHW',
    name: 'Shawarma & Wraps',
    desc: 'Freshly wrapped pita & tortilla rolls',
    img: IMG_BBQ,
    items: [
      { name: 'Chicken Shawarma', price: 320, cost: 140, desc: 'Spiced chicken, pickles & garlic mayo in pita.' },
      { name: 'Beef Shawarma', price: 390, cost: 175, desc: 'Slow-roasted marinated beef with tahini.' },
      { name: 'Arabic Shawarma', price: 490, cost: 220, desc: 'Platter-cut toasted Arabic roll with fries & dip.', popular: true },
      { name: 'Zinger Shawarma', price: 420, cost: 185, desc: 'Crispy zinger strips rolled with spicy mayo.' },
      { name: 'Cheese Shawarma', price: 380, cost: 165, desc: 'Melted cheddar wrapped with juicy chicken.' },
      { name: 'Special Shawarma', price: 520, cost: 230, desc: 'Loaded double-meat pita with house garlic sauce.' },
      { name: 'Chicken Wrap', price: 540, cost: 235, desc: 'Toasted tortilla with crisp chicken & veggies.' },
      { name: 'Beef Wrap', price: 620, cost: 270, desc: 'Seared beef strips, jalapenos & smoky sauce.' },
      { name: 'Grilled Chicken Wrap', price: 560, cost: 245, desc: 'Flame-grilled fillet with herb yogurt dressing.' },
    ],
  },
  {
    id: 'cat_kebabs',
    code: 'KEB',
    name: 'Kebabs & Tikka',
    desc: 'Hand-minced skewers & tender boneless cuts',
    img: IMG_BBQ,
    items: [
      { name: 'Chicken Seekh Kebab', price: 680, cost: 290, desc: '4 pcs aromatic spiced minced chicken skewers.' },
      { name: 'Beef Seekh Kebab', price: 780, cost: 340, desc: '4 pcs juicy charcoal-grilled beef seekh kebabs.' },
      { name: 'Chapli Kebab', price: 650, cost: 280, desc: 'Peshawari pan-seared spiced beef patties.' },
      { name: 'Shami Kebab', price: 390, cost: 160, desc: 'Traditional lentil & tender beef medallions.' },
      { name: 'Chicken Malai Boti', price: 920, cost: 390, desc: 'Creamy cardamom-marinated boneless chicken.', popular: true },
      { name: 'Chicken Tikka', price: 580, cost: 250, desc: 'Quarter piece flame-charred spiced tikka.' },
      { name: 'Chicken Reshmi Kebab', price: 790, cost: 330, desc: 'Silky mild herb-spiced chicken skewers.' },
      { name: 'Beef Bihari Kebab', price: 1150, cost: 490, desc: 'Melt-in-mouth mustard-oil marinated beef strips.', recommended: true },
      { name: 'Special Kebab Platter', price: 1990, cost: 840, desc: 'Assortment of seekh, reshmi, chapli & malai boti.', popular: true },
    ],
  },
  {
    id: 'cat_bbq',
    code: 'BBQ',
    name: 'Barbecue',
    desc: 'Live charcoal grill platters & signature cuts',
    img: IMG_BBQ,
    items: [
      { name: 'Chicken Tikka', price: 580, cost: 250, desc: 'Classic smoked leg or chest piece.' },
      { name: 'Chicken Boti', price: 790, cost: 340, desc: 'Charred boneless cubes with mint chutney.' },
      { name: 'Malai Boti', price: 940, cost: 400, desc: 'Creamy marinated grill skewers.' },
      { name: 'Seekh Kebab', price: 720, cost: 310, desc: 'Freshly ground spiced skewers off the coals.' },
      { name: 'Beef Boti', price: 1090, cost: 480, desc: 'Tenderized marinated prime beef grill cubes.' },
      { name: 'Mutton Chops', price: 1950, cost: 920, desc: 'Flame-seared spiced mutton rib chops.', recommended: true },
      { name: 'Mutton Tikka', price: 1850, cost: 870, desc: 'Succulent boneless mutton charcoal tikka.' },
      { name: 'Beef Kabab', price: 790, cost: 345, desc: 'Smoky minced beef charcoal kababs.' },
      { name: 'BBQ Wings', price: 690, cost: 300, desc: '8 pcs smoky glazed charcoal wings.' },
      { name: 'BBQ Platter', price: 2490, cost: 1050, desc: 'Sharing grill tray with naan & chutneys.', popular: true },
      { name: 'Mixed BBQ Platter', price: 3890, cost: 1680, desc: 'Grand platter of chicken, beef & mutton BBQ.', popular: true, recommended: true },
    ],
  },
  {
    id: 'cat_chicken',
    code: 'CHK',
    name: 'Chicken',
    desc: 'Crispy fried, grilled steaks & classic curries',
    img: IMG_BURGER,
    items: [
      { name: 'Crispy Fried Chicken', price: 690, cost: 310, desc: '2 pcs signature spiced crispy fried chicken.' },
      { name: 'Broast', price: 890, cost: 400, desc: 'Quarter broast served with garlic dip & fries.', popular: true },
      { name: 'Chicken Wings', price: 620, cost: 260, desc: '8 pcs tossed in choice of spicy or BBQ sauce.' },
      { name: 'Chicken Nuggets', price: 490, cost: 210, desc: '9 pcs tender golden breaded nuggets.' },
      { name: 'Chicken Strips', price: 590, cost: 250, desc: '5 pcs buttermilk-brined crispy tenders.' },
      { name: 'Chicken Popcorn', price: 450, cost: 190, desc: 'Bite-sized seasoned crunchy chicken bites.' },
      { name: 'Chicken Parmesan', price: 1390, cost: 580, desc: 'Crispy breast topped with marinara & mozzarella.' },
      { name: 'Chicken Steak', price: 1450, cost: 610, desc: 'Sizzling grilled steak with mashed potato & veggies.', recommended: true },
      { name: 'Grilled Chicken', price: 1190, cost: 490, desc: 'Herb-marinated half chicken off the grill.' },
      { name: 'Chicken Karahi', price: 1690, cost: 720, desc: 'Half/full wok-tossed tomato ginger karahi.', img: IMG_RICE },
    ],
  },
  {
    id: 'cat_beef',
    code: 'BEF',
    name: 'Beef',
    desc: 'Slow-cooked traditional dishes & hearty steaks',
    img: IMG_RICE,
    items: [
      { name: 'Beef Burger', price: 720, cost: 320, desc: 'Prime char-grilled patty with cheddar.', img: IMG_BURGER },
      { name: 'Beef Steak', price: 2150, cost: 980, desc: 'Flame-seared undercut with peppercorn jus.', recommended: true, img: IMG_BBQ },
      { name: 'Beef Biryani', price: 980, cost: 410, desc: 'Aromatic layered basmati with tender beef.' },
      { name: 'Beef Karahi', price: 2190, cost: 980, desc: 'Wok-seared prime beef in fresh tomato masala.' },
      { name: 'Beef Pulao', price: 890, cost: 380, desc: 'Fragrant yakhni stock rice with braised beef.' },
      { name: 'Beef Boti', price: 1150, cost: 510, desc: 'Smoky spiced charcoal beef chunks.', img: IMG_BBQ },
      { name: 'Beef Kabab', price: 820, cost: 360, desc: 'Grilled spiced beef seekh skewers.', img: IMG_BBQ },
      { name: 'Beef Nihari', price: 1290, cost: 560, desc: 'Overnight slow-simmered bone marrow nihari.', popular: true },
      { name: 'Beef Haleem', price: 650, cost: 270, desc: 'Rich slow-beaten wheat, lentil & beef stew.' },
    ],
  },
  {
    id: 'cat_mutton',
    code: 'MTN',
    name: 'Mutton',
    desc: 'Signature slow-braised & charcoal mutton specialties',
    img: IMG_RICE,
    items: [
      { name: 'Mutton Karahi', price: 2890, cost: 1380, desc: 'Authentic wok-cooked mutton in pure ghee.', popular: true },
      { name: 'Mutton Biryani', price: 1250, cost: 560, desc: 'Saffron-infused dum biryani with tender mutton.' },
      { name: 'Mutton Pulao', price: 1150, cost: 520, desc: 'Lightly spiced bone-broth mutton yakhni pulao.' },
      { name: 'Mutton Chops', price: 2050, cost: 960, desc: 'Char-grilled marinated rib chops.', img: IMG_BBQ },
      { name: 'Mutton Korma', price: 1590, cost: 720, desc: 'Velvety browned-onion almond royal korma.' },
      { name: 'Mutton Kunna', price: 1790, cost: 830, desc: 'Slow-braised clay-pot Chinioti spiced mutton.', recommended: true },
      { name: 'Mutton BBQ', price: 2290, cost: 1080, desc: 'Selection of charcoal-grilled mutton cuts.', img: IMG_BBQ },
      { name: 'Mutton Ribs', price: 2490, cost: 1180, desc: 'Slow-roasted glazed tender mutton ribs.', img: IMG_BBQ },
    ],
  },
  {
    id: 'cat_karahi',
    code: 'KRH',
    name: 'Karahi & Traditional',
    desc: 'Wok-fired karahis, creamy handis & classic vegetables',
    img: IMG_RICE,
    items: [
      { name: 'Chicken White Karahi', price: 1850, cost: 780, desc: 'Creamy black-pepper & green chili white karahi.', popular: true },
      { name: 'Chicken Red Karahi', price: 1690, cost: 710, desc: 'Classic ripe tomato & crushed spice red karahi.' },
      { name: 'Chicken Green Karahi', price: 1750, cost: 740, desc: 'Fresh coriander, mint & green chili wok karahi.' },
      { name: 'Mutton Karahi', price: 2890, cost: 1380, desc: 'Traditional Peshawari salted mutton karahi.' },
      { name: 'Beef Karahi', price: 2190, cost: 980, desc: 'Rich ginger-garlic wok-tossed beef karahi.' },
      { name: 'Chicken Handi', price: 1890, cost: 790, desc: 'Boneless creamy clay-pot tomato butter handi.', recommended: true },
      { name: 'Mutton Handi', price: 2990, cost: 1420, desc: 'Slow-simmered boneless royal mutton handi.' },
      { name: 'Chicken Achari', price: 1720, cost: 720, desc: 'Tangy pickling-spice infused chicken curry.' },
      { name: 'Chicken Makhni', price: 1890, cost: 800, desc: 'Silky butter-cream roasted tomato chicken.' },
      { name: 'Daal Fry', price: 590, cost: 220, desc: 'Tempered yellow lentils topped with garlic tadka.' },
      { name: 'Mixed Vegetables', price: 550, cost: 210, desc: 'Fresh seasonal vegetables tossed in mild spices.' },
      { name: 'Seasonal Vegetables', price: 520, cost: 195, desc: 'Daily chef-selected farm vegetable sabzi.' },
    ],
  },
  {
    id: 'cat_rice',
    code: 'RIC',
    name: 'Rice & Biryani',
    desc: 'Saffron dum biryanis, pulao & wok-tossed rice',
    img: IMG_RICE,
    items: [
      { name: 'Chicken Biryani', price: 790, cost: 310, desc: 'Long-grain saffron basmati & spiced chicken.', popular: true },
      { name: 'Beef Biryani', price: 980, cost: 410, desc: 'Slow-layered aromatic beef dum biryani.' },
      { name: 'Mutton Biryani', price: 1250, cost: 560, desc: 'Premium saffron-infused mutton handi biryani.' },
      { name: 'Chicken Pulao', price: 690, cost: 280, desc: 'Comforting chicken broth fragrant rice.' },
      { name: 'Beef Pulao', price: 890, cost: 380, desc: 'Slow-cooked savory beef yakhni pulao.' },
      { name: 'Fried Rice', price: 620, cost: 240, desc: 'Wok-tossed chicken & crisp vegetable rice.' },
      { name: 'Egg Fried Rice', price: 490, cost: 190, desc: 'Fluffy scrambled egg & spring onion fried rice.' },
      { name: 'Special Rice Platter', price: 1490, cost: 610, desc: 'Sharing rice trio with grilled toppings & raita.', recommended: true },
    ],
  },
  {
    id: 'cat_fries',
    code: 'SID',
    name: 'Fries & Sides',
    desc: 'Golden fries, appetizers & crisp accompaniments',
    img: IMG_BURGER,
    items: [
      { name: 'Plain Fries', price: 290, cost: 110, desc: 'Sea-salted crispy golden skin-on fries.' },
      { name: 'Masala Fries', price: 340, cost: 130, desc: 'House chatpata spice dusted crispy fries.' },
      { name: 'Loaded Fries', price: 690, cost: 290, desc: 'Chicken chunks, jalapenos, cheddar & sauces.', popular: true },
      { name: 'Cheese Fries', price: 520, cost: 215, desc: 'Warm creamy cheese sauce drizzled over fries.' },
      { name: 'Garlic Bread', price: 390, cost: 150, desc: 'Toasted herb butter baguette slices.' },
      { name: 'Onion Rings', price: 420, cost: 170, desc: 'Crispy battered thick-cut sweet onion rings.' },
      { name: 'Nuggets', price: 480, cost: 205, desc: 'Golden chicken bites with dipping sauce.' },
      { name: 'Coleslaw', price: 220, cost: 85, desc: 'Chilled creamy cabbage & carrot slaw.' },
      { name: 'Chicken Salad', price: 690, cost: 290, desc: 'Grilled chicken over crisp greens & vinaigrette.' },
    ],
  },
  {
    id: 'cat_sandwiches',
    code: 'SND',
    name: 'Sandwiches & Fast Food',
    desc: 'Toasted clubs, baked pastas & comfort classics',
    img: IMG_PIZZA,
    items: [
      { name: 'Club Sandwich', price: 690, cost: 290, desc: 'Triple-decker chicken, egg, cheese & fries.', popular: true },
      { name: 'Chicken Sandwich', price: 540, cost: 230, desc: 'Seasoned shredded chicken & crisp greens.' },
      { name: 'Grilled Sandwich', price: 590, cost: 250, desc: 'Pressed panini with herb chicken & mozzarella.' },
      { name: 'Cheese Sandwich', price: 450, cost: 190, desc: 'Toasted buttery double-cheese melt.' },
      { name: 'Chicken Pasta', price: 950, cost: 390, desc: 'Penne tossed in spiced tomato herb sauce.' },
      { name: 'Alfredo Pasta', price: 1090, cost: 450, desc: 'Rich parmesan cream fettuccine & grilled chicken.', popular: true },
      { name: 'Macaroni', price: 690, cost: 280, desc: 'Oven-baked spiced chicken & cheese macaroni.' },
      { name: 'Lasagna', price: 1190, cost: 500, desc: 'Layered pasta sheets, rich ragu & gratinated cheese.', recommended: true },
    ],
  },
  {
    id: 'cat_drinks',
    code: 'DRK',
    name: 'Drinks',
    desc: 'Refreshing mocktails, fresh juices, shakes & hot brews',
    img: IMG_DRINK,
    items: [
      { name: 'Mineral Water', price: 120, cost: 50, desc: 'Chilled purified 500ml bottle.' },
      { name: 'Soft Drinks', price: 180, cost: 80, desc: 'Ice-cold assorted carbonated beverages.' },
      { name: 'Fresh Lime', price: 240, cost: 75, desc: 'Sparkling chilled lime with a pinch of salt.' },
      { name: 'Mint Margarita', price: 390, cost: 120, desc: 'Blended garden mint, lime & crushed ice.', popular: true },
      { name: 'Fresh Juices', price: 420, cost: 160, desc: 'Seasonal freshly squeezed chilled juice.' },
      { name: 'Milkshakes', price: 490, cost: 195, desc: 'Thick creamy chocolate, oreo, or vanilla shake.' },
      { name: 'Cold Coffee', price: 520, cost: 205, desc: 'Whipped iced espresso with velvety milk.' },
      { name: 'Tea', price: 190, cost: 65, desc: 'Cardamom doodh patti freshly brewed.' },
      { name: 'Green Tea', price: 170, cost: 55, desc: 'Soothing lemon-mint green tea infusion.' },
    ],
  },
  {
    id: 'cat_desserts',
    code: 'DST',
    name: 'Desserts',
    desc: 'Decadent cakes & traditional sweet finishes',
    img: IMG_DRINK,
    items: [
      { name: 'Chocolate Cake', price: 590, cost: 240, desc: 'Rich dark fudge layered pastry slice.' },
      { name: 'Brownie', price: 490, cost: 195, desc: 'Warm gooey chocolate walnut brownie.' },
      { name: 'Ice Cream', price: 350, cost: 140, desc: 'Two scoops artisanal chilled gelato.' },
      { name: 'Cheesecake', price: 690, cost: 290, desc: 'Velvety baked New York style slice.', recommended: true },
      { name: 'Gulab Jamun', price: 320, cost: 120, desc: 'Warm saffron-syrup milk dumplings.' },
      { name: 'Kheer', price: 340, cost: 130, desc: 'Slow-cooked pistachio cardamom rice pudding.' },
      { name: 'Special Dessert', price: 790, cost: 330, desc: 'Chef signature sizzling brownie sundae platter.', popular: true },
    ],
  },
];

export const FULL_CATALOG_COUNT = CATALOG_CATEGORIES.reduce((s, c) => s + c.items.length, 0);

function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 48);
}

export async function initializeStarterCatalog(): Promise<{ categoriesCount: number; productsCount: number }> {
  const now = serverTimestamp();

  const ops: { apply: (batch: ReturnType<typeof writeBatch>) => void }[] = [];

  // 1. Default Settings (merged safely so existing edits remain intact)
  ops.push({
    apply: (b) =>
      b.set(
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
          updatedAt: now,
        },
        { merge: true }
      ),
  });

  // 2. All 14 Categories & ~130 Menu Products (sample PKR prices — fully editable)
  let productCount = 0;
  CATALOG_CATEGORIES.forEach((cat, cIdx) => {
    ops.push({
      apply: (b) =>
        b.set(doc(db, 'categories', cat.id), {
          name: cat.name,
          description: cat.desc,
          sortOrder: cIdx + 1,
          active: true,
          createdAt: now,
          updatedAt: now,
        }),
    });

    cat.items.forEach((item, iIdx) => {
      productCount += 1;
      const prodId = `prod_${cat.code.toLowerCase()}_${String(iIdx + 1).padStart(2, '0')}_${slugify(item.name).slice(0, 22)}`;
      const sku = `MK-${cat.code}-${String(iIdx + 1).padStart(2, '0')}`;
      ops.push({
        apply: (b) =>
          b.set(doc(db, 'products', prodId), {
            name: item.name,
            categoryId: cat.id,
            categoryName: cat.name,
            description: item.desc,
            price: item.price,
            costPrice: item.cost,
            imageUrl: item.img || cat.img,
            sku,
            available: true,
            popular: Boolean(item.popular),
            recommended: Boolean(item.recommended),
            variants: [],
            addOns: [],
            recipe: [],
            createdAt: now,
            updatedAt: now,
          }),
      });
    });
  });

  // 3. Dining Tables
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
    ops.push({
      apply: (b) =>
        b.set(doc(db, 'tables', t.id), {
          name: t.name,
          section: t.section,
          capacity: t.capacity,
          status: 'available',
          updatedAt: now,
        }),
    });
  }

  // Commit in safe chunks of 200 writes (well below Firestore's 500-write batch limit)
  try {
    const CHUNK = 200;
    for (let i = 0; i < ops.length; i += CHUNK) {
      const batch = writeBatch(db);
      ops.slice(i, i + CHUNK).forEach((op) => op.apply(batch));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'starter_catalog');
  }

  return { categoriesCount: CATALOG_CATEGORIES.length, productsCount: productCount };
}
