"use client";

import { Info } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

const emptySubscribe = () => () => {};

function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

type TooltipCoords = {
  top: number;
  left: number;
};

type TooltipPortalProps = {
  anchorRef: RefObject<HTMLElement | null>;
  tooltipId: string;
  content: string;
  open: boolean;
};

function TooltipPortal({
  anchorRef,
  tooltipId,
  content,
  open,
}: TooltipPortalProps) {
  const isClient = useIsClient();
  const tipRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<TooltipCoords | null>(null);

  useLayoutEffect(() => {
    if (!open || !isClient) {
      return;
    }

    const anchor = anchorRef.current;
    const tip = tipRef.current;
    if (!anchor || !tip) {
      return;
    }

    const anchorRect = anchor.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const margin = 12;
    const gap = 8;

    let top = anchorRect.top - tipRect.height - gap;
    if (top < margin) {
      top = anchorRect.bottom + gap;
    }
    const maxTop = Math.max(margin, window.innerHeight - tipRect.height - margin);
    top = Math.max(margin, Math.min(top, maxTop));

    let left = anchorRect.left + anchorRect.width / 2 - tipRect.width / 2;
    const maxLeft = Math.max(margin, window.innerWidth - tipRect.width - margin);
    left = Math.max(margin, Math.min(left, maxLeft));

    setCoords({ top, left });
  }, [anchorRef, content, isClient, open]);

  if (!open || !isClient) {
    return null;
  }

  return createPortal(
    <div
      ref={tipRef}
      id={tooltipId}
      role="tooltip"
      style={
        coords
          ? { top: `${coords.top}px`, left: `${coords.left}px` }
          : { top: "-9999px", left: "-9999px" }
      }
      className={`pointer-events-none fixed z-40 max-w-[260px] rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 text-xs leading-5 text-zinc-200 shadow-lg ${
        coords ? "opacity-100" : "opacity-0"
      }`}
    >
      {content}
    </div>,
    document.body,
  );
}

export type InfoTipProps = {
  content: string;
  label: string;
  className?: string;
};

export function InfoTip({ content, label, className = "" }: InfoTipProps) {
  const tooltipId = useId();
  const anchorRef = useRef<HTMLButtonElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);

  const open = hovered || focused || pinned;

  const dismiss = useCallback(() => {
    setHovered(false);
    setFocused(false);
    setPinned(false);
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dismiss();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (anchorRef.current && target && !anchorRef.current.contains(target)) {
        dismiss();
      }
    };

    const onScrollOrResize = () => {
      dismiss();
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("scroll", onScrollOrResize, {
      passive: true,
      capture: true,
    });
    window.addEventListener("resize", onScrollOrResize);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onScrollOrResize, { capture: true });
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [dismiss, open]);

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          if (!pinned) {
            setHovered(false);
          }
        }}
        onClick={() => {
          if (pinned) {
            dismiss();
          } else {
            setPinned(true);
          }
        }}
        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-zinc-400 transition hover:bg-white/[0.08] hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 ${className}`.trim()}
      >
        <Info size={14} aria-hidden="true" />
      </button>

      <TooltipPortal
        anchorRef={anchorRef}
        tooltipId={tooltipId}
        content={content}
        open={open}
      />
    </>
  );
}

export type TooltipTriggerProps = {
  "aria-describedby"?: string;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onFocus: () => void;
  onBlur: () => void;
};

export type TooltipProps = {
  content?: string;
  className?: string;
  children: (triggerProps: TooltipTriggerProps) => ReactNode;
};

export function Tooltip({ content, className = "inline-flex", children }: TooltipProps) {
  const tooltipId = useId();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  const trimmed = content?.trim() ?? "";
  const hasContent = trimmed.length > 0;
  const open = hasContent && (hovered || focused);

  const dismiss = useCallback(() => {
    setHovered(false);
    setFocused(false);
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dismiss();
      }
    };

    const onScrollOrResize = () => {
      dismiss();
    };

    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScrollOrResize, {
      passive: true,
      capture: true,
    });
    window.addEventListener("resize", onScrollOrResize);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScrollOrResize, { capture: true });
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [dismiss, open]);

  if (!hasContent) {
    return (
      <>
        {children({
          onMouseEnter: () => {},
          onMouseLeave: () => {},
          onFocus: () => {},
          onBlur: () => {},
        })}
      </>
    );
  }

  return (
    <>
      <span ref={anchorRef} className={className}>
        {children({
          "aria-describedby": open ? tooltipId : undefined,
          onMouseEnter: () => setHovered(true),
          onMouseLeave: () => setHovered(false),
          onFocus: () => setFocused(true),
          onBlur: () => setFocused(false),
        })}
      </span>

      <TooltipPortal
        anchorRef={anchorRef}
        tooltipId={tooltipId}
        content={trimmed}
        open={open}
      />
    </>
  );
}
