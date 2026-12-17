import { type TouchEvent, useRef } from "react";
import { maxTags, normalizeTags, unmaintainedTag } from "@/lib/model";

function touchesCheckbox(event: TouchEvent<HTMLInputElement>) {
  const touch = event.changedTouches[0];
  const box = event.currentTarget;
  return (
    touch !== undefined &&
    box.ownerDocument.elementFromPoint(touch.clientX, touch.clientY) === box
  );
}

export function MaintenanceTagCheckbox({
  tag = unmaintainedTag,
  tags,
  disabled,
  label,
  onChange,
}: {
  tag?: string;
  tags: string[];
  disabled: boolean;
  label?: string;
  onChange: (tags: string[]) => void;
}) {
  const touchStartedInside = useRef(false);
  const current = normalizeTags(tags);
  const marked = current.includes(tag);
  const atLimit = !marked && current.length >= maxTags;
  return (
    <span
      className="maintenance-tag"
      title={atLimit ? `最多 ${maxTags} 個標籤，請先移除一個` : undefined}
    >
      <span aria-hidden="true">{tag}</span>
      <input
        className="mc-checkbox"
        type="checkbox"
        aria-label={label ?? tag}
        checked={marked}
        disabled={disabled || atLimit}
        onTouchStart={(event) => {
          touchStartedInside.current = touchesCheckbox(event);
        }}
        onTouchEnd={(event) => {
          // Mobile browsers may retarget a tap in the gap to this input.
          if (!touchStartedInside.current || !touchesCheckbox(event)) {
            event.preventDefault();
          }
        }}
        onChange={(event) =>
          onChange(
            event.currentTarget.checked
              ? [...current, tag]
              : current.filter((item) => item !== tag),
          )
        }
      />
    </span>
  );
}
