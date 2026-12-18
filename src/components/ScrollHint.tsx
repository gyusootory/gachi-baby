import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

/** 가로로 넘치는 탭 줄에 '더 있어요' 흐림 표시 */
export function ScrollHint({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [st, setSt] = useState({ l: false, r: false });
  const upd = useCallback(() => {
    const el = ref.current?.firstElementChild as HTMLElement | null;
    if (!el) return;
    setSt({
      l: el.scrollLeft > 4,
      r: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
  }, []);
  useEffect(() => {
    const el = ref.current?.firstElementChild as HTMLElement | null;
    upd();
    el?.addEventListener("scroll", upd, { passive: true });
    window.addEventListener("resize", upd);
    return () => {
      el?.removeEventListener("scroll", upd);
      window.removeEventListener("resize", upd);
    };
  }, [upd]);
  return (
    <div
      ref={ref}
      className="scroll-hint"
      data-left={st.l ? "1" : undefined}
      data-right={st.r ? "1" : undefined}
    >
      {children}
    </div>
  );
}
