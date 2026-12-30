"use client";

import { X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Skeleton from "./Skeleton";
import Spinner from "./Spinner";

export type LightboxImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

type LightboxModalProps = {
  image: LightboxImage | null;
  onClose: () => void;
};

const emptySubscribe = () => () => {};

function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

function LightboxDialog({
  image,
  onClose,
}: {
  image: LightboxImage;
  onClose: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === "Tab") {
        event.preventDefault();
        closeButtonRef.current?.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={image.alt}
        className="relative overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
        style={{
          aspectRatio: `${image.width} / ${image.height}`,
          width: `min(92vw, 1080px, calc(86vh * ${image.width} / ${image.height}))`,
        }}
      >
        {!loaded ? (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            <Skeleton className="absolute inset-0 rounded-none" />
            <Spinner
              size="md"
              label="Loading image"
              className="relative z-10 text-zinc-300"
            />
          </div>
        ) : null}

        <Image
          className={`object-contain transition-opacity duration-200 motion-reduce:transition-none ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
          src={image.src}
          alt={image.alt}
          fill
          sizes="(min-width: 1180px) 1080px, 92vw"
          onLoad={() => setLoaded(true)}
        />

        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Close image"
          className="absolute right-3 top-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-zinc-950/85 text-zinc-100 shadow-md transition hover:bg-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </div>,
    document.body,
  );
}

export default function LightboxModal({ image, onClose }: LightboxModalProps) {
  const isClient = useIsClient();

  if (!image || !isClient) {
    return null;
  }

  return <LightboxDialog key={image.src} image={image} onClose={onClose} />;
}
