import { memo, type FC } from "react";
import { motion } from "framer-motion";
import { History } from "lucide-react";
import { toJsDate } from "../../../lib/utils";
import type { AuditLog } from "../../../types/domain";

interface AdminLogsPanelProps {
  logs: AuditLog[];
}

const AdminLogsPanel: FC<AdminLogsPanelProps> = memo(({ logs }) => {
  return (
    <motion.div
      key="logs"
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      className="space-y-4"
    >
      <div className="rounded-2xl border border-white/10 bg-[#0e121a] p-4 sm:p-6">
        <div className="mb-5 flex items-center gap-3">
          <History className="h-5 w-5 text-blue-400" />
          <h3 className="text-sm font-bold text-white">Protocolos de auditoria</h3>
        </div>
        <div className="space-y-3">
          {logs.map((log) => {
            const created = toJsDate(log.createdAt);
            return (
              <div
                key={log.id}
                className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 transition-colors hover:bg-white/[0.04] sm:flex-row sm:items-start sm:gap-4"
              >
                <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-black/40 font-mono text-xs font-bold text-white/60">
                  #{log.id.slice(0, 4)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-blue-300">
                      {log.action || "AÇÃO"}
                    </span>
                    <span className="text-xs text-white/50">
                      {created ? created.toLocaleString("pt-BR") : "Sem data"}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-white/70">
                    {log.reply || log.details || "Ação sistêmica registrada."}
                  </p>
                </div>
                <div className="shrink-0 sm:text-right">
                  <p className="text-[11px] font-medium text-white/45">Operador</p>
                  <p className="font-mono text-xs font-semibold text-white/70">
                    {log.adminId?.slice(0, 8) || "SYSTEM"}
                  </p>
                </div>
              </div>
            );
          })}
          {logs.length === 0 && (
            <div className="rounded-2xl border border-dashed border-white/10 py-14 text-center text-sm text-white/45">
              Nenhum evento auditado nas últimas 48h.
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
});

export default AdminLogsPanel;
