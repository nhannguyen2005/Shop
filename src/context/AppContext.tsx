import React, { createContext, use, useCallback, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  fetchSupabaseDatabase,
  loadLocalDatabase,
  loadSavedUserId,
  resetLocalDatabase,
  saveLocalDatabase,
  saveUserId,
  triggerReleaseDownload,
} from '../services/dataService';
import {
  formatVND,
  isSafeStoragePath,
  MAX_DEPOSIT_AMOUNT,
  MIN_DEPOSIT_AMOUNT,
  randomAlphanumeric,
  sanitizeFileName,
  slugify,
  toSafeAssetUrl,
  toSafeExternalUrl,
} from '../lib/format';
import { useToasts } from './ToastContext';
import type {
  ActionResult,
  AppDatabase,
  ChangelogEntry,
  Coupon,
  CouponValidationResult,
  DepositRequest,
  Order,
  Product,
  ProductCategory,
  ProductRelease,
  ShopSettings,
  ToolStatus,
  UserProfile,
  UserRole,
} from '../types';

export interface ProductFormInput {
  name: string;
  slug?: string;
  shortDescription: string;
  description: string;
  category: ProductCategory;
  platform: string;
  targetName: string;
  price: number;
  originalPrice?: number;
  status: ToolStatus;
  statusNote?: string;
  isFeatured: boolean;
  isPublished: boolean;
  coverUrl: string;
  requirements: string;
  features: string[];
}

export interface ReleaseFormInput {
  version: string;
  releaseNotes: string;
  changes: ChangelogEntry[];
  fileName: string;
  fileSize: string;
  fileUrl: string;
  sha256: string;
}

export interface CouponFormInput {
  code: string;
  description: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number;
  maxUses: number;
  expiresAt: string;
  isActive: boolean;
}

interface CartContextValue {
  readonly cartProductIds: readonly string[];
  readonly cartProductIdSet: ReadonlySet<string>;
  readonly isCartOpen: boolean;
  readonly setCartOpen: (open: boolean) => void;
  readonly addToCart: (productId: string) => void;
  readonly removeFromCart: (productId: string) => void;
  readonly clearCart: () => void;
}

interface AppContextValue {
  readonly db: AppDatabase;
  readonly mode: 'supabase' | 'demo';
  readonly loading: boolean;
  readonly currentUser: UserProfile | null;
  readonly ownedProductIds: ReadonlySet<string>;
  readonly productByIdMap: ReadonlyMap<string, Product>;
  readonly releasesByProductIdMap: ReadonlyMap<string, readonly ProductRelease[]>;

  // Auth
  readonly login: (email: string, password: string) => Promise<ActionResult>;
  readonly register: (
    fullName: string,
    email: string,
    password: string,
  ) => Promise<ActionResult>;
  readonly logout: () => Promise<void>;
  readonly quickSwitchDemoUser: (role: 'admin' | 'user') => void;

  // Checkout & Coupons
  readonly validateCoupon: (code: string, subtotal: number) => CouponValidationResult;
  readonly checkoutWithWallet: (
    productIds: readonly string[],
    couponCode?: string,
  ) => Promise<ActionResult<Order | undefined>>;

  // Wallet, Telegram Link & Downloads
  readonly createDepositRequest: (
    amount: number,
    transferContent: string,
    autoApproveSandbox?: boolean,
  ) => Promise<ActionResult<DepositRequest | undefined>>;
  readonly generateTelegramLinkCode: () => Promise<
    ActionResult<{ readonly code: string; readonly expiresAt: string } | undefined>
  >;
  readonly downloadRelease: (productId: string, releaseId?: string) => Promise<void>;

  // Admin: Products, Releases & Tool Status
  readonly saveProduct: (input: ProductFormInput, existingId?: string) => Promise<ActionResult>;
  readonly deleteProduct: (productId: string) => Promise<void>;
  readonly updateToolStatus: (
    productId: string,
    status: ToolStatus,
    statusNote?: string,
  ) => Promise<void>;
  readonly publishRelease: (productId: string, input: ReleaseFormInput) => Promise<ActionResult>;
  readonly deleteRelease: (releaseId: string) => Promise<void>;

  // Admin: Deposits & Orders
  readonly approveDeposit: (depositId: string, note?: string) => Promise<ActionResult>;
  readonly rejectDeposit: (depositId: string, reason: string) => Promise<ActionResult>;
  readonly refundOrder: (orderId: string, reason?: string) => Promise<ActionResult>;

  // Admin: Users
  readonly adjustUserBalance: (
    userId: string,
    delta: number,
    note: string,
  ) => Promise<ActionResult>;
  readonly toggleUserBan: (userId: string) => Promise<void>;
  readonly updateUserRole: (userId: string, role: UserRole) => Promise<void>;

  // Admin: Coupons & Settings
  readonly saveCoupon: (input: CouponFormInput, existingId?: string) => Promise<ActionResult>;
  readonly toggleCouponActive: (couponId: string) => Promise<void>;
  readonly deleteCoupon: (couponId: string) => Promise<void>;
  readonly updateSettings: (next: Partial<ShopSettings>) => Promise<void>;
  readonly resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);
