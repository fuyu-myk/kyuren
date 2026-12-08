/// A slider with its name and value, and what to do as it is dragged.
export type Knob = { label: string; min: number; max: number; step: number; value: number; set: (value: number) => void };

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag);
  made.className = className;
  parent.append(made);
  return made;
}

export function section(panel: HTMLElement, title: string, note?: string): HTMLElement {
  const box = element("section", "section", panel);
  element("h2", "title", box).textContent = title;
  if (note) element("p", "note", box).textContent = note;
  return box;
}

const shown = (value: number, step: number) => value.toFixed(Math.max(0, -Math.floor(Math.log10(step))));

/// The slider, and a way to move it without calling back, so a reset shows on it.
export function slider(parent: HTMLElement, knob: Knob): (value: number) => void {
  const line = element("label", "knob", parent);
  element("span", "name", line).textContent = knob.label;
  const input = element("input", "range", line);
  Object.assign(input, { type: "range", min: String(knob.min), max: String(knob.max), step: String(knob.step), value: String(knob.value) });
  const value = element("span", "value", line);
  value.textContent = shown(knob.value, knob.step);
  input.addEventListener("input", () => {
    value.textContent = shown(Number(input.value), knob.step);
    knob.set(Number(input.value));
  });
  return (next) => {
    input.value = String(next);
    value.textContent = shown(next, knob.step);
  };
}

export function toggle(parent: HTMLElement, label: string, on: boolean, set: (on: boolean) => void): (on: boolean) => void {
  const line = element("label", "toggle", parent);
  const input = element("input", "check", line);
  input.type = "checkbox";
  input.checked = on;
  element("span", "name", line).textContent = label;
  input.addEventListener("change", () => set(input.checked));
  return (next) => {
    input.checked = next;
  };
}

export function buttons(parent: HTMLElement, items: Array<[string, () => void]>): HTMLButtonElement[] {
  const line = element("div", "buttons", parent);
  return items.map(([label, pressed]) => {
    const button = element("button", "button", line);
    button.textContent = label;
    button.addEventListener("click", pressed);
    return button;
  });
}

export function choice<T extends string>(parent: HTMLElement, label: string, options: readonly T[], value: T, set: (value: T) => void): void {
  const line = element("label", "knob", parent);
  element("span", "name", line).textContent = label;
  const select = element("select", "select", line);
  for (const option of options) select.append(new Option(option, option, false, option === value));
  select.addEventListener("change", () => set(select.value as T));
}
