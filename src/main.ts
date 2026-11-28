import "./style.css";

const root = document.querySelector<HTMLElement>("#app");

if (!root) {
  throw new Error("Missing #app root element");
}

const canvas = document.createElement("canvas");
canvas.id = "game-canvas";
canvas.setAttribute("role", "img");
canvas.setAttribute("aria-label", "F-Type game field");
root.append(canvas);
