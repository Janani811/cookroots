import { router } from "expo-router";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Alert } from "react-native";
import { ReportSheet, type ReportTarget } from "@/components/moderation/ReportSheet";
import { api, type ReportReason } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/lib/toast-context";

type ModerationContextValue = {
  /** Whether the signed-in user blocked this user (their content is hidden). */
  isBlocked: (userId: string | null | undefined) => boolean;
  /** Opens the report sheet (sends guests to sign in first). */
  report: (target: ReportTarget) => void;
  /** Asks for confirmation, then blocks. Resolves true if blocked. */
  confirmBlock: (user: { id: string; name?: string | null }) => Promise<boolean>;
  unblock: (userId: string) => Promise<void>;
};

const ModerationContext = createContext<ModerationContextValue | null>(null);

/**
 * Report and block, available on every screen (Google Play's user-generated
 * content policy). Blocked user ids are kept here so screens can hide their
 * content immediately; the API also filters it out of every list.
 */
export function ModerationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const toast = useToast();
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  useEffect(() => {
    if (!user?.id) {
      setBlocked(new Set());
      return;
    }
    let cancelled = false;
    api
      .getBlockedUsers()
      .then((rows) => {
        if (!cancelled) setBlocked(new Set(rows.map((r) => r.id)));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const isBlocked = useCallback((id: string | null | undefined) => !!id && blocked.has(id), [blocked]);

  const report = useCallback(
    (target: ReportTarget) => {
      if (!user) {
        router.push("/(auth)/login");
        return;
      }
      setReportTarget(target);
    },
    [user]
  );

  const submitReport = useCallback(
    async (reason: ReportReason, details: string) => {
      if (!reportTarget) return;
      try {
        await api.reportContent({
          targetType: reportTarget.type,
          targetId: reportTarget.id,
          reason,
          ...(details ? { details } : {}),
        });
        setReportTarget(null);
        toast.success("Thanks. We'll review it.");
      } catch (err) {
        toast.fromError(err, "Couldn't send the report");
      }
    },
    [reportTarget, toast]
  );

  const confirmBlock = useCallback(
    (target: { id: string; name?: string | null }) =>
      new Promise<boolean>((resolve) => {
        if (!user) {
          router.push("/(auth)/login");
          resolve(false);
          return;
        }
        const name = target.name?.trim() || "this cook";
        Alert.alert(
          `Block ${name}?`,
          "You won't see their recipes, comments or posts, they can't comment on your recipes, and you won't get notifications from them. They aren't told.",
          [
            { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
            {
              text: "Block",
              style: "destructive",
              onPress: async () => {
                try {
                  await api.blockUser(target.id);
                  setBlocked((prev) => new Set(prev).add(target.id));
                  toast.success(`${name} is blocked`);
                  resolve(true);
                } catch (err) {
                  toast.fromError(err, "Couldn't block");
                  resolve(false);
                }
              },
            },
          ],
          { cancelable: true, onDismiss: () => resolve(false) }
        );
      }),
    [user, toast]
  );

  const unblock = useCallback(
    async (id: string) => {
      try {
        await api.unblockUser(id);
        setBlocked((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        toast.success("Unblocked");
      } catch (err) {
        toast.fromError(err, "Couldn't unblock");
      }
    },
    [toast]
  );

  const value = useMemo(() => ({ isBlocked, report, confirmBlock, unblock }), [isBlocked, report, confirmBlock, unblock]);

  return (
    <ModerationContext.Provider value={value}>
      {children}
      <ReportSheet target={reportTarget} onClose={() => setReportTarget(null)} onSubmit={submitReport} />
    </ModerationContext.Provider>
  );
}

export function useModeration() {
  const ctx = useContext(ModerationContext);
  if (!ctx) throw new Error("useModeration must be used within ModerationProvider");
  return ctx;
}
