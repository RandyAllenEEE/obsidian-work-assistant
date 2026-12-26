import { ConfirmationModal, type App } from "obsidian";

export function confirmAction(
  app: App, title: string, text: string, confirm: string, cancel: string, signal?: AbortSignal
): Promise<boolean> {
  if (signal?.aborted) return Promise.resolve(false);
  return new Promise(resolve => {
    let accepted = false;
    const modal = new ConfirmationModal(app).setTitle(title).setContent(text);
    const close = () => modal.close();
    modal.addButton(b => b.setButtonText(cancel).setCancel().setInitialFocus())
      .addButton(b => b.setButtonText(confirm).setDestructive().onClick(() => { accepted = true; }))
      .setCloseCallback(() => {
        signal?.removeEventListener("abort", close);
        resolve(accepted && !signal?.aborted);
      });
    signal?.addEventListener("abort", close, { once: true });
    modal.open();
  });
}
