import { CircleCheck, CircleX } from "@/components/icons";

export function Flash({ ok, err }: { ok?: string; err?: string }) {
  if (!ok && !err) return null;
  return (
    <div className={`flash ${err ? "flash-err" : "flash-ok"}`} role={err ? "alert" : "status"}>
      {err ? <CircleX size={19} /> : <CircleCheck size={19} />}
      <span>{err || ok}</span>
    </div>
  );
}
