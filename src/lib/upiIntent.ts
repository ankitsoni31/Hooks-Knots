export type UpiPlatform = 'android' | 'ios' | 'desktop';
export type UpiInitiationMethod = 'UPI_QR' | 'UPI_INTENT';

export interface UpiAppUris {
    generic: string;
    gpayIos: string;
    gpayAndroid: string;
    phonepe: string;
    paytm: string;
}

export interface UpiPayload {
    configured: boolean;
    upiId: string;
    businessName: string;
    merchantCode?: string | null;
    qrImageUrl: string | null;
    qrDataUrl: string | null;
    upiUri: string | null;
    appUris?: UpiAppUris | null;
    paymentReference?: string | null;
    amount: number;
    currency: string;
    orderNumber?: string;
}

export interface DeviceUpiCapabilities {
    platform: UpiPlatform;
    isAndroid: boolean;
    isIOS: boolean;
    isDesktop: boolean;
    isInAppBrowser: boolean;
}

/**
 * Detects whether the current browser is Android, iOS/iPadOS, or Desktop.
 * Used to select compliant UPI payment actions instead of assuming Android intent behavior everywhere.
 */
export function detectUpiDeviceCapabilities(): DeviceUpiCapabilities {
    if (typeof navigator === 'undefined') {
        return {
            platform: 'desktop',
            isAndroid: false,
            isIOS: false,
            isDesktop: true,
            isInAppBrowser: false,
        };
    }

    const ua = navigator.userAgent || '';
    const platformStr = navigator.platform || '';
    const maxTouchPoints = navigator.maxTouchPoints || 0;

    const isAndroid = /android/i.test(ua);
    const isIOS =
        /iphone|ipad|ipod/i.test(ua) ||
        (platformStr === 'MacIntel' && maxTouchPoints > 1);
    const isInAppBrowser = /fban|fbav|instagram|whatsapp|line|snapchat|micromessenger/i.test(ua);
    const platform: UpiPlatform = isAndroid ? 'android' : isIOS ? 'ios' : 'desktop';

    return {
        platform,
        isAndroid,
        isIOS,
        isDesktop: platform === 'desktop',
        isInAppBrowser,
    };
}

/**
 * Resolves app-specific UPI deep links from the authoritative backend payload,
 * falling back to deriving them strictly from the server-generated upiUri query string.
 */
export function resolveUpiAppUris(upi: UpiPayload | null | undefined): UpiAppUris | null {
    if (!upi?.upiUri) return null;
    if (upi.appUris) return upi.appUris;

    const qIdx = upi.upiUri.indexOf('?');
    if (qIdx === -1) return null;
    const query = upi.upiUri.slice(qIdx + 1);
    if (!query) return null;

    return {
        generic: upi.upiUri,
        gpayIos: `gpay://upi/pay?${query}`,
        gpayAndroid: `tez://upi/pay?${query}`,
        phonepe: `phonepe://pay?${query}`,
        paytm: `paytmmp://pay?${query}`,
    };
}

/**
 * Fires a keepalive POST to /api/payments/upi/initiate synchronously alongside user-triggered UPI URI launch
 * so the backend records the initiation method without delaying the browser's user-gesture activation.
 */
export function recordUpiInitiationKeepalive(params: {
    apiBaseUrl: string;
    orderId: number;
    initiationMethod: UpiInitiationMethod;
    initiationApp?: string;
    orderAccessToken?: string;
}): void {
    try {
        const base = params.apiBaseUrl.replace(/\/+$/, '');
        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
        };
        const userToken = typeof localStorage !== 'undefined' ? localStorage.getItem('user_token') : null;
        if (userToken) {
            headers.Authorization = `Bearer ${userToken}`;
        }
        if (params.orderAccessToken) {
            headers['x-order-access-token'] = params.orderAccessToken;
        }

        void fetch(`${base}/payments/upi/initiate`, {
            method: 'POST',
            headers,
            credentials: 'include',
            keepalive: true,
            body: JSON.stringify({
                order_id: params.orderId,
                initiation_method: params.initiationMethod,
                ...(params.initiationApp ? { initiation_app: params.initiationApp } : {}),
                ...(params.orderAccessToken ? { order_access_token: params.orderAccessToken } : {}),
            }),
        }).catch(() => {
            // Non-blocking audit telemetry; proof submission also passes initiation_method
        });
    } catch {
        // Ignore network errors on keepalive initiation ping
    }
}

export interface IntentLaunchCallbacks {
    onAppReturned: () => void;
    onLaunchFailedOrMissingApp: () => void;
    timeoutMs?: number;
}

/**
 * Monitors page visibility/focus after an explicit user-triggered UPI link click
 * to detect whether the OS switched to a UPI app or failed (missing app / blocked scheme).
 * Returns a cleanup function.
 */
export function monitorUpiIntentLaunch(callbacks: IntentLaunchCallbacks): () => void {
    const timeoutMs = callbacks.timeoutMs ?? 2200;
    let settled = false;
    let leftPage = false;

    const cleanup = () => {
        window.clearTimeout(timer);
        document.removeEventListener('visibilitychange', handleVisibility);
        window.removeEventListener('pagehide', handleLeave);
        window.removeEventListener('blur', handleLeave);
        window.removeEventListener('focus', handleReturn);
    };

    const handleLeave = () => {
        leftPage = true;
    };

    const handleReturn = () => {
        if (!settled && leftPage && !document.hidden) {
            settled = true;
            cleanup();
            callbacks.onAppReturned();
        }
    };

    const handleVisibility = () => {
        if (document.hidden) {
            leftPage = true;
        } else if (leftPage && !settled) {
            settled = true;
            cleanup();
            callbacks.onAppReturned();
        }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handleLeave);
    window.addEventListener('blur', handleLeave);
    window.addEventListener('focus', handleReturn);

    const timer = window.setTimeout(() => {
        if (!settled && !leftPage && !document.hidden) {
            settled = true;
            cleanup();
            callbacks.onLaunchFailedOrMissingApp();
        }
    }, timeoutMs);

    return cleanup;
}

/**
 * Triggers a UPI deep link strictly from an explicit user click and monitors page visibility/focus.
 */
export function launchUpiUriWithFallback(
    uri: string,
    callbacks: IntentLaunchCallbacks
): () => void {
    const cleanup = monitorUpiIntentLaunch(callbacks);

    try {
        const link = document.createElement('a');
        link.href = uri;
        link.rel = 'noopener noreferrer';
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } catch {
        cleanup();
        callbacks.onLaunchFailedOrMissingApp();
    }

    return cleanup;
}
