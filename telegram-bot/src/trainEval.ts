import { loadBotConfig } from './config.js';
import { BotDataStore } from './dataStore.js';
import { KnowledgeBase } from './knowledge.js';

interface EvalCase {
  readonly query: string;
  readonly expectedKind: 'product' | 'faq';
  readonly expectedIdOrSlug: string;
}

const TEST_CASES: readonly EvalCase[] = [
  { query: 'shop oi tu van giup minh', expectedKind: 'faq', expectedIdOrSlug: 'kb-greeting' },
  { query: 'gia bn vay shop? co phai thue thang ko?', expectedKind: 'faq', expectedIdOrSlug: 'kb-pricing-lifetime' },
  { query: 'co tool mmo chay nhieu vi lam airdrop ko?', expectedKind: 'faq', expectedIdOrSlug: 'kb-recommend-mmo' },
  { query: 'minh can mod game tang fps va auto farm', expectedKind: 'faq', expectedIdOrSlug: 'kb-recommend-game' },
  { query: 'cach nap tien qua qr nhu nao?', expectedKind: 'faq', expectedIdOrSlug: 'kb-deposit-vietqr' },
  { query: 'em ck quen ghi nd gio lam sao ad', expectedKind: 'faq', expectedIdOrSlug: 'kb-transfer-issue' },
  { query: 'mua xong tai file va xem changelog o dau', expectedKind: 'faq', expectedIdOrSlug: 'kb-download-updates' },
  { query: 'tool co undetected ko hay bi ban acc', expectedKind: 'faq', expectedIdOrSlug: 'kb-safety-undetected' },
  { query: 'loi windows defender xoa file khong mo duoc', expectedKind: 'faq', expectedIdOrSlug: 'kb-troubleshooting' },
  { query: 'shop co ma giam gia coupon nao ko', expectedKind: 'faq', expectedIdOrSlug: 'kb-coupons-dealer' },
  { query: 'chinh sach bao hanh hoan tien the nao', expectedKind: 'faq', expectedIdOrSlug: 'kb-refund-warranty' },
  { query: 'tool nay chay tren macbook hay vps dc ko', expectedKind: 'faq', expectedIdOrSlug: 'kb-multi-device-os' },
  { query: 'AirdropFlow giá bao nhiêu vậy shop?', expectedKind: 'product', expectedIdOrSlug: 'airdropflow-multi-wallet-runner' },
  { query: 'GhostProfile còn chạy ổn định không?', expectedKind: 'product', expectedIdOrSlug: 'ghostprofile-antidetect-core' },
  { query: 'Vanguard HUD co ban moi chua', expectedKind: 'product', expectedIdOrSlug: 'vanguard-tactical-hud-fps-pack' },
  { query: 'Chronos macro dang updating a?', expectedKind: 'product', expectedIdOrSlug: 'chronos-low-level-macro-engine' },
];

async function main(): Promise<void> {
  const config = loadBotConfig();
  const store = new BotDataStore(config);
  const kb = new KnowledgeBase();
  const products = await store.listPublishedProducts();

  let passed = 0;
  for (const tc of TEST_CASES) {
    const res = kb.match(tc.query, products);
    const actualId = res?.kind === 'product' ? res.product?.slug : res?.entry?.id;
    const ok = res?.kind === tc.expectedKind && actualId === tc.expectedIdOrSlug;

    if (ok) {
      passed += 1;
      console.log(`PASS [${res.score}] "${tc.query}" -> ${actualId}`);
    } else {
      console.error(
        `FAIL "${tc.query}" -> expected ${tc.expectedKind}:${tc.expectedIdOrSlug}, got ${res?.kind ?? 'none'}:${actualId ?? 'none'}`,
      );
    }
  }

  console.log(`\nTraining Eval Summary: ${passed}/${TEST_CASES.length} passed (${Math.round((passed / TEST_CASES.length) * 100)}%)`);
  if (passed !== TEST_CASES.length) {
    process.exit(1);
  }
}

void main();

