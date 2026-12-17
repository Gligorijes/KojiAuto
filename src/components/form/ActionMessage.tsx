import type { ActionState } from "@/lib/action-state";

/** Success/error banner for forms using useActionState. */
export function ActionMessage({ state, className = "" }: { state: ActionState; className?: string }) {
  if (state.status === "idle" || !state.message) return null;
  const success = state.status === "success";

  return (
    <div
      role={success ? "status" : "alert"}
      className={`rounded-2xl border px-4 py-3 text-sm leading-6 ${
        success
          ? "border-[#b7d6c6] bg-mint/70 text-forest"
          : "border-[#efc1ad] bg-[#fdf1eb] text-[#8a2f13]"
      } ${className}`}
    >
      <p className="font-semibold">{state.message}</p>
      {state.errors && state.errors.length > 0 ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5">
          {state.errors.map((error, index) => (
            <li key={`${index}-${error}`}>{error}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
