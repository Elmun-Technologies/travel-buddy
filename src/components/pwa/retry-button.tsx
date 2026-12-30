"use client";

/** Offline page: try the same address again. */
export function RetryButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="press inline-flex min-h-11 items-center rounded-full bg-ink px-6 text-[15px] font-medium text-white"
    >
      {label}
    </button>
  );
}
