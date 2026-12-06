import type {
  CategoryIconKind,
  InventorySortOption,
  InventoryStockFilter,
  ProductItem,
} from '../types/wopy';
import { formatDebtAmount, normalizeSearchText } from './debtLogic';

export type InventoryBadgeTone = 'green' | 'amber' | 'red' | 'preorder';

export interface InventoryBadgeInfo {
  label: string;
  tone: InventoryBadgeTone;
  status: Exclude<InventoryStockFilter, 'all'>;
}

export interface InventoryKpis {
  outOfStockCount: number;
  preorderCount: number;
  outOfStockProducts: ProductItem[];
  preorderProducts: ProductItem[];
}

export interface InventoryFilterCriteria {
  query: string;
  stockFilter: InventoryStockFilter;
  category: string; // 'Todas' or category name
  sortBy: InventorySortOption;
}

export interface InventoryFilterCounts {
  stock: Record<InventoryStockFilter, number>;
  category: Record<string, number>;
}

export interface CreateProductInput {
  name: string;
  category: string;
  price: number;
  stock: number;
  sizes?: string;
  isPreorder?: boolean;
  imageUrl?: string;
}

export const DEFAULT_INVENTORY_PRODUCTS: ProductItem[] = [
  {
    id: 'prod_adidas',
    name: 'Zapatos Adidas',
    category: 'Calzado',
    price: 120,
    sizes: '38, 39, 40, 41',
    stock: 2,
    isPreorder: false,
    createdAt: '2026-12-04T12:04:00.000Z',
  },
  {
    id: 'prod_nike',
    name: 'Zapatos Nike',
    category: 'Calzado',
    price: 130,
    sizes: '37, 38, 39, 40, 42',
    stock: 8,
    isPreorder: false,
    createdAt: '2026-12-04T12:03:00.000Z',
  },
  {
    id: 'prod_puma',
    name: 'Zapatos Puma',
    category: 'Calzado',
    price: 90,
    sizes: '38, 40',
    stock: 1,
    isPreorder: false,
    createdAt: '2026-12-04T12:02:00.000Z',
  },
  {
    id: 'prod_jordan',
    name: 'Zapatos Air Jordan',
    category: 'Calzado',
    price: 78,
    sizes: '39, 41',
    stock: 0,
    isPreorder: false,
    createdAt: '2026-12-04T12:01:00.000Z',
  },
  {
    id: 'prod_chaqueta_denim',
    name: 'Chaqueta Denim Oversize',
    category: 'Ropa',
    price: 85,
    sizes: 'S, M, L',
    stock: 0,
    isPreorder: true,
    createdAt: '2026-12-04T12:00:00.000Z',
  },
  {
    id: 'prod_perfume_floral',
    name: 'Perfume Floral Elegance',
    category: 'Perfumes',
    price: 55,
    sizes: '100 ml',
    stock: 0,
    isPreorder: true,
    createdAt: '2026-12-04T11:59:00.000Z',
  },
  {
    id: 'prod_bolso_minimal',
    name: 'Bolso Crossbody Minimal',
    category: 'Accesorios',
    price: 65,
    sizes: 'Única',
    stock: 0,
    isPreorder: true,
    createdAt: '2026-12-04T11:58:00.000Z',
  },
];

export const BASE_INVENTORY_CATEGORIES = [
  'Calzado',
  'Ropa',
  'Accesorios',
  'Perfumes',
];

const CATEGORY_KEYWORD_RULES: Array<{
  kind: CategoryIconKind;
  keywords: string[];
}> = [
  {
    kind: 'shoe',
    keywords: [
      'zapato',
      'calzado',
      'tenis',
      'sneaker',
      'bota',
      'sandalia',
      'tacon',
      'chancla',
      'botin',
      'zapatilla',
    ],
  },
  {
    kind: 'pants',
    keywords: [
      'pantalon',
      'jean',
      'short',
      'bermuda',
      'legging',
      'falda',
      'jogger',
    ],
  },
  {
    kind: 'hat',
    keywords: ['gorra', 'sombrero', 'boina', 'visera', 'cachucha'],
  },
  {
    kind: 'perfume',
    keywords: [
      'perfume',
      'locion',
      'fragancia',
      'colonia',
      'esencia',
      'splash',
      'aroma',
    ],
  },
  {
    kind: 'watch',
    keywords: [
      'reloj',
      'accesorio',
      'joya',
      'anillo',
      'pulsera',
      'collar',
      'arete',
      'zarcillo',
      'lente',
      'gafa',
    ],
  },
  {
    kind: 'bag',
    keywords: [
      'bolso',
      'cartera',
      'mochila',
      'morral',
      'billetera',
      'bandolera',
      'rinonera',
      'crossbody',
    ],
  },
  {
    kind: 'shirt',
    keywords: [
      'camisa',
      'ropa',
      'blusa',
      'franela',
      'camiseta',
      'polo',
      'sueter',
      'chaqueta',
      'vestido',
      'prenda',
      'abrigo',
      'hoodie',
      'top',
    ],
  },
];

