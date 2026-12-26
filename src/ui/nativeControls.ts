import { ButtonComponent, ToggleComponent } from "obsidian";

interface Action {
  click: (event: MouseEvent) => void;
  icon?: string;
  label?: string;
  disabled?: boolean;
}

// Svelte keeps ownership of the content and the SDK owns focus and activation.
export function actionButton(host: HTMLElement, initial: Action) {
  const content = host.firstElementChild;
  let current = initial;
  const button = new ButtonComponent(host).setClass("work-inline-button")
    .onClick(event => current.click(event));
  if (content) button.buttonEl.appendChild(content);
  function update(next: Action) {
    current = next;
    if (next.icon) button.setIcon(next.icon);
    if (next.label) button.buttonEl.setAttribute("aria-label", next.label);
    button.setDisabled(!!next.disabled);
  }
  update(initial);
  return { update, destroy: () => button.buttonEl.remove() };
}

interface TaskAction {
  label: string;
  pending: boolean;
  complete: () => void;
}

export function taskToggle(host: HTMLElement, initial: TaskAction) {
  let current = initial;
  const toggle = new ToggleComponent(host).onChange(checked => {
    if (checked && !current.pending) current.complete();
  });
  function update(next: TaskAction) {
    current = next;
    toggle.toggleEl.setAttribute("aria-label", next.label);
    toggle.setDisabled(!!next.pending).setValue(!!next.pending);
  }
  update(initial);
  return { update, destroy: () => toggle.toggleEl.remove() };
}
