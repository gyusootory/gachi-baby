/**
 * 앱 공유하기 — iOS Safari처럼 navigator.share를 지원하면 네이티브 공유 시트를,
 * 지원하지 않는 브라우저에서는 주소 복사 + 안내 토스트를 쓴다.
 */

export const SHARE_URL = 'https://gachi-baby.web.app';
export const SHARE_TITLE = '가치육아';
export const SHARE_TEXT =
  '임신부터 7세까지 아기의 개월수나 연령에 따라 필수로 진행해야 하는 지원금 신청, 건강/접종 등 다양한 정보를 꼼꼼하게 챙겨 잊지 않게 안내해드려요';

export interface SharePayload {
  title: string;
  text: string;
  url: string;
}

export type ShareResult = 'shared' | 'copied' | 'failed' | 'cancelled';

export function sharePayload(): SharePayload {
  return { title: SHARE_TITLE, text: SHARE_TEXT, url: SHARE_URL };
}

/** 복사할 한 덩어리 — 공유 시트가 없는 곳에서 붙여넣기 좋게 */
export function shareClipboardText(): string {
  return `${SHARE_TEXT}\n${SHARE_URL}`;
}

export function canNativeShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

async function defaultCopy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/**
 * 공유를 시도한다. 사용자가 공유 시트를 닫으면 'cancelled'(토스트 없음).
 * 네이티브 공유가 없거나 실패하면 링크 복사로 대신한다.
 */
export async function shareApp(opts?: { copy?: (text: string) => Promise<boolean> }): Promise<ShareResult> {
  const copy = opts?.copy ?? defaultCopy;
  if (canNativeShare()) {
    try {
      await navigator.share(sharePayload());
      return 'shared';
    } catch (err) {
      if ((err as { name?: string } | null)?.name === 'AbortError') return 'cancelled';
      // 다른 이유로 실패하면 복사로 넘어간다
    }
  }
  return (await copy(shareClipboardText())) ? 'copied' : 'failed';
}

/** 결과에 맞는 안내 문구 */
export function shareToastMessage(result: ShareResult): string | null {
  if (result === 'cancelled') return null;
  if (result === 'copied') return '링크를 복사했어요. 붙여넣기로 공유해 보세요.';
  if (result === 'failed') return '공유를 열지 못했어요. 주소는 gachi-baby.web.app 이에요.';
  return null;
}

/** 글·링크 공유(작명 카드·저장한 이름 등) — 공유 시트가 없으면 글+링크를 복사 */
export async function shareWith(
  p: { title: string; text: string; url?: string },
  opts?: { copy?: (text: string) => Promise<boolean> }
): Promise<ShareResult> {
  const copy = opts?.copy ?? defaultCopy;
  if (canNativeShare()) {
    try {
      await navigator.share(p.url ? p : { title: p.title, text: p.text });
      return 'shared';
    } catch (err) {
      if ((err as { name?: string } | null)?.name === 'AbortError') return 'cancelled';
    }
  }
  return (await copy(p.url ? `${p.text}\n${p.url}` : p.text)) ? 'copied' : 'failed';
}

/** 글만 복사 */
export const copyText = (text: string) => defaultCopy(text);
