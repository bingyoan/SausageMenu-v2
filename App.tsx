'use client';
import React, { useState, useEffect, useMemo } from 'react';
import { Toaster, toast } from 'react-hot-toast';
import { AnimatePresence, motion } from 'framer-motion';
import { Capacitor } from '@capacitor/core';

// Components
import { WelcomeScreen, AppBottomNav } from './components/WelcomeScreen';
import { RecordsPage } from './components/RecordsPage';
import { useMenuCurrency } from './hooks/useMenuCurrency';
import { OrderingPage } from './components/OrderingPage';
import { OrderSummary } from './components/OrderSummary';
import { HistoryPage } from './components/HistoryPage';
import { SettingsModal } from './components/SettingsModal';
import { MenuProcessing } from './components/MenuProcessing';
import { LanguageGate } from './components/LanguageGate';
import { GoogleAuthGate, GoogleUser } from './components/GoogleAuthGate';
import { UsageExhaustedModal } from './components/UsageLimitBanner';
import { Paywall } from './components/Paywall';
import { useUsageLimit } from './hooks/useUsageLimit';
import { useNativeSafeArea } from './hooks/useNativeSafeArea';
import { MenuLibraryPage } from './components/MenuLibraryPage';
import { SaveMenuModal } from './components/SaveMenuModal';
import { deleteMenuLibraryBackup, useMenuLibrary } from './hooks/useMenuLibrary';
import { RestaurantPhrases } from './components/RestaurantPhrases';
import { Onboarding } from './components/Onboarding';
import { MapExplorer } from './components/MapExplorer';
import { ImageCompareTranslation } from './components/ImageCompareTranslation';
import { QuickTranslateCamera } from './components/QuickTranslateCamera';
import { ImageTranslationHistoryPage } from './components/ImageTranslationHistoryPage';
import { InstantOrderReceiptsPage } from './components/InstantOrderReceiptsPage';
import { ApiKeyGate } from './components/ApiKeyGate';
import { ReviewPrompt } from './components/ReviewPrompt';
import { CompanionShareModal, CompanionShareSource } from './components/CompanionShareModal';
import { useCompanionShareOrders } from './hooks/useCompanionShareOrders';

// Types & Constants
import { MenuData, Cart, AppState, HistoryRecord, TargetLanguage, CartItem, MenuItem, GeoLocation, SavedMenu, ImageOverlayPage, ImageTranslationHistoryRecord, ImageTranslationRegion, ImageTranslationSelection, InstantOrderReceipt, InstantOrderReceiptParticipant } from './types';
import { MENU_UPLOAD_BATCH_SIZE, MENU_UPLOAD_MAX_PHOTOS } from './constants';
import { createRequestId, parseImageOverlay, parseMenuImage, parseMenuPageByPage } from './services/geminiService';
import { prepareOverlayImage } from './lib/prepareOverlayImage';
import { getDeviceLocation as requestDeviceLocation } from './services/deviceLocation';
import { getImageTranslationUIText } from './i18n';
import { getHomeCopy } from './components/homeCopy';

const DEV_BYPASS = false;

const IMAGE_TRANSLATION_HISTORY_KEY = 'image_translation_history';
const INSTANT_ORDER_RECEIPTS_KEY = 'instant_order_receipts';
const REVIEW_PROMPT_KEY = 'smp_review_prompt_v1';

// A native purchase restore can be requested by both the fresh-login callback
// and the cached-session refresh below. Keep one in-flight attempt per signed-
// in account so a single launch cannot ask the store twice.
const nativePurchaseRestoreAttempts = new Map<string, Promise<boolean>>();

const chunkItems = <T,>(items: T[], size: number): T[][] => {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
};

const mergeMenuData = (previous: MenuData | null, next: MenuData): MenuData => {
  if (!previous) return next;

  const existingIds = new Set(previous.items.map(item => item.id));
  const nextItems = next.items.map(item => {
    const baseId = item.id || createRequestId();
    let id = baseId;
    if (existingIds.has(id)) id = `${baseId}-${createRequestId()}`;
    existingIds.add(id);
    return id === item.id ? item : { ...item, id };
  });

  return {
    ...previous,
    items: [...previous.items, ...nextItems],
    originalCurrency: previous.originalCurrency || next.originalCurrency,
    targetCurrency: previous.targetCurrency || next.targetCurrency,
    exchangeRate: previous.exchangeRate || next.exchangeRate,
    detectedLanguage: previous.detectedLanguage || next.detectedLanguage,
    restaurantName: previous.restaurantName || next.restaurantName,
    restaurantCategory: previous.restaurantCategory || next.restaurantCategory,
    usageMetadata: previous.usageMetadata || next.usageMetadata,
  };
};

/**
 * Restore purchases from an earlier native build after the user signs into the
 * current account. Older builds often left the store receipt on RevenueCat's
 * anonymous customer, so the current stable account ID must be aligned first.
 *
 * This intentionally performs the same store restore that the paywall's
 * manual "Restore Purchases" action performs. The store receipt, RevenueCat
 * entitlement and server-side product allowlist are all required before the
 * caller is allowed to mark the account as PRO.
 */
async function restoreNativePurchaseForAccount(appUserId: string, email: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform() || !appUserId) return false;

  const normalizedAppUserId = appUserId.trim().toLowerCase();
  const existingAttempt = nativePurchaseRestoreAttempts.get(normalizedAppUserId);
  if (existingAttempt) return existingAttempt;

  const attempt = (async () => {
    const platform = Capacitor.getPlatform();
    const apiKey = platform === 'ios'
      ? process.env.NEXT_PUBLIC_REVENUECAT_APPLE_KEY
      : platform === 'android'
        ? process.env.NEXT_PUBLIC_REVENUECAT_GOOGLE_KEY
        : undefined;
    if (!apiKey) return false;

    const syncServer = async (): Promise<boolean> => {
      for (const delay of [0, 1500, 3000, 5000]) {
        if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
        try {
          const response = await fetch('/api/revenuecat/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ appUserId }),
            cache: 'no-store',
          });
          const data = await response.json().catch(() => ({}));
          if (response.ok && data.subscription?.isActive === true) return true;
        } catch (error) {
          console.warn('[NativePurchaseRestore] Server sync attempt failed', error);
        }
      }
      return false;
    };

    try {
      const { Purchases } = await import('@revenuecat/purchases-capacitor');
      let configured = true;
      try {
        await Purchases.getAppUserID();
      } catch {
        configured = false;
      }

      if (!configured) {
        await Purchases.configure({ apiKey, appUserID: appUserId });
      } else {
        const current = await Purchases.getAppUserID();
        if (current.appUserID !== appUserId) {
          await Purchases.logIn({ appUserID: appUserId });
        }
      }

      const aligned = await Purchases.getAppUserID();
      if (aligned.appUserID !== appUserId) {
        throw new Error('RevenueCat account could not be aligned with the signed-in account');
      }

      try {
        await Purchases.setEmail({ email });
      } catch {
        // The email attribute is useful for support lookup but must not block
        // receipt recovery.
      }

      // First check the current RevenueCat customer. This handles normal
      // purchases without contacting the store again.
      if (await syncServer()) return true;

      // syncPurchases re-submits a receipt already cached by the store SDK.
      // This is the common path for customers upgrading from an older build.
      await Purchases.syncPurchases();
      await Purchases.invalidateCustomerInfoCache();
      if (await syncServer()) return true;

      // A reinstall or a new device may not have the old receipt in the local
      // SDK cache. Restore from the signed-in App Store / Google Play account,
      // then ask the server to verify the newly aliased RevenueCat customer.
      await Purchases.restorePurchases();
      await Purchases.invalidateCustomerInfoCache();
      return await syncServer();
    } catch (error) {
      console.warn('[NativePurchaseRestore] Unable to restore the native receipt', error);
      return false;
    }
  })();

  const trackedAttempt = attempt.then((restored) => {
    if (!restored) nativePurchaseRestoreAttempts.delete(normalizedAppUserId);
    return restored;
  });
  nativePurchaseRestoreAttempts.set(normalizedAppUserId, trackedAttempt);
  return trackedAttempt;
}

