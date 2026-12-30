type SpinnerSize = "sm" | "md" | "lg";

export type SpinnerProps = {
  size?: SpinnerSize;
  label?: string;
  className?: string;
};

const sizeClasses: Record<SpinnerSize, string> = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-7 w-7",
};

export default function Spinner({
  size = "md",
  label,
  className = "",
}: SpinnerProps) {
  const hasLabel = Boolean(label && label.trim().length > 0);
  const svgClasses = [
    sizeClasses[size],
    "animate-spin motion-reduce:animate-none",
    hasLabel ? "" : className,
  ]
    .filter(Boolean)
    .join(" ");

  const svg = (
    <svg
      className={svgClasses}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        className="opacity-20"
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      <path
        className="opacity-90"
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );

  if (hasLabel) {
    return (
      <span
        role="status"
        className={`inline-flex items-center justify-center ${className}`.trim()}
      >
        {svg}
        <span className="sr-only">{label}</span>
      </span>
    );
  }

  return svg;
}