export function resolveCategoryIconKind(
  category?: string,
  itemName?: string
): CategoryIconKind {
  const combined = normalizeSearchText(`${category ?? ''} ${itemName ?? ''}`);
  if (!combined) return 'tag';

  for (const rule of CATEGORY_KEYWORD_RULES) {
    if (rule.keywords.some((kw) => combined.includes(kw))) {
      return rule.kind;
    }
  }

  return 'tag';
}

export function getProductBadgeInfo(product: ProductItem): InventoryBadgeInfo {
  if (product.isPreorder) {
    return {
      label: 'Pre-orden',
      tone: 'preorder',
      status: 'preorder',
    };
  }

  const qty = Math.max(0, Math.round(Number.isFinite(product.stock) ? product.stock : 0));

  if (qty === 0) {
    return {
      label: 'Agotado',
      tone: 'red',
      status: 'out_of_stock',
    };
  }

  if (qty <= 4) {
    return {
      label: `Disponible ${qty}`,
      tone: 'amber',
      status: 'low',
    };
  }

  return {
    label: `Disponible ${qty}`,
    tone: 'green',
    status: 'available',
  };
}

export function formatProductPrice(price: number): string {
  return `$${formatDebtAmount(Math.max(0, price))}`;
}

export function calculateInventoryKpis(products: ProductItem[]): InventoryKpis {
  const outOfStockProducts: ProductItem[] = [];
  const preorderProducts: ProductItem[] = [];

  for (const product of products) {
    if (product.isPreorder) {
      preorderProducts.push(product);
    } else if (Math.max(0, Math.round(product.stock || 0)) === 0) {
      outOfStockProducts.push(product);
    }
  }

  return {
    outOfStockCount: outOfStockProducts.length,
    preorderCount: preorderProducts.length,
    outOfStockProducts,
    preorderProducts,
  };
}

export function extractInventoryCategories(
  products: ProductItem[],
  customCategories: string[] = [],
  includeBaseDefaults = true
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  const pushCategory = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    const key = normalizeSearchText(clean);
    if (seen.has(key)) return;
    seen.add(key);
    result.push(clean);
  };

  for (const prod of products) {
    pushCategory(prod.category);
  }

  for (const custom of customCategories) {
    pushCategory(custom);
  }

  if (includeBaseDefaults) {
    for (const baseCat of BASE_INVENTORY_CATEGORIES) {
      pushCategory(baseCat);
    }
  }

  return result;
}

export function matchesInventoryStockFilter(
  product: ProductItem,
  stockFilter: InventoryStockFilter
): boolean {
  if (stockFilter === 'all') return true;
  if (stockFilter === 'preorder') return Boolean(product.isPreorder);
  if (product.isPreorder) return false;

  const qty = Math.max(0, Math.round(product.stock || 0));
  if (stockFilter === 'available') return qty > 0;
  if (stockFilter === 'low') return qty >= 1 && qty <= 4;
  if (stockFilter === 'out_of_stock') return qty === 0;
  return true;
}

