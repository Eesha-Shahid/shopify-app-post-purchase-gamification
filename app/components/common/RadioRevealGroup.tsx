import { ReactNode, useMemo } from "react";
import { Typography } from "..";
import { NESTED_LABEL_STYLE } from "../gamification-campaign/couponFormStyles";

interface RadioRevealGroupProps<V extends string> {
  label: string;
  name: string;
  value: V;
  options: { value: V; label: string }[];
  onChange: (value: V) => void;
  reveal?: Partial<Record<V, ReactNode>>;
  nested?: boolean;
}

function RadioRevealGroup<V extends string>({
  label,
  name,
  value,
  options,
  onChange,
  reveal,
  nested = false,
}: RadioRevealGroupProps<V>) {
  // Stable reference: only changes when this field's own value changes,
  // not whenever any unrelated field in the shared config object updates.
  // Without this, every RadioRevealGroup on the page gets a fresh array
  // on every keystroke anywhere in the form, and s-choice-list treats
  // that as its value having changed — a brief re-render/flash on every
  // choice-list at once, not just the one actually being edited.
  const values = useMemo(() => [value], [value]);

  return (
    <s-stack rowGap="small-100">
      <Typography
        type="heading"
        size="sm"
        text={label}
        style={nested ? NESTED_LABEL_STYLE : undefined}
      />
      <s-choice-list
        labelAccessibilityVisibility="exclusive"
        label={label}
        name={name}
        values={values}
        onChange={(e: { currentTarget: { values: string[] } }) =>
          onChange(e.currentTarget.values[0] as V)
        }
      >
        {options.map((opt) => (
          <s-choice key={opt.value} value={opt.value}>
            {opt.label}
          </s-choice>
        ))}
      </s-choice-list>
      {reveal?.[value]}
    </s-stack>
  );
}

export default RadioRevealGroup;