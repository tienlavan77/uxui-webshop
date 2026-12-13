/** Password input with an accessible reveal button, reusable across authentication forms. */
import { createButton, createElement, createInput } from "@lib";
import { createIcon } from "./icon.js";

export function createPasswordInput(options = {}) {
  const input = createInput({ ...options, type: "password", className: `pr-12 ${options.className ?? ""}` });
  const toggle = createButton({
    children: [createIcon("eye")], variant: "ghost", size: "icon",
    ariaLabel: "Hiện mật khẩu", className: "absolute right-1 top-1 h-9 w-9 text-muted-foreground",
    onClick: () => {
      const visible = input.type === "password";
      input.type = visible ? "text" : "password";
      toggle.setAttribute("aria-label", visible ? "Ẩn mật khẩu" : "Hiện mật khẩu");
      toggle.setAttribute("aria-pressed", String(visible));
      toggle.replaceChildren(createIcon(visible ? "eyeOff" : "eye"));
    },
  });
  toggle.setAttribute("aria-pressed", "false");
  if (options.id) toggle.setAttribute("aria-controls", options.id);
  return {
    input,
    element: createElement("div", { className: "relative", children: [input, toggle] }),
    destroy: () => { input.destroy(); toggle.destroy(); },
  };
}
