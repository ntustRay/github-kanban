import { Check, Plus } from "lucide-react";
import { maxTags, normalizeTags, unmaintainedTag } from "@/lib/model";

export function MaintenanceTagButton({
  tags,
  disabled,
  label,
  onChange,
}: {
  tags: string[];
  disabled: boolean;
  label?: string;
  onChange: (tags: string[]) => void;
}) {
  const current = normalizeTags(tags);
  const marked = current.includes(unmaintainedTag);
  const atLimit = !marked && current.length >= maxTags;
  const Icon = marked ? Check : Plus;
  return (
    <button
      type="button"
      className="mc-button maintenance-tag"
      aria-label={label}
      aria-pressed={marked}
      disabled={disabled || atLimit}
      title={atLimit ? `最多 ${maxTags} 個標籤，請先移除一個` : undefined}
      onClick={() =>
        onChange(
          marked
            ? current.filter((tag) => tag !== unmaintainedTag)
            : [...current, unmaintainedTag],
        )
      }
    >
      <Icon size={14} aria-hidden="true" />
      {unmaintainedTag}
    </button>
  );
}
