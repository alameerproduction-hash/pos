import React, { useMemo, useState } from 'react';
import { BookOpen, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { logAudit } from '../lib/audit';
import { db, generateSafeId, handleFirestoreError, OperationType, stripUndefined } from '../lib/firebase';
import { formatCurrency } from '../lib/format';
import { initializeStarterCatalog } from '../lib/seed';
import {
  BUILTIN_DISH_IMAGES,
  Category,
  Product,
  ProductAddOn,
  ProductVariant,
  RecipeItem,
} from '../types';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  DishImage,
  EmptyState,
  Field,
  inputClass,
  Modal,
  PageHeader,
  StatusText,
  Surface,
} from '../components/ui/Primitives';

export function MenuPage() {
  const { profile } = useAuth();
  const { categories, products, ingredients, settings } = useData();
  const { notify, confirm } = useToast();
  const currency = settings.currency || 'PKR';

  const [tab, setTab] = useState<'products' | 'categories'>('products');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [seeding, setSeeding] = useState(false);

  // Product modal
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pName, setPName] = useState('');
  const [pCatId, setPCatId] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pCost, setPCost] = useState('');
  const [pSku, setPSku] = useState('');
  const [pImage, setPImage] = useState(BUILTIN_DISH_IMAGES[0].url);
  const [pAvailable, setPAvailable] = useState(true);
  const [pPopular, setPPopular] = useState(false);
  const [pRecommended, setPRecommended] = useState(false);
  const [pVariants, setPVariants] = useState<ProductVariant[]>([]);
  const [pAddOns, setPAddOns] = useState<ProductAddOn[]>([]);
  const [pRecipe, setPRecipe] = useState<RecipeItem[]>([]);

  // Category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [cName, setCName] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [cSort, setCSort] = useState(1);
  const [cActive, setCActive] = useState(true);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.categoryName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, search, catFilter]);

  const openAddProduct = () => {
    setEditingProduct(null);
    setPName('');
    setPCatId(categories[0]?.id || '');
    setPDesc('');
    setPPrice('');
    setPCost('');
    setPSku('');
    setPImage(BUILTIN_DISH_IMAGES[0].url);
    setPAvailable(true);
    setPPopular(false);
    setPRecommended(false);
    setPVariants([]);
    setPAddOns([]);
    setPRecipe([]);
    setProdModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setPName(p.name);
    setPCatId(p.categoryId);
    setPDesc(p.description || '');
    setPPrice(String(p.price));
    setPCost(String(p.costPrice));
    setPSku(p.sku || '');
    setPImage(p.imageUrl || '');
    setPAvailable(p.available);
    setPPopular(Boolean(p.popular));
    setPRecommended(Boolean(p.recommended));
    setPVariants(p.variants || []);
    setPAddOns(p.addOns || []);
    setPRecipe(p.recipe || []);
    setProdModalOpen(true);
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const cat = categories.find((c) => c.id === pCatId);
    if (!pName.trim() || !cat) {
      notify('Enter product name and select a category', 'error');
      return;
    }
    const id = editingProduct?.id || generateSafeId('prod');
    const cleanVariants = pVariants.filter((v) => v.name.trim()).slice(0, 10);
    const cleanAddOns = pAddOns.filter((a) => a.name.trim()).slice(0, 15);
    const cleanRecipe = pRecipe.filter((r) => r.ingredientId && r.quantity > 0).slice(0, 20);

    const payload = stripUndefined({
      name: pName.trim().slice(0, 120),
      categoryId: cat.id,
      categoryName: cat.name.slice(0, 80),
      description: pDesc.trim().slice(0, 500),
      price: Math.max(0, Number(pPrice) || 0),
      costPrice: Math.max(0, Number(pCost) || 0),
      imageUrl: pImage.trim().slice(0, 500),
      sku: pSku.trim().slice(0, 40),
      available: pAvailable,
      popular: pPopular,
      recommended: pRecommended,
      variants: cleanVariants,
      addOns: cleanAddOns,
      recipe: cleanRecipe,
      updatedAt: serverTimestamp(),
      ...(editingProduct ? {} : { createdAt: serverTimestamp() }),
    });

    try {
      if (editingProduct) {
        await updateDoc(doc(db, 'products', id), payload);
        notify('Product updated', 'success');
      } else {
        await setDoc(doc(db, 'products', id), payload);
        notify('Product created', 'success');
      }
      if (profile) {
        void logAudit(profile, editingProduct ? 'product_updated' : 'product_created', 'Menu', pName.trim(), id);
      }
      setProdModalOpen(false);
    } catch (error) {
      handleFirestoreError(error, editingProduct ? OperationType.UPDATE : OperationType.CREATE, `products/${id}`);
    }
  };

  const toggleProductAvailable = async (p: Product) => {
    try {
      await updateDoc(doc(db, 'products', p.id), {
        available: !p.available,
        updatedAt: serverTimestamp(),
      });
      notify(`${p.name} marked ${!p.available ? 'available' : 'unavailable'}`, 'info');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${p.id}`);
    }
  };

  const deleteProduct = async (p: Product) => {
    const ok = await confirm({
      title: `Delete ${p.name}?`,
      message: 'This permanently removes the dish from the menu.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteDoc(doc(db, 'products', p.id));
      notify(`${p.name} deleted`, 'info');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${p.id}`);
    }
  };

  const openAddCategory = () => {
    setEditingCat(null);
    setCName('');
    setCDesc('');
    setCSort(categories.length + 1);
    setCActive(true);
    setCatModalOpen(true);
  };

  const openEditCategory = (c: Category) => {
    setEditingCat(c);
    setCName(c.name);
    setCDesc(c.description || '');
    setCSort(c.sortOrder);
    setCActive(c.active);
    setCatModalOpen(true);
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    const id = editingCat?.id || generateSafeId('cat');
    const payload = stripUndefined({
      name: cName.trim().slice(0, 80),
      description: cDesc.trim().slice(0, 240),
      sortOrder: Number(cSort) || 1,
      active: cActive,
      updatedAt: serverTimestamp(),
      ...(editingCat ? {} : { createdAt: serverTimestamp() }),
    });
    try {
      if (editingCat) {
        await updateDoc(doc(db, 'categories', id), payload);
        notify('Category updated', 'success');
      } else {
        await setDoc(doc(db, 'categories', id), payload);
        notify('Category created', 'success');
      }
      setCatModalOpen(false);
    } catch (error) {
      handleFirestoreError(error, editingCat ? OperationType.UPDATE : OperationType.CREATE, `categories/${id}`);
    }
  };

  const deleteCategory = async (c: Category) => {
    const ok = await confirm({
      title: `Delete category "${c.name}"?`,
      message: 'Existing products in this category will remain until reassigned.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteDoc(doc(db, 'categories', c.id));
      notify('Category deleted', 'info');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `categories/${c.id}`);
    }
  };

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <PageHeader
        title="Menu Management"
        subtitle="Manage dishes, categories, variants, add-ons, and linked ingredient recipes"
        actions={
          tab === 'products' ? (
            <button type="button" onClick={openAddProduct} className={btnPrimaryClass}>
              <Plus className="h-4 w-4" />
              Add Dish
            </button>
          ) : (
            <button type="button" onClick={openAddCategory} className={btnPrimaryClass}>
              <Plus className="h-4 w-4" />
              Add Category
            </button>
          )
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-black/5 dark:bg-white/5">
          <button
            type="button"
            onClick={() => setTab('products')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              tab === 'products'
                ? 'bg-white dark:bg-[#1E1E24] text-[#111114] dark:text-[#E8C96A] shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            Products ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('categories')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              tab === 'categories'
                ? 'bg-white dark:bg-[#1E1E24] text-[#111114] dark:text-[#E8C96A] shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            Categories ({categories.length})
          </button>
        </div>

        {tab === 'products' && (
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search menu…"
                className={`${inputClass} pl-9 py-2 w-56`}
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className={`${inputClass} py-2 w-44`}
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {tab === 'products' ? (
        <Surface className="overflow-hidden">
          {filteredProducts.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No menu items yet"
              description="Add dishes manually or load the complete 14-category starter catalog with editable sample PKR prices."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2.5">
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
                          `${res.categoriesCount} categories & ${res.productsCount} sample dishes created.`
                        );
                      } catch (err) {
                        notify('Failed to load catalog', 'error', err instanceof Error ? err.message : undefined);
                      } finally {
                        setSeeding(false);
                      }
                    }}
                    className={btnSecondaryClass}
                  >
                    {seeding ? 'Loading…' : 'Load 14-Category Catalog'}
                  </button>
                  <button type="button" onClick={openAddProduct} className={btnPrimaryClass}>
                    <Plus className="h-4 w-4" />
                    Add First Dish
                  </button>
                </div>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-black/[0.07] dark:border-white/[0.07] text-xs text-neutral-500 text-left">
                    <th className="py-3 px-5 font-medium">Dish</th>
                    <th className="py-3 px-3 font-medium">Category</th>
                    <th className="py-3 px-3 font-medium text-right">Price</th>
                    <th className="py-3 px-3 font-medium text-right">Cost</th>
                    <th className="py-3 px-3 font-medium">Recipe</th>
                    <th className="py-3 px-3 font-medium">Status</th>
                    <th className="py-3 px-5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
                  {filteredProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-3">
                          <DishImage src={p.imageUrl} alt={p.name} className="w-12 h-9 rounded-lg shrink-0" />
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{p.name}</p>
                            {p.sku && <p className="text-[11px] font-mono text-neutral-500">{p.sku}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-neutral-500">{p.categoryName}</td>
                      <td className="py-3 px-3 text-right font-mono text-xs font-semibold tabular-nums">
                        {formatCurrency(p.price, currency)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-xs text-neutral-500 tabular-nums">
                        {formatCurrency(p.costPrice, currency)}
                      </td>
                      <td className="py-3 px-3 text-xs text-neutral-500">
                        {p.recipe?.length ? `${p.recipe.length} ingredients` : '—'}
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => void toggleProductAvailable(p)}
                          className="cursor-pointer"
                        >
                          <StatusText
                            label={p.available ? 'Available' : 'Unavailable'}
                            tone={p.available ? 'green' : 'red'}
                          />
                        </button>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditProduct(p)}
                          className="p-1.5 text-neutral-500 hover:text-[#D4AF37] cursor-pointer"
                          aria-label="Edit dish"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteProduct(p)}
                          className="p-1.5 text-neutral-500 hover:text-[#E63946] cursor-pointer ml-1"
                          aria-label="Delete dish"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Surface>
      ) : (
        <Surface className="overflow-hidden">
          {categories.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No categories yet"
              description="Organize your menu into Burgers, Pizza, BBQ, Rice, Drinks, and custom sections."
              action={
                <button type="button" onClick={openAddCategory} className={btnPrimaryClass}>
                  Add Category
                </button>
              }
            />
          ) : (
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
              {categories.map((c) => (
                <div key={c.id} className="p-4 px-5 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs text-neutral-400">{String(c.sortOrder).padStart(2, '0')}</span>
                      <p className="font-semibold">{c.name}</p>
                      <StatusText label={c.active ? 'Active' : 'Hidden'} tone={c.active ? 'green' : 'neutral'} />
                    </div>
                    {c.description && <p className="text-xs text-neutral-500 mt-0.5 ml-7">{c.description}</p>}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditCategory(c)}
                      className="p-1.5 text-neutral-500 hover:text-[#D4AF37] cursor-pointer"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteCategory(c)}
                      className="p-1.5 text-neutral-500 hover:text-[#E63946] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Surface>
      )}

      {/* Product Modal */}
      <Modal
        open={prodModalOpen}
        onClose={() => setProdModalOpen(false)}
        title={editingProduct ? 'Edit Dish' : 'Add Menu Dish'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={(e) => void saveProduct(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Dish Name" required>
              <input type="text" required value={pName} onChange={(e) => setPName(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Category" required>
              <select required value={pCatId} onChange={(e) => setPCatId(e.target.value)} className={inputClass}>
                <option value="">Select…</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={`Selling Price (${currency})`} required>
              <input type="number" min="0" step="any" required value={pPrice} onChange={(e) => setPPrice(e.target.value)} className={`${inputClass} font-mono`} />
            </Field>
            <Field label={`Cost Price (${currency})`} required>
              <input type="number" min="0" step="any" required value={pCost} onChange={(e) => setPCost(e.target.value)} className={`${inputClass} font-mono`} />
            </Field>
            <Field label="SKU">
              <input type="text" value={pSku} onChange={(e) => setPSku(e.target.value)} className={`${inputClass} font-mono`} placeholder="MK-001" />
            </Field>
            <Field label="Status">
              <select value={pAvailable ? 'yes' : 'no'} onChange={(e) => setPAvailable(e.target.value === 'yes')} className={inputClass}>
                <option value="yes">Available</option>
                <option value="no">Unavailable</option>
              </select>
            </Field>
            <Field label="Popular Highlight">
              <select value={pPopular ? 'yes' : 'no'} onChange={(e) => setPPopular(e.target.value === 'yes')} className={inputClass}>
                <option value="no">Standard</option>
                <option value="yes">Signature / Popular Pick</option>
              </select>
            </Field>
            <Field label="Chef Recommended">
              <select value={pRecommended ? 'yes' : 'no'} onChange={(e) => setPRecommended(e.target.value === 'yes')} className={inputClass}>
                <option value="no">Standard</option>
                <option value="yes">Recommended Pick</option>
              </select>
            </Field>
          </div>

          <Field label="Description">
            <textarea rows={2} value={pDesc} onChange={(e) => setPDesc(e.target.value)} className={inputClass} />
          </Field>

          <Field label="Product Photo (Select Studio Photo or Paste URL)">
            <input type="text" value={pImage} onChange={(e) => setPImage(e.target.value)} className={`${inputClass} text-xs mb-2`} />
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {BUILTIN_DISH_IMAGES.map((img) => (
                <button
                  key={img.url}
                  type="button"
                  onClick={() => setPImage(img.url)}
                  className={`w-16 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                    pImage === img.url ? 'border-[#D4AF37]' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                  title={img.label}
                >
                  <img src={img.url} alt={img.label} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </Field>

          {/* Variants */}
          <div className="pt-2 border-t border-black/[0.07] dark:border-white/[0.07] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-500">Variants (Max 10)</span>
              <button
                type="button"
                onClick={() =>
                  setPVariants((prev) => [
                    ...prev.slice(0, 9),
                    { id: generateSafeId('v'), name: '', priceDelta: 0 },
                  ])
                }
                className="text-xs text-[#9F7A13] dark:text-[#D4AF37] hover:underline cursor-pointer"
              >
                + Add Variant
              </button>
            </div>
            {pVariants.map((v, i) => (
              <div key={v.id} className="flex gap-2">
                <input
                  placeholder="Size / Portion"
                  value={v.name}
                  onChange={(e) => {
                    const next = [...pVariants];
                    next[i] = { ...next[i], name: e.target.value };
                    setPVariants(next);
                  }}
                  className={`${inputClass} py-1.5 text-xs flex-1`}
                />
                <input
                  type="number"
                  placeholder="Price +/-"
                  value={v.priceDelta}
                  onChange={(e) => {
                    const next = [...pVariants];
                    next[i] = { ...next[i], priceDelta: Number(e.target.value) || 0 };
                    setPVariants(next);
                  }}
                  className={`${inputClass} py-1.5 text-xs w-28 font-mono`}
                />
                <button type="button" onClick={() => setPVariants((prev) => prev.filter((_, idx) => idx !== i))} className="p-1.5 text-neutral-400 hover:text-[#E63946] cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Add-ons */}
          <div className="pt-2 border-t border-black/[0.07] dark:border-white/[0.07] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-500">Toppings / Add-ons (Max 15)</span>
              <button
                type="button"
                onClick={() =>
                  setPAddOns((prev) => [
                    ...prev.slice(0, 14),
                    { id: generateSafeId('a'), name: '', price: 0 },
                  ])
                }
                className="text-xs text-[#9F7A13] dark:text-[#D4AF37] hover:underline cursor-pointer"
              >
                + Add Topping
              </button>
            </div>
            {pAddOns.map((a, i) => (
              <div key={a.id} className="flex gap-2">
                <input
                  placeholder="Extra cheese, Naan…"
                  value={a.name}
                  onChange={(e) => {
                    const next = [...pAddOns];
                    next[i] = { ...next[i], name: e.target.value };
                    setPAddOns(next);
                  }}
                  className={`${inputClass} py-1.5 text-xs flex-1`}
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Price"
                  value={a.price}
                  onChange={(e) => {
                    const next = [...pAddOns];
                    next[i] = { ...next[i], price: Math.max(0, Number(e.target.value) || 0) };
                    setPAddOns(next);
                  }}
                  className={`${inputClass} py-1.5 text-xs w-28 font-mono`}
                />
                <button type="button" onClick={() => setPAddOns((prev) => prev.filter((_, idx) => idx !== i))} className="p-1.5 text-neutral-400 hover:text-[#E63946] cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Linked Recipe */}
          <div className="pt-2 border-t border-black/[0.07] dark:border-white/[0.07] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-500">Recipe Ingredients (Auto-deducted on sale)</span>
              <button
                type="button"
                onClick={() => {
                  const first = ingredients[0];
                  if (!first) {
                    notify('Add ingredients in Inventory first', 'info');
                    return;
                  }
                  setPRecipe((prev) => [
                    ...prev.slice(0, 19),
                    { ingredientId: first.id, ingredientName: first.name, quantity: 1, unit: first.unit },
                  ]);
                }}
                className="text-xs text-[#9F7A13] dark:text-[#D4AF37] hover:underline cursor-pointer"
              >
                + Link Ingredient
              </button>
            </div>
            {pRecipe.map((r, i) => (
              <div key={i} className="flex gap-2">
                <select
                  value={r.ingredientId}
                  onChange={(e) => {
                    const ing = ingredients.find((x) => x.id === e.target.value);
                    if (!ing) return;
                    const next = [...pRecipe];
                    next[i] = { ...next[i], ingredientId: ing.id, ingredientName: ing.name, unit: ing.unit };
                    setPRecipe(next);
                  }}
                  className={`${inputClass} py-1.5 text-xs flex-1`}
                >
                  {ingredients.map((ing) => (
                    <option key={ing.id} value={ing.id}>
                      {ing.name} ({ing.unit})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  value={r.quantity}
                  onChange={(e) => {
                    const next = [...pRecipe];
                    next[i] = { ...next[i], quantity: Math.max(0, Number(e.target.value) || 0) };
                    setPRecipe(next);
                  }}
                  className={`${inputClass} py-1.5 text-xs w-24 font-mono`}
                />
                <button type="button" onClick={() => setPRecipe((prev) => prev.filter((_, idx) => idx !== i))} className="p-1.5 text-neutral-400 hover:text-[#E63946] cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setProdModalOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryClass}>
              Save Dish
            </button>
          </div>
        </form>
      </Modal>

      {/* Category Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? 'Edit Category' : 'Add Menu Category'}
      >
        <form onSubmit={(e) => void saveCategory(e)} className="space-y-4">
          <Field label="Category Name" required>
            <input type="text" required value={cName} onChange={(e) => setCName(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Description">
            <input type="text" value={cDesc} onChange={(e) => setCDesc(e.target.value)} className={inputClass} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Sort Order">
              <input type="number" value={cSort} onChange={(e) => setCSort(Number(e.target.value))} className={`${inputClass} font-mono`} />
            </Field>
            <Field label="Visibility">
              <select value={cActive ? 'yes' : 'no'} onChange={(e) => setCActive(e.target.value === 'yes')} className={inputClass}>
                <option value="yes">Active</option>
                <option value="no">Hidden</option>
              </select>
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCatModalOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryClass}>
              Save Category
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
