import { useCallback, useEffect, useRef, useState } from 'react';
export async function copyToClipboard(text: string): Promise<void> {
    try {
        await navigator.clipboard.writeText(text);
    }
    catch {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        area.remove();
    }
}
export function useCopyFeedback(durationMs = 1500): [
    boolean,
    (text: string) => void
] {
    const [copied, setCopied] = useState(false);
    const timerRef = useRef<number>(0);
    useEffect(() => {
        return () => {
            if (timerRef.current) {
                window.clearTimeout(timerRef.current);
                timerRef.current = 0;
            }
        };
    }, []);
    const triggerCopy = useCallback((text: string) => {
        void copyToClipboard(text);
        setCopied(true);
        if (timerRef.current)
            window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => {
            setCopied(false);
            timerRef.current = 0;
        }, durationMs);
    }, [durationMs]);
    return [copied, triggerCopy];
}
