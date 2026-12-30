"use client";

import { ArrowUpRight, Coffee, Leaf, Maximize2, Twitch } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import {
  isServiceProbeStatus,
  type ServiceProbeStatus,
} from "../lib/service-status";
import type { ServiceGroup, ServiceLink } from "../lib/services";
import { InfoTip, Tooltip } from "./ui/InfoTip";
import LightboxModal, { type LightboxImage } from "./ui/LightboxModal";
import Skeleton from "./ui/Skeleton";
import Spinner from "./ui/Spinner";

const hardwareRows = [
  {
    count: "1x",
    name: "Quadro RTX 8000",
    workload: "LLMs",
  },
  {
    count: "1x",
    name: "RTX 3090 Ti",
    workload: "Image generation",
  },
  {
    count: "1x",
    name: "RTX 4070 Ti Super",
    workload: "Image generation",
  },
  {
    count: "4x",
    name: "RTX A4000",
    workload: "Training",
  },
];

const rules = [
  {
    title: "Follow US law",
    text: "gpu.garden is hosted in the United States. Do not create, upload, share, request, or consume content that violates US or applicable law.",
  },
  {
    title: "Do not abuse shared resources",
    text: "Resources are shared across the community. Do not abuse the file server, monopolize compute, or bypass usage limits.",
  },
  {
    title: "No harassment or hate speech",
    text: "Hate speech, harassment, threats, and targeted abuse are prohibited on and off the service.",
  },
];

const categoryLabels: Record<string, string> = {
  ai: "AI",
  services: "Services",
  tools: "Tools",
  other: "Other",
};

const serviceIcons: Record<string, string> = {
  SwarmUI: "/icons/swarmui.ico",
  MooshieUI: "/icons/mooshieui.png",
  "ComfyUI (CPU)": "/icons/comfyui.png",
  "Open WebUI": "/icons/oui.svg",
  SillyTavern: "/icons/novel.ico",
  JupyterHub: "/icons/jupyterhub.svg",
  Farterrogator: "/icons/tagger.webp",
  Outline: "/icons/docs.svg",
  Fartgram: "/icons/fartgram.ico",
  Hedgedoc: "/icons/rentry.svg",
};

const footerIcons = {
  Buymeacoffee: Coffee,
  Twitch,
} as const;

type ProbeState = {
  done: boolean;
  statuses: Record<string, ServiceProbeStatus>;
};

type HomePageClientProps = {
  serviceGroups: ServiceGroup[];
};

