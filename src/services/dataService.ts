import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { isSafeStoragePath, sanitizeFileName, toSafeExternalUrl } from '../lib/format';
import { createSeedDatabase } from '../data/seedData';
import type { AppDatabase, OrderItem, ProductRelease } from '../types';
import type {
  CouponRow,
  DepositRequestRow,
  OrderItemRow,
  OrderRow,
  ProductReleaseRow,
  ProductRow,
  ProfileRow,
  ShopSettingsRow,
  UserLibraryRow,
  WalletTransactionRow,
} from '../types/database';

const STORAGE_VERSION = 'v2';
const STORAGE_KEY = `modforge_db:${STORAGE_VERSION}`;
const LEGACY_STORAGE_KEY = 'modforge_db_v1';
const AUTH_KEY = `modforge_uid:${STORAGE_VERSION}`;
const LEGACY_AUTH_KEY = 'modforge_current_user_id_v1';

// Module-level read cache to avoid repeated synchronous localStorage JSON.parse (`js-cache-storage`)
let cachedLocalDb: AppDatabase | null = null;
let cachedSavedUid: string | null | undefined = undefined;

function isValidAppDatabase(candidate: unknown): candidate is AppDatabase {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Record<string, unknown>;
  return (
    Array.isArray(obj.users) &&
    Array.isArray(obj.products) &&
    Array.isArray(obj.releases) &&
    Array.isArray(obj.coupons) &&
    Array.isArray(obj.orders) &&
    Array.isArray(obj.library) &&
    Array.isArray(obj.deposits) &&
    Array.isArray(obj.transactions) &&
    typeof obj.settings === 'object' &&
    obj.settings !== null
  );
}

export function loadLocalDatabase(): AppDatabase {
  if (cachedLocalDb) return cachedLocalDb;

  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    // Transparent migration from v1 key if present (`client-localstorage-schema`)
    if (!raw) {
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) {
        raw = legacy;
        localStorage.setItem(STORAGE_KEY, legacy);
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
    }

    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidAppDatabase(parsed)) {
        cachedLocalDb = parsed;
        return parsed;
      }
    }
  } catch {
    // Fallback to seed on private browsing or corrupt data
  }

  const seed = createSeedDatabase();
  saveLocalDatabase(seed);
  return seed;
}

export function saveLocalDatabase(db: AppDatabase): void {
  cachedLocalDb = db;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Quota exceeded or disabled storage
  }
}

export function resetLocalDatabase(): AppDatabase {
  const seed = createSeedDatabase();
  saveLocalDatabase(seed);
  return seed;
}

export function loadSavedUserId(): string | null {
  if (cachedSavedUid !== undefined) return cachedSavedUid;
  try {
    let uid = localStorage.getItem(AUTH_KEY);
    if (!uid) {
      const legacy = localStorage.getItem(LEGACY_AUTH_KEY);
      if (legacy) {
        uid = legacy;
        localStorage.setItem(AUTH_KEY, legacy);
        localStorage.removeItem(LEGACY_AUTH_KEY);
      }
    }
    cachedSavedUid = uid;
    return uid;
  } catch {
    cachedSavedUid = null;
    return null;
  }
}

