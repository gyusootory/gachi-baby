import { useEffect } from 'react';
import { track, type Meta, type TrackEvent } from './analytics';

/**
 * 화면(시트·모달)이 열릴 때 한 번 기록한다.
 * React 훅은 이 파일에만 두어, 관리자 화면(admin)이 analytics.ts 를 가져가도 React 가 따라가지 않게 한다.
 */
export function useTrackOpen(event: TrackEvent, meta?: Meta) {
  const key = JSON.stringify(meta ?? {});
  useEffect(() => {
    // meta 내용(key)이 같으면 다시 보내지 않는다
    track(event, JSON.parse(key) as Meta);
  }, [event, key]);
}
