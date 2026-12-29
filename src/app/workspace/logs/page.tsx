"use client";

import { useDemo } from "@/components/DemoProvider";
import { fmtWib } from "@/lib/format";

export default function ActivityLogsPage() {
  const { snapshot } = useDemo();

  if (!snapshot) {
    return <div className="p-6 text-sm text-muted-foreground">Memuat audit log...</div>;
  }

  return (
    <div className="p-6 max-w-5xl space-y-6">
      <div className="border-b border-border pb-4">
        <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
          08 / AUDIT LOG
        </p>
        <h1 className="font-display text-2xl font-bold tracking-tight mt-0.5">
          Activity &amp; Audit Log
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Jejak seluruh aksi user, perubahan ProposedChange, approval, publish, serta eksekusi agent tanpa membocorkan secret.
        </p>
      </div>

      <section className="border border-border bg-surface divide-y divide-border">
        {snapshot.auditLogs.map((log) => (
          <div key={log.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="space-y-0.5">
              <p className="font-mono font-bold text-foreground">{log.action}</p>
              <p className="text-muted-foreground">
                Oleh {log.actorName} ({log.actorRole}) pada {log.entityType}:{log.entityId}
              </p>
            </div>
            <span className="font-mono text-muted-foreground tabular-nums">{fmtWib(log.createdAt)}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
