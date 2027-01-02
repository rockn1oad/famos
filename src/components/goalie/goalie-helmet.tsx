/** A goalie mask: helmet shell with a cage. Drawn to match lucide's icons. */
export function GoalieHelmet({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M4.5 12a7.5 7.5 0 0 1 15 0v4.5A3.5 3.5 0 0 1 16 20H8a3.5 3.5 0 0 1-3.5-3.5Z" />
      <path d="M4.5 12.5h15" />
      <path d="M9 12.5V20M15 12.5V20M12 12.5V20" />
      <path d="M5 16.5h14" />
    </svg>
  );
}