export default function HomePageClient({ serviceGroups }: HomePageClientProps) {
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(
    null,
  );
  const [hoveredService, setHoveredService] = useState<string | null>(null);
  const [heroThumbLoaded, setHeroThumbLoaded] = useState(false);
  const [probeState, setProbeState] = useState<ProbeState>({
    done: false,
    statuses: {},
  });

  const mainServiceGroups = serviceGroups.filter(
    (group) => group.title !== "other",
  );
  const footerServices =
    serviceGroups.find((group) => group.title === "other")?.services ?? [];

  const hasOfflineServices = mainServiceGroups.some((group) =>
    group.services.some((service) => Boolean(service.offline)),
  );
  const checkingServices = hasOfflineServices && !probeState.done;

  useEffect(() => {
    if (!hasOfflineServices) {
      return;
    }

    const controller = new AbortController();

    async function checkServices() {
      let nextStatuses: Record<string, ServiceProbeStatus> = {};

      try {
        const response = await fetch("/api/service-status", {
          signal: controller.signal,
        });
        if (response.ok) {
          const payload: unknown = await response.json();
          if (
            payload &&
            typeof payload === "object" &&
            "statuses" in payload &&
            payload.statuses &&
            typeof payload.statuses === "object"
          ) {
            const parsed: Record<string, ServiceProbeStatus> = {};
            for (const [name, status] of Object.entries(payload.statuses)) {
              if (isServiceProbeStatus(status)) {
                parsed[name] = status;
              }
            }
            nextStatuses = parsed;
          }
        }
      } catch {
        // Keep TOML default offline states if the status probe fails or aborts.
      } finally {
        if (!controller.signal.aborted) {
          setProbeState({ done: true, statuses: nextStatuses });
        }
      }
    }

    void checkServices();

    return () => {
      controller.abort();
    };
  }, [hasOfflineServices]);

  const isServiceOffline = (service: ServiceLink) =>
    Boolean(service.offline) && probeState.statuses[service.name] !== "online";

  const swarmService = mainServiceGroups
    .flatMap((group) => group.services)
    .find((service) => service.name === "SwarmUI");
  const swarmOffline = swarmService ? isServiceOffline(swarmService) : false;

  const getServiceIcon = (name: string, offline: boolean) => {
    if (!offline && name === "SwarmUI" && hoveredService === "SwarmUI") {
      return "/icons/swarmiku.ico";
    }
    return serviceIcons[name];
  };

  return (
    <>
      <main className="mx-auto w-full max-w-[1120px] px-4 py-8 pb-12 sm:px-6 sm:py-10">
        <div className="rounded-2xl border border-white/[0.08] bg-[#121215]/92 shadow-[0_12px_36px_-12px_rgba(0,0,0,0.65)]">
          <div
            role="status"
            aria-label="Server relocation notice"
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-t-2xl border-b border-white/[0.08] bg-amber-400/[0.05] px-5 py-3 text-sm sm:px-8"
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex shrink-0 items-center rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-xs font-medium text-amber-300">
                Server move
              </span>
              <p className="text-zinc-300">
                GPU nodes are relocating. Offline services return automatically
                as they come back up.
              </p>
            </div>
            <span className="tabular-nums text-xs font-medium text-zinc-400">
              Rough ETA: February
            </span>
          </div>

          <section
            aria-labelledby="hero-title"
            className="grid items-start gap-8 border-b border-white/[0.08] p-5 sm:p-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.9fr)] lg:items-stretch lg:gap-10"
          >
            <div className="flex h-full flex-col justify-between">
              <div>
                <p className="text-xs font-medium tracking-wide text-zinc-400">
                  gpu.garden · fartcore datacenter
                </p>

                <h1
                  id="hero-title"
                  className="mt-4 max-w-[12ch] text-[clamp(2.25rem,5.2vw,3.9rem)] font-extrabold leading-[1.02] tracking-[-0.04em] text-zinc-100 max-lg:max-w-none"
                >
                  <span className="relative inline-block">
                    F
                    <button
                      type="button"
                      className="absolute left-[-0.31em] top-[0.04em] z-10 flex h-[0.44em] w-[0.44em] cursor-pointer items-center justify-center rounded-sm text-zinc-100 transition hover:text-yellow-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                      onClick={() =>
                        setLightboxImage({
                          src: "/gpu-gardener.webp",
                          alt: "GPU gardener",
                          width: 1600,
                          height: 2057,
                        })
                      }
                      aria-label="Open larger view of the GPU gardener"
                    >
                      <Leaf
                        className="h-full w-full rotate-[160deg]"
                        strokeWidth={2.2}
                        aria-hidden="true"
                      />
                    </button>
                  </span>
                  ree community AI services
                </h1>

                <p className="mt-4 max-w-[38rem] text-base leading-7 text-zinc-400">
                  Self-hosted inference, notebooks, and utilities for the
                  community.
                </p>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3 lg:mt-auto lg:pt-8">
                <div className="inline-flex items-center gap-1.5">
                  <a
                    className="inline-flex items-center gap-2 rounded-xl bg-yellow-400 px-4 py-2.5 text-sm font-semibold leading-5 text-zinc-950 transition hover:bg-yellow-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                    href="https://discord.com/servers/dong-fang-project-ai-930499730843250783"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>Join TouhouAI</span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </a>
                  <InfoTip
                    label="Access instructions"
                    content="Ask a user with the fartcore role in TouhouAI for access."
                  />
                </div>

                {swarmOffline ? (
                  <Tooltip
                    content="SwarmUI is offline during the server move (rough ETA: February)."
                    className="inline-flex"
                  >
                    {(triggerProps) => (
                      <button
                        type="button"
                        aria-disabled="true"
                        aria-describedby={triggerProps["aria-describedby"]}
                        onClick={(event) => event.preventDefault()}
                        onMouseEnter={triggerProps.onMouseEnter}
                        onMouseLeave={triggerProps.onMouseLeave}
                        onFocus={triggerProps.onFocus}
                        onBlur={triggerProps.onBlur}
                        className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm font-medium leading-5 text-zinc-400 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                      >
                        <span>SwarmUI</span>
                        <span className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.05] px-2 py-[3px] text-[11px] font-medium leading-none text-zinc-400">
                          Offline
                        </span>
                      </button>
                    )}
                  </Tooltip>
                ) : (
                  <a
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-sm font-semibold leading-5 text-zinc-100 transition hover:bg-white/[0.11] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                    href={swarmService?.href ?? "https://swarmui.gpu.garden/"}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>Open SwarmUI</span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>

            <aside
              className="border-t border-white/[0.08] pt-6 lg:border-t-0 lg:pt-0"
              aria-labelledby="hardware-title"
            >
              <h2
                id="hardware-title"
                className="text-base font-semibold text-zinc-100"
              >
                Datacenter hardware
              </h2>

              <button
                type="button"
                className="group relative mt-4 block aspect-[16/9] w-full cursor-zoom-in overflow-hidden rounded-xl border border-white/[0.08] bg-zinc-900 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                onClick={() =>
                  setLightboxImage({
                    src: "/fartcore_datacenter_1.webp",
                    alt: "Fartcore datacenter",
                    width: 1600,
                    height: 2133,
                  })
                }
                aria-label="Open larger view of the fartcore datacenter"
              >
                {!heroThumbLoaded ? (
                  <Skeleton className="absolute inset-0 rounded-none" />
                ) : null}
                <Image
                  className={`object-cover object-center transition duration-200 group-hover:scale-[1.015] motion-reduce:transform-none ${
                    heroThumbLoaded ? "opacity-100" : "opacity-0"
                  }`}
                  src="/fartcore_datacenter_1.webp"
                  alt="Fartcore datacenter"
                  fill
                  priority
                  sizes="(min-width: 1024px) 400px, 92vw"
                  onLoad={() => setHeroThumbLoaded(true)}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-zinc-950/75 text-zinc-200 opacity-85 transition group-hover:border-white/30 group-hover:text-white group-focus-visible:opacity-100"
                >
                  <Maximize2 size={13} />
                </span>
              </button>

              <ul className="mt-4 divide-y divide-white/[0.08]">
                {hardwareRows.map((row) => (
                  <li
                    key={row.name}
                    className="flex items-center justify-between gap-4 py-2.5 text-sm max-sm:flex-col max-sm:items-start max-sm:gap-0.5"
                  >
                    <span className="font-medium text-zinc-100">
                      <span className="tabular-nums text-zinc-300">
                        {row.count}
                      </span>{" "}
                      {row.name}
                    </span>
                    <span className="whitespace-nowrap text-zinc-400 max-sm:whitespace-normal">
                      {row.workload}
                    </span>
                  </li>
                ))}

                <li className="flex items-center justify-between gap-4 py-2.5 text-sm max-sm:flex-col max-sm:items-start max-sm:gap-0.5">
                  <span className="inline-flex items-center gap-1.5 font-medium text-zinc-100">
                    <span>CPUs &amp; DGX Sparks</span>
                    <InfoTip
                      label="CPU and DGX Spark workloads"
                      content="CPUs run Outline, Copyparty, and other lighter workloads alongside limited-use DGX Sparks."
                    />
                  </span>
                  <span className="whitespace-nowrap text-zinc-400 max-sm:whitespace-normal">
                    Web services · Limited use
                  </span>
                </li>
              </ul>
            </aside>
          </section>

          <section
            className="border-b border-white/[0.08] p-5 sm:p-8"
            aria-labelledby="services-title"
          >
            <div className="flex items-center justify-between gap-3">
              <h2
                id="services-title"
                className="text-base font-semibold text-zinc-100"
              >
                Directory
              </h2>
              <div className="flex h-4 w-4 shrink-0 items-center justify-center">
                {checkingServices ? (
                  <Spinner
                    size="sm"
                    label="Checking service status"
                    className="text-zinc-500"
                  />
                ) : null}
              </div>
            </div>

            {mainServiceGroups.length === 0 ? (
              <p className="mt-4 text-sm text-zinc-400">No services listed.</p>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-3">
                {mainServiceGroups.map((group) => (
                  <div key={group.title}>
                    <h3 className="border-b border-white/[0.08] pb-2 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">
                      {categoryLabels[group.title] ?? group.title}
                    </h3>
                    <ul className="divide-y divide-white/[0.08]">
                      {group.services.map((service) => {
                        const offline = isServiceOffline(service);
                        const iconSrc = getServiceIcon(service.name, offline);

                        return (
                          <li
                            key={`${group.title}-${service.name}`}
                            className="py-1"
                          >
                            {offline ? (
                              <Tooltip
                                content={
                                  service.description
                                    ? `${service.description} (Offline during server move)`
                                    : "Offline during server move"
                                }
                                className="block w-full"
                              >
                                {(triggerProps) => (
                                  <div
                                    tabIndex={0}
                                    aria-disabled="true"
                                    aria-describedby={
                                      triggerProps["aria-describedby"]
                                    }
                                    onMouseEnter={triggerProps.onMouseEnter}
                                    onMouseLeave={triggerProps.onMouseLeave}
                                    onFocus={triggerProps.onFocus}
                                    onBlur={triggerProps.onBlur}
                                    className="flex w-full cursor-not-allowed items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-sm font-medium leading-5 text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                                  >
                                    <span className="inline-flex min-w-0 items-center gap-2.5">
                                      {iconSrc ? (
                                        <Image
                                          className="h-4 w-4 shrink-0 rounded-[4px] object-contain opacity-45 grayscale"
                                          src={iconSrc}
                                          alt=""
                                          width={16}
                                          height={16}
                                          unoptimized
                                          aria-hidden="true"
                                        />
                                      ) : null}
                                      <span className="truncate">
                                        {service.name}
                                      </span>
                                    </span>
                                    <span className="inline-flex shrink-0 items-center rounded-full border border-white/10 bg-white/[0.04] px-2 py-[3px] text-[11px] font-medium leading-none text-zinc-400">
                                      Offline
                                    </span>
                                  </div>
                                )}
                              </Tooltip>
                            ) : (
                              <Tooltip
                                content={service.description}
                                className="block w-full"
                              >
                                {(triggerProps) => (
                                  <a
                                    className="group flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-sm font-medium leading-5 text-zinc-200 transition hover:bg-white/[0.06] hover:text-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                                    href={service.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-describedby={
                                      triggerProps["aria-describedby"]
                                    }
                                    onMouseEnter={() => {
                                      setHoveredService(service.name);
                                      triggerProps.onMouseEnter();
                                    }}
                                    onMouseLeave={() => {
                                      setHoveredService(null);
                                      triggerProps.onMouseLeave();
                                    }}
                                    onFocus={triggerProps.onFocus}
                                    onBlur={triggerProps.onBlur}
                                  >
                                    <span className="inline-flex min-w-0 items-center gap-2.5">
                                      {iconSrc ? (
                                        <Image
                                          className="h-4 w-4 shrink-0 rounded-[4px] object-contain"
                                          src={iconSrc}
                                          alt=""
                                          width={16}
                                          height={16}
                                          unoptimized
                                          aria-hidden="true"
                                        />
                                      ) : null}
                                      <span className="truncate">
                                        {service.name}
                                      </span>
                                    </span>
                                    <ArrowUpRight
                                      size={14}
                                      aria-hidden="true"
                                      className="shrink-0 text-zinc-500 transition group-hover:text-zinc-200"
                                    />
                                  </a>
                                )}
                              </Tooltip>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="p-5 sm:p-8" aria-labelledby="rules-title">
            <h2
              id="rules-title"
              className="text-base font-semibold text-zinc-100"
            >
              Usage rules
            </h2>

            <div className="mt-4 grid grid-cols-1 divide-y divide-white/[0.08] md:grid-cols-3 md:gap-6 md:divide-y-0">
              {rules.map((rule) => (
                <div
                  key={rule.title}
                  className="py-4 first:pt-0 last:pb-0 md:py-0"
                >
                  <h3 className="text-sm font-semibold text-zinc-100">
                    {rule.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-6 text-zinc-400">
                    {rule.text}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <footer className="mt-6 flex flex-col gap-4 px-1 text-sm text-zinc-400 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3 max-sm:justify-between">
            <div className="inline-flex items-center gap-2.5 font-semibold text-zinc-100">
              <Image
                className="block shrink-0 rounded-md"
                src="/favicon.png"
                alt="gpu.garden"
                width={24}
                height={24}
              />
              <span>gpu.garden</span>
            </div>
            <div className="flex items-center gap-2">
              {footerServices.map((service) => {
                const Icon =
                  footerIcons[service.name as keyof typeof footerIcons] ??
                  ArrowUpRight;

                return (
                  <Tooltip
                    key={`footer-${service.name}`}
                    content={service.description ?? service.name}
                    className="inline-flex"
                  >
                    {(triggerProps) => (
                      <a
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-zinc-200 transition hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                        href={service.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={service.name}
                        aria-describedby={triggerProps["aria-describedby"]}
                        onMouseEnter={triggerProps.onMouseEnter}
                        onMouseLeave={triggerProps.onMouseLeave}
                        onFocus={triggerProps.onFocus}
                        onBlur={triggerProps.onBlur}
                      >
                        <Icon size={16} aria-hidden="true" />
                      </a>
                    )}
                  </Tooltip>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 lg:justify-end">
            <span>
              gpu.garden is a{" "}
              <a
                className="text-yellow-400 transition hover:text-yellow-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                href="https://fartcore.ai/"
                target="_blank"
                rel="noopener noreferrer"
              >
                fartcore
              </a>{" "}
              service
            </span>
            <span className="tabular-nums text-zinc-500">© 2024-2026</span>
          </div>
        </footer>
      </main>

      <LightboxModal
        image={lightboxImage}
        onClose={() => setLightboxImage(null)}
      />
    </>
  );
}
