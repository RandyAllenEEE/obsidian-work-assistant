import { Modal, Setting, SettingGroup, type App } from "obsidian";
import { t } from "../i18n";
import { changeBoundary, validRanges, type ColorRange } from "../colorRanges";

export class RangeModal extends Modal {
  constructor(app: App, private ranges: ColorRange[], private selected: number,
    private save: (draft: ColorRange[]) => Promise<void>) {
    super(app);
  }

  onOpen(): void {
    this.setTitle(t("settings-color-range"));
    const draft = this.ranges.map(range => ({ ...range }));
    const labels: HTMLElement[] = [];
    const rows: Setting[] = [];
    const describe = () => draft.forEach(({ min, max }, i) => {
      const last = max === Infinity ? t("word-count-range-infinity") : String(max);
      labels[i].setText(Number.isNaN(min) || Number.isNaN(max) ? "—" : min + " – " + last);
    });

    const group = new SettingGroup(this.contentEl);
    let focus: HTMLInputElement | undefined;
    draft.forEach((range, i) => {
      const row = new Setting(group.listEl).setName(t("settings-color-range") + " " + (i + 1));
      rows.push(row);
      labels.push(row.descEl);
      if (i < draft.length - 1) {
        row.addText(text => {
          const input = text.inputEl;
          input.type = "number";
          input.min = "0";
          input.step = "1";
          input.setAttribute("aria-label", t("placeholder-max-value") + " " + (i + 1));
          if (i === this.selected) focus = input;
          text.setValue(String(range.max)).onChange(() => {
            changeBoundary(draft, i, input.valueAsNumber);
            describe();
          });
        });
      }
      row.addSlider(slider => {
        slider.sliderEl.setAttribute("aria-label", t("placeholder-opacity") + " " + (i + 1));
        if (i === this.selected && !focus) focus = slider.sliderEl;
        slider.setLimits(0, 1, 0.01).setValue(range.opacity).setDynamicTooltip()
          .onChange(value => { range.opacity = value; });
      });
    });
    describe();
    const error = this.contentEl.createDiv({ cls: "mod-warning", attr: { role: "alert" } });
    let busy = false;
    const actions = new Setting(this.contentEl);
    rows.push(actions);
    actions.addButton(button => button.setButtonText(t("modal-cancel")).onClick(() => { if (!busy) this.close(); }))
      .addButton(button => button.setButtonText(t("range-save")).setCta().onClick(async () => {
        if (busy) return;
        if (!validRanges(draft)) {
          error.setText(t("range-invalid"));
          return;
        }
        busy = true;
        rows.forEach(row => row.setDisabled(true));
        try {
          await this.save(draft.map(range => ({ ...range })));
          this.close();
        } catch {
          error.setText(t("range-failure"));
        } finally {
          busy = false;
          rows.forEach(row => row.setDisabled(false));
        }
      }));
    focus?.focus();
  }

  onClose(): void { this.contentEl.empty(); }
}
