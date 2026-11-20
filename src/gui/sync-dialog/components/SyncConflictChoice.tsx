import { useId } from "react";
import type { JSX } from "react";
import type { ConflictChoice } from "src/entities/conflict-choice";
import { t, type MessageKey } from "src/i18n";
import { syncDialogClasses } from "../classes";

export type { ConflictChoice } from "src/entities/conflict-choice";

export interface SyncConflictChoiceProps {
  readonly onChange: (choice: ConflictChoice) => void;
  readonly value?: ConflictChoice | undefined;
}

interface ConflictOption {
  readonly labelKey: MessageKey;
  readonly tooltipKey: MessageKey | undefined;
  readonly value: ConflictChoice;
}

const options: readonly ConflictOption[] = [
  {
    labelKey: "syncDialog.conflictPush",
    tooltipKey: "syncDialog.conflictPushTooltip",
    value: "push",
  },
  {
    labelKey: "syncDialog.conflictPull",
    tooltipKey: "syncDialog.conflictPullTooltip",
    value: "pull",
  },
  {
    labelKey: "syncDialog.conflictSkip",
    tooltipKey: undefined,
    value: "skip",
  },
];

export function SyncConflictChoice({
  onChange,
  value,
}: SyncConflictChoiceProps): JSX.Element {
  const name = useId();

  return (
    <div
      aria-label={t("syncDialog.conflictChoice")}
      className={syncDialogClasses.choice}
      role="radiogroup"
    >
      {options.map((option) => (
        <label
          className={syncDialogClasses.choiceOption}
          key={option.value}
          title={
            option.tooltipKey === undefined ? undefined : t(option.tooltipKey)
          }
        >
          <input
            checked={value === option.value}
            className={syncDialogClasses.choiceInput}
            name={name}
            onChange={() => onChange(option.value)}
            type="radio"
            value={option.value}
          />
          <span className={syncDialogClasses.choiceLabel}>
            {t(option.labelKey)}
          </span>
        </label>
      ))}
    </div>
  );
}
