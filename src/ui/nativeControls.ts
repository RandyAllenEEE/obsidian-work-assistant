import { ButtonComponent, displayTooltip, setTooltip } from "obsidian";

interface Action {
  click: (event: MouseEvent) => void;
  icon?: string;
  label?: string;
  tooltip?: string;
  disabled?: boolean;
  expanded?: boolean;
  controls?: string;
}

// Svelte keeps ownership of the content and the SDK owns focus and activation.
export function actionButton(host: HTMLElement, initial: Action): { update(next: Action): void; destroy(): void } {
  const content = host.firstElementChild;
  let current = initial;
  const button = new ButtonComponent(host).setClass("work-inline-button")
    .onClick(event => current.click(event));
  if (content) button.buttonEl.appendChild(content);
  if (initial.tooltip) {
    button.buttonEl.addEventListener("focus", () => {
      if (current.tooltip && button.buttonEl.matches(":focus-visible")) {
        displayTooltip(button.buttonEl, current.tooltip);
      }
    });
  }
  function update(next: Action) {
    current = next;
    if (next.icon) button.setIcon(next.icon);
    if (next.tooltip) {
      setTooltip(button.buttonEl, next.tooltip);
      button.buttonEl.setAttribute("aria-label", next.tooltip);
    }
    if (next.label) button.buttonEl.setAttribute("aria-label", next.label);
    if (next.expanded !== undefined) button.buttonEl.setAttribute("aria-expanded", String(next.expanded));
    if (next.controls) button.buttonEl.setAttribute("aria-controls", next.controls);
    button.setDisabled(!!next.disabled);
  }
  update(initial);
  return { update, destroy: () => button.buttonEl.remove() };
}