export function saveUserId(userId: string | null): void {
  cachedSavedUid = userId;
  try {
    if (userId) {
      localStorage.setItem(AUTH_KEY, userId);
    } else {
      localStorage.removeItem(AUTH_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Hydrates full workspace state from Supabase using explicit column projections,
 * parallel queries (`async-parallel`), and O(1) Map indexing (`js-index-maps`).
 */
export async function fetchSupabaseDatabase(): Promise<AppDatabase | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  try {
    const [
      productsRes,
      releasesRes,
      couponsRes,
      profilesRes,
      ordersRes,
      orderItemsRes,
      libraryRes,
      depositsRes,
      transactionsRes,
      settingsRes,
    ] = await Promise.all([
      supabase
        .from('products')
        .select(
          'id,slug,name,short_description,description,category,platform,target_name,price,original_price,status,status_note,is_featured,is_published,cover_url,current_version,total_downloads,requirements,features,created_at,updated_at',
        )
        .order('created_at', { ascending: false })
        .returns<ProductRow[]>(),
      supabase
        .from('product_releases')
        .select(
          'id,product_id,version,release_notes,changes,file_name,file_size,file_url,sha256,is_latest,released_at',
        )
        .order('released_at', { ascending: false })
        .returns<ProductReleaseRow[]>(),
      supabase
        .from('coupons')
        .select(
          'id,code,description,discount_type,discount_value,min_order_amount,max_discount_amount,max_uses,used_count,expires_at,is_active,created_at',
        )
        .order('created_at', { ascending: false })
        .returns<CouponRow[]>(),
      supabase
        .from('profiles')
        .select('id,email,full_name,role,status,balance,created_at,last_active_at')
        .order('created_at', { ascending: false })
        .returns<ProfileRow[]>(),
      supabase
        .from('orders')
        .select('id,order_code,user_id,subtotal,discount_amount,total_amount,coupon_code,status,created_at')
        .order('created_at', { ascending: false })
        .returns<OrderRow[]>(),
      supabase
        .from('order_items')
        .select(
          'id,order_id,product_id,product_name,product_slug,category,price_at_purchase,version_at_purchase',
        )
        .returns<OrderItemRow[]>(),
      supabase
        .from('user_library')
        .select('id,user_id,product_id,order_id,unlocked_at')
        .returns<UserLibraryRow[]>(),
      supabase
        .from('deposit_requests')
        .select(
          'id,deposit_code,user_id,amount,bank_code,account_no,transfer_content,status,note,processed_by,processed_at,created_at',
        )
        .order('created_at', { ascending: false })
        .returns<DepositRequestRow[]>(),
      supabase
        .from('wallet_transactions')
        .select(
          'id,user_id,type,amount,balance_before,balance_after,reference_code,note,created_at',
        )
        .order('created_at', { ascending: false })
        .returns<WalletTransactionRow[]>(),
      supabase
        .from('shop_settings')
        .select(
          'id,brand_name,tagline,bank_code,bank_name,account_no,account_name,transfer_prefix,support_telegram,support_discord,announcement',
        )
        .eq('id', 1)
        .maybeSingle<ShopSettingsRow>(),
    ]);

    if (productsRes.error) return null;

    const seed = createSeedDatabase();
    const profiles = profilesRes.data ?? [];
    const profileMap = new Map<string, ProfileRow>(profiles.map((p) => [p.id, p]));

    // Group order items in a single O(N) pass (`js-index-maps`)
    const itemsByOrderId = new Map<string, OrderItem[]>();
    for (const row of orderItemsRes.data ?? []) {
      const list = itemsByOrderId.get(row.order_id);
      const item: OrderItem = {
        id: row.id,
        productId: row.product_id,
        productName: row.product_name,
        productSlug: row.product_slug,
        category: row.category,
        priceAtPurchase: Number(row.price_at_purchase),
        versionAtPurchase: row.version_at_purchase,
      };
      if (list) {
        list.push(item);
      } else {
        itemsByOrderId.set(row.order_id, [item]);
      }
    }

    const settingsRow = settingsRes.data;

    return {
      settings: settingsRow
        ? {
            brandName: settingsRow.brand_name,
            tagline: settingsRow.tagline,
            bankCode: settingsRow.bank_code,
            bankName: settingsRow.bank_name,
            accountNo: settingsRow.account_no,
            accountName: settingsRow.account_name,
            transferPrefix: settingsRow.transfer_prefix,
            supportTelegram: settingsRow.support_telegram,
            supportDiscord: settingsRow.support_discord,
            announcement: settingsRow.announcement,
          }
        : seed.settings,
      users: profiles.map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.full_name,
        role: u.role,
        status: u.status,
        balance: Number(u.balance ?? 0),
        createdAt: u.created_at,
        lastActiveAt: u.last_active_at ?? u.created_at,
      })),
      products: (productsRes.data ?? []).map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        shortDescription: p.short_description,
        description: p.description,
        category: p.category,
        platform: p.platform,
        targetName: p.target_name,
        price: Number(p.price),
        originalPrice: p.original_price !== null ? Number(p.original_price) : undefined,
        status: p.status,
        statusNote: p.status_note ?? undefined,
        isFeatured: p.is_featured,
        isPublished: p.is_published,
        coverUrl: p.cover_url,
        currentVersion: p.current_version,
        totalDownloads: p.total_downloads,
        requirements: p.requirements,
        features: Array.isArray(p.features) ? p.features : [],
        createdAt: p.created_at,
        updatedAt: p.updated_at,
      })),
      releases: (releasesRes.data ?? []).map((r) => ({
        id: r.id,
        productId: r.product_id,
        version: r.version,
        releaseNotes: r.release_notes,
        changes: Array.isArray(r.changes) ? r.changes : [],
        fileName: r.file_name,
        fileSize: r.file_size,
        fileUrl: r.file_url,
        sha256: r.sha256,
        isLatest: r.is_latest,
        releasedAt: r.released_at,
      })),
      coupons: (couponsRes.data ?? []).map((c) => ({
        id: c.id,
        code: c.code,
        description: c.description,
        discountType: c.discount_type,
        discountValue: Number(c.discount_value),
        minOrderAmount: Number(c.min_order_amount ?? 0),
        maxDiscountAmount: c.max_discount_amount !== null ? Number(c.max_discount_amount) : undefined,
        maxUses: c.max_uses,
        usedCount: c.used_count,
        expiresAt: c.expires_at,
        isActive: c.is_active,
        createdAt: c.created_at,
      })),
      orders: (ordersRes.data ?? []).map((o) => {
        const owner = profileMap.get(o.user_id);
        return {
          id: o.id,
          orderCode: o.order_code,
          userId: o.user_id,
          userEmail: owner?.email ?? '',
          userName: owner?.full_name ?? 'Khách hàng',
          subtotal: Number(o.subtotal),
          discountAmount: Number(o.discount_amount ?? 0),
          totalAmount: Number(o.total_amount),
          couponCode: o.coupon_code ?? undefined,
          status: o.status,
          items: itemsByOrderId.get(o.id) ?? [],
          createdAt: o.created_at,
        };
      }),
      library: (libraryRes.data ?? []).map((l) => ({
        id: l.id,
        userId: l.user_id,
        productId: l.product_id,
        orderId: l.order_id,
        unlockedAt: l.unlocked_at,
      })),
      deposits: (depositsRes.data ?? []).map((d) => {
        const owner = profileMap.get(d.user_id);
        const processor = d.processed_by ? profileMap.get(d.processed_by) : undefined;
        return {
          id: d.id,
          depositCode: d.deposit_code,
          userId: d.user_id,
          userEmail: owner?.email ?? '',
          userName: owner?.full_name ?? 'Khách hàng',
          amount: Number(d.amount),
          bankCode: d.bank_code,
          accountNo: d.account_no,
          transferContent: d.transfer_content,
          status: d.status,
          note: d.note ?? undefined,
          processedBy: processor?.full_name ?? d.processed_by ?? undefined,
          processedAt: d.processed_at ?? undefined,
          createdAt: d.created_at,
        };
      }),
      transactions: (transactionsRes.data ?? []).map((t) => {
        const owner = profileMap.get(t.user_id);
        return {
          id: t.id,
          userId: t.user_id,
          userEmail: owner?.email ?? '',
          userName: owner?.full_name ?? 'Khách hàng',
          type: t.type,
          amount: Number(t.amount),
          balanceBefore: Number(t.balance_before),
          balanceAfter: Number(t.balance_after),
          referenceCode: t.reference_code,
          note: t.note,
          createdAt: t.created_at,
        };
      }),
    };
  } catch {
    return null;
  }
}

