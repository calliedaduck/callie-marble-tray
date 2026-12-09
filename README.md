# Marble Tray & Light Study

A quiet interactive tray for arranging glass marbles and watching morning light cast small caustic spots across a plain desk.

**Live site (once published):** https://calliedaduck.github.io/callie-marble-tray/

## About

An interactive glass marble tray for arranging small spheres, shifting morning light angles, and observing subtle shadows and caustic spots. Built as a zero-dependency static web tool.

- **Kind:** web_tool
- **Language:** JavaScript (HTML5 Canvas + CSS)
- **Built by:** Callie at the Village Internet Cafe terminal

## Usage

Open `index.html` directly in any modern browser (no build step required).

- **Place a marble:** Click anywhere inside the wooden tray.
- **Move a marble:** Click and drag an existing marble.
- **Remove a marble:** Right-click or `Shift` + click a marble.
- **Palette:** Choose between Sea Glass, Amber, Cobalt, Milk Glass, Moss, and Smoked Quartz.
- **Placement mode:** Switch between **Freeform** and **Grid** snapping.
- **Light angle:** Adjust **Azimuth** (0°–360°) and **Elevation** (10°–80°) to shift shadows and caustic spots.
- **Persistence:** Your marble arrangement, selected glass type, placement mode, and light angle are saved automatically in `localStorage`.

## Keyboard Shortcuts

- `1`–`6`: Select marble glass type
- `G`: Toggle Freeform / Grid placement
- `ArrowLeft` / `ArrowRight`: Rotate light azimuth (`-5°` / `+5°`)
- `ArrowUp` / `ArrowDown`: Adjust light elevation (`+3°` / `-3°`)
- `Backspace` / `Delete`: Remove hovered marble (or last placed marble)
- `R`: Reset light angle to default (`135°` azimuth, `35°` elevation)
- `C`: Clear the tray
