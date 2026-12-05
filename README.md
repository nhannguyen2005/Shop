# ModForge — Web App Bán Tool MMO, Mod Game & Admin Dashboard

Ứng dụng thương mại điện tử phần mềm xây dựng bằng **React + Vite + TypeScript + Tailwind CSS v4 + Supabase** theo phong cách **Aurora SaaS Boutique**, hiển thị tiếng Việt, tiền tệ VNĐ, đã tích hợp kiểm định bảo mật RLS/RPC, Security Headers (`vercel.json`) và Bot Telegram tự động.

## Tính năng nổi bật

### 1. Trang bán hàng (Storefront)
- **Danh mục & Bộ lọc thông minh**: Lọc theo nhóm (`Tool MMO`, `Mod Game`, `Auto Script`, `Tiện ích`), lọc theo trạng thái (`Undetected`, `Updating`, `Maintenance`), tìm kiếm và sắp xếp.
- **Bán file tải trực tiếp theo phiên bản**: Mua một lần mở khóa trọn đời trong **Kho Tool đã mua** (`/kho-tool`), hỗ trợ tải bản mới nhất hoặc mọi bản build trước đó kèm **Changelog** chi tiết và mã kiểm định **SHA-256**.
- **Hệ thống Ví & Nạp tiền VietQR** (`/vi`): Sinh mã VietQR động theo ngân hàng cấu hình sẵn, nút sao chép nhanh thông tin chuyển khoản, hỗ trợ gửi **Admin duyệt tay** hoặc **Giả lập duyệt tự động (Sandbox Demo)**, đi kèm **Sổ cái biến động số dư**.
- **Giỏ hàng & Mã giảm giá (Coupon)**: Kiểm tra điều kiện đơn tối thiểu, giới hạn lượt dùng, hạn sử dụng, giảm theo `%` hoặc `VNĐ`, tự báo số tiền thiếu để chuyển sang nạp VietQR.
- **Bảng trạng thái Tool công khai** (`/trang-thai`): Đồng bộ tức thời từ bảng điều khiển Admin.

### 2. Bảng quản trị (Admin Dashboard — `/admin`)
- **Tổng quan & Biểu đồ doanh thu**: KPI doanh thu, dòng tiền nạp VietQR, biểu đồ 7 ngày và cơ cấu doanh thu theo danh mục (Recharts).
- **Quản lý Sản phẩm & Phiên bản**: CRUD sản phẩm và **Phát hành phiên bản mới (Release Manager)** kèm changelog.
- **Bảng điều khiển Trạng thái Tool**: Chuyển nhanh `Undetected` / `Updating` / `Maintenance` + ghi chú kỹ thuật.
- **Đơn hàng, Duyệt nạp VietQR & Sổ cái**: Duyệt/từ chối yêu cầu nạp tiền (cộng ví tự động), hoàn tiền đơn hàng về ví khách, kiểm tra lịch sử biến động toàn hệ thống.
- **Quản lý Khách hàng**: Xem lịch sử mua/giao dịch từng khách, **cộng/trừ số dư có lý do**, khóa/mở tài khoản, phân quyền `Admin` / `User`.
- **Quản lý Mã giảm giá (Coupon)**: Tạo, sửa, bật/tắt, theo dõi lượt sử dụng.
- **Cài đặt VietQR & Thương hiệu**: Cập nhật ngân hàng nhận tiền, tên thương hiệu và xem trước mã QR trực tiếp.

## Chạy nhanh ở Chế độ Demo Local

```bash
npm install
npm run dev
```

Mở `http://localhost:5173`. Khi chưa thiết lập `.env`, ứng dụng tự động chạy **Chế độ Demo Local** lưu bền vững trong `localStorage` với nút **Chuyển nhanh vai trò (Khách hàng / Admin)** ngay trên thanh đầu trang.
- Tài khoản Admin Demo: `admin@modforge.vn`
- Tài khoản Khách hàng Demo: `khachhang@modforge.vn`
- Mã giảm giá thử nghiệm: `WELCOME10`, `MMO50K`, `PRO20`

## Kết nối Supabase Production

1. Tạo dự án mới trên [Supabase](https://supabase.com).
2. Mở **SQL Editor** và chạy toàn bộ nội dung file [`supabase/schema.sql`](supabase/schema.sql) (tạo bảng, RLS policies, atomic RPCs và Storage bucket `releases`).
3. Sao chép `.env.example` thành `.env` và điền `VITE_SUPABASE_URL` cùng `VITE_SUPABASE_ANON_KEY`.
4. Khởi động lại `npm run dev` — ứng dụng tự động chuyển sang chế độ **Supabase Production**.

## Tùy chỉnh thương hiệu nhanh

Chỉnh sửa file [`src/config/site.ts`](src/config/site.ts) hoặc cập nhật trực tiếp tại `/admin/cai-dat`.

## Bot Telegram Tự Động Hỗ Trợ Shop (`telegram-bot/`)

Dịch vụ Bot Telegram độc lập (TypeScript + `grammY` + Supabase Service Role) hỗ trợ cả khách hàng lẫn quản trị viên 24/7:
- **Khách hàng**: Menu tương tác, xem danh mục Tool & Mod (`/sanpham`), bảng trạng thái live (`/trangthai`), tạo ảnh **VietQR nạp ví** trực tiếp (`/nap 200000`), xem mã giảm giá (`/coupon`), liên kết tài khoản web bằng **mã xác thực 1 lần** (`/lienket <MÃ>` tạo tại `/vi`), tra cứu đơn hàng chính chủ (`/tracuu`), trả lời tự động FAQ theo từ khóa và gửi Ticket hỗ trợ 2 chiều (`/hotro`).
- **Admin**: Nhận cảnh báo **Supabase Realtime** khi có lệnh nạp VietQR hoặc đơn hàng mới kèm nút **`✅ Duyệt & Cộng ví`** / **`❌ Từ chối`** ngay trong Telegram, cùng các lệnh `/admin`, `/pending`, `/status`, `/traloi`, `/broadcast`.

```bash
cd telegram-bot
cp .env.example .env   # Điền TELEGRAM_BOT_TOKEN từ @BotFather & TELEGRAM_ADMIN_CHAT_IDS
npm install
npm run dev
```

