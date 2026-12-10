import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Sheet } from "@/components/ui/Modal";
import { Text } from "@/components/ui/Text";
import type { ReportReason, ReportTargetType } from "@/lib/api";
import { cn } from "@/lib/cn";

export type ReportTarget = { type: ReportTargetType; id: string };

const TARGET_NOUN: Record<ReportTargetType, string> = {
  recipe: "recipe",
  comment: "comment",
  tried_post: "post",
  user: "profile",
};

export const REPORT_REASONS: { value: ReportReason; label: string; hint: string }[] = [
  { value: "spam", label: "Spam or advertising", hint: "Promotions, scams, repeated posts" },
  { value: "harassment", label: "Harassment or bullying", hint: "Targets or insults someone" },
  { value: "hate", label: "Hate speech", hint: "Attacks people for who they are" },
  { value: "sexual", label: "Sexual content", hint: "Nudity or sexual material" },
  { value: "violence", label: "Violence or dangerous acts", hint: "Threats, harm, unsafe food advice" },
  { value: "misinformation", label: "False or misleading", hint: "Health claims, impersonation" },
  { value: "other", label: "Something else", hint: "Tell us below" },
];

/** Pick a reason, add an optional note, send. */
export function ReportSheet({
  target,
  onClose,
  onSubmit,
}: {
  target: ReportTarget | null;
  onClose: () => void;
  onSubmit: (reason: ReportReason, details: string) => Promise<void>;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (target) {
      setReason(null);
      setDetails("");
    }
  }, [target]);

  const noun = target ? TARGET_NOUN[target.type] : "content";

  async function send() {
    if (!reason) return;
    setSending(true);
    try {
      await onSubmit(reason, details.trim());
    } finally {
      setSending(false);
    }
  }

  return (
    <Sheet
      visible={!!target}
      onClose={onClose}
      title={`Report this ${noun}`}
      subtitle="Reports are private. The CookRoots team reviews every one."
      footer={
        <Button fullWidth onPress={send} disabled={!reason || (reason === "other" && !details.trim())} loading={sending}>
          Send report
        </Button>
      }
    >
      <View accessibilityRole="radiogroup" className="gap-2">
        {REPORT_REASONS.map((r) => {
          const active = r.value === reason;
          return (
            <Pressable
              key={r.value}
              onPress={() => setReason(r.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={`${r.label}. ${r.hint}`}
              className={cn(
                "flex-row items-center gap-3 rounded-2xl border px-4 py-3",
                active ? "border-primary bg-primary-soft" : "border-line bg-surface"
              )}
            >
              <View className="flex-1">
                <Text variant="label">{r.label}</Text>
                <Text variant="caption" tone="muted" className="mt-0.5">
                  {r.hint}
                </Text>
              </View>
              <Icon name={active ? "radio-button-on" : "radio-button-off"} size={20} color={active ? "primary" : "muted"} />
            </Pressable>
          );
        })}
      </View>
      <Input
        className="mt-4"
        value={details}
        onChangeText={setDetails}
        placeholder={reason === "other" ? "What's wrong? (required)" : "Anything else we should know? (optional)"}
        multiline
        maxLength={1000}
      />
    </Sheet>
  );
}
