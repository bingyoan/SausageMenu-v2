import { useEffect, useMemo, useState } from 'react';
import type { MenuData } from '../types';

type Pair = Pick<MenuData, 'originalCurrency' | 'targetCurrency' | 'exchangeRate'>;
const common = ['TWD', 'JPY', 'NZD', 'USD', 'HKD', 'KRW', 'EUR', 'CNY', 'THB', 'SGD', 'AUD', 'GBP', 'CAD'];

export function amountFormatter(code: string) {
    const digits = /^[A-Z]{3}$/.test(code)
        ? new Intl.NumberFormat('en', { style: 'currency', currency: code }).resolvedOptions().maximumFractionDigits
        : 2;
    return new Intl.NumberFormat(undefined, { maximumFractionDigits: digits }).format;
}

export function useMenuCurrency(rawMenu: MenuData | null) {
    const [pair, setPair] = useState<Pair | null>(null);
    const [rates, setRates] = useState<Record<string, number>>({});
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const active = !!rawMenu;
    useEffect(() => {
        if (!active) return;
        const controller = new AbortController();
        setFailed(false);
        fetch('/api/rates', { signal: controller.signal })
            .then(response => response.ok ? response.json() : null)
            .then(data => {
                const valid: Record<string, number> = {};
                if (data?.success) {
                    for (const [code, value] of Object.entries(data.rates || {})) {
                        if (/^[A-Z]{3}$/.test(code) && typeof value === 'number' && Number.isFinite(value) && value > 0) valid[code] = value;
                    }
                }
                if (Object.keys(valid).length < 2) throw new Error('Missing rates');
                if (!controller.signal.aborted) setRates(valid);
            })
            .catch(() => { if (!controller.signal.aborted) setFailed(true); });
        return () => controller.abort();
    }, [active, attempt]);

    const menuData = useMemo(() => {
        if (!rawMenu) return null;
        const originalCurrency = pair?.originalCurrency || rawMenu.originalCurrency?.trim().toUpperCase() || 'TWD';
        const targetCurrency = pair?.targetCurrency || rawMenu.targetCurrency?.trim().toUpperCase() || originalCurrency;
        // Rates are TWD per unit. Correcting the source never changes the printed prices.
        const exchangeRate = originalCurrency === targetCurrency ? 1
            : rates[originalCurrency] && rates[targetCurrency] ? rates[originalCurrency] / rates[targetCurrency]
            : pair?.exchangeRate ?? rawMenu.exchangeRate;
        return { ...rawMenu, originalCurrency, targetCurrency, exchangeRate };
    }, [rawMenu, pair, rates]);

    const source = menuData?.originalCurrency || '';
    const target = menuData?.targetCurrency || '';
    const codes = useMemo(() => Array.from(new Set([
        ...common.filter(code => rates[code]), ...Object.keys(rates).sort(), source, target
    ].filter(Boolean))), [rates, source, target]);

    function change(originalCurrency: string, targetCurrency: string) {
        if (originalCurrency !== targetCurrency && !(rates[originalCurrency] && rates[targetCurrency])) return;
        setPair({ originalCurrency, targetCurrency, exchangeRate: originalCurrency === targetCurrency ? 1 : rates[originalCurrency] / rates[targetCurrency] });
    }

    return {
        menuData, resetCurrency: () => setPair(null),
        currency: {
            codes, failed, ready: codes.some(code => !!rates[code]),
            canConvert: (code: string) => !!rates[code],
            retry: () => setAttempt(n => n + 1), change,
        }
    };
}

export type CurrencyControls = ReturnType<typeof useMenuCurrency>['currency'];