export function filterAndSortInventory(
  products: ProductItem[],
  criteria: InventoryFilterCriteria
): ProductItem[] {
  const normalizedQuery = normalizeSearchText(criteria.query);
  const normalizedCat =
    criteria.category && criteria.category !== 'Todas'
      ? normalizeSearchText(criteria.category)
      : '';

  const filtered = products.filter((product) => {
    if (
      normalizedQuery &&
      !normalizeSearchText(product.name).includes(normalizedQuery) &&
      !normalizeSearchText(product.category).includes(normalizedQuery)
    ) {
      return false;
    }

    if (!matchesInventoryStockFilter(product, criteria.stockFilter)) {
      return false;
    }

    if (normalizedCat && normalizeSearchText(product.category) !== normalizedCat) {
      return false;
    }

    return true;
  });

  if (criteria.sortBy === 'recent') {
    return filtered;
  }

  return [...filtered].sort((a, b) => {
    if (criteria.sortBy === 'lowest_stock') {
      const stockA = a.isPreorder ? Number.MAX_SAFE_INTEGER : Math.max(0, a.stock);
      const stockB = b.isPreorder ? Number.MAX_SAFE_INTEGER : Math.max(0, b.stock);
      if (stockA !== stockB) return stockA - stockB;
      return a.name.localeCompare(b.name, 'es');
    }

    if (criteria.sortBy === 'highest_price') {
      return b.price - a.price;
    }

    if (criteria.sortBy === 'lowest_price') {
      return a.price - b.price;
    }

    return 0;
  });
}

export function getInventoryFilterCounts(
  products: ProductItem[],
  criteria: Pick<InventoryFilterCriteria, 'query' | 'stockFilter' | 'category'>,
  categories: string[]
): InventoryFilterCounts {
  const stockOptions: InventoryStockFilter[] = [
    'all',
    'available',
    'low',
    'out_of_stock',
    'preorder',
  ];

  const stock = {} as Record<InventoryStockFilter, number>;
  for (const opt of stockOptions) {
    stock[opt] = filterAndSortInventory(products, {
      query: criteria.query,
      stockFilter: opt,
      category: criteria.category,
      sortBy: 'recent',
    }).length;
  }

  const category: Record<string, number> = {
    Todas: filterAndSortInventory(products, {
      query: criteria.query,
      stockFilter: criteria.stockFilter,
      category: 'Todas',
      sortBy: 'recent',
    }).length,
  };

  for (const cat of categories) {
    category[cat] = filterAndSortInventory(products, {
      query: criteria.query,
      stockFilter: criteria.stockFilter,
      category: cat,
      sortBy: 'recent',
    }).length;
  }

  return { stock, category };
}

export function createProductRecord(
  existing: ProductItem[],
  input: CreateProductInput,
  now = new Date()
): ProductItem[] {
  const name = input.name.trim();
  const category = input.category.trim() || 'Ropa';
  const price = Math.max(0, Math.round((Number(input.price) || 0) * 100) / 100);
  const isPreorder = Boolean(input.isPreorder);
  const stock = isPreorder
    ? 0
    : Math.max(0, Math.round(Number.isFinite(input.stock) ? input.stock : 0));

  if (!name) {
    throw new Error('Ingresa el nombre del producto.');
  }

  const created: ProductItem = {
    id: `prod_${now.getTime().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    category,
    price,
    sizes: input.sizes?.trim() || 'Única',
    stock,
    isPreorder,
    imageUrl: input.imageUrl?.trim() || undefined,
    createdAt: now.toISOString(),
  };

  return [created, ...existing];
}

export function restockProductRecord(
  products: ProductItem[],
  productId: string,
  newStockQuantity: number
): ProductItem[] {
  const safeStock = Math.max(1, Math.round(newStockQuantity || 1));
  return products.map((product) =>
    product.id === productId
      ? { ...product, stock: safeStock, isPreorder: false }
      : product
  );
}

export function adjustProductStockRecord(
  products: ProductItem[],
  productId: string,
  delta: number
): ProductItem[] {
  return products.map((product) => {
    if (product.id !== productId) return product;
    const nextStock = Math.max(0, Math.round((product.stock || 0) + delta));
    return {
      ...product,
      stock: nextStock,
      isPreorder: nextStock > 0 ? false : product.isPreorder,
    };
  });
}

export function markPreorderReceivedRecord(
  products: ProductItem[],
  productId: string,
  receivedUnits = 5
): ProductItem[] {
  const qty = Math.max(1, Math.round(receivedUnits || 1));
  return products.map((product) =>
    product.id === productId
      ? { ...product, isPreorder: false, stock: qty }
      : product
  );
}
