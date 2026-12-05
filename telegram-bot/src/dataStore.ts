import { randomBytes } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { MAX_DEPOSIT_AMOUNT, MIN_DEPOSIT_AMOUNT, type BotConfig } from './config.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomToken(length: number): string {
  const buf = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += CODE_ALPHABET[buf[i]! % CODE_ALPHABET.length];
  }
  return out;
}
import type {
  AdminDashboardStats,
  BotActionResult,
  BotCoupon,
  BotDeposit,
  BotOrderSummary,
  BotProduct,
  BotRelease,
  BotShopSettings,
  BotUserProfile,
  SupportTicket,
  ToolStatus,
} from './types.js';

interface DemoState {
  settings: BotShopSettings;
  products: BotProduct[];
  releases: BotRelease[];
  coupons: BotCoupon[];
  users: BotUserProfile[];
  orders: BotOrderSummary[];
  deposits: BotDeposit[];
  library: { userId: string; productId: string }[];
  tickets: SupportTicket[];
  knownChatIds: Set<number>;
}

function createDemoState(): DemoState {
  const now = new Date().toISOString();
  const in30Days = new Date(Date.now() + 30 * 86400 * 1000).toISOString();

  return {
    settings: {
      brandName: 'ModForge',
      bankCode: 'MB',
      bankName: 'MB Bank (Ngân hàng Quân Đội)',
      accountNo: '098765432100',
      accountName: 'NGUYEN MINH KHOA',
      transferPrefix: 'MFNAP',
      supportTelegram: 'https://t.me/modforge_support',
      supportDiscord: 'https://discord.gg/modforge',
    },
    products: [
      {
        id: 'prod-airdrop-flow',
        slug: 'airdropflow-multi-wallet-runner',
        name: 'AirdropFlow Multi-Wallet Runner',
        shortDescription:
          'Điều phối hàng trăm hồ sơ ví testnet & tác vụ MMO song song, tự xoay proxy và mô phỏng thao tác tự nhiên.',
        category: 'tool_mmo',
        platform: 'Windows 10/11 (64-bit)',
        targetName: 'Web3 / Browser Automation',
        price: 490000,
        originalPrice: 650000,
        status: 'undetected',
        statusNote: 'Đã vượt bài kiểm tra bot-score v3.4 mới nhất',
        currentVersion: 'v3.4.2',
        features: [
          'Chạy song song tối đa 60 luồng tùy cấu hình máy',
          'Tích hợp xoay Proxy HTTP/SOCKS5 theo từng profile độc lập',
          'Cập nhật miễn phí trọn đời mọi bản vá và module mới',
        ],
        updatedAt: now,
      },
      {
        id: 'prod-vanguard-hud',
        slug: 'vanguard-tactical-hud-fps-pack',
        name: 'Vanguard Tactical HUD & FPS Pack',
        shortDescription:
          'Bộ mod giao diện chiến thuật tối giản kết hợp tối ưu độ trễ khung hình và telemetry phần cứng thời gian thực.',
        category: 'mod_game',
        platform: 'Windows 10/11 • DirectX 12',
        targetName: 'FPS & Tactical Shooters',
        price: 290000,
        originalPrice: 390000,
        status: 'undetected',
        statusNote: 'Tương thích bản cập nhật mùa mới, đã kiểm chứng chữ ký số',
        currentVersion: 'v2.8.0',
        features: [
          'Tăng độ ổn định 1% Low FPS lên đến 18%',
          '12 bộ bố cục HUD tối giản tùy chỉnh tọa độ',
          'Khôi phục file game gốc sạch 100% chỉ với 1 nút bấm',
        ],
        updatedAt: now,
      },
      {
        id: 'prod-ghost-profile',
        slug: 'ghostprofile-antidetect-core',
        name: 'GhostProfile Anti-Detect Core',
        shortDescription:
          'Tạo và cô lập môi trường trình duyệt sạch với thông số Canvas, WebGL, Font và AudioContext riêng biệt.',
        category: 'tool_mmo',
        platform: 'Windows 10/11 & macOS',
        targetName: 'Multi-Account / E-Commerce / Ads',
        price: 890000,
        originalPrice: 1150000,
        status: 'undetected',
        statusNote: 'Nhân Chromium 134 sạch 100% trên Pixelscan & CreepJS',
        currentVersion: 'v4.1.5',
        features: [
          'Không giới hạn số lượng profile cục bộ — mua 1 lần dùng vĩnh viễn',
          'Tích hợp Local API chuẩn Selenium / Playwright / Puppeteer',
        ],
        updatedAt: now,
      },
      {
        id: 'prod-chronos-macro',
        slug: 'chronos-low-level-macro-engine',
        name: 'Chronos Low-Level Macro Engine',
        shortDescription:
          'Bộ tạo kịch bản auto chuột phím độ trễ dưới 1ms tích hợp nhận diện hình ảnh OpenCV tự động farm tài nguyên.',
        category: 'script_auto',
        platform: 'Windows 10/11 (64-bit)',
        targetName: 'MMORPG / Auto Farming',
        price: 320000,
        status: 'updating',
        statusNote: 'Đang cập nhật driver đầu vào cho bản vá Windows 24H2',
        currentVersion: 'v1.9.4',
        features: [
          'Nhận diện hình ảnh đa độ phân giải OpenCV tốc độ cao',
          'Gửi cảnh báo Telegram khi kịch bản gặp hộp thoại lạ',
        ],
        updatedAt: now,
      },
      {
        id: 'prod-netpulse-proxy',
        slug: 'netpulse-proxy-rotator-checker',
        name: 'NetPulse Proxy Rotator & Checker',
        shortDescription:
          'Kiểm tra sống/chết, tốc độ và điểm rủi ro IP cho 10.000+ proxy trong vài giây kèm tính năng tự xoay định kỳ.',
        category: 'utility',
        platform: 'Windows 10/11 Portable',
        targetName: 'Proxy HTTP / SOCKS5 / IPv6',
        price: 190000,
        originalPrice: 250000,
        status: 'undetected',
        statusNote: 'Hoạt động ổn định, bản Portable chạy ngay',
        currentVersion: 'v2.2.1',
        features: ['Kiểm tra 500 luồng song song', 'Xuất danh sách sạch cho GhostProfile & AirdropFlow'],
        updatedAt: now,
      },
      {
        id: 'prod-arcadia-loader',
        slug: 'arcadia-ui-overhaul-mod-loader',
        name: 'Arcadia UI Overhaul & Mod Loader',
        shortDescription:
          'Trình nạp mod tập trung, tự động sắp xếp thứ tự tải, kiểm tra xung đột file và cập nhật gói giao diện HD.',
        category: 'mod_game',
        platform: 'Windows 10/11 (64-bit)',
        targetName: 'RPG / Open-World Games',
        price: 240000,
        status: 'maintenance',
        statusNote: 'Đang bảo trì nâng cấp bộ giải nén tài nguyên thế hệ mới',
        currentVersion: 'v1.5.2',
        features: ['Virtual File System không sửa file game gốc', 'Chuyển Profile mod trong 2 giây'],
        updatedAt: now,
      },
    ],
    releases: [
      {
        id: 'rel-af-342',
        productId: 'prod-airdrop-flow',
        version: 'v3.4.2',
        releaseNotes: 'Tối ưu bộ lập lịch đa luồng và giảm 28% RAM khi mở trên 30 luồng.',
        fileName: 'AirdropFlow_v3.4.2_Setup_x64.zip',
        fileSize: '48.6 MB',
        sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        releasedAt: now,
      },
      {
        id: 'rel-vh-280',
        productId: 'prod-vanguard-hud',
        version: 'v2.8.0',
        releaseNotes: 'Đồng bộ bản cập nhật mùa mới và thêm 3 bố cục màn hình Ultrawide 21:9.',
        fileName: 'Vanguard_HUD_FPS_Pack_v2.8.0.zip',
        fileSize: '34.1 MB',
        sha256: '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
        releasedAt: now,
      },
    ],
    coupons: [
      {
        code: 'WELCOME10',
        description: 'Giảm 10% cho thành viên mới (tối đa 150.000 ₫)',
        discountType: 'percent',
        discountValue: 10,
        minOrderAmount: 200000,
        maxDiscountAmount: 150000,
        expiresAt: in30Days,
        isActive: true,
      },
      {
        code: 'MMO50K',
        description: 'Giảm thẳng 50.000 ₫ cho đơn từ 250.000 ₫',
        discountType: 'fixed',
        discountValue: 50000,
        minOrderAmount: 250000,
        expiresAt: in30Days,
        isActive: true,
      },
      {
        code: 'PRO20',
        description: 'Ưu đãi combo 20% cho đơn từ 600.000 ₫ (tối đa 250.000 ₫)',
        discountType: 'percent',
        discountValue: 20,
        minOrderAmount: 600000,
        maxDiscountAmount: 250000,
        expiresAt: in30Days,
        isActive: true,
      },
    ],
    users: [
      {
        id: 'usr-admin-01',
        email: 'admin@modforge.vn',
        fullName: 'Nguyễn Minh Khoa (Admin)',
        role: 'admin',
        status: 'active',
        balance: 4850000,
      },
      {
        id: 'usr-buyer-01',
        email: 'khachhang@modforge.vn',
        fullName: 'Trần Hoàng Nam',
        role: 'user',
        status: 'active',
        balance: 680000,
      },
    ],
    orders: [
      {
        id: 'ord-001',
        orderCode: 'ORD-261205-8841A',
        userId: 'usr-buyer-01',
        userEmail: 'khachhang@modforge.vn',
        userName: 'Trần Hoàng Nam',
        totalAmount: 441000,
        discountAmount: 49000,
        couponCode: 'WELCOME10',
        status: 'completed',
        items: [{ productName: 'AirdropFlow Multi-Wallet Runner', versionAtPurchase: 'v3.4.0' }],
        createdAt: now,
      },
    ],
    deposits: [
      {
        id: 'dep-001',
        depositCode: 'DEP-261205-102',
        userId: 'usr-buyer-01',
        userEmail: 'khachhang@modforge.vn',
        userName: 'Trần Hoàng Nam',
        amount: 300000,
        bankCode: 'MB',
        accountNo: '098765432100',
        transferContent: 'MFNAP102NAM',
        status: 'pending',
        createdAt: now,
      },
    ],
    library: [{ userId: 'usr-buyer-01', productId: 'prod-airdrop-flow' }],
    tickets: [],
    knownChatIds: new Set<number>(),
  };
}