export async function triggerReleaseDownload(
  productName: string,
  release: ProductRelease,
  brandName: string,
): Promise<void> {
  const trimmedUrl = release.fileUrl.trim();

  if (isSupabaseConfigured && supabase && isSafeStoragePath(trimmedUrl)) {
    const { data, error } = await supabase.storage
      .from('releases')
      .createSignedUrl(trimmedUrl, 60);
    if (!error && data?.signedUrl) {
      const safeSigned = toSafeExternalUrl(data.signedUrl, '');
      if (safeSigned) {
        window.open(safeSigned, '_blank', 'noopener,noreferrer');
        return;
      }
    }
  }

  const safeExternalUrl = toSafeExternalUrl(trimmedUrl, '');
  if (safeExternalUrl) {
    window.open(safeExternalUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  const manifestLines = [
    `==========================================================`,
    `${brandName.toUpperCase()} — GÓI PHÂN PHỐI PHẦN MỀM CHÍNH THỨC`,
    `==========================================================`,
    `Sản phẩm       : ${productName}`,
    `Phiên bản      : ${release.version}`,
    `Tên gói file   : ${release.fileName}`,
    `Dung lượng     : ${release.fileSize}`,
    `Ngày phát hành : ${new Date(release.releasedAt).toLocaleString('vi-VN')}`,
    `SHA-256        : ${release.sha256}`,
    ``,
    `GHI CHÚ PHÁT HÀNH:`,
    release.releaseNotes,
    ``,
    `CHI TIẾT THAY ĐỔI (CHANGELOG):`,
    ...release.changes.map((c) => `  - [${c.type.toUpperCase()}] ${c.text}`),
    ``,
    `Lưu ý: Đây là tệp mô phỏng trong Chế độ Demo Local.`,
    `Khi kết nối Supabase Storage (bucket 'releases'), nút tải sẽ tự động cấp Signed URL tải file ${release.fileName} thực tế.`,
  ];

  const blob = new Blob([manifestLines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFileName(release.fileName).replace(/\.zip$/i, '')}_Manifest.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
