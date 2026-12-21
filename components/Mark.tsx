/** The logo: two halves of a conversation. They trade places while a reply is on its way. */
export function Mark({ size = 24, talking = false }: { size?: number; talking?: boolean }) {
  return (
    <svg className={talking ? "mark talking" : "mark"} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path className="mark-you" d="M11 2v14a7 7 0 0 1 0-14z" />
      <path className="mark-ai" d="M13 8a7 7 0 0 1 0 14z" />
    </svg>
  );
}