export class BotDataStore {
  public readonly supabase: SupabaseClient | null;
  public readonly isSupabase: boolean;
  private readonly demo: DemoState;

  constructor(config: BotConfig) {
    this.isSupabase = config.isSupabaseEnabled;
    this.supabase =
      config.supabaseUrl && config.supabaseServiceRoleKey
        ? createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
            auth: { persistSession: false, autoRefreshToken: false },
          })
        : null;
    this.demo = createDemoState();
  }

  public trackChat(chatId: number): void {
    this.demo.knownChatIds.add(chatId);
  }

  public async getBroadcastChatIds(): Promise<number[]> {
    const ids = new Set<number>(this.demo.knownChatIds);
    if (this.supabase) {
      const { data } = await this.supabase
        .from('profiles')
        .select('telegram_chat_id')
        .not('telegram_chat_id', 'is', null);
      for (const row of data ?? []) {
        const val = Number((row as { telegram_chat_id: number | null }).telegram_chat_id);
        if (Number.isInteger(val) && val > 0) ids.add(val);
      }
    }
    return [...ids];
  }

  public async getSettings(): Promise<BotShopSettings> {
    if (!this.supabase) return this.demo.settings;
    const { data } = await this.supabase
      .from('shop_settings')
      .select(
        'brand_name,bank_code,bank_name,account_no,account_name,transfer_prefix,support_telegram,support_discord',
      )
      .eq('id', 1)
      .maybeSingle();

    if (!data) return this.demo.settings;
    return {
      brandName: String(data.brand_name),
      bankCode: String(data.bank_code),
      bankName: String(data.bank_name),
      accountNo: String(data.account_no),
      accountName: String(data.account_name),
      transferPrefix: String(data.transfer_prefix),
      supportTelegram: String(data.support_telegram),
      supportDiscord: String(data.support_discord),
    };
  }

  public async listPublishedProducts(): Promise<BotProduct[]> {
    if (!this.supabase) return [...this.demo.products];
    const { data, error } = await this.supabase
      .from('products')
      .select(
        'id,slug,name,short_description,category,platform,target_name,price,original_price,status,status_note,current_version,features,updated_at',
      )
      .eq('is_published', true)
      .order('updated_at', { ascending: false });

    if (error || !data) return [];
    return data.map((p) => ({
      id: String(p.id),
      slug: String(p.slug),
      name: String(p.name),
      shortDescription: String(p.short_description ?? ''),
      category: p.category as BotProduct['category'],
      platform: String(p.platform ?? ''),
      targetName: String(p.target_name ?? ''),
      price: Number(p.price),
      originalPrice: p.original_price != null ? Number(p.original_price) : undefined,
      status: p.status as ToolStatus,
      statusNote: p.status_note ? String(p.status_note) : undefined,
      currentVersion: String(p.current_version ?? 'v1.0.0'),
      features: Array.isArray(p.features) ? p.features.map(String) : [],
      updatedAt: String(p.updated_at),
    }));
  }

  public async getProductBySlug(slug: string): Promise<{ product: BotProduct; latestRelease?: BotRelease } | null> {
    const products = await this.listPublishedProducts();
    const product = products.find((p) => p.slug === slug || p.id === slug);
    if (!product) return null;

    if (!this.supabase) {
      const rel = this.demo.releases.find((r) => r.productId === product.id);
      return { product, latestRelease: rel };
    }

    const { data } = await this.supabase
      .from('product_releases')
      .select('id,product_id,version,release_notes,file_name,file_size,sha256,released_at')
      .eq('product_id', product.id)
      .order('released_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!data) return { product };
    return {
      product,
      latestRelease: {
        id: String(data.id),
        productId: String(data.product_id),
        version: String(data.version),
        releaseNotes: String(data.release_notes ?? ''),
        fileName: String(data.file_name),
        fileSize: String(data.file_size ?? ''),
        sha256: String(data.sha256 ?? ''),
        releasedAt: String(data.released_at),
      },
    };
  }

  public async listActiveCoupons(): Promise<BotCoupon[]> {
    const nowMs = Date.now();
    if (!this.supabase) {
      return this.demo.coupons.filter(
        (c) => c.isActive && new Date(c.expiresAt).getTime() > nowMs,
      );
    }

    const { data } = await this.supabase
      .from('coupons')
      .select(
        'code,description,discount_type,discount_value,min_order_amount,max_discount_amount,expires_at,is_active,max_uses,used_count',
      )
      .eq('is_active', true)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false });

    return (data ?? [])
      .filter((c) => Number(c.used_count) < Number(c.max_uses))
      .map((c) => ({
        code: String(c.code),
        description: String(c.description ?? ''),
        discountType: c.discount_type as 'percent' | 'fixed',
        discountValue: Number(c.discount_value),
        minOrderAmount: Number(c.min_order_amount ?? 0),
        maxDiscountAmount: c.max_discount_amount != null ? Number(c.max_discount_amount) : undefined,
        expiresAt: String(c.expires_at),
        isActive: Boolean(c.is_active),
      }));
  }

  public async linkTelegramWithCode(
    chatId: number,
    rawCode: string,
  ): Promise<BotActionResult<BotUserProfile>> {
    const cleanCode = rawCode.trim().toUpperCase();
    if (!/^[A-Z0-9-]{6,24}$/.test(cleanCode)) {
      return {
        ok: false,
        message:
          'Mã liên kết không hợp lệ. Vui lòng đăng nhập Website → mục Ví (/vi) → bấm "Tạo mã liên kết 1 lần" rồi gửi /lienket <MÃ>.',
      };
    }

    if (!this.supabase) {
      if (cleanCode !== 'DEMO-USER') {
        return {
          ok: false,
          message:
            'Mã xác thực Demo không khớp. Trong chế độ Demo Standalone, hãy dùng mã: /lienket DEMO-USER',
        };
      }
      const idx = this.demo.users.findIndex((u) => u.role === 'user' && u.status === 'active');
      if (idx === -1) {
        return { ok: false, message: 'Không tìm thấy tài khoản khách Demo khả dụng.' };
      }
      const existing = this.demo.users[idx]!;
      if (existing.telegramChatId !== undefined && existing.telegramChatId !== chatId) {
        return {
          ok: false,
          message: 'Tài khoản Demo đã được liên kết với một phiên Telegram khác.',
        };
      }
      const updated: BotUserProfile = { ...existing, telegramChatId: chatId };
      this.demo.users[idx] = updated;
      return { ok: true, data: updated };
    }

    const { data, error } = await this.supabase.rpc('consume_telegram_link_code', {
      p_code: cleanCode,
      p_chat_id: chatId,
    });

    if (error) {
      return { ok: false, message: error.message };
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      return { ok: false, message: 'Mã liên kết không tồn tại hoặc đã hết hạn.' };
    }

    return {
      ok: true,
      data: {
        id: String(row.id),
        email: String(row.email),
        fullName: String(row.full_name),
        role: row.role as 'admin' | 'user',
        status: row.status as 'active' | 'banned',
        balance: Number(row.balance ?? 0),
        telegramChatId: Number(row.telegram_chat_id ?? chatId),
      },
    };
  }

  public async getUserByTelegramChatId(chatId: number): Promise<BotUserProfile | null> {
    if (!this.supabase) {
      return this.demo.users.find((u) => u.telegramChatId === chatId) ?? null;
    }
    const { data } = await this.supabase
      .from('profiles')
      .select('id,email,full_name,role,status,balance,telegram_chat_id')
      .eq('telegram_chat_id', chatId)
      .maybeSingle();

    if (!data) return null;
    return {
      id: String(data.id),
      email: String(data.email),
      fullName: String(data.full_name),
      role: data.role as 'admin' | 'user',
      status: data.status as 'active' | 'banned',
      balance: Number(data.balance ?? 0),
      telegramChatId: Number(data.telegram_chat_id),
    };
  }

  public async getUserLibrary(userId: string): Promise<BotProduct[]> {
    if (!this.supabase) {
      const ownedIds = new Set(
        this.demo.library.filter((l) => l.userId === userId).map((l) => l.productId),
      );
      return this.demo.products.filter((p) => ownedIds.has(p.id));
    }

    const { data: libRows } = await this.supabase
      .from('user_library')
      .select('product_id')
      .eq('user_id', userId);

    const ids = (libRows ?? []).map((r) => String(r.product_id));
    if (ids.length === 0) return [];
    const all = await this.listPublishedProducts();
    const idSet = new Set(ids);
    return all.filter((p) => idSet.has(p.id));
  }

  public async findOrderByCode(orderCode: string): Promise<BotOrderSummary | null> {
    const clean = orderCode.trim().toUpperCase();
    if (!/^[A-Z0-9-]{4,32}$/.test(clean)) {
      return null;
    }
    if (!this.supabase) {
      return this.demo.orders.find((o) => o.orderCode.toUpperCase() === clean) ?? null;
    }

    const { data: ord } = await this.supabase
      .from('orders')
      .select('id,order_code,user_id,total_amount,discount_amount,coupon_code,status,created_at')
      .eq('order_code', clean)
      .maybeSingle();

    if (!ord) return null;

    const [{ data: owner }, { data: items }] = await Promise.all([
      this.supabase
        .from('profiles')
        .select('email,full_name')
        .eq('id', ord.user_id)
        .maybeSingle(),
      this.supabase
        .from('order_items')
        .select('product_name,version_at_purchase')
        .eq('order_id', ord.id),
    ]);

    return {
      id: String(ord.id),
      orderCode: String(ord.order_code),
      userId: String(ord.user_id),
      userEmail: String(owner?.email ?? ''),
      userName: String(owner?.full_name ?? 'Khách hàng'),
      totalAmount: Number(ord.total_amount),
      discountAmount: Number(ord.discount_amount ?? 0),
      couponCode: ord.coupon_code ? String(ord.coupon_code) : undefined,
      status: ord.status as 'completed' | 'refunded',
      items: (items ?? []).map((i) => ({
        productName: String(i.product_name),
        versionAtPurchase: String(i.version_at_purchase),
      })),
      createdAt: String(ord.created_at),
    };
  }

  public async getUserOrders(userId: string): Promise<BotOrderSummary[]> {
    if (!this.supabase) {
      return this.demo.orders.filter((o) => o.userId === userId);
    }

    const { data: orders } = await this.supabase
      .from('orders')
      .select('id,order_code,user_id,total_amount,discount_amount,coupon_code,status,created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(8);

    if (!orders || orders.length === 0) return [];
    const orderIds = orders.map((o) => String(o.id));
    const { data: items } = await this.supabase
      .from('order_items')
      .select('order_id,product_name,version_at_purchase')
      .in('order_id', orderIds);

    const itemsMap = new Map<string, { productName: string; versionAtPurchase: string }[]>();
    for (const row of items ?? []) {
      const key = String(row.order_id);
      const bucket = itemsMap.get(key) ?? [];
      bucket.push({
        productName: String(row.product_name),
        versionAtPurchase: String(row.version_at_purchase),
      });
      itemsMap.set(key, bucket);
    }

    return orders.map((o) => ({
      id: String(o.id),
      orderCode: String(o.order_code),
      userId: String(o.user_id),
      userEmail: '',
      userName: '',
      totalAmount: Number(o.total_amount),
      discountAmount: Number(o.discount_amount ?? 0),
      couponCode: o.coupon_code ? String(o.coupon_code) : undefined,
      status: o.status as 'completed' | 'refunded',
      items: itemsMap.get(String(o.id)) ?? [],
      createdAt: String(o.created_at),
    }));
  }

  public async createDepositFromTelegram(params: {
    readonly user: BotUserProfile;
    readonly amount: number;
    readonly transferContent: string;
  }): Promise<BotActionResult<BotDeposit>> {
    if (params.user.status !== 'active') {
      return { ok: false, message: 'Tài khoản của bạn đang bị khóa, không thể tạo lệnh nạp.' };
    }
    const roundedAmount = Math.round(params.amount);
    if (!Number.isFinite(roundedAmount) || roundedAmount < MIN_DEPOSIT_AMOUNT) {
      return { ok: false, message: 'Số tiền nạp tối thiểu là 10.000 ₫.' };
    }
    if (roundedAmount > MAX_DEPOSIT_AMOUNT) {
      return { ok: false, message: 'Số tiền nạp tối đa mỗi lệnh là 500.000.000 ₫.' };
    }

    const cleanMemo = params.transferContent.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleanMemo.length < 4 || cleanMemo.length > 48) {
      return { ok: false, message: 'Nội dung chuyển khoản không hợp lệ.' };
    }

    const settings = await this.getSettings();
    const depositCode = `DEP-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${randomToken(4)}`;
    const nowIso = new Date().toISOString();

    if (!this.supabase) {
      if (this.demo.deposits.some((d) => d.status === 'pending' && d.transferContent === cleanMemo)) {
        return {
          ok: false,
          message: `Lệnh nạp với nội dung ${cleanMemo} đã được gửi và đang chờ Admin duyệt.`,
        };
      }
      const dep: BotDeposit = {
        id: `dep-${Date.now().toString(36)}-${randomToken(4).toLowerCase()}`,
        depositCode,
        userId: params.user.id,
        userEmail: params.user.email,
        userName: params.user.fullName,
        userTelegramChatId: params.user.telegramChatId,
        amount: roundedAmount,
        bankCode: settings.bankCode,
        accountNo: settings.accountNo,
        transferContent: cleanMemo,
        status: 'pending',
        createdAt: nowIso,
      };
      this.demo.deposits.unshift(dep);
      return { ok: true, data: dep };
    }

    const { data: dup } = await this.supabase
      .from('deposit_requests')
      .select('id')
      .eq('transfer_content', cleanMemo)
      .eq('status', 'pending')
      .maybeSingle();

    if (dup) {
      return {
        ok: false,
        message: `Lệnh nạp với nội dung ${cleanMemo} đã được ghi nhận và đang chờ duyệt.`,
      };
    }

    const { data, error } = await this.supabase
      .from('deposit_requests')
      .insert({
        deposit_code: depositCode,
        user_id: params.user.id,
        amount: roundedAmount,
        bank_code: settings.bankCode,
        account_no: settings.accountNo,
        transfer_content: cleanMemo,
        status: 'pending',
      })
      .select('id,deposit_code,amount,bank_code,account_no,transfer_content,status,created_at')
      .single();

    if (error || !data) {
      return { ok: false, message: error?.message ?? 'Không thể tạo yêu cầu nạp tiền.' };
    }

    return {
      ok: true,
      data: {
        id: String(data.id),
        depositCode: String(data.deposit_code),
        userId: params.user.id,
        userEmail: params.user.email,
        userName: params.user.fullName,
        userTelegramChatId: params.user.telegramChatId,
        amount: Number(data.amount),
        bankCode: String(data.bank_code),
        accountNo: String(data.account_no),
        transferContent: String(data.transfer_content),
        status: data.status as 'pending',
        createdAt: String(data.created_at),
      },
    };
  }

  public async listPendingDeposits(): Promise<BotDeposit[]> {
    if (!this.supabase) {
      return this.demo.deposits.filter((d) => d.status === 'pending');
    }

    const { data } = await this.supabase
      .from('deposit_requests')
      .select('id,deposit_code,user_id,amount,bank_code,account_no,transfer_content,status,created_at')
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(15);

    if (!data || data.length === 0) return [];
    const userIds = [...new Set(data.map((d) => String(d.user_id)))];
    const { data: profiles } = await this.supabase
      .from('profiles')
      .select('id,email,full_name,telegram_chat_id')
      .in('id', userIds);

    const profileMap = new Map(
      (profiles ?? []).map((p) => [
        String(p.id),
        {
          email: String(p.email),
          fullName: String(p.full_name),
          telegramChatId: p.telegram_chat_id != null ? Number(p.telegram_chat_id) : undefined,
        },
      ]),
    );

    return data.map((d) => {
      const owner = profileMap.get(String(d.user_id));
      return {
        id: String(d.id),
        depositCode: String(d.deposit_code),
        userId: String(d.user_id),
        userEmail: owner?.email ?? '',
        userName: owner?.fullName ?? 'Khách hàng',
        userTelegramChatId: owner?.telegramChatId,
        amount: Number(d.amount),
        bankCode: String(d.bank_code),
        accountNo: String(d.account_no),
        transferContent: String(d.transfer_content),
        status: d.status as 'pending',
        createdAt: String(d.created_at),
      };
    });
  }

  public async approveDeposit(depositId: string): Promise<BotActionResult<BotDeposit>> {
    if (!this.supabase) {
      const idx = this.demo.deposits.findIndex((d) => d.id === depositId);
      if (idx === -1) return { ok: false, message: 'Không tìm thấy yêu cầu nạp tiền.' };
      const target = this.demo.deposits[idx]!;
      if (target.status !== 'pending') {
        return { ok: false, message: 'Yêu cầu nạp này đã được xử lý trước đó.' };
      }
      const updatedDep: BotDeposit = {
        ...target,
        status: 'approved',
        note: 'Admin duyệt trực tiếp từ Telegram Bot',
      };
      this.demo.deposits[idx] = updatedDep;

      const userIdx = this.demo.users.findIndex((u) => u.id === target.userId);
      if (userIdx !== -1) {
        const u = this.demo.users[userIdx]!;
        this.demo.users[userIdx] = { ...u, balance: u.balance + target.amount };
      }
      return { ok: true, data: updatedDep };
    }

    const pending = await this.listPendingDeposits();
    const target = pending.find((d) => d.id === depositId);
    if (!target) return { ok: false, message: 'Không tìm thấy lệnh nạp đang chờ duyệt.' };

    const { error } = await this.supabase.rpc('admin_approve_deposit_service', {
      p_deposit_id: depositId,
      p_note: 'Admin duyệt trực tiếp qua Telegram Bot',
    });
    if (error) return { ok: false, message: error.message };

    return { ok: true, data: { ...target, status: 'approved' } };
  }

  public async rejectDeposit(
    depositId: string,
    reason = 'Admin từ chối qua Telegram: Chưa nhận được chuyển khoản',
  ): Promise<BotActionResult<BotDeposit>> {
    if (!this.supabase) {
      const idx = this.demo.deposits.findIndex((d) => d.id === depositId);
      if (idx === -1) return { ok: false, message: 'Không tìm thấy yêu cầu nạp tiền.' };
      const target = this.demo.deposits[idx]!;
      if (target.status !== 'pending') {
        return { ok: false, message: 'Yêu cầu nạp này đã được xử lý trước đó.' };
      }
      const updatedDep: BotDeposit = { ...target, status: 'rejected', note: reason };
      this.demo.deposits[idx] = updatedDep;
      return { ok: true, data: updatedDep };
    }

    const pending = await this.listPendingDeposits();
    const target = pending.find((d) => d.id === depositId);
    if (!target) return { ok: false, message: 'Không tìm thấy lệnh nạp đang chờ duyệt.' };

    const { data: updated, error } = await this.supabase
      .from('deposit_requests')
      .update({
        status: 'rejected',
        note: reason,
        processed_at: new Date().toISOString(),
      })
      .eq('id', depositId)
      .eq('status', 'pending')
      .select('id')
      .maybeSingle();

    if (error) return { ok: false, message: error.message };
    if (!updated) return { ok: false, message: 'Yêu cầu nạp này đã được xử lý trước đó.' };
    return { ok: true, data: { ...target, status: 'rejected', note: reason } };
  }

  public async updateToolStatusBySlug(
    slugOrPrefix: string,
    status: ToolStatus,
    note?: string,
  ): Promise<BotActionResult<BotProduct>> {
    const clean = slugOrPrefix.trim().toLowerCase();
    const products = await this.listPublishedProducts();
    const match = products.find(
      (p) => p.slug.toLowerCase() === clean || p.slug.toLowerCase().includes(clean),
    );
    if (!match) {
      return { ok: false, message: `Không tìm thấy sản phẩm khớp với "${slugOrPrefix}".` };
    }

    const nowIso = new Date().toISOString();
    if (!this.supabase) {
      const idx = this.demo.products.findIndex((p) => p.id === match.id);
      if (idx !== -1) {
        const updated: BotProduct = {
          ...match,
          status,
          statusNote: note || match.statusNote,
          updatedAt: nowIso,
        };
        this.demo.products[idx] = updated;
        return { ok: true, data: updated };
      }
      return { ok: false, message: 'Lỗi cập nhật trạng thái Demo.' };
    }

    const { error } = await this.supabase
      .from('products')
      .update({
        status,
        status_note: note ?? match.statusNote ?? null,
        updated_at: nowIso,
      })
      .eq('id', match.id);

    if (error) return { ok: false, message: error.message };
    return {
      ok: true,
      data: { ...match, status, statusNote: note ?? match.statusNote, updatedAt: nowIso },
    };
  }

  public async createSupportTicket(params: {
    readonly telegramChatId: number;
    readonly telegramUsername: string;
    readonly message: string;
  }): Promise<SupportTicket> {
    const ticketCode = `TK-${randomToken(5)}`;
    const nowIso = new Date().toISOString();

    if (this.supabase) {
      const { data } = await this.supabase
        .from('support_tickets')
        .insert({
          ticket_code: ticketCode,
          telegram_chat_id: params.telegramChatId,
          telegram_username: params.telegramUsername,
          message: params.message,
          status: 'open',
        })
        .select('id,ticket_code,created_at')
        .maybeSingle();

      if (data) {
        return {
          id: String(data.id),
          ticketCode: String(data.ticket_code),
          telegramChatId: params.telegramChatId,
          telegramUsername: params.telegramUsername,
          message: params.message,
          status: 'open',
          createdAt: String(data.created_at),
        };
      }
    }

    const ticket: SupportTicket = {
      id: `tk-${Date.now().toString(36)}`,
      ticketCode,
      telegramChatId: params.telegramChatId,
      telegramUsername: params.telegramUsername,
      message: params.message,
      status: 'open',
      createdAt: nowIso,
    };
    this.demo.tickets.unshift(ticket);
    return ticket;
  }

  public async getAdminStats(): Promise<AdminDashboardStats> {
    if (!this.supabase) {
      const completed = this.demo.orders.filter((o) => o.status === 'completed');
      const approved = this.demo.deposits.filter((d) => d.status === 'approved');
      const pending = this.demo.deposits.filter((d) => d.status === 'pending');
      return {
        totalRevenue: completed.reduce((s, o) => s + o.totalAmount, 0),
        totalApprovedDeposits: approved.reduce((s, d) => s + d.amount, 0),
        completedOrders: completed.length,
        pendingDepositsCount: pending.length,
        pendingDepositsAmount: pending.reduce((s, d) => s + d.amount, 0),
        totalUsers: this.demo.users.filter((u) => u.role === 'user').length,
        undetectedCount: this.demo.products.filter((p) => p.status === 'undetected').length,
        updatingCount: this.demo.products.filter((p) => p.status === 'updating').length,
        maintenanceCount: this.demo.products.filter((p) => p.status === 'maintenance').length,
      };
    }

    const [{ data: orders }, { data: deposits }, { data: products }, { count: usersCount }] =
      await Promise.all([
        this.supabase.from('orders').select('total_amount,status'),
        this.supabase.from('deposit_requests').select('amount,status'),
        this.supabase.from('products').select('status'),
        this.supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'user'),
      ]);

    let totalRevenue = 0;
    let completedOrders = 0;
    for (const o of orders ?? []) {
      if (o.status === 'completed') {
        totalRevenue += Number(o.total_amount ?? 0);
        completedOrders += 1;
      }
    }

    let totalApprovedDeposits = 0;
    let pendingDepositsCount = 0;
    let pendingDepositsAmount = 0;
    for (const d of deposits ?? []) {
      if (d.status === 'approved') totalApprovedDeposits += Number(d.amount ?? 0);
      else if (d.status === 'pending') {
        pendingDepositsCount += 1;
        pendingDepositsAmount += Number(d.amount ?? 0);
      }
    }

    let undetectedCount = 0;
    let updatingCount = 0;
    let maintenanceCount = 0;
    for (const p of products ?? []) {
      if (p.status === 'undetected') undetectedCount += 1;
      else if (p.status === 'updating') updatingCount += 1;
      else maintenanceCount += 1;
    }

    return {
      totalRevenue,
      totalApprovedDeposits,
      completedOrders,
      pendingDepositsCount,
      pendingDepositsAmount,
      totalUsers: usersCount ?? 0,
      undetectedCount,
      updatingCount,
      maintenanceCount,
    };
  }
}

