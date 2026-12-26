import { useState } from "react";

import { ListLink } from "@/components/list-link";

/**
 * A link that needs a second tap, for actions that can't be undone. It asks in
 * place because the system's alert dialog doesn't exist on the web.
 */
export function ConfirmLink({
  label,
  question,
  done,
  onConfirm,
}: {
  label: string;
  question: string;
  done: string;
  onConfirm: () => void;
}) {
  const [step, setStep] = useState<"idle" | "asking" | "done">("idle");
  return (
    <ListLink
      label={step === "asking" ? question : step === "done" ? done : label}
      onPress={() => {
        if (step === "asking") onConfirm();
        setStep(step === "asking" ? "done" : "asking");
      }}
    />
  );
}
