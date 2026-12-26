import { ConfirmationModal, type App } from "obsidian";
import { t } from "../i18n";

interface IConfirmationDialogParams {
  cta: string;
  onAccept: (event: MouseEvent) => Promise<void>;
  text: string;
  title: string;
}

export function confirmationDialog(app: App, { cta, onAccept, text, title }: IConfirmationDialogParams) {
  return new ConfirmationModal(app).setTitle(title).setContent(text)
    .addButton(button => button.setButtonText(t("modal-cancel")).setCancel().setInitialFocus())
    .addButton(button => button.setButtonText(cta).setCta().onClick(onAccept));
}

export function createConfirmationDialog(params: IConfirmationDialogParams): void {
  confirmationDialog(window.app, params).open();
}