const CartContext = createContext<CartContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${randomAlphanumeric(6).toLowerCase()}`;
}

export const AppProvider: React.FC<{ readonly children: React.ReactNode }> = ({ children }) => {
  const { pushToast } = useToasts();
  const [db, setDb] = useState<AppDatabase>(() => loadLocalDatabase());
  const [mode, setMode] = useState<'supabase' | 'demo'>('demo');
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    const saved = loadSavedUserId();
    return saved ?? 'usr-buyer-01';
  });
  const [cartProductIds, setCartProductIds] = useState<string[]>([]);
  const [isCartOpen, setCartOpen] = useState(false);

  const commitDb = useCallback(
    (updater: (prev: AppDatabase) => AppDatabase) => {
      setDb((prev) => {
        const next = updater(prev);
        if (mode === 'demo') {
          saveLocalDatabase(next);
        }
        return next;
      });
    },
    [mode],
  );

  const syncFromSupabase = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setMode('demo');
      setLoading(false);
      return;
    }
    const remote = await fetchSupabaseDatabase();
    if (remote) {
      setDb(remote);
      setMode('supabase');
      const { data } = await supabase.auth.getUser();
      setCurrentUserId(data.user?.id ?? null);
    } else {
      setMode('demo');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isSupabaseConfigured) {
      void syncFromSupabase();
    }
  }, [syncFromSupabase]);

  const currentUser = useMemo(() => {
    if (!currentUserId) return null;
    return db.users.find((u) => u.id === currentUserId) ?? null;
  }, [db.users, currentUserId]);

  const isActiveAdmin = currentUser?.role === 'admin' && currentUser.status === 'active';

  const ownedProductIds = useMemo<ReadonlySet<string>>(() => {
    if (!currentUser) return new Set<string>();
    return new Set(
      db.library.filter((entry) => entry.userId === currentUser.id).map((entry) => entry.productId),
    );
  }, [db.library, currentUser]);

  // O(1) lookup indexes (`js-index-maps`) shared across Storefront & Admin
  const productByIdMap = useMemo<ReadonlyMap<string, Product>>(
    () => new Map(db.products.map((p) => [p.id, p])),
    [db.products],
  );

  const releasesByProductIdMap = useMemo<ReadonlyMap<string, readonly ProductRelease[]>>(() => {
    const grouped = new Map<string, ProductRelease[]>();
    for (const rel of db.releases) {
      const bucket = grouped.get(rel.productId);
      if (bucket) {
        bucket.push(rel);
      } else {
        grouped.set(rel.productId, [rel]);
      }
    }
    for (const list of grouped.values()) {
      list.sort((a, b) => new Date(b.releasedAt).getTime() - new Date(a.releasedAt).getTime());
    }
    return grouped;
  }, [db.releases]);

  // Auth
  const login = useCallback(
    async (email: string, password: string): Promise<ActionResult> => {
      const normalized = email.trim().toLowerCase();
      if (!normalized || !password) {
        return { ok: false, message: 'Vui lòng nhập đầy đủ email và mật khẩu.' };
      }

      if (mode === 'supabase' && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalized,
          password,
        });
        if (error || !data.user) {
          return { ok: false, message: error?.message ?? 'Đăng nhập thất bại.' };
        }
        await syncFromSupabase();
        pushToast({ tone: 'success', title: 'Đăng nhập thành công' });
        return { ok: true };
      }

      const found = db.users.find((u) => u.email.toLowerCase() === normalized);
      if (!found) {
        return { ok: false, message: 'Không tìm thấy tài khoản với email này.' };
      }
      if (found.status === 'banned') {
        return { ok: false, message: 'Tài khoản này đã bị quản trị viên khóa.' };
      }

      setCurrentUserId(found.id);
      saveUserId(found.id);
      pushToast({
        tone: 'success',
        title: `Chào mừng trở lại, ${found.fullName}`,
        message: found.role === 'admin' ? 'Bạn đang ở chế độ Quản trị viên.' : undefined,
      });
      return { ok: true };
    },
    [db.users, mode, pushToast, syncFromSupabase],
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string): Promise<ActionResult> => {
      const cleanName = fullName.trim();
      const normalized = email.trim().toLowerCase();
      if (!cleanName || !normalized || password.length < 6) {
        return {
          ok: false,
          message: 'Vui lòng điền họ tên, email hợp lệ và mật khẩu tối thiểu 6 ký tự.',
        };
      }

      if (mode === 'supabase' && supabase) {
        const { error } = await supabase.auth.signUp({
          email: normalized,
          password,
          options: { data: { full_name: cleanName } },
        });
        if (error) return { ok: false, message: error.message };
        await syncFromSupabase();
        pushToast({
          tone: 'success',
          title: 'Tạo tài khoản thành công',
          message: 'Kiểm tra email xác nhận nếu dự án Supabase bật Email Confirm.',
        });
        return { ok: true };
      }

      if (db.users.some((u) => u.email.toLowerCase() === normalized)) {
        return { ok: false, message: 'Email này đã được đăng ký trước đó.' };
      }

      const nowIso = new Date().toISOString();
      const newUser: UserProfile = {
        id: makeId('usr'),
        email: normalized,
        fullName: cleanName,
        role: 'user',
        status: 'active',
        balance: 0,
        createdAt: nowIso,
        lastActiveAt: nowIso,
      };
      commitDb((prev) => ({ ...prev, users: [newUser, ...prev.users] }));
      setCurrentUserId(newUser.id);
      saveUserId(newUser.id);
      pushToast({
        tone: 'success',
        title: 'Đăng ký thành công',
        message: 'Nạp ví qua VietQR để sở hữu tool và tải cập nhật trọn đời.',
      });
      return { ok: true };
    },
    [commitDb, db.users, mode, pushToast, syncFromSupabase],
  );

  const logout = useCallback(async () => {
    if (mode === 'supabase' && supabase) {
      await supabase.auth.signOut();
    }
    setCurrentUserId(null);
    saveUserId(null);
    setCartProductIds([]);
    pushToast({ tone: 'info', title: 'Đã đăng xuất khỏi phiên làm việc' });
  }, [mode, pushToast]);

  const quickSwitchDemoUser = useCallback(
    (role: 'admin' | 'user') => {
      const target =
        role === 'admin'
          ? db.users.find((u) => u.role === 'admin' && u.status === 'active')
          : db.users.find((u) => u.role === 'user' && u.status === 'active');
      if (!target) return;
      setCurrentUserId(target.id);
      saveUserId(target.id);
      setCartProductIds([]);
      pushToast({
        tone: 'info',
        title: `Đã chuyển sang ${target.fullName}`,
        message:
          role === 'admin'
            ? 'Có thể truy cập toàn bộ Admin Dashboard.'
            : 'Đang xem với góc nhìn Khách hàng.',
      });
    },
    [db.users, pushToast],
  );

  // Cart (isolated context so cart toggles don't re-render unrelated consumers)
  const addToCart = useCallback(
    (productId: string) => {
      const product = productByIdMap.get(productId);
      if (!product) return;
      if (ownedProductIds.has(productId)) {
        pushToast({
          tone: 'info',
          title: 'Bạn đã sở hữu sản phẩm này',
          message: 'Mở Kho Tool đã mua để tải phiên bản mới nhất.',
        });
        return;
      }
      setCartProductIds((prev) => {
        if (prev.includes(productId)) return prev;
        return [...prev, productId];
      });
      setCartOpen(true);
      pushToast({
        tone: 'success',
        title: 'Đã thêm vào giỏ hàng',
        message: `${product.name} (${product.currentVersion})`,
      });
    },
    [ownedProductIds, productByIdMap, pushToast],
  );

  const removeFromCart = useCallback((productId: string) => {
    setCartProductIds((prev) => prev.filter((id) => id !== productId));
  }, []);

  const clearCart = useCallback(() => setCartProductIds([]), []);

  const cartProductIdSet = useMemo<ReadonlySet<string>>(
    () => new Set(cartProductIds),
    [cartProductIds],
  );

  // Coupon validation
  const validateCoupon = useCallback(
    (rawCode: string, subtotal: number): CouponValidationResult => {
      const code = rawCode.trim().toUpperCase();
      if (!code) {
        return { valid: false, discountAmount: 0, message: 'Nhập mã giảm giá để áp dụng.' };
      }
      const coupon = db.coupons.find((c) => c.code.toUpperCase() === code);
      if (!coupon) {
        return { valid: false, discountAmount: 0, message: 'Mã giảm giá không tồn tại.' };
      }
      if (!coupon.isActive) {
        return { valid: false, discountAmount: 0, message: 'Mã giảm giá hiện đang tạm ngưng.' };
      }
      if (new Date(coupon.expiresAt).getTime() < Date.now()) {
        return { valid: false, discountAmount: 0, message: 'Mã giảm giá đã hết hạn sử dụng.' };
      }
      if (coupon.usedCount >= coupon.maxUses) {
        return { valid: false, discountAmount: 0, message: 'Mã giảm giá đã hết lượt sử dụng.' };
      }
      if (subtotal < coupon.minOrderAmount) {
        return {
          valid: false,
          discountAmount: 0,
          message: `Đơn tối thiểu ${formatVND(coupon.minOrderAmount)} để dùng mã này.`,
        };
      }

      let discountAmount = 0;
      if (coupon.discountType === 'percent') {
        discountAmount = Math.floor((subtotal * coupon.discountValue) / 100);
        if (coupon.maxDiscountAmount) {
          discountAmount = Math.min(discountAmount, coupon.maxDiscountAmount);
        }
      } else {
        discountAmount = Math.min(subtotal, coupon.discountValue);
      }

      return {
        valid: true,
        coupon,
        discountAmount,
        message: `Áp dụng thành công — giảm ${formatVND(discountAmount)}.`,
      };
    },
    [db.coupons],
  );

  const checkoutWithWallet = useCallback(
    async (
      productIds: readonly string[],
      couponCode?: string,
    ): Promise<ActionResult<Order | undefined>> => {
      if (!currentUser) {
        return { ok: false, message: 'Vui lòng đăng nhập trước khi thanh toán.' };
      }
      if (currentUser.status === 'banned') {
        return { ok: false, message: 'Tài khoản của bạn đang bị khóa.' };
      }

      const idSet = new Set(productIds);
      const itemsToBuy = db.products.filter(
        (p) => idSet.has(p.id) && p.isPublished && !ownedProductIds.has(p.id),
      );
      if (itemsToBuy.length === 0) {
        return { ok: false, message: 'Giỏ hàng không có sản phẩm hợp lệ để thanh toán.' };
      }

      const subtotal = itemsToBuy.reduce((acc, p) => acc + p.price, 0);
      let discountAmount = 0;
      let validCoupon: Coupon | undefined;

      if (couponCode && couponCode.trim()) {
        const res = validateCoupon(couponCode, subtotal);
        if (!res.valid) {
          return { ok: false, message: res.message };
        }
        discountAmount = res.discountAmount;
        validCoupon = res.coupon;
      }

      const totalAmount = Math.max(0, subtotal - discountAmount);
      if (currentUser.balance < totalAmount) {
        return {
          ok: false,
          message: `Số dư ví thiếu ${formatVND(totalAmount - currentUser.balance)}. Vui lòng nạp thêm qua VietQR.`,
        };
      }

      if (mode === 'supabase' && supabase) {
        const { error } = await supabase.rpc('purchase_products_with_wallet', {
          p_product_ids: itemsToBuy.map((i) => i.id),
          p_coupon_code: validCoupon?.code ?? null,
        });
        if (error) return { ok: false, message: error.message };
        setCartProductIds([]);
        setCartOpen(false);
        await syncFromSupabase();
        pushToast({
          tone: 'success',
          title: 'Thanh toán thành công',
          message: 'Sản phẩm đã được mở khóa trong Kho Tool của bạn.',
        });
        return { ok: true, data: undefined };
      }

      const nowIso = new Date().toISOString();
      const orderId = makeId('ord');
      const orderCode = `ORD-${new Date()
        .toISOString()
        .slice(2, 10)
        .replace(/-/g, '')}-${randomAlphanumeric(5)}`;

      const newOrder: Order = {
        id: orderId,
        orderCode,
        userId: currentUser.id,
        userEmail: currentUser.email,
        userName: currentUser.fullName,
        subtotal,
        discountAmount,
        totalAmount,
        couponCode: validCoupon?.code,
        status: 'completed',
        items: itemsToBuy.map((p) => ({
          id: makeId('oi'),
          productId: p.id,
          productName: p.name,
          productSlug: p.slug,
          category: p.category,
          priceAtPurchase: p.price,
          versionAtPurchase: p.currentVersion,
        })),
        createdAt: nowIso,
      };

      const balanceBefore = currentUser.balance;
      const balanceAfter = balanceBefore - totalAmount;

      commitDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id ? { ...u, balance: balanceAfter, lastActiveAt: nowIso } : u,
        ),
        coupons: validCoupon
          ? prev.coupons.map((c) =>
              c.id === validCoupon.id ? { ...c, usedCount: c.usedCount + 1 } : c,
            )
          : prev.coupons,
        orders: [newOrder, ...prev.orders],
        library: [
          ...itemsToBuy.map((p) => ({
            id: makeId('lib'),
            userId: currentUser.id,
            productId: p.id,
            orderId,
            unlockedAt: nowIso,
          })),
          ...prev.library,
        ],
        transactions: [
          {
            id: makeId('tx'),
            userId: currentUser.id,
            userEmail: currentUser.email,
            userName: currentUser.fullName,
            type: 'purchase',
            amount: -totalAmount,
            balanceBefore,
            balanceAfter,
            referenceCode: orderCode,
            note: `Thanh toán đơn hàng ${orderCode}${validCoupon ? ` (Mã ${validCoupon.code})` : ''}`,
            createdAt: nowIso,
          },
          ...prev.transactions,
        ],
      }));

      setCartProductIds([]);
      setCartOpen(false);
      pushToast({
        tone: 'success',
        title: `Thanh toán ${orderCode} thành công`,
        message: `Đã mở khóa ${itemsToBuy.length} sản phẩm trong Kho Tool của bạn.`,
      });
      return { ok: true, data: newOrder };
    },
    [
      commitDb,
      currentUser,
      db.products,
      mode,
      ownedProductIds,
      pushToast,
      syncFromSupabase,
      validateCoupon,
    ],
  );

  // Deposits
  const createDepositRequest = useCallback(
    async (
      amount: number,
      transferContent: string,
      autoApproveSandbox = false,
    ): Promise<ActionResult<DepositRequest | undefined>> => {
      if (!currentUser) {
        return { ok: false, message: 'Vui lòng đăng nhập để nạp tiền vào ví.' };
      }
      if (currentUser.status !== 'active') {
        return { ok: false, message: 'Tài khoản của bạn đang bị khóa, không thể tạo lệnh nạp.' };
      }
      const roundedAmount = Math.round(amount);
      if (!Number.isFinite(roundedAmount) || roundedAmount < MIN_DEPOSIT_AMOUNT) {
        return { ok: false, message: 'Số tiền nạp tối thiểu là 10.000 ₫.' };
      }
      if (roundedAmount > MAX_DEPOSIT_AMOUNT) {
        return {
          ok: false,
          message: `Số tiền nạp tối đa mỗi lệnh là ${formatVND(MAX_DEPOSIT_AMOUNT)}.`,
        };
      }
      const cleanMemo = transferContent.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (cleanMemo.length < 4 || cleanMemo.length > 48) {
        return { ok: false, message: 'Nội dung chuyển khoản không hợp lệ.' };
      }
      if (db.deposits.some((d) => d.status === 'pending' && d.transferContent === cleanMemo)) {
        return {
          ok: false,
          message: `Lệnh nạp với nội dung ${cleanMemo} đã được gửi và đang chờ duyệt.`,
        };
      }

      const nowIso = new Date().toISOString();
      const depositCode = `DEP-${new Date()
        .toISOString()
        .slice(2, 10)
        .replace(/-/g, '')}-${randomAlphanumeric(4)}`;

      if (mode === 'supabase' && supabase) {
        const { error } = await supabase.from('deposit_requests').insert({
          deposit_code: depositCode,
          user_id: currentUser.id,
          amount: roundedAmount,
          bank_code: db.settings.bankCode,
          account_no: db.settings.accountNo,
          transfer_content: cleanMemo,
          status: 'pending',
        });
        if (error) return { ok: false, message: error.message };
        await syncFromSupabase();
        pushToast({
          tone: 'success',
          title: 'Đã gửi yêu cầu nạp tiền',
          message: `Mã lệnh ${depositCode} đang chờ đối soát.`,
        });
        return { ok: true, data: undefined };
      }

      const depositId = makeId('dep');
      const newDeposit: DepositRequest = {
        id: depositId,
        depositCode,
        userId: currentUser.id,
        userEmail: currentUser.email,
        userName: currentUser.fullName,
        amount: roundedAmount,
        bankCode: db.settings.bankCode,
        accountNo: db.settings.accountNo,
        transferContent: cleanMemo,
        status: autoApproveSandbox ? 'approved' : 'pending',
        note: autoApproveSandbox ? 'Duyệt tự động giả lập (Sandbox Webhook)' : undefined,
        processedBy: autoApproveSandbox ? 'Hệ thống đối soát tự động' : undefined,
        processedAt: autoApproveSandbox ? nowIso : undefined,
        createdAt: nowIso,
      };

      const balanceBefore = currentUser.balance;
      const balanceAfter = autoApproveSandbox ? balanceBefore + roundedAmount : balanceBefore;

      commitDb((prev) => ({
        ...prev,
        deposits: [newDeposit, ...prev.deposits],
        users: autoApproveSandbox
          ? prev.users.map((u) => (u.id === currentUser.id ? { ...u, balance: balanceAfter } : u))
          : prev.users,
        transactions: autoApproveSandbox
          ? [
              {
                id: makeId('tx'),
                userId: currentUser.id,
                userEmail: currentUser.email,
                userName: currentUser.fullName,
                type: 'deposit',
                amount: roundedAmount,
                balanceBefore,
                balanceAfter,
                referenceCode: depositCode,
                note: `Nạp ví VietQR tự động (${cleanMemo})`,
                createdAt: nowIso,
              },
              ...prev.transactions,
            ]
          : prev.transactions,
      }));

      pushToast({
        tone: 'success',
        title: autoApproveSandbox
          ? `Đã cộng ${formatVND(roundedAmount)} vào ví`
          : `Đã tạo lệnh nạp ${depositCode}`,
        message: autoApproveSandbox
          ? 'Mô phỏng webhook ngân hàng duyệt tự động thành công.'
          : 'Lệnh nạp đã chuyển tới Admin Dashboard để xác nhận.',
      });

      return { ok: true, data: newDeposit };
    },
    [commitDb, currentUser, db.deposits, db.settings, mode, pushToast, syncFromSupabase],
  );

  // One-time verification code for Telegram account linking
  const generateTelegramLinkCode = useCallback(async (): Promise<
    ActionResult<{ readonly code: string; readonly expiresAt: string } | undefined>
  > => {
    if (!currentUser) {
      return { ok: false, message: 'Vui lòng đăng nhập để tạo mã liên kết Telegram.' };
    }
    if (currentUser.status !== 'active') {
      return { ok: false, message: 'Tài khoản đang bị khóa, không thể liên kết Telegram.' };
    }

    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase.rpc('generate_telegram_link_code');
      if (error || !data || typeof data !== 'object') {
        return {
          ok: false,
          message: error?.message ?? 'Không thể tạo mã xác thực liên kết Telegram.',
        };
      }
      const payload = data as { code?: string; expires_at?: string };
      if (!payload.code || !payload.expires_at) {
        return { ok: false, message: 'Phản hồi mã liên kết không hợp lệ.' };
      }
      pushToast({
        tone: 'success',
        title: 'Đã tạo mã liên kết Telegram',
        message: 'Mã có hiệu lực trong 10 phút và chỉ dùng 1 lần.',
      });
      return { ok: true, data: { code: payload.code, expiresAt: payload.expires_at } };
    }

    const demoCode = 'DEMO-USER';
    const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
    pushToast({
      tone: 'success',
      title: 'Đã tạo mã liên kết Demo',
      message: 'Nhắn /lienket DEMO-USER cho Bot Telegram để thử nghiệm.',
    });
    return { ok: true, data: { code: demoCode, expiresAt } };
  }, [currentUser, mode, pushToast]);

  // Download release
  const downloadRelease = useCallback(
    async (productId: string, releaseId?: string) => {
      const product = productByIdMap.get(productId);
      if (!product) return;

      if (!currentUser || currentUser.status !== 'active') {
        pushToast({
          tone: 'error',
          title: 'Không thể tải tệp',
          message: 'Tài khoản chưa đăng nhập hoặc đang bị khóa.',
        });
        return;
      }

      const isAllowed = currentUser.role === 'admin' || ownedProductIds.has(productId);
      if (!isAllowed) {
        pushToast({
          tone: 'warning',
          title: 'Chưa mở khóa sản phẩm',
          message: 'Mua sản phẩm một lần để tải mọi phiên bản trọn đời.',
        });
        return;
      }

      const productReleases = releasesByProductIdMap.get(productId) ?? [];
      const targetRelease = releaseId
        ? productReleases.find((r) => r.id === releaseId)
        : productReleases.find((r) => r.isLatest) ?? productReleases[0];

      if (!targetRelease) {
        pushToast({ tone: 'error', title: 'Chưa có tệp phát hành cho sản phẩm này' });
        return;
      }

      await triggerReleaseDownload(product.name, targetRelease, db.settings.brandName);

      commitDb((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === productId ? { ...p, totalDownloads: p.totalDownloads + 1 } : p,
        ),
      }));

      pushToast({
        tone: 'success',
        title: `Đang tải ${targetRelease.fileName}`,
        message: `Phiên bản ${targetRelease.version} — SHA-256 đã xác thực.`,
      });
    },
    [
      commitDb,
      currentUser,
      db.settings.brandName,
      ownedProductIds,
      productByIdMap,
      pushToast,
      releasesByProductIdMap,
    ],
  );

  // Admin: Products
  const saveProduct = useCallback(
    async (input: ProductFormInput, existingId?: string): Promise<ActionResult> => {
      if (!isActiveAdmin) {
        return { ok: false, message: 'Bạn không có quyền quản trị để thực hiện thao tác này.' };
      }
      const cleanName = input.name.trim();
      if (!cleanName) return { ok: false, message: 'Tên sản phẩm không được để trống.' };
      const finalSlug = slugify(input.slug?.trim() || cleanName);
      const safeCoverUrl = toSafeAssetUrl(input.coverUrl);
      const nowIso = new Date().toISOString();

      if (mode === 'supabase' && supabase) {
        const payload = {
          slug: finalSlug,
          name: cleanName,
          short_description: input.shortDescription,
          description: input.description,
          category: input.category,
          platform: input.platform,
          target_name: input.targetName,
          price: input.price,
          original_price: input.originalPrice ?? null,
          status: input.status,
          status_note: input.statusNote ?? null,
          is_featured: input.isFeatured,
          is_published: input.isPublished,
          cover_url: safeCoverUrl,
          requirements: input.requirements,
          features: input.features,
          updated_at: nowIso,
        };
        const { error } = existingId
          ? await supabase.from('products').update(payload).eq('id', existingId)
          : await supabase.from('products').insert(payload);
        if (error) return { ok: false, message: error.message };
        await syncFromSupabase();
        pushToast({
          tone: 'success',
          title: existingId ? 'Đã cập nhật sản phẩm' : 'Đã tạo sản phẩm mới',
        });
        return { ok: true };
      }

      if (existingId) {
        commitDb((prev) => ({
          ...prev,
          products: prev.products.map((p) =>
            p.id === existingId
              ? {
                  ...p,
                  ...input,
                  name: cleanName,
                  slug: finalSlug,
                  coverUrl: safeCoverUrl,
                  updatedAt: nowIso,
                }
              : p,
          ),
        }));
      } else {
        const newProductId = makeId('prod');
        const newProduct: Product = {
          id: newProductId,
          ...input,
          name: cleanName,
          slug: finalSlug,
          coverUrl: safeCoverUrl,
          currentVersion: 'v1.0.0',
          totalDownloads: 0,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        const initialRelease: ProductRelease = {
          id: makeId('rel'),
          productId: newProductId,
          version: 'v1.0.0',
          releaseNotes: 'Phiên bản phát hành đầu tiên chính thức trên hệ thống.',
          changes: [{ type: 'added', text: 'Khởi chạy bản phát hành ổn định đầu tiên.' }],
          fileName: `${finalSlug}_v1.0.0.zip`,
          fileSize: '24.0 MB',
          fileUrl: `releases/${finalSlug}/${finalSlug}_v1.0.0.zip`,
          sha256: 'a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3',
          isLatest: true,
          releasedAt: nowIso,
        };
        commitDb((prev) => ({
          ...prev,
          products: [newProduct, ...prev.products],
          releases: [initialRelease, ...prev.releases],
        }));
      }

      pushToast({
        tone: 'success',
        title: existingId ? `Đã cập nhật ${cleanName}` : `Đã thêm ${cleanName}`,
      });
      return { ok: true };
    },
    [commitDb, isActiveAdmin, mode, pushToast, syncFromSupabase],
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      if (!isActiveAdmin) return;
      if (mode === 'supabase' && supabase) {
        await supabase.from('products').delete().eq('id', productId);
        await syncFromSupabase();
      } else {
        commitDb((prev) => ({
          ...prev,
          products: prev.products.filter((p) => p.id !== productId),
          releases: prev.releases.filter((r) => r.productId !== productId),
        }));
      }
      pushToast({ tone: 'info', title: 'Đã xóa sản phẩm khỏi danh mục' });
    },
    [commitDb, isActiveAdmin, mode, pushToast, syncFromSupabase],
  );

  const updateToolStatus = useCallback(
    async (productId: string, status: ToolStatus, statusNote?: string) => {
      if (!isActiveAdmin) return;
      const nowIso = new Date().toISOString();
      if (mode === 'supabase' && supabase) {
        await supabase
          .from('products')
          .update({ status, status_note: statusNote ?? null, updated_at: nowIso })
          .eq('id', productId);
        await syncFromSupabase();
      } else {
        commitDb((prev) => ({
          ...prev,
          products: prev.products.map((p) =>
            p.id === productId
              ? {
                  ...p,
                  status,
                  statusNote: statusNote !== undefined ? statusNote : p.statusNote,
                  updatedAt: nowIso,
                }
              : p,
          ),
        }));
      }
      pushToast({ tone: 'success', title: 'Đã đồng bộ trạng thái Tool lên cửa hàng' });
    },
    [commitDb, isActiveAdmin, mode, pushToast, syncFromSupabase],
  );

  const publishRelease = useCallback(
    async (productId: string, input: ReleaseFormInput): Promise<ActionResult> => {
      if (!isActiveAdmin) {
        return { ok: false, message: 'Bạn không có quyền phát hành phiên bản mới.' };
      }
      const cleanVersion = input.version.trim();
      const cleanFileName = sanitizeFileName(input.fileName.trim());
      if (!cleanVersion || !input.fileName.trim()) {
        return { ok: false, message: 'Vui lòng nhập số phiên bản và tên tệp tải về.' };
      }

      const rawFileUrl = input.fileUrl.trim();
      let safeFileUrl = `releases/${productId}/${cleanFileName}`;
      if (rawFileUrl) {
        const httpsUrl = toSafeExternalUrl(rawFileUrl, '');
        if (httpsUrl) {
          safeFileUrl = httpsUrl;
        } else if (isSafeStoragePath(rawFileUrl)) {
          safeFileUrl = rawFileUrl;
        } else {
          return {
            ok: false,
            message:
              'Đường dẫn file không hợp lệ. Chỉ chấp nhận đường dẫn Storage nội bộ (không chứa "..") hoặc link HTTPS.',
          };
        }
      }

      const nowIso = new Date().toISOString();

      if (mode === 'supabase' && supabase) {
        await supabase
          .from('product_releases')
          .update({ is_latest: false })
          .eq('product_id', productId);
        const { error } = await supabase.from('product_releases').insert({
          product_id: productId,
          version: cleanVersion,
          release_notes: input.releaseNotes,
          changes: input.changes,
          file_name: cleanFileName,
          file_size: input.fileSize,
          file_url: safeFileUrl,
          sha256: input.sha256,
          is_latest: true,
          released_at: nowIso,
        });
        if (error) return { ok: false, message: error.message };
        await supabase
          .from('products')
          .update({ current_version: cleanVersion, updated_at: nowIso })
          .eq('id', productId);
        await syncFromSupabase();
        pushToast({ tone: 'success', title: `Đã phát hành ${cleanVersion}` });
        return { ok: true };
      }

      const newRelease: ProductRelease = {
        id: makeId('rel'),
        productId,
        version: cleanVersion,
        releaseNotes: input.releaseNotes.trim(),
        changes: input.changes,
        fileName: cleanFileName,
        fileSize: input.fileSize.trim() || '32.0 MB',
        fileUrl: safeFileUrl,
        sha256:
          input.sha256.trim() ||
          '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
        isLatest: true,
        releasedAt: nowIso,
      };

      commitDb((prev) => ({
        ...prev,
        releases: [
          newRelease,
          ...prev.releases.map((r) => (r.productId === productId ? { ...r, isLatest: false } : r)),
        ],
        products: prev.products.map((p) =>
          p.id === productId ? { ...p, currentVersion: cleanVersion, updatedAt: nowIso } : p,
        ),
      }));

      pushToast({
        tone: 'success',
        title: `Đã phát hành phiên bản ${cleanVersion}`,
        message: 'Khách hàng đã mua có thể tải bản cập nhật ngay lập tức.',
      });
      return { ok: true };
    },
    [commitDb, isActiveAdmin, mode, pushToast, syncFromSupabase],
  );

  const deleteRelease = useCallback(
    async (releaseId: string) => {
      if (!isActiveAdmin) return;
      if (mode === 'supabase' && supabase) {
        await supabase.from('product_releases').delete().eq('id', releaseId);
        await syncFromSupabase();
      } else {
        commitDb((prev) => ({
          ...prev,
          releases: prev.releases.filter((r) => r.id !== releaseId),
        }));
      }
      pushToast({ tone: 'info', title: 'Đã xóa bản phát hành' });
    },
    [commitDb, isActiveAdmin, mode, pushToast, syncFromSupabase],
  );

  // Admin: Deposits & Orders
  const approveDeposit = useCallback(
    async (depositId: string, note?: string): Promise<ActionResult> => {
      if (!isActiveAdmin) {
        return { ok: false, message: 'Không có quyền duyệt yêu cầu nạp tiền.' };
      }
      const target = db.deposits.find((d) => d.id === depositId);
      if (!target || target.status !== 'pending') {
        return { ok: false, message: 'Yêu cầu nạp tiền không ở trạng thái chờ duyệt.' };
      }

      if (mode === 'supabase' && supabase) {
        const { error } = await supabase.rpc('approve_deposit', {
          p_deposit_id: depositId,
          p_note: note ?? null,
        });
        if (error) return { ok: false, message: error.message };
        await syncFromSupabase();
        pushToast({ tone: 'success', title: `Đã duyệt lệnh nạp ${target.depositCode}` });
        return { ok: true };
      }

      const nowIso = new Date().toISOString();
      const user = db.users.find((u) => u.id === target.userId);
      if (!user || user.status !== 'active') {
        return { ok: false, message: 'Tài khoản nhận nạp không tồn tại hoặc đang bị khóa.' };
      }

      const balanceBefore = user.balance;
      const balanceAfter = balanceBefore + target.amount;

      commitDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === user.id ? { ...u, balance: balanceAfter } : u)),
        deposits: prev.deposits.map((d) =>
          d.id === depositId && d.status === 'pending'
            ? {
                ...d,
                status: 'approved',
                note: note?.trim() || 'Admin đã kiểm tra biến động ngân hàng và xác nhận.',
                processedBy: currentUser?.fullName ?? 'Admin',
                processedAt: nowIso,
              }
            : d,
        ),
        transactions: [
          {
            id: makeId('tx'),
            userId: user.id,
            userEmail: user.email,
            userName: user.fullName,
            type: 'deposit',
            amount: target.amount,
            balanceBefore,
            balanceAfter,
            referenceCode: target.depositCode,
            note: `Admin duyệt nạp VietQR (${target.transferContent})`,
            createdAt: nowIso,
          },
          ...prev.transactions,
        ],
      }));

      pushToast({
        tone: 'success',
        title: `Đã duyệt nạp ${formatVND(target.amount)}`,
        message: `Đã cộng trực tiếp vào ví của ${user.fullName}.`,
      });
      return { ok: true };
    },
    [commitDb, currentUser?.fullName, db.deposits, db.users, isActiveAdmin, mode, pushToast, syncFromSupabase],
  );

  const rejectDeposit = useCallback(
    async (depositId: string, reason: string): Promise<ActionResult> => {
      if (!isActiveAdmin) {
        return { ok: false, message: 'Không có quyền từ chối yêu cầu nạp tiền.' };
      }
      const target = db.deposits.find((d) => d.id === depositId);
      if (!target || target.status !== 'pending') {
        return { ok: false, message: 'Chỉ có thể từ chối lệnh nạp đang ở trạng thái chờ duyệt.' };
      }

      const nowIso = new Date().toISOString();
      const cleanReason = reason.trim() || 'Không tìm thấy giao dịch chuyển khoản tương ứng.';

      if (mode === 'supabase' && supabase) {
        const { error } = await supabase
          .from('deposit_requests')
          .update({
            status: 'rejected',
            note: cleanReason,
            processed_by: currentUser?.id ?? null,
            processed_at: nowIso,
          })
          .eq('id', depositId)
          .eq('status', 'pending');
        if (error) return { ok: false, message: error.message };
        await syncFromSupabase();
        pushToast({ tone: 'info', title: 'Đã từ chối lệnh nạp tiền' });
        return { ok: true };
      }

      commitDb((prev) => ({
        ...prev,
        deposits: prev.deposits.map((d) =>
          d.id === depositId && d.status === 'pending'
            ? {
                ...d,
                status: 'rejected',
                note: cleanReason,
                processedBy: currentUser?.fullName ?? 'Admin',
                processedAt: nowIso,
              }
            : d,
        ),
      }));
      pushToast({ tone: 'info', title: 'Đã từ chối yêu cầu nạp tiền' });
      return { ok: true };
    },
    [commitDb, currentUser?.fullName, currentUser?.id, db.deposits, isActiveAdmin, mode, pushToast, syncFromSupabase],
  );

  const refundOrder = useCallback(
    async (orderId: string, reason?: string): Promise<ActionResult> => {
      if (!isActiveAdmin) {
        return { ok: false, message: 'Không có quyền hoàn tiền đơn hàng.' };
      }
      const order = db.orders.find((o) => o.id === orderId);
      if (!order || order.status === 'refunded') {
        return { ok: false, message: 'Đơn hàng không thể hoàn tiền.' };
      }

      if (mode === 'supabase' && supabase) {
        const { error } = await supabase.rpc('refund_order', {
          p_order_id: orderId,
          p_reason: reason ?? null,
        });
        if (error) return { ok: false, message: error.message };
        await syncFromSupabase();
        pushToast({
          tone: 'success',
          title: `Đã hoàn ${formatVND(order.totalAmount)} về ví khách`,
        });
        return { ok: true };
      }

      const user = db.users.find((u) => u.id === order.userId);
      if (!user) return { ok: false, message: 'Không tìm thấy người mua.' };

      const nowIso = new Date().toISOString();
      const balanceBefore = user.balance;
      const balanceAfter = balanceBefore + order.totalAmount;

      commitDb((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status: 'refunded' } : o)),
        users: prev.users.map((u) => (u.id === user.id ? { ...u, balance: balanceAfter } : u)),
        library: prev.library.filter((l) => l.orderId !== orderId),
        transactions: [
          {
            id: makeId('tx'),
            userId: user.id,
            userEmail: user.email,
            userName: user.fullName,
            type: 'refund',
            amount: order.totalAmount,
            balanceBefore,
            balanceAfter,
            referenceCode: order.orderCode,
            note: reason?.trim() || `Hoàn tiền đơn hàng ${order.orderCode} về ví`,
            createdAt: nowIso,
          },
          ...prev.transactions,
        ],
      }));

      pushToast({
        tone: 'success',
        title: `Đã hoàn ${formatVND(order.totalAmount)} về ví khách`,
        message: `Đơn ${order.orderCode} đã chuyển sang trạng thái Đã hoàn tiền.`,
      });
      return { ok: true };
    },
    [commitDb, db.orders, db.users, isActiveAdmin, mode, pushToast, syncFromSupabase],
  );

  // Admin: Users
  const adjustUserBalance = useCallback(
    async (userId: string, delta: number, note: string): Promise<ActionResult> => {
      if (!isActiveAdmin) {
        return { ok: false, message: 'Không có quyền điều chỉnh số dư.' };
      }
      if (!Number.isFinite(delta) || delta === 0) {
        return { ok: false, message: 'Số tiền điều chỉnh phải khác 0.' };
      }
      const target = db.users.find((u) => u.id === userId);
      if (!target) return { ok: false, message: 'Không tìm thấy khách hàng.' };
      if (target.balance + delta < 0) {
        return { ok: false, message: 'Số dư sau khi trừ không thể nhỏ hơn 0 ₫.' };
      }

      if (mode === 'supabase' && supabase) {
        const { error } = await supabase.rpc('admin_adjust_balance', {
          p_target_user_id: userId,
          p_delta: delta,
          p_note: note,
        });
        if (error) return { ok: false, message: error.message };
        await syncFromSupabase();
        pushToast({ tone: 'success', title: 'Đã cập nhật số dư khách hàng' });
        return { ok: true };
      }

      const nowIso = new Date().toISOString();
      const before = target.balance;
      const after = before + delta;

      commitDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, balance: after } : u)),
        transactions: [
          {
            id: makeId('tx'),
            userId: target.id,
            userEmail: target.email,
            userName: target.fullName,
            type: delta > 0 ? 'admin_credit' : 'admin_debit',
            amount: delta,
            balanceBefore: before,
            balanceAfter: after,
            referenceCode: `ADJ-${randomAlphanumeric(6)}`,
            note: note.trim() || 'Điều chỉnh số dư từ Quản trị viên',
            createdAt: nowIso,
          },
          ...prev.transactions,
        ],
      }));

      pushToast({
        tone: 'success',
        title: delta > 0 ? `Đã cộng ${formatVND(delta)}` : `Đã trừ ${formatVND(Math.abs(delta))}`,
        message: `Số dư mới của ${target.fullName}: ${formatVND(after)}`,
      });
      return { ok: true };
    },
    [commitDb, db.users, isActiveAdmin, mode, pushToast, syncFromSupabase],
  );

  const toggleUserBan = useCallback(
    async (userId: string) => {
      if (!isActiveAdmin) return;
      const target = db.users.find((u) => u.id === userId);
      if (!target) return;
      if (target.id === currentUser?.id) {
        pushToast({ tone: 'error', title: 'Không thể tự khóa tài khoản đang đăng nhập' });
        return;
      }
      const nextStatus = target.status === 'active' ? 'banned' : 'active';

      if (mode === 'supabase' && supabase) {
        await supabase.from('profiles').update({ status: nextStatus }).eq('id', userId);
        await syncFromSupabase();
      } else {
        commitDb((prev) => ({
          ...prev,
          users: prev.users.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u)),
        }));
      }

      pushToast({
        tone: nextStatus === 'banned' ? 'warning' : 'success',
        title: nextStatus === 'banned' ? `Đã khóa ${target.fullName}` : `Đã mở khóa ${target.fullName}`,
      });
    },
    [commitDb, currentUser?.id, db.users, isActiveAdmin, mode, pushToast, syncFromSupabase],
  );

  const updateUserRole = useCallback(
    async (userId: string, role: UserRole) => {
      if (!isActiveAdmin) return;
      const target = db.users.find((u) => u.id === userId);
      if (!target) return;
      if (target.id === currentUser?.id && role !== 'admin') {
        pushToast({ tone: 'error', title: 'Không thể tự hạ quyền Admin của chính mình' });
        return;
      }

      if (mode === 'supabase' && supabase) {
        await supabase.from('profiles').update({ role }).eq('id', userId);
        await syncFromSupabase();
      } else {
        commitDb((prev) => ({
          ...prev,
          users: prev.users.map((u) => (u.id === userId ? { ...u, role } : u)),
        }));
      }

      pushToast({
        tone: 'success',
        title: `Đã đổi vai trò ${target.fullName}`,
        message: role === 'admin' ? 'Đã cấp quyền Quản trị viên.' : 'Đã chuyển về quyền Khách hàng.',
      });
    },
    [commitDb, currentUser?.id, db.users, isActiveAdmin, mode, pushToast, syncFromSupabase],
  );

  // Admin: Coupons
  const saveCoupon = useCallback(
    async (input: CouponFormInput, existingId?: string): Promise<ActionResult> => {
      if (!isActiveAdmin) {
        return { ok: false, message: 'Không có quyền quản lý mã giảm giá.' };
      }
      const code = input.code.trim().toUpperCase().replace(/\s+/g, '');
      if (!code) return { ok: false, message: 'Mã giảm giá không được để trống.' };

      if (!existingId && db.coupons.some((c) => c.code.toUpperCase() === code)) {
        return { ok: false, message: `Mã ${code} đã tồn tại.` };
      }

      if (mode === 'supabase' && supabase) {
        const payload = {
          code,
          description: input.description,
          discount_type: input.discountType,
          discount_value: input.discountValue,
          min_order_amount: input.minOrderAmount,
          max_discount_amount: input.maxDiscountAmount ?? null,
          max_uses: input.maxUses,
          expires_at: input.expiresAt,
          is_active: input.isActive,
        };
        const { error } = existingId
          ? await supabase.from('coupons').update(payload).eq('id', existingId)
          : await supabase.from('coupons').insert(payload);
        if (error) return { ok: false, message: error.message };
        await syncFromSupabase();
        pushToast({ tone: 'success', title: `Đã lưu mã giảm giá ${code}` });
        return { ok: true };
      }

      if (existingId) {
        commitDb((prev) => ({
          ...prev,
          coupons: prev.coupons.map((c) => (c.id === existingId ? { ...c, ...input, code } : c)),
        }));
      } else {
        const next: Coupon = {
          id: makeId('cpn'),
          ...input,
          code,
          usedCount: 0,
          createdAt: new Date().toISOString(),
        };
        commitDb((prev) => ({ ...prev, coupons: [next, ...prev.coupons] }));
      }
      pushToast({ tone: 'success', title: `Đã lưu mã giảm giá ${code}` });
      return { ok: true };
    },
    [commitDb, db.coupons, isActiveAdmin, mode, pushToast, syncFromSupabase],
  );

  const toggleCouponActive = useCallback(
    async (couponId: string) => {
      if (!isActiveAdmin) return;
      const target = db.coupons.find((c) => c.id === couponId);
      if (!target) return;
      const nextActive = !target.isActive;
      if (mode === 'supabase' && supabase) {
        await supabase.from('coupons').update({ is_active: nextActive }).eq('id', couponId);
        await syncFromSupabase();
      } else {
        commitDb((prev) => ({
          ...prev,
          coupons: prev.coupons.map((c) =>
            c.id === couponId ? { ...c, isActive: nextActive } : c,
          ),
        }));
      }
      pushToast({
        tone: 'info',
        title: nextActive ? `Đã kích hoạt mã ${target.code}` : `Đã tạm ngưng mã ${target.code}`,
      });
    },
    [commitDb, db.coupons, isActiveAdmin, mode, pushToast, syncFromSupabase],
  );

  const deleteCoupon = useCallback(
    async (couponId: string) => {
      if (!isActiveAdmin) return;
      if (mode === 'supabase' && supabase) {
        await supabase.from('coupons').delete().eq('id', couponId);
        await syncFromSupabase();
      } else {
        commitDb((prev) => ({
          ...prev,
          coupons: prev.coupons.filter((c) => c.id !== couponId),
        }));
      }
      pushToast({ tone: 'info', title: 'Đã xóa mã giảm giá' });
    },
    [commitDb, isActiveAdmin, mode, pushToast, syncFromSupabase],
  );

  // Admin: Settings
  const updateSettings = useCallback(
    async (next: Partial<ShopSettings>) => {
      if (!isActiveAdmin) return;
      const sanitizedTelegram =
        next.supportTelegram !== undefined
          ? toSafeExternalUrl(next.supportTelegram, db.settings.supportTelegram)
          : undefined;
      const sanitizedDiscord =
        next.supportDiscord !== undefined
          ? toSafeExternalUrl(next.supportDiscord, db.settings.supportDiscord)
          : undefined;

      const safeNext: Partial<ShopSettings> = {
        ...next,
        ...(sanitizedTelegram !== undefined ? { supportTelegram: sanitizedTelegram } : {}),
        ...(sanitizedDiscord !== undefined ? { supportDiscord: sanitizedDiscord } : {}),
      };

      if (mode === 'supabase' && supabase) {
        await supabase
          .from('shop_settings')
          .update({
            brand_name: safeNext.brandName,
            tagline: safeNext.tagline,
            bank_code: safeNext.bankCode,
            bank_name: safeNext.bankName,
            account_no: safeNext.accountNo,
            account_name: safeNext.accountName,
            transfer_prefix: safeNext.transferPrefix,
            support_telegram: safeNext.supportTelegram,
            support_discord: safeNext.supportDiscord,
            announcement: safeNext.announcement,
          })
          .eq('id', 1);
        await syncFromSupabase();
      } else {
        commitDb((prev) => ({
          ...prev,
          settings: { ...prev.settings, ...safeNext },
        }));
      }
      pushToast({ tone: 'success', title: 'Đã lưu cấu hình hệ thống & VietQR' });
    },
    [
      commitDb,
      db.settings.supportDiscord,
      db.settings.supportTelegram,
      isActiveAdmin,
      mode,
      pushToast,
      syncFromSupabase,
    ],
  );

  const resetDemoData = useCallback(() => {
    if (!isActiveAdmin || mode !== 'demo') return;
    const fresh = resetLocalDatabase();
    setDb(fresh);
    setCurrentUserId('usr-admin-01');
    saveUserId('usr-admin-01');
    setCartProductIds([]);
    pushToast({ tone: 'info', title: 'Đã khôi phục toàn bộ dữ liệu mẫu ban đầu' });
  }, [isActiveAdmin, mode, pushToast]);

  const appValue = useMemo<AppContextValue>(
    () => ({
      db,
      mode,
      loading,
      currentUser,
      ownedProductIds,
      productByIdMap,
      releasesByProductIdMap,
      login,
      register,
      logout,
      quickSwitchDemoUser,
      validateCoupon,
      checkoutWithWallet,
      createDepositRequest,
      generateTelegramLinkCode,
      downloadRelease,
      saveProduct,
      deleteProduct,
      updateToolStatus,
      publishRelease,
      deleteRelease,
      approveDeposit,
      rejectDeposit,
      refundOrder,
      adjustUserBalance,
      toggleUserBan,
      updateUserRole,
      saveCoupon,
      toggleCouponActive,
      deleteCoupon,
      updateSettings,
      resetDemoData,
    }),
    [
      db,
      mode,
      loading,
      currentUser,
      ownedProductIds,
      productByIdMap,
      releasesByProductIdMap,
      login,
      register,
      logout,
      quickSwitchDemoUser,
      validateCoupon,
      checkoutWithWallet,
      createDepositRequest,
      generateTelegramLinkCode,
      downloadRelease,
      saveProduct,
      deleteProduct,
      updateToolStatus,
      publishRelease,
      deleteRelease,
      approveDeposit,
      rejectDeposit,
      refundOrder,
      adjustUserBalance,
      toggleUserBan,
      updateUserRole,
      saveCoupon,
      toggleCouponActive,
      deleteCoupon,
      updateSettings,
      resetDemoData,
    ],
  );

  const cartValue = useMemo<CartContextValue>(
    () => ({
      cartProductIds,
      cartProductIdSet,
      isCartOpen,
      setCartOpen,
      addToCart,
      removeFromCart,
      clearCart,
    }),
    [cartProductIds, cartProductIdSet, isCartOpen, addToCart, removeFromCart, clearCart],
  );

  return (
    <AppContext value={appValue}>
      <CartContext value={cartValue}>{children}</CartContext>
    </AppContext>
  );
};

export function useApp(): AppContextValue {
  const ctx = use(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export function useCart(): CartContextValue {
  const ctx = use(CartContext);
  if (!ctx) throw new Error('useCart must be used inside AppProvider');
  return ctx;
}
