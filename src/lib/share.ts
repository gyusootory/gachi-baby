/**
 * 앱 공유하기 — iOS Safari처럼 navigator.share를 지원하면 네이티브 공유 시트를,
 * 지원하지 않는 브라우저에서는 주소 복사 + 안내 토스트를 쓴다.
 * v10.7.1: 앱 공유는 링크(주소)만 보낸다 — 설명 글·제목은 함께 보내지 않는다.
 */

export const SHARE_URL = 'https://gachi-baby.web.app';
export const SHARE_TITLE = '가치육아';
export const SHARE_TEXT =
  '임신부터 7세까지 아기의 개월수나 연령에 따라 필수로 진행해야 하는 지원금 신청, 건강/접종 등 다양한 정보를 꼼꼼하게 챙겨 잊지 않게 안내해드려요';

export interface SharePayload {
  url: string;
}

export type ShareResult = 'shared' | 'copied' | 'failed' | 'cancelled';

/** v10.7.10 — 탭에서 공유하면 그 탭 첫 화면이 열리는 주소. 모르는 화면이면 앱 주소. */
export const SHARE_PATHS = ['/home', '/timeline', '/calendar', '/naming', '/lucky-day'];
export function pageShareUrl(pathname?: string): string {
  return pathname && SHARE_PATHS.includes(pathname) ? `${SHARE_URL}${pathname}` : SHARE_URL;
}

/** 일정 상세 공유 주소 — 받은 사람이 누르면 그 일정 상세가 바로 열린다 */
export function eventShareUrl(id: string): string {
  return `${SHARE_URL}/event/${encodeURIComponent(id)}`;
}

export function sharePayload(pathname?: string): SharePayload {
  return { url: pageShareUrl(pathname) };
}

/** 공유 시트가 없는 곳에서 복사할 내용 — 링크만 */
export function shareClipboardText(pathname?: string): string {
  return pageShareUrl(pathname);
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
export async function shareApp(opts?: {
  copy?: (text: string) => Promise<boolean>;
  /** 지금 보고 있는 화면 주소 — 그 화면 첫 화면 링크를 보낸다 */
  pathname?: string;
}): Promise<ShareResult> {
  const copy = opts?.copy ?? defaultCopy;
  if (canNativeShare()) {
    try {
      await navigator.share(sharePayload(opts?.pathname));
      return 'shared';
    } catch (err) {
      if ((err as { name?: string } | null)?.name === 'AbortError') return 'cancelled';
      // 다른 이유로 실패하면 복사로 넘어간다
    }
  }
  return (await copy(shareClipboardText(opts?.pathname))) ? 'copied' : 'failed';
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

/**
 * v10.7.10 — 일정 하나(상세 화면)를 지인에게 공유할 글.
 * 우리 아이 날짜(기간·남은 날·이름)는 넣지 않는다: 받는 사람 아이와 날짜가 다르고, 출생(예정)일이 드러나기 때문.
 * 누구에게나 같은 정보(시기 설명·금액·장소·준비물·설명·공식 링크)만 보낸다.
 */
export function eventShareText(e: {
  title: string;
  timingLabel?: string;
  ageLabel?: string;
  amount?: { text: string };
  where?: string;
  prep?: string[];
  note?: string;
  url: string;
  optional?: true;
}): string {
  const lines = [`[가치육아] ${e.title}${e.optional ? ' (선택)' : ''}`];
  if (e.ageLabel) lines.push(`· ${e.timingLabel ?? '시기'}: ${e.ageLabel}`);
  if (e.amount?.text) lines.push(`· 받을 수 있어요: ${e.amount.text}`);
  if (e.where) lines.push(`· 어디서: ${e.where}`);
  if (e.prep?.length) lines.push(`· 준비물: ${e.prep.join(', ')}`);
  if (e.note) lines.push('', e.note);
  lines.push('', `공식 안내: ${e.url}`, '', '가치육아에서 자세히 보기 👇');
  return lines.join('\n');
}