const App: React.FC = () => {
  useNativeSafeArea();
  const isWebPlatform = typeof window !== 'undefined' && !Capacitor.isNativePlatform();

  // --- Auth State ---
  const [isPro, setIsPro] = useState(DEV_BYPASS);
  const [isLoggedIn, setIsLoggedIn] = useState(DEV_BYPASS);
  const [userEmail, setUserEmail] = useState<string>(DEV_BYPASS ? 'tester@example.com' : '');
  const [paidUserCount, setPaidUserCount] = useState<number | null>(null);
  const [revenueCatAppUserId, setRevenueCatAppUserId] = useState('');
  const [loadingAuth, setLoadingAuth] = useState(!DEV_BYPASS);

  // Settings
  const [taxRate, setTaxRate] = useState(0);
  const [serviceRate, setServiceRate] = useState(0);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [apiKey, setApiKey] = useState('');

  // App Logic
  const [currentView, setCurrentView] = useState<AppState>('welcome');
  const [recordsInitialTab, setRecordsInitialTab] = useState<'receipts' | 'instant'>('receipts');
  const [cart, setCart] = useState<Cart>({});
  const [rawMenu, setMenuData] = useState<MenuData | null>(null);
  const { menuData, currency, resetCurrency } = useMenuCurrency(rawMenu);
  const [uiLang, setUiLang] = useState<TargetLanguage>(TargetLanguage.ChineseTW);
  const [scanLocation, setScanLocation] = useState<GeoLocation | undefined>(undefined);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [hasSelectedLanguage, setHasSelectedLanguage] = useState<boolean>(DEV_BYPASS);

  // 使用次數
  const [showExhaustedModal, setShowExhaustedModal] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);

  // 🌓 深色/淺色模式
  const [isDarkMode, setIsDarkMode] = useState(true);

  // ⭐ 菜單庫功能
  const [showSaveMenuModal, setShowSaveMenuModal] = useState(false);
  const [pendingMenuThumbnail, setPendingMenuThumbnail] = useState<string>('');
  const [pendingSavedMenuId, setPendingSavedMenuId] = useState<string | null>(null);
  const [showPhrases, setShowPhrases] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showReviewPrompt, setShowReviewPrompt] = useState(false);
  // 記住從哪裡進入 ordering，返回時回到正確頁面
  const [orderingBackTarget, setOrderingBackTarget] = useState<AppState>('welcome');

  // ⭐ 逐頁處理進度
  const [processingPage, setProcessingPage] = useState(0);
  const [processingTotal, setProcessingTotal] = useState(0);
  const [processingItemsFound, setProcessingItemsFound] = useState(0);
  const [isProcessingPages, setIsProcessingPages] = useState(false);
  const [imageOverlayPages, setImageOverlayPages] = useState<ImageOverlayPage[]>([]);
  const [activeOverlayPage, setActiveOverlayPage] = useState(0);
  const [selectedImageTranslations, setSelectedImageTranslations] = useState<ImageTranslationSelection[]>([]);
  const [instantOrderReceipts, setInstantOrderReceipts] = useState<InstantOrderReceipt[]>([]);
  const [isCompletingInstantOrder, setIsCompletingInstantOrder] = useState(false);
  const [companionShareSource, setCompanionShareSource] = useState<CompanionShareSource | null>(null);
  const [imageTranslationHistory, setImageTranslationHistory] = useState<ImageTranslationHistoryRecord[]>([]);
  const instantPageIds = imageOverlayPages.filter(page => page.status === 'ready').map(page => page.id);
  const menuShareItemIds = useMemo(() => menuData?.items.flatMap(item => [
    item.id,
    ...(item.options || []).map((_, index) => `${item.id}-opt-${index}`),
  ]) || [], [menuData]);
  const companionShareMode = currentView === 'ordering' || currentView === 'summary' ? 'menu' : 'instant';
  const companionShareContextIds = companionShareMode === 'menu' ? menuShareItemIds : instantPageIds;
  const companionOrders = useCompanionShareOrders(
    currentView === 'image-compare' || ((currentView === 'ordering' || currentView === 'summary') && !!menuData),
    companionShareMode,
    companionShareContextIds,
  );
  const menuItemByShareKey = useMemo(() => {
    const items = new Map<string, MenuItem>();
    menuData?.items.forEach(item => {
      items.set(item.id, item);
      item.options?.forEach((option, index) => {
        const id = `${item.id}-opt-${index}`;
        items.set(id, {
          ...item,
          id,
          originalName: `${item.originalName} (${option.name})`,
          translatedName: `${item.translatedName} - ${option.name}`,
          price: option.price,
          options: [],
        });
      });
    });
    return items;
  }, [menuData]);
  const combinedMenuCart = useMemo<Cart>(() => {
    if (!companionOrders.entries.length) return cart;
    const combined = { ...cart };
    companionOrders.entries.forEach(entry => {
      if (entry.quantity < 1) return;
      const existing = combined[entry.item_key];
      const item = existing?.item || menuItemByShareKey.get(entry.item_key) || {
        id: entry.item_key,
        originalName: entry.original_name,
        translatedName: entry.translated_name,
        price: 0,
      };
      combined[entry.item_key] = {
        item,
        quantity: (existing?.quantity || 0) + entry.quantity,
      };
    });
    return combined;
  }, [cart, companionOrders.entries, menuItemByShareKey]);
  const {
    savedMenus,
    saveMenu,
    deleteMenu,
    updateMenuName,
    getStorageSize
  } = useMenuLibrary(userEmail);

  // ⭐ 使用次數限制 Hook
  const { remainingUses, refreshUsage, dailyLimit, monthlyRemaining } = useUsageLimit(isPro, userEmail);

  // Ask for one piece of feedback after the first completed translation for
  // each signed-in account on this device. The store itself decides whether a
  // native review prompt appears, so the app never promises a pre-filled star
  // rating or tries to show the prompt repeatedly.
  const reviewPromptStorageKey = () => {
    const normalizedEmail = userEmail.trim().toLowerCase();
    return normalizedEmail ? `${REVIEW_PROMPT_KEY}:${normalizedEmail}` : REVIEW_PROMPT_KEY;
  };

  const scheduleReviewPrompt = () => {
    if (typeof window === 'undefined') return;
    const storageKey = reviewPromptStorageKey();
    try {
      if (localStorage.getItem(storageKey)) return;
      localStorage.setItem(storageKey, new Date().toISOString());
    } catch (error) {
      // Private browsing or a full storage quota should not prevent feedback.
      console.warn('[ReviewPrompt] Unable to persist prompt state', error);
    }
    window.setTimeout(() => setShowReviewPrompt(true), 900);
  };

  const openStoreReview = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        const { InAppReview } = await import('@capacitor-community/in-app-review');
        await InAppReview.requestReview();
        return;
      } catch (error) {
        console.warn('[ReviewPrompt] Native review request failed, opening store page', error);
      }
    }

    const storeUrl = Capacitor.getPlatform() === 'ios'
      ? 'https://apps.apple.com/app/id6760179953?action=write-review'
      : 'https://play.google.com/store/apps/details?id=com.sausagemenu.app';
    window.open(storeUrl, '_blank', 'noopener,noreferrer');
  };

  // --- Init (Load from LocalStorage) ---
  useEffect(() => {
    // 1. 檢查登入狀態
    const savedUser = localStorage.getItem('google_user');
    if (savedUser) {
      try {
        const user = JSON.parse(savedUser) as GoogleUser;
        setIsLoggedIn(true);
        setUserEmail(user.email);
        localStorage.setItem('smp_user_email', user.email.trim().toLowerCase());
        setIsPro(false);
        setRevenueCatAppUserId(user.revenueCatAppUserId || '');

        // --- 默默與後台同步最新狀態 (解決舊版重疊問題) ---
        fetch('/api/google-auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'session' })
        })
          .then(res => res.json())
          .then(async data => {
            if (!data.success || !data.user) throw new Error(data.error || 'Session refresh failed');
            if (data.success && data.user) {
              let backendIsPro = data.user.isPro === true;
              let membershipSource = data.user.membershipSource || 'none';

              // Do not rely on a stale local `is_pro` flag to decide whether a
              // restore is needed. A customer who upgraded from an older build
              // may have no local marker after reinstalling or changing phones.
              // Every native account therefore gets one server-verified store
              // restore attempt after the stable account ID is known.
              if (!backendIsPro && Capacitor.isNativePlatform() && data.user.revenueCatAppUserId) {
                const migrated = await restoreNativePurchaseForAccount(
                  data.user.revenueCatAppUserId,
                  user.email,
                );
                if (migrated) {
                  backendIsPro = true;
                  membershipSource = 'app';
                  toast.success('已恢復舊版終身會員權限。');
                }
              }

              const updatedUser: GoogleUser = {
                ...user,
                isPro: backendIsPro,
                revenueCatAppUserId: data.user.revenueCatAppUserId,
                subscriptionStatus: backendIsPro
                  ? (data.user.subscriptionStatus === 'lifetime' ? 'lifetime' : 'active')
                  : (data.user.subscriptionStatus || 'free'),
                membershipSource,
              };
              setIsPro(backendIsPro);
              setRevenueCatAppUserId(data.user.revenueCatAppUserId || '');
              localStorage.removeItem('is_pro');
              localStorage.setItem('google_user', JSON.stringify(updatedUser));
            }
          })
          .catch(err => {
            console.warn('Silent session refresh failed:', err);
            localStorage.removeItem('google_user');
            localStorage.removeItem('smp_user_email');
            setIsLoggedIn(false);
            setUserEmail('');
            setIsPro(false);
            setRevenueCatAppUserId('');
          });

      } catch (e) {
        localStorage.removeItem('google_user');
      }
    }

    // Old builds trusted a local PRO flag. APP subscription access is now
    // granted only by the server-confirmed RevenueCat entitlement.
    localStorage.removeItem('is_pro');

    // 3. Settings Persistence
    setTaxRate(Number(localStorage.getItem('tax_rate')) || 0);
    setServiceRate(Number(localStorage.getItem('service_rate')) || 0);
    localStorage.removeItem('hide_price');

    // 載入介面語言
    const savedUiLang = localStorage.getItem('ui_language');
    if (savedUiLang && Object.values(TargetLanguage).includes(savedUiLang as TargetLanguage)) {
      setUiLang(savedUiLang as TargetLanguage);
      setHasSelectedLanguage(true);
    } else {
      const landingLang = localStorage.getItem('smp_language');
      const langMapping: Record<string, TargetLanguage> = {
        'zh-TW': TargetLanguage.ChineseTW,
        'en': TargetLanguage.English,
        'ja': TargetLanguage.Japanese,
        'ko': TargetLanguage.Korean,
      };
      if (landingLang && langMapping[landingLang]) {
        setUiLang(langMapping[landingLang]);
        setHasSelectedLanguage(true);
        localStorage.setItem('ui_language', langMapping[landingLang]);
      }
    }

    // 4. 檢查是否已選擇過語言
    const hasSelectedLang = localStorage.getItem('has_selected_language') === 'true';
    if (hasSelectedLang) {
      setHasSelectedLanguage(true);
    }

    // Keep BYOK for the browser build. Native builds use the server-managed key.
    if (Capacitor.isNativePlatform()) {
      localStorage.removeItem('gemini_api_key');
    } else {
      setApiKey(localStorage.getItem('gemini_api_key') || '');
    }

    // 5. 檢查是否需要顯示新手引導
    const hasSeenOnboarding = localStorage.getItem('has_seen_onboarding') === 'true';
    if (hasSelectedLang && !hasSeenOnboarding) {
      setShowOnboarding(true);
    }

    // 5. History Persistence
    const savedHistory = localStorage.getItem('order_history');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error("Failed to parse history", e);
      }
    }

    // 6. 圖片翻譯歷史（只儲存在本機，方便離線查看已完成結果）
    const savedImageTranslationHistory = localStorage.getItem(IMAGE_TRANSLATION_HISTORY_KEY);
    if (savedImageTranslationHistory) {
      try {
        const parsed = JSON.parse(savedImageTranslationHistory);
        if (Array.isArray(parsed)) setImageTranslationHistory(parsed.slice(0, 8));
      } catch (e) {
        console.error('Failed to parse image translation history', e);
      }
    }

    const savedInstantOrderReceipts = localStorage.getItem(INSTANT_ORDER_RECEIPTS_KEY);
    if (savedInstantOrderReceipts) {
      try {
        const parsed = JSON.parse(savedInstantOrderReceipts);
        if (Array.isArray(parsed)) setInstantOrderReceipts(parsed.slice(0, 100));
      } catch (error) {
        console.warn('[InstantOrderReceipts] Failed to parse local receipts', error);
      }
    }

    // 7. 載入主題偏好
    const savedTheme = localStorage.getItem('smp_theme');
    if (savedTheme === 'light') {
      setIsDarkMode(false);
    }

    setLoadingAuth(false);
  }, []);

  // Keep the homepage's public aggregate current without exposing member rows.
  useEffect(() => {
    if (currentView !== 'welcome') return;

    let cancelled = false;
    let requestInFlight = false;
    const refreshPaidUserCount = async () => {
      if (cancelled || requestInFlight || document.visibilityState === 'hidden') return;
      requestInFlight = true;
      try {
        const response = await fetch('/api/paid-user-count', { cache: 'no-store' });
        if (!response.ok) return;
        const result = await response.json();
        if (!cancelled && result.success && typeof result.paidUserCount === 'number') {
          setPaidUserCount(result.paidUserCount);
        }
      } catch (error) {
        console.warn('[PaidUserCount] Unable to refresh homepage count', error);
      } finally {
        requestInFlight = false;
      }
    };
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void refreshPaidUserCount();
    };

    void refreshPaidUserCount();
    const intervalId = window.setInterval(() => void refreshPaidUserCount(), 30_000);
    window.addEventListener('focus', refreshPaidUserCount);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshPaidUserCount);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [currentView]);
  // --- 主題切換 ---
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDarkMode ? 'dark' : 'light');
    localStorage.setItem('smp_theme', isDarkMode ? 'dark' : 'light');
  }, [isDarkMode]);

  const toggleTheme = () => setIsDarkMode(prev => !prev);

  // --- 攔截 Android/iOS 原生返回手勢 ---
  // 當進入子頁面時 push 一個 dummy history state；
  // 使用者按返回 (或左滑) 時觸發 popstate，我們攔截並導回上一頁而不是離開 APP。
  useEffect(() => {
    const subViews: AppState[] = ['ordering', 'summary', 'history', 'records', 'library', 'map', 'processing', 'image-compare', 'quick-camera', 'image-translation-history', 'order-receipts'];
    const isSubView = subViews.includes(currentView);

    if (isSubView) {
      // Push a fake state so the browser has a history entry to "go back" to
      window.history.pushState({ view: currentView }, '');
    }

    const handlePopState = (e: PopStateEvent) => {
      // If we're in a sub-view, go back to the appropriate previous screen
      if (currentView === 'summary') {
        setCurrentView('ordering');
        window.history.pushState({ view: 'ordering' }, '');
      } else if (currentView === 'ordering') {
        setCurrentView(orderingBackTarget);
      } else if (isSubView) {
        setCurrentView('welcome');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [currentView]);

  // --- Handlers ---
  const handleGoogleAuthSuccess = (user: GoogleUser) => {
    setIsLoggedIn(true);
    setUserEmail(user.email);
    setIsPro(user.isPro);
    setRevenueCatAppUserId(user.revenueCatAppUserId || '');
    // Store email so MapExplorer can identify ownership for delete
    localStorage.setItem('smp_user_email', user.email);

    localStorage.removeItem('is_pro');

    // Fresh logins do not pass through the cached-session refresh above. Run
    // the same native receipt migration here so an old App Store / Google Play
    // purchase is restored immediately after the account is authenticated.
    if (Capacitor.isNativePlatform() && !user.isPro && user.revenueCatAppUserId) {
      void restoreNativePurchaseForAccount(user.revenueCatAppUserId, user.email).then((migrated) => {
        if (!migrated) return;

        const updatedUser: GoogleUser = {
          ...user,
          isPro: true,
          subscriptionStatus: 'active',
          membershipSource: user.membershipSource === 'web' || user.membershipSource === 'both'
            ? 'both'
            : 'app',
        };
        setIsPro(true);
        localStorage.setItem('google_user', JSON.stringify(updatedUser));
        toast.success('已恢復舊版終身會員權限。');
      });
    }
  };

  const handleLogout = async () => {
    void fetch('/api/google-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    }).catch(() => undefined);
    try {
      // @ts-ignore
      const isNative = typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.();
      if (isNative) {
        const { GoogleAuth } = await import('@codetrix-studio/capacitor-google-auth');
        await GoogleAuth.initialize({
          clientId: '708202943885-rev2dlrdaivfqavra8rc1q2u79o0vaht.apps.googleusercontent.com',
          scopes: ['profile', 'email'],
          grantOfflineAccess: true,
        });
        await GoogleAuth.signOut();
      }
    } catch (e) {
      console.log('Google Auth signout error or already signed out', e);
    }

    // 清除所有的本地緩存
    localStorage.removeItem('is_pro');
    localStorage.removeItem('google_user');
    localStorage.removeItem('smp_user_email');
    if (Capacitor.isNativePlatform()) localStorage.removeItem('gemini_api_key');

    // 重置應用狀態
    setIsPro(false);
    setIsLoggedIn(false);
    setUserEmail('');
    setRevenueCatAppUserId('');

    toast.success('已登出 / Logged out');

    // 強制重整以確保所有閘門 (Gate) 重新驗證，徹底清除殘留的記憶狀態
    setTimeout(() => {
      window.location.reload();
    }, 500);
  };

  const handleDeleteAccount = async () => {
    const response = await fetch('/api/account/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmation: 'DELETE' }),
    });
    const result = await response.json().catch(() => ({}));

    if (!response.ok || !result.success) {
      throw new Error(result.error || 'Unable to delete this account. Please try again.');
    }

    const normalizedEmail = userEmail.trim().toLowerCase();
    const menuLibraryKeysToDelete: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!key) continue;
      if (key.startsWith('menu_library_')) {
        const keyEmail = key.slice('menu_library_'.length).trim().toLowerCase();
        if (keyEmail === normalizedEmail) menuLibraryKeysToDelete.push(key);
      }
    }
    menuLibraryKeysToDelete.forEach(key => localStorage.removeItem(key));
    await deleteMenuLibraryBackup(normalizedEmail);
    localStorage.removeItem('order_history');
    localStorage.removeItem(IMAGE_TRANSLATION_HISTORY_KEY);
    localStorage.removeItem(INSTANT_ORDER_RECEIPTS_KEY);
    localStorage.removeItem('current_menu_session');
    localStorage.removeItem('is_pro');
    localStorage.removeItem('google_user');
    localStorage.removeItem('smp_user_email');
    localStorage.removeItem('gemini_api_key');

    setHistory([]);
    setImageTranslationHistory([]);
    setInstantOrderReceipts([]);
    setMenuData(null);
    setCart({});
    setIsPro(false);
    setIsLoggedIn(false);
    setUserEmail('');
    setRevenueCatAppUserId('');
    setIsSettingsOpen(false);

    toast.success('帳號已永久刪除 / Account deleted');
    setTimeout(() => window.location.reload(), 700);
  };

  // --- Helper Functions ---
  const compressImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_DIM = 1280;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_DIM) { height *= MAX_DIM / width; width = MAX_DIM; }
          } else {
            if (height > MAX_DIM) { width *= MAX_DIM / height; height = MAX_DIM; }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', 0.65).split(',')[1]);
          } else reject(new Error("Canvas failed"));
        };
        img.onerror = reject;
      };
      reader.onerror = reject;
    });
  };

  const getCurrentLocation = (): Promise<GeoLocation | undefined> => {
    return new Promise((resolve) => {
      let completed = false;
      const finish = (location?: GeoLocation) => {
        if (completed) return;
        completed = true;
        clearTimeout(fallbackTimer);
        resolve(location);
      };
      const fallbackTimer = setTimeout(() => finish(undefined), 3000);

      requestDeviceLocation({ enableHighAccuracy: false, timeout: 2500, maximumAge: 60000 })
        .then(finish)
        .catch((err) => {
          console.warn("GPS unavailable", err);
          finish(undefined);
        });
    });
  };

  const getBase64ImageDimensions = (base64Image: string): Promise<{ width: number; height: number }> => {
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve({ width: image.naturalWidth || 1, height: image.naturalHeight || 1 });
      image.onerror = () => resolve({ width: 1, height: 1 });
      image.src = `data:image/jpeg;base64,${base64Image}`;
    });
  };

  const saveScannedMenu = (data: MenuData, thumbnailBase64: string) => {
    const savedMenu = saveMenu(data.restaurantName || '未命名菜單', data, thumbnailBase64, uiLang, scanLocation);
    setPendingSavedMenuId(savedMenu.id);
    setPendingMenuThumbnail(thumbnailBase64);
    toast.success('✅ 菜單已自動儲存至菜單庫');
    setTimeout(() => setShowSaveMenuModal(true), 500);
  };

  // --- Core Processing Logic ---
  const handleImagesSelected = async (files: File[]) => {
    if (!navigator.onLine) {
      toast.error("Network Error: Please connect to the internet.");
      return;
    }

    if (files.length === 0) {
      return;
    }

    if (files.length > MENU_UPLOAD_MAX_PHOTOS) {
      toast.error(`一次最多選擇 ${MENU_UPLOAD_MAX_PHOTOS} 張菜單照片 / Maximum ${MENU_UPLOAD_MAX_PHOTOS} menu photos`);
    }

    const filesToProcess = files.slice(0, MENU_UPLOAD_MAX_PHOTOS);
    const batches = chunkItems(filesToProcess, MENU_UPLOAD_BATCH_SIZE);
    if (batches.length === 0) {
      return;
    }

    const usageResponse = await fetch('/api/check-usage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // The API validates each request at four pages. Later batches share the
      // same usage id so one complete menu counts as one translation.
      body: JSON.stringify({ pageCount: batches[0].length }),
    });
    const usageData = await usageResponse.json().catch(() => ({}));
    if (usageResponse.status === 401) {
      toast.error(usageData.error || '請重新登入 / Please sign in again');
      await handleLogout();
      return;
    }
    if (!usageResponse.ok) {
      toast.error(usageData.error || '目前無法確認使用額度，請稍後再試');
      return;
    }
    if (!usageData.canUse) {
      if (usageData.isPro) setShowExhaustedModal(true);
      else setShowPaywall(true);
      return;
    }

    // Location is optional metadata. Never block menu generation while iOS
    // waits for a permission response or a GPS fix.
    setScanLocation(undefined);
    void getCurrentLocation().then((location) => {
      if (location) setScanLocation(location);
    });

    setOrderingBackTarget('welcome'); // 拍照翻譯 → 返回首頁
    setCurrentView('processing');
    setProcessingPage(0);
    setProcessingTotal(filesToProcess.length);
    setProcessingItemsFound(0);
    setShowSaveMenuModal(false);
    setPendingMenuThumbnail('');
    setPendingSavedMenuId(null);

    resetCurrency();
    let mergedData: MenuData | null = null;
    let completedPages = 0;
    let firstThumbnail = '';
    const usageBatchId = createRequestId();
    try {
      setIsProcessingPages(batches.length > 1 || filesToProcess.length > 1);

      for (const batch of batches) {
        const batchOffset = completedPages;
        const batchBaseData = mergedData;
        const base64Images = await Promise.all(batch.map(compressImage));

        if (!firstThumbnail && base64Images[0]) firstThumbnail = base64Images[0];

        // Use the existing one-page fast path only for a genuinely single-page
        // upload. Multi-batch jobs always use the page-by-page path so every
        // request can share one usageBatchId and the results can be merged.
        if (base64Images.length === 1 && batches.length === 1) {
          const data = await parseMenuImage(
            base64Images,
            uiLang,
            isWebPlatform ? apiKey : undefined
          );
          mergedData = mergeMenuData(batchBaseData, data);
          completedPages = batchOffset + batch.length;
          setMenuData(mergedData);
          setProcessingItemsFound(mergedData.items.length);
          setCart({});
          setCurrentView('ordering');
          continue;
        }

        const finalBatchData = await parseMenuPageByPage(
          base64Images,
          uiLang,
          (currentBatchData, pageIndex) => {
            const combinedData = mergeMenuData(batchBaseData, currentBatchData);
            mergedData = combinedData;
            completedPages = Math.max(completedPages, batchOffset + pageIndex + 1);
            setMenuData(combinedData);
            setProcessingItemsFound(combinedData.items.length);
            // Preserve the existing progressive preview: show the first page
            // while remaining pages continue in the background.
            if (batchOffset + pageIndex === 0) {
              setCart({});
              setCurrentView('ordering');
            }
          },
          (pageIndex, totalPages) => {
            setProcessingPage(batchOffset + pageIndex);
            setProcessingTotal(filesToProcess.length);
          },
          isWebPlatform ? apiKey : undefined,
          usageBatchId
        );
        mergedData = mergeMenuData(batchBaseData, finalBatchData);
        completedPages = batchOffset + batch.length;
        setMenuData(mergedData);
        setProcessingItemsFound(mergedData.items.length);
      }

      if (!mergedData || mergedData.items.length === 0) {
        throw new Error('No items could be extracted from the selected menu pages.');
      }

      await refreshUsage();
      scheduleReviewPrompt();

      // Scan results are saved before showing the optional rename/map-sharing dialog.
      saveScannedMenu(mergedData, firstThumbnail);

    } catch (error) {
      console.error(error);
      const errMsg = error instanceof Error ? error.message : "Unknown error";
      toast.error(errMsg);
      if (mergedData?.items.length) {
        setMenuData(mergedData);
        setCurrentView('ordering');
        saveScannedMenu(mergedData, firstThumbnail);
        toast.error(`已完成 ${completedPages}/${filesToProcess.length} 頁，剩餘頁面處理失敗。`);
      } else {
        setCurrentView('welcome');
      }
    } finally {
      setIsProcessingPages(false);
    }
  };

  const checkImageOverlayUsage = async (pageCount: number): Promise<boolean> => {
    const usageResponse = await fetch('/api/check-usage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pageCount }),
    });
    const usageData = await usageResponse.json().catch(() => ({}));

    if (usageResponse.status === 401) {
      toast.error(usageData.error || '請重新登入 / Please sign in again');
      await handleLogout();
      return false;
    }
    if (!usageResponse.ok) {
      toast.error(usageData.error || '目前無法確認使用額度，請稍後再試');
      return false;
    }
    if (!usageData.canUse) {
      if (usageData.isPro) setShowExhaustedModal(true);
      else setShowPaywall(true);
      return false;
    }
    return true;
  };

  const rememberImageTranslation = (pages: ImageOverlayPage[]) => {
    const completedPages = pages.filter(page => page.status === 'ready');
    if (!completedPages.length) return;

    const record: ImageTranslationHistoryRecord = {
      id: createRequestId(),
      createdAt: Date.now(),
      targetLanguage: uiLang,
      pages: completedPages,
    };

    setImageTranslationHistory(previous => {
      const next = [record, ...previous].slice(0, 8);
      try {
        localStorage.setItem(IMAGE_TRANSLATION_HISTORY_KEY, JSON.stringify(next));
      } catch (error) {
        // Keep the in-memory history usable even when a large image exceeds storage quota.
        console.warn('[ImageTranslationHistory] Unable to persist full image history', error);
      }
      return next;
    });
  };

  const handleImageCompareSelected = async (files: File[]) => {
    const imageTranslationUi = getImageTranslationUIText(uiLang);
    if (!navigator.onLine) {
      toast.error(imageTranslationUi.offline);
      return;
    }

    const filesToProcess = files.slice(0, 4);
    if (filesToProcess.length === 0) return;
    if (!(await checkImageOverlayUsage(filesToProcess.length))) return;

    const prepareToast = toast.loading(imageTranslationUi.preparingImages);
    try {
      // Each new camera/upload session starts with an empty ordering list.
      setSelectedImageTranslations([]);
      const base64Images = await Promise.all(filesToProcess.map(prepareOverlayImage));
      const dimensions = await Promise.all(base64Images.map(getBase64ImageDimensions));
      const preparedPages: ImageOverlayPage[] = base64Images.map((base64, index) => ({
        id: `compare-${Date.now()}-${index}`,
        imageDataUrl: `data:image/jpeg;base64,${base64}`,
        imageBase64: base64,
        width: dimensions[index].width,
        height: dimensions[index].height,
        status: 'queued',
        regions: [],
      }));

      setImageOverlayPages(preparedPages);
      setActiveOverlayPage(0);
      setCurrentView('image-compare');
      toast.dismiss(prepareToast);

      const usageBatchId = createRequestId();
      let processedPages = preparedPages;
      for (let index = 0; index < preparedPages.length; index += 1) {
        processedPages = processedPages.map((page, pageIndex) =>
          pageIndex === index ? { ...page, status: 'processing', error: undefined } : page
        );
        setImageOverlayPages(processedPages);

        try {
          const result = await parseImageOverlay(
            preparedPages[index].imageBase64,
            uiLang,
            usageBatchId,
            isWebPlatform ? apiKey : undefined
          );
          processedPages = processedPages.map((page, pageIndex) =>
            pageIndex === index
              ? {
                  ...page,
                  status: 'ready',
                  regions: result.regions,
                  detectedLanguage: result.detectedLanguage,
                  partial: result.partial,
                  error: undefined,
                }
              : page
          );
          setImageOverlayPages(processedPages);
        } catch (error) {
          console.error(`[ImageCompare] Page ${index + 1} failed`, error);
          const errorMessage = error instanceof Error ? error.message : imageTranslationUi.recognitionFailed;
          processedPages = processedPages.map((page, pageIndex) =>
            pageIndex === index ? { ...page, status: 'error', error: errorMessage } : page
          );
          setImageOverlayPages(processedPages);

          if ((error as any)?.status === 429 || (error as any)?.status === 401) {
            processedPages = processedPages.map((page, pageIndex) =>
              pageIndex > index && page.status === 'queued'
                ? { ...page, status: 'error', error: imageTranslationUi.quotaExceeded }
                : page
            );
            setImageOverlayPages(processedPages);
            break;
          }
        }
      }

      rememberImageTranslation(processedPages);
      await refreshUsage();
      if (processedPages.some((page) => page.status === 'ready')) {
        scheduleReviewPrompt();
      }
    } catch (error) {
      toast.dismiss(prepareToast);
      console.error('[ImageCompare] Unable to prepare images', error);
      toast.error(imageTranslationUi.imageReadFailed);
      setCurrentView('welcome');
    }
  };

  const handleRetryImageOverlay = async (index: number) => {
    const page = imageOverlayPages[index];
    if (!page || page.status === 'processing') return;
    if (!(await checkImageOverlayUsage(1))) return;

    // Retrying may produce new region IDs, so remove stale selections from
    // this page before replacing its recognition result.
    setSelectedImageTranslations(previous => previous.filter(item => item.pageId !== page.id));

    setImageOverlayPages(pages => pages.map((item, pageIndex) =>
      pageIndex === index ? { ...item, status: 'processing', error: undefined } : item
    ));

    try {
      const result = await parseImageOverlay(
        page.imageBase64,
        uiLang,
        createRequestId(),
        isWebPlatform ? apiKey : undefined
      );
      setImageOverlayPages(pages => pages.map((item, pageIndex) =>
        pageIndex === index
          ? {
              ...item,
              status: 'ready',
              regions: result.regions,
              detectedLanguage: result.detectedLanguage,
              partial: result.partial,
              error: undefined,
            }
          : item
      ));
      await refreshUsage();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : getImageTranslationUIText(uiLang).recognitionFailed;
      setImageOverlayPages(pages => pages.map((item, pageIndex) =>
        pageIndex === index ? { ...item, status: 'error', error: errorMessage } : item
      ));
    }
  };

  const handleChangeImageTranslationQuantity = (pageId: string, region: ImageTranslationRegion, delta: number) => {
    const id = `${pageId}:${region.id}`;
    setSelectedImageTranslations(previous => {
      const existing = previous.find(item => item.id === id);
      const quantity = Math.max(0, Math.min(99, (existing?.quantity || 0) + delta));
      if (quantity === 0) return previous.filter(item => item.id !== id);
      if (existing) return previous.map(item => item.id === id ? { ...item, quantity } : item);
      return [...previous, {
        id,
        pageId,
        regionId: region.id,
        originalText: region.originalText,
        translatedText: region.translatedText,
        quantity,
      }];
    });
  };

  const handleAdjustImageTranslationSelection = (selectionId: string, delta: number) => {
    setSelectedImageTranslations(previous => previous.flatMap(item => {
      if (item.id !== selectionId) return [item];
      const quantity = Math.max(0, Math.min(99, item.quantity + delta));
      return quantity > 0 ? [{ ...item, quantity }] : [];
    }));
  };

  const handleRemoveImageTranslationSelection = (selectionId: string) => {
    setSelectedImageTranslations(previous => previous.filter(item => item.id !== selectionId));
  };

  const handleDeleteImageTranslationHistory = (recordId: string) => {
    if (!window.confirm(getImageTranslationUIText(uiLang).confirmDeleteHistory)) return;
    setImageTranslationHistory(previous => {
      const next = previous.filter(record => record.id !== recordId);
      try {
        localStorage.setItem(IMAGE_TRANSLATION_HISTORY_KEY, JSON.stringify(next));
      } catch (error) {
        console.warn('[ImageTranslationHistory] Unable to persist deletion', error);
      }
      return next;
    });
  };

  const handleDeleteInstantOrderReceipt = (receiptId: string) => {
    setInstantOrderReceipts(previous => {
      const next = previous.filter(receipt => receipt.id !== receiptId);
      try {
        localStorage.setItem(INSTANT_ORDER_RECEIPTS_KEY, JSON.stringify(next));
      } catch (error) {
        console.warn('[InstantOrderReceipts] Unable to persist receipt deletion', error);
      }
      return next;
    });
  };

  const handleCompleteInstantOrder = async () => {
    if (isCompletingInstantOrder) return;
    if (!selectedImageTranslations.length && !companionOrders.entries.length) {
      toast.error('請先選擇餐點');
      return;
    }

    setIsCompletingInstantOrder(true);
    try {
      // Always fetch a fresh server snapshot before finalizing so a companion's
      // last-minute edits or missing confirmation cannot be silently omitted.
      const latestShare = await companionOrders.refresh();
      if (!latestShare) {
        toast.error('旅伴清單同步失敗，請確認網路後再試');
        return;
      }
      if (companionOrders.hasActiveShare && !latestShare.shareSessionId) {
        toast.error('目前分享清單已失效或不屬於這份菜單，請先確認清單狀態');
        return;
      }
      if (latestShare.pendingGuestNames.length) {
        toast.error(`請等待旅伴完成點餐：${latestShare.pendingGuestNames.join('、')}`);
        return;
      }

      const participants: InstantOrderReceiptParticipant[] = [];
      if (selectedImageTranslations.length) {
        participants.push({
          id: 'host',
          name: uiLang === TargetLanguage.English ? 'Me' : uiLang === TargetLanguage.Japanese ? '自分' : uiLang === TargetLanguage.Korean ? '나' : '我',
          items: selectedImageTranslations.map(item => ({
            key: item.id,
            originalName: item.originalText.trim(),
            translatedName: item.translatedText.trim(),
            quantity: item.quantity,
          })),
        });
      }

      const guestGroups = new Map<string, InstantOrderReceiptParticipant>();
      latestShare.confirmedEntries.forEach(entry => {
        if (entry.quantity < 1) return;
        const guest = guestGroups.get(entry.guest_id) || {
          id: entry.guest_id,
          name: entry.guest_name?.trim() || '旅伴',
          items: [],
        };
        guest.items.push({
          key: entry.id,
          originalName: entry.original_name.trim(),
          translatedName: entry.translated_name.trim(),
          quantity: entry.quantity,
        });
        guestGroups.set(entry.guest_id, guest);
      });
      participants.push(...guestGroups.values());
      if (!participants.some(participant => participant.items.length)) {
        toast.error('最新同步的清單沒有餐點，請重新整理後再試');
        return;
      }

      const receipt: InstantOrderReceipt = {
        id: latestShare.shareSessionId || createRequestId(),
        ...(latestShare.shareSessionId ? { shareSessionId: latestShare.shareSessionId } : {}),
        createdAt: Date.now(),
        title: '一拍即翻點餐',
        pageCount: imageOverlayPages.filter(page => page.status === 'ready').length,
        participants,
      };

      const previous = (() => {
        try {
          const parsed = JSON.parse(localStorage.getItem(INSTANT_ORDER_RECEIPTS_KEY) || '[]');
          return Array.isArray(parsed) ? parsed as InstantOrderReceipt[] : instantOrderReceipts;
        } catch {
          return instantOrderReceipts;
        }
      })();
      const next = [receipt, ...previous.filter(item => item.id !== receipt.id)].slice(0, 100);
      localStorage.setItem(INSTANT_ORDER_RECEIPTS_KEY, JSON.stringify(next));
      setInstantOrderReceipts(next);
      setSelectedImageTranslations([]);
      setCurrentView('welcome');
      toast.success('點餐完成，收據已儲存至首頁選單「點餐收據」');
    } catch (error) {
      console.error('[InstantOrderReceipts] Failed to save order receipt', error);
      toast.error('收據儲存失敗，餐點尚未清除，請稍後再試');
    } finally {
      setIsCompletingInstantOrder(false);
    }
  };

  const handleUpdateCart = (item: MenuItem, delta: number) => {
    setCart(prevCart => {
      const existingItem = prevCart[item.id];
      if (delta > 0) {
        return { ...prevCart, [item.id]: { item: item, quantity: (existingItem ? existingItem.quantity : 0) + delta } };
      } else {
        if (!existingItem) return prevCart;
        const newQty = existingItem.quantity + delta;
        if (newQty <= 0) {
          const newCart = { ...prevCart };
          delete newCart[item.id];
          return newCart;
        } else {
          return { ...prevCart, [item.id]: { ...existingItem, quantity: newQty } };
        }
      }
    });
  };

  const handleFinishOrder = (paidBy: string = '') => {
    if (!menuData) return;
    const cartItems = Object.values(combinedMenuCart) as CartItem[];
    const totalOriginal = cartItems.reduce((sum, item) => sum + item.item.price * item.quantity, 0);

    const newRecord: HistoryRecord = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      items: cartItems,
      totalOriginalPrice: totalOriginal,
      currency: menuData.originalCurrency || 'JPY',
      restaurantName: menuData.restaurantName,
      paidBy: paidBy,
      location: scanLocation,
      taxRate: taxRate,
      serviceRate: serviceRate
    };

    const newHistory = [newRecord, ...history];
    setHistory(newHistory);
    localStorage.setItem('order_history', JSON.stringify(newHistory));

    localStorage.removeItem('current_menu_session');
    setCart({});
    setCurrentView('welcome');
  };

  const handleDeleteHistory = (id: string) => {
    const newHistory = history.filter(h => h.id !== id);
    setHistory(newHistory);
    localStorage.setItem('order_history', JSON.stringify(newHistory));
  };

  // ⭐ 儲存菜單到菜單庫 (含地圖分享)
  const handleSaveToLibrary = async (customName: string, shareToMap: boolean, address?: string, lat?: number, lng?: number) => {
    if (!menuData) return;
    if (pendingSavedMenuId) {
      updateMenuName(pendingSavedMenuId, customName);
      toast.success('✅ 已更新菜單名稱');
    } else {
      saveMenu(customName, menuData, pendingMenuThumbnail, uiLang, scanLocation);
      toast.success('✅ 已儲存至菜單庫');
    }

    if (shareToMap && address && lat && lng) {
      try {
        const res = await fetch('/api/menu-cache', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            restaurantName: menuData.restaurantName || customName,
            restaurantCategory: menuData.restaurantCategory || '餐廳',
            address: address,
            lat,
            lng,
            menuData: {
              items: menuData.items,
              restaurantName: menuData.restaurantName || customName,
              detectedLanguage: menuData.detectedLanguage,
            },
            thumbnail: pendingMenuThumbnail || null,
            targetLanguage: uiLang,
            originalCurrency: menuData.originalCurrency,
            targetCurrency: menuData.targetCurrency,
            exchangeRate: menuData.exchangeRate,
            detectedLanguage: menuData.detectedLanguage,
            uploaderName: '菜單庫同步分享',
            userId: (userEmail || localStorage.getItem('smp_user_email') || '').trim().toLowerCase(),
            itemCount: menuData.items.length,
          }),
        });
        if (res.ok) {
          toast.success('也成功同步分享至地圖囉！');
        } else {
          toast.error('地圖分享發生錯誤。');
        }
      } catch (err) {
        console.error('Map cache error:', err);
      }
    }

    setShowSaveMenuModal(false);
    setPendingMenuThumbnail('');
    setPendingSavedMenuId(null);
  };

  // ⭐ 收藏地圖上的公開菜單，同步儲存一份到個人菜單庫
  const handleFavoriteMapMenu = async (id: string): Promise<{ favoriteCount: number } | null> => {
    try {
      const response = await fetch(`/api/menu-cache/${encodeURIComponent(id)}/favorite`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        toast.error(response.status === 401
          ? '登入狀態已過期，請重新登入後收藏。'
          : data.error || '收藏失敗，請稍後再試。');
        return null;
      }

      const menu = data.menu;
      if (!menu?.menu_data || !Array.isArray(menu.menu_data.items)) {
        toast.error('菜單資料不完整，暫時無法收藏。');
        return null;
      }

      const savedMenuId = `map-menu-${id}`;
      if (!savedMenus.some(saved => saved.id === savedMenuId)) {
        const language = Object.values(TargetLanguage).includes(menu.target_language as TargetLanguage)
          ? menu.target_language as TargetLanguage
          : uiLang;
        const location = Number.isFinite(menu.lat) && Number.isFinite(menu.lng)
          ? { lat: Number(menu.lat), lng: Number(menu.lng) }
          : undefined;
        const menuData: MenuData = {
          items: menu.menu_data.items,
          originalCurrency: menu.original_currency || '',
          targetCurrency: menu.target_currency || '',
          exchangeRate: Number(menu.exchange_rate) || 1,
          detectedLanguage: menu.detected_language || '',
          restaurantName: menu.restaurant_name || '',
          restaurantCategory: menu.restaurant_category || undefined,
        };
        saveMenu(
          menu.restaurant_name || '已收藏菜單',
          menuData,
          menu.thumbnail || '',
          language,
          location,
          savedMenuId,
        );
      }

      toast.success('已收藏至菜單庫');
      return { favoriteCount: Number(data.favoriteCount) || 0 };
    } catch (error) {
      console.error('[map favorite] request failed:', error);
      toast.error('網路連線失敗，收藏未完成。');
      return null;
    }
  };

  // ⭐ 從地圖選單載入菜單
  const handleSelectMapMenu = async (id: string) => {
    try {
      toast.loading('Loading menu...', { id: 'load-map-menu' });
      const res = await fetch(`/api/menu-cache/${id}`);
      const data = await res.json();
      if (data.success && data.menu) {
        resetCurrency();
        setMenuData({
          items: data.menu.menu_data.items || [],
          originalCurrency: data.menu.original_currency,
          targetCurrency: data.menu.target_currency,
          exchangeRate: data.menu.exchange_rate,
          detectedLanguage: data.menu.detected_language,
          restaurantName: data.menu.restaurant_name,
        });
        setOrderingBackTarget('map'); // ← 返回地圖探索
        setCurrentView('ordering');
        toast.dismiss('load-map-menu');
      } else {
        toast.error('Failed to load menu');
      }
    } catch (e) {
      toast.error('Network error');
    }
  };

  // ⭐ 從菜單庫載入菜單
  const handleLoadFromLibrary = (savedMenu: SavedMenu) => {
    resetCurrency();
    setMenuData(savedMenu.menuData);
    setCart({});
    setScanLocation(savedMenu.location);
    setOrderingBackTarget('library'); // ← 返回菜單庫
    setCurrentView('ordering');
    toast.success(`📚 已載入: ${savedMenu.customName}`);
  };


  const pageVariants = {
    initial: { opacity: 0, x: 20 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -20 }
  };

  // --- RENDER GATES ---

  // 0. Loading State
  if (loadingAuth) {
    return (
      <div className="h-dvh flex items-center justify-center" style={{ background: 'var(--bg-primary)' }}>
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  // 1. 語言選擇閘門
  if (!hasSelectedLanguage) {
    return (
      <div className="h-dvh w-full bg-gradient-to-b from-amber-50 to-orange-50 font-sans text-gray-900 overflow-hidden">
        <Toaster position="top-center" />
        <LanguageGate
          onSelectLanguage={(lang) => {
            setUiLang(lang);
            setHasSelectedLanguage(true);
            localStorage.setItem('has_selected_language', 'true');
            localStorage.setItem('ui_language', lang);
            setShowOnboarding(true);
          }}
        />
      </div>
    );
  }

  // 2. Google 登入閘門
  if (!isLoggedIn) {
    return (
      <div className="h-dvh w-full font-sans text-gray-900 overflow-hidden">
        <Toaster position="top-center" />
        <GoogleAuthGate
          selectedLanguage={uiLang}
          onAuthSuccess={handleGoogleAuthSuccess}
          onLanguageChange={(lang) => {
            setUiLang(lang);
            localStorage.setItem('ui_language', lang);
          }}
        />
      </div>
    );
  }

  // 3. Web BYOK gate. Native builds continue with the server-managed key.
  if (isWebPlatform && !apiKey) {
    return (
      <div className="h-dvh w-full font-sans overflow-hidden">
        <Toaster position="top-center" />
        <ApiKeyGate
          selectedLanguage={uiLang}
          onSave={(key) => {
            setApiKey(key);
            localStorage.setItem('gemini_api_key', key);
          }}
        />
      </div>
    );
  }

  // 4. Main app. Web uses the user's BYOK; native uses the server-managed key.
  return (
    <div className="h-dvh w-full font-sans overflow-hidden" style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)', transition: 'background 0.3s, color 0.3s' }}>
      <Toaster position="top-center" toastOptions={{ style: { borderRadius: '12px', background: 'var(--bg-card)', color: 'var(--text-primary)', border: '1px solid var(--glass-border)' } }} />

      <AnimatePresence mode="wait">
        {currentView === 'welcome' && (
          <motion.div key="welcome" {...pageVariants} className="h-full">
            <WelcomeScreen
              onLanguageChange={setUiLang}
              selectedLanguage={uiLang}
              onImagesSelected={handleImagesSelected}
              onImageCompareSelected={handleImageCompareSelected}
              onOpenQuickCamera={() => setCurrentView('quick-camera')}
              onViewHistory={() => {
                setRecordsInitialTab(isPro ? 'receipts' : 'instant');
                setCurrentView('records');
              }}
              onOpenOrderReceipts={() => setCurrentView('order-receipts')}
              onOpenLibrary={() => { if (isPro) setCurrentView('library'); else setShowPaywall(true); }}
              menuCount={savedMenus.length}
              onOpenSettings={() => setIsSettingsOpen(true)}
              isVerified={isPro}
              isLoggedIn={isLoggedIn}
              onNotificationClick={() => toast(getHomeCopy(uiLang).notificationsComingSoon)}
              onUpgradeClick={() => setShowPaywall(true)}
              uiLanguage={uiLang}
              onUILanguageChange={(lang) => {
                setUiLang(lang);
                localStorage.setItem('ui_language', lang);
              }}
              onLogout={handleLogout}
              onOpenPhrases={() => setShowPhrases(true)}
              onOpenOnboarding={() => setShowOnboarding(true)}
              remainingUses={remainingUses}
              dailyLimit={dailyLimit}
              monthlyRemaining={monthlyRemaining}
              paidUserCount={paidUserCount}
              isPro={isPro}
              isDarkMode={isDarkMode}
              onToggleTheme={toggleTheme}
              onOpenMap={() => setCurrentView('map')}
            />
          </motion.div>
        )}

        {currentView === 'quick-camera' && (
          <motion.div key="quick-camera" {...pageVariants} className="h-full">
            <QuickTranslateCamera
              targetLanguage={uiLang}
              onLanguageChange={(language) => {
                setUiLang(language);
                localStorage.setItem('ui_language', language);
              }}
              onBack={() => setCurrentView('welcome')}
              onOpenHistory={() => {
                setRecordsInitialTab('instant');
                setCurrentView('records');
              }}
              onStartTranslation={handleImageCompareSelected}
            />
          </motion.div>
        )}

        {currentView === 'processing' && (
          <motion.div key="processing" {...pageVariants} className="h-full">
            <MenuProcessing
              scanLocation={scanLocation}
              targetLang={uiLang}
              currentPage={processingPage}
              totalPages={processingTotal}
              itemsFound={processingItemsFound}
            />
          </motion.div>
        )}

        {currentView === 'ordering' && menuData && (
          <motion.div key="ordering" {...pageVariants} className="h-full">
            <OrderingPage
              currency={currency}
              menuData={menuData}
              cart={cart}
              combinedCart={combinedMenuCart}
              companionOrderEntries={companionOrders.entries}
              pendingCompanionNames={companionOrders.pendingGuestNames}
              companionOrdersError={companionOrders.error}
              hasActiveCompanionShare={companionOrders.hasActiveShare}
              onUpdateCart={handleUpdateCart}
              onViewSummary={() => setCurrentView('summary')}
              onShare={() => setCompanionShareSource({
                mode: 'menu',
                title: menuData.restaurantName || '菜單點餐清單',
                targetLanguage: uiLang,
                menuData,
                cart,
              })}
              onBack={() => setCurrentView(orderingBackTarget)}
              targetLang={uiLang}
              taxRate={taxRate}
              serviceRate={serviceRate}
              isLoadingMore={isProcessingPages}
            />
          </motion.div>
        )}

        {currentView === 'summary' && menuData && (
          <motion.div key="summary" initial={{ opacity: 0, y: "100%" }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: "100%" }} className="h-full absolute inset-0 z-50">
            <OrderSummary
              currency={currency}
              cart={combinedMenuCart}
              companionOrderEntries={companionOrders.entries}
              menuData={menuData}
              uiLanguage={uiLang}
              onClose={() => setCurrentView('ordering')}
              onFinish={handleFinishOrder}
              taxRate={taxRate}
              serviceRate={serviceRate}
            />
          </motion.div>
        )}

        {currentView === 'records' && (
          <motion.div key="records" {...pageVariants} className="h-full">
            <RecordsPage
              history={history}
              imageRecords={imageTranslationHistory}
              uiLanguage={uiLang}
              initialTab={recordsInitialTab}
              canViewReceipts={isPro}
              onBack={() => setCurrentView('welcome')}
              onLockedReceipts={() => setShowPaywall(true)}
              onDeleteReceipt={handleDeleteHistory}
              onOpenCamera={() => setCurrentView('quick-camera')}
              onSelectImage={(record) => {
                setImageOverlayPages(record.pages.map(page => ({ ...page, status: 'ready', error: undefined })));
                setSelectedImageTranslations([]);
                setActiveOverlayPage(0);
                setCurrentView('image-compare');
              }}
              onDeleteImage={handleDeleteImageTranslationHistory}
            />
          </motion.div>
        )}
        {currentView === 'history' && (
          <motion.div key="history" {...pageVariants} className="h-full">
            <HistoryPage
              history={history}
              onBack={() => setCurrentView('welcome')}
              onDelete={handleDeleteHistory}
            />
          </motion.div>
        )}

        {currentView === 'image-translation-history' && (
          <motion.div key="image-translation-history" {...pageVariants} className="h-full">
            <ImageTranslationHistoryPage
              records={imageTranslationHistory}
              uiLanguage={uiLang}
              onBack={() => setCurrentView('quick-camera')}
              onOpenCamera={() => setCurrentView('quick-camera')}
              onDelete={handleDeleteImageTranslationHistory}
              onSelect={(record) => {
                setImageOverlayPages(record.pages.map(page => ({ ...page, status: 'ready', error: undefined })));
                setSelectedImageTranslations([]);
                setActiveOverlayPage(0);
                setCurrentView('image-compare');
              }}
            />
          </motion.div>
        )}

        {currentView === 'order-receipts' && (
          <motion.div key="order-receipts" {...pageVariants} className="h-full">
            <InstantOrderReceiptsPage
              receipts={instantOrderReceipts}
              uiLanguage={uiLang}
              onBack={() => setCurrentView('welcome')}
              onDelete={handleDeleteInstantOrderReceipt}
            />
          </motion.div>
        )}

        {/* ⭐ 菜單庫頁面 */}
        {currentView === 'library' && (
          <motion.div key="library" {...pageVariants} className="h-full">
            <MenuLibraryPage
              savedMenus={savedMenus}
              onBack={() => setCurrentView('welcome')}
              onSelectMenu={handleLoadFromLibrary}
              onDeleteMenu={deleteMenu}
              onUpdateName={updateMenuName}
              storageSize={getStorageSize()}
              targetLanguage={uiLang}
            />
          </motion.div>
        )}

        {/* 🗺️ 地圖探索頁面 */}
        {currentView === 'map' && (
          <motion.div key="map" {...pageVariants} className="h-full">
            <MapExplorer
              onClose={() => setCurrentView('welcome')}
              onSelectMenu={handleSelectMapMenu}
              onFavoriteMenu={handleFavoriteMapMenu}
              targetLanguage={uiLang}
            />
          </motion.div>
        )}

        {currentView === 'image-compare' && imageOverlayPages.length > 0 && (
          <motion.div key="image-compare" {...pageVariants} className="h-full">
            <ImageCompareTranslation
              pages={imageOverlayPages}
              activeIndex={activeOverlayPage}
              onSelectPage={setActiveOverlayPage}
              onRetry={handleRetryImageOverlay}
              uiLanguage={uiLang}
              selectedItems={selectedImageTranslations}
              onChangeQuantity={handleChangeImageTranslationQuantity}
              onAdjustSelection={handleAdjustImageTranslationSelection}
              onRemoveSelection={handleRemoveImageTranslationSelection}
              sharedOrderEntries={companionOrders.entries}
              hasActiveShare={companionOrders.hasActiveShare}
              sharedOrdersError={companionOrders.error}
              onRefreshSharedOrders={companionOrders.refresh}
              pendingGuestNames={companionOrders.pendingGuestNames}
              onCompleteOrder={handleCompleteInstantOrder}
              isCompletingOrder={isCompletingInstantOrder}
              footerAccessory={(selectedImageTranslations.length > 0 || companionOrders.entries.length > 0) ? <button
                type="button"
                onClick={handleCompleteInstantOrder}
                disabled={isCompletingInstantOrder || companionOrders.pendingGuestNames.length > 0 || !!companionOrders.error}
                className="flex min-h-12 w-full items-center justify-center rounded-xl px-4 py-3 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-45"
                style={{ background: 'var(--brand-gradient)' }}>
                {isCompletingInstantOrder ? '正在儲存收據…' : '完成點餐'}
              </button> : null}
              onShare={() => setCompanionShareSource({
                mode: 'instant',
                title: '一拍即翻共用點餐清單',
                targetLanguage: uiLang,
                pages: imageOverlayPages,
                selections: selectedImageTranslations,
              })}
              onBack={() => setCurrentView('quick-camera')}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {companionShareSource && <CompanionShareModal source={companionShareSource} onClose={() => setCompanionShareSource(null)} />}

      {(['welcome', 'records', 'library'] as AppState[]).includes(currentView) && !isSettingsOpen && !showPaywall && !showExhaustedModal && (
        <AppBottomNav
          activeTab={currentView === 'welcome' ? 'home' : currentView === 'records' ? 'records' : 'favorites'}
          uiLanguage={uiLang}
          onHome={() => setCurrentView('welcome')}
          onRecords={() => {
            setRecordsInitialTab(isPro ? 'receipts' : 'instant');
            setCurrentView('records');
          }}
          onFavorites={() => {
            if (isPro) setCurrentView('library');
            else setShowPaywall(true);
          }}
          onMy={() => setIsSettingsOpen(true)}
        />
      )}

      {isSettingsOpen && (
        <SettingsModal
          currentTax={taxRate}
          currentService={serviceRate}
          currentApiKey={isWebPlatform ? apiKey : undefined}
          onApiKeySave={isWebPlatform ? ((key) => {
            setApiKey(key);
            if (key) localStorage.setItem('gemini_api_key', key);
            else localStorage.removeItem('gemini_api_key');
          }) : undefined}
          targetLanguage={uiLang}
          onSave={(tax, service) => {
            setTaxRate(tax);
            setServiceRate(service);
            localStorage.setItem('tax_rate', tax.toString());
            localStorage.setItem('service_rate', service.toString());
            setIsSettingsOpen(false);
          }}
          onClose={() => setIsSettingsOpen(false)}
          isOpen={isSettingsOpen}
          onResetApp={async () => {
            await handleLogout();
            setIsSettingsOpen(false);
          }}
          onDeleteAccount={handleDeleteAccount}
        />
      )}

      {/* 💳 RevenueCat 付費牆 */}
      <Paywall
        isOpen={showPaywall || showExhaustedModal}
        targetLanguage={uiLang}
        appUserId={revenueCatAppUserId}
        userEmail={userEmail}
        onClose={() => {
          setShowPaywall(false);
          setShowExhaustedModal(false);
        }}
        onSuccess={() => {
          setIsPro(true);
          setShowPaywall(false);
          setShowExhaustedModal(false);
          toast.success("訂閱已啟用：每月 60 次、每日最多 20 次。");
        }}
      />

      {/* ⭐ 儲存菜單對話框 */}
      <SaveMenuModal
        isOpen={showSaveMenuModal}
        onClose={() => {
          setShowSaveMenuModal(false);
          setPendingMenuThumbnail('');
          setPendingSavedMenuId(null);
        }}
        onSave={handleSaveToLibrary}
        suggestedName={menuData?.restaurantName || ''}
        thumbnailPreview={pendingMenuThumbnail}
        itemCount={menuData?.items.length || 0}
        targetLanguage={uiLang}
        alreadySaved={Boolean(pendingSavedMenuId)}
      />

      {/* 餐廳常用語面板 */}
      <RestaurantPhrases
        isOpen={showPhrases}
        onClose={() => setShowPhrases(false)}
        detectedLanguage={menuData?.detectedLanguage}
        userLanguage={uiLang}
      />

      {/* 新手引導教學 */}
      <Onboarding
        isOpen={showOnboarding}
        onComplete={() => setShowOnboarding(false)}
        language={uiLang}
      />

      {showReviewPrompt && (
        <ReviewPrompt
          language={uiLang}
          onDismiss={() => setShowReviewPrompt(false)}
          onRate={(rating) => {
            try {
              localStorage.setItem(`${reviewPromptStorageKey()}:rating`, String(rating));
            } catch (error) {
              console.warn('[ReviewPrompt] Unable to persist rating', error);
            }
          }}
          onOpenStore={() => {
            void openStoreReview();
            setShowReviewPrompt(false);
          }}
        />
      )}
    </div>
  );
};

export default App;

