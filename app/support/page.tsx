import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Support | SausageMenu',
  description: 'Contact SausageMenu support and find help for accounts, subscriptions, camera access, and menu translation.',
};

const supportEmail = 'bingyoan@gmail.com';

export default function SupportPage() {
  return (
    <main className="min-h-screen bg-[#faf9f7] text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto max-w-3xl px-6 py-10">
          <p className="mb-2 text-sm font-bold text-orange-600">SausageMenu</p>
          <h1 className="text-3xl font-bold">Support / 客服支援</h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-stone-600">
            Get help with your account, subscription, camera access, or menu translation.
            如遇到帳號、訂閱、相機權限或菜單翻譯問題，請透過下方方式聯絡我們。
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-10 px-6 py-10">
        <section aria-labelledby="contact-heading">
          <h2 id="contact-heading" className="text-xl font-bold">Contact Us / 聯絡客服</h2>
          <p className="mt-3 leading-relaxed text-stone-600">
            Email us with your device model, operating system version, a short description of what happened,
            and a screenshot if available. Please never send passwords, verification codes, or API keys.
          </p>
          <a
            href={`mailto:${supportEmail}?subject=SausageMenu%20Support`}
            className="mt-5 inline-flex min-h-12 items-center justify-center rounded-md bg-orange-600 px-5 font-bold text-white hover:bg-orange-700"
          >
            {supportEmail}
          </a>
          <p className="mt-3 text-sm text-stone-500">We normally reply within two business days.</p>
        </section>

        <section id="delete-account" aria-labelledby="delete-account-heading" className="scroll-mt-6 border-t border-stone-200 pt-10">
          <h2 id="delete-account-heading" className="text-xl font-bold">Delete your account / 刪除帳號</h2>
          <p className="mt-3 leading-relaxed text-stone-600">
            In SausageMenu: open Settings, select Delete Account, type DELETE, and confirm. If you cannot access the app, email support from the email address associated with your SausageMenu account to request deletion. We may verify your identity. Do not send your password or verification codes.
          </p>
          <p className="mt-3 leading-relaxed text-stone-600">
            在 App 內開啟「設定」→「刪除帳號」，輸入 DELETE 並確認。如果無法使用 App，請用註冊信箱寄信申請。客服可能需要確認你的身分，請勿提供密碼或驗證碼。
          </p>
          <a href={`mailto:${supportEmail}?subject=SausageMenu%20account%20deletion`} className="mt-4 inline-block font-bold text-orange-700 underline">
            Email an account deletion request / 寄信申請刪除帳號
          </a>
          <p className="mt-3 break-words text-sm text-stone-600">Email / 客服信箱：{supportEmail}</p>
          <p className="mt-4 leading-relaxed text-stone-600">
            Account deletion removes your profile, account-linked AI usage records, and account-linked cloud menus. It does not cancel subscriptions or erase transaction records kept by Google Play or Apple. A pseudonymous subscription record may remain while needed to restore an active purchase. Use your store’s subscription settings to cancel billing.
          </p>
          <p className="mt-3 leading-relaxed text-stone-600">
            刪除帳號會移除個人資料、與帳號連結的 AI 使用紀錄及雲端菜單，不會自動取消訂閱，也不會刪除 Google Play 或 Apple 保存的交易紀錄。為恢復仍有效的購買，可能保留以代碼識別的訂閱紀錄。請到原購買平台取消訂閱。
          </p>
          <a href="https://play.google.com/store/account/subscriptions" className="mt-3 inline-block font-semibold text-orange-700 underline">
            Manage Google Play subscriptions / 管理 Google Play 訂閱
          </a>
        </section>

        <section id="delete-data" aria-labelledby="delete-data-heading" className="scroll-mt-6 border-t border-stone-200 pt-10">
          <h2 id="delete-data-heading" className="text-xl font-bold">Delete selected data / 刪除部分資料</h2>
          <p className="mt-3 leading-relaxed text-stone-600">
            You can remove individual saved menus in Menu Library without closing your account. To request deletion outside the app, email support from the address associated with your account and identify the data you want removed, such as a saved menu. Your account will stay open unless you separately request account deletion. The billing exceptions above still apply.
          </p>
          <p className="mt-3 leading-relaxed text-stone-600">
            你可以在「菜單庫」刪除個別菜單，不必刪除帳號。若要在 App 外申請，請用註冊信箱寄信，並說明想刪除的資料，例如某一份菜單。除非你另外提出刪除帳號申請，帳號會保留。上述帳務例外同樣適用。
          </p>
          <a href={`mailto:${supportEmail}?subject=SausageMenu%20data%20deletion`} className="mt-4 inline-block font-bold text-orange-700 underline">
            Email a data deletion request / 寄信申請刪除資料
          </a>
          <p className="mt-3 break-words text-sm text-stone-600">Email / 客服信箱：{supportEmail}</p>
        </section>

        <section aria-labelledby="faq-heading" className="border-t border-stone-200 pt-10">
          <h2 id="faq-heading" className="text-xl font-bold">Frequently Asked Questions / 常見問題</h2>
          <div className="mt-5 divide-y divide-stone-200 border-y border-stone-200">
            <details className="py-4">
              <summary className="cursor-pointer font-bold">Camera or photo library is unavailable / 無法拍照或選擇照片</summary>
              <p className="mt-3 leading-relaxed text-stone-600">
                Open the device Settings app, select SausageMenu, and allow Camera and Photos access. Then reopen SausageMenu and try again.
              </p>
            </details>
            <details className="py-4">
              <summary className="cursor-pointer font-bold">Subscription is not recognized / 付款後未顯示 PRO</summary>
              <p className="mt-3 leading-relaxed text-stone-600">
                Sign in with the same SausageMenu account used during purchase. The app automatically checks and restores
                eligible App Store or Google Play purchases after login. If access is still missing, open Upgrade PRO and tap
                Restore Purchases, then contact support with the purchase date and platform. Do not send payment-card details.
              </p>
            </details>
            <details className="py-4">
              <summary className="cursor-pointer font-bold">Manage or cancel an Apple subscription / 管理或取消 Apple 訂閱</summary>
              <p className="mt-3 leading-relaxed text-stone-600">
                Apple manages billing and cancellation. Open Apple subscription settings using the link below.
              </p>
              <a
                href="https://apps.apple.com/account/subscriptions"
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-block font-bold text-orange-700 underline"
              >
                Manage Apple subscriptions
              </a>
            </details>
          </div>
        </section>

        <section aria-labelledby="links-heading" className="border-t border-stone-200 pt-10">
          <h2 id="links-heading" className="text-xl font-bold">Policies / 政策文件</h2>
          <div className="mt-4 flex flex-wrap gap-5">
            <a href="/privacy" className="font-bold text-orange-700 underline">Privacy Policy</a>
            <a
              href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
              target="_blank"
              rel="noreferrer"
              className="font-bold text-orange-700 underline"
            >
              Terms of Use (Apple Standard EULA)
            </a>
          </div>
        </section>

        <a href="/" className="inline-block font-bold text-stone-700 underline">Back to SausageMenu / 返回 App</a>
      </div>
    </main>
  );
}
