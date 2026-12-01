# Breadboard Studio

Plan ESP32 breadboard builds with Gemini. Pick your parts, describe what you want, and get a drawn breadboard layout, checked for wiring and power mistakes before it's saved, plus the Arduino code to run it.

## Features

- **Parts library.** 84 built-in parts: ESP32 boards and terminal adapters, sensors, displays, buttons, LEDs, motors, drivers, passives and power modules. Each has its pins and footprint notes, and most have a real photo. You can add your own parts too.
- **Projects.** Each project has a parts list, a drawn breadboard (half, full or two halves, or just a terminal adapter), a wire table, notes and versioned code.
- **Gemini chat.** Describe the build and Gemini lays out the board and writes the sketch. Each code save becomes a new version you can compare with the last.
- **Checked before it's saved.** Every layout is validated for pins, holes, footprints and which way parts face. It's also power-checked for:
  - shorts and reversed parts
  - wrong supply voltages, and 5 V signals reaching 3.3 V pins
  - LEDs without resistors, and motors without a driver or flyback diode
  - current budgets for USB, the ESP32's regulator and the MB102 power module

  Mistakes the project's own parts can fix go back to Gemini to redo. Missing parts are listed in the chat as **Critical** or **Optional**, with a link to add each one.
- **Getting started guide.** A hand-made ESP32 starter build with a wiring map, steps and a test sketch.
- **Your data stays with you.** Projects live in your browser and are copied to a folder on disk: `studio-data/` when you run the dev server, or a folder you pick.

### Supported boards

- ESP32 DevKit V1 (30-pin), on the breadboard or in a 30-pin screw-terminal adapter
- ESP32-S3-DevKitC-1 (44-pin), on the breadboard or in a 44-pin terminal adapter
- Freenove ESP32-S3 Display 2.8″ (FNK0104B)

## Getting started

You need [Node.js](https://nodejs.org) 20.19+ or 22.12+, and a Gemini API key, which you can get free from [Google AI Studio](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/imethandev/esp32-studio.git
cd esp32-studio
npm install
npm run dev
```

Open http://localhost:5173. On the **API Key** page, paste your Gemini key and pick a model. The key stays in your browser and goes straight to Google.

### Optional: a key on the server

To let the dev server answer for people who haven't added a key, copy `.env.example` to `.env.local` and fill in `GOOGLE_GENERATIVE_AI_API_KEY`. `.env.local` is git-ignored and never sent to the browser. The same file can also set the default model (`GEMINI_MODEL`) and where projects are saved (`STUDIO_DATA_DIR`).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app with the chat and project-saving server routes |
| `npm run build` | Typechecks, then builds a static site into `dist/` |
| `npm run preview` | Serves the built site locally |
| `npm run typecheck` | Typechecks only |

### Hosting a build

`npm run build` makes a static site you can host anywhere. The `/api` routes only run under `npm run dev`, so on a static host:

- each person chats with their own Gemini key
- projects stay in the browser, or in a folder the person picks on the **Local Storage** page

## How it's built

[Vite](https://vite.dev), [React](https://react.dev) 19, TypeScript, [Tailwind CSS](https://tailwindcss.com) v4 and [shadcn/ui](https://ui.shadcn.com), with the [AI SDK](https://ai-sdk.dev) talking to Google Gemini.

```
src/
  data/        parts library, photo credits, breadboard geometry,
               layout validation (layout.ts) and the power check (power.ts)
  ai/          the Gemini chat: instructions and tools (design.ts), models, transport
  components/  board drawing, chat, parts, projects, wiring tables
  pages/       dashboard, parts library, project, guide, API key, storage
  lib/         project and parts stores, folder sync
server/        dev-server routes: /api/chat (server-key fallback) and
               /api/studio-data (saves projects to disk)
public/parts/  part photos
```

## Contributing

Issues and pull requests are welcome.

- Run `npm run build` before opening a pull request; it typechecks the whole project.
- **Adding a part:**
  - add it to `src/data/library.ts` with its pins, footprint and notes
  - if it draws power, add its voltage range and current to the table in `src/data/power.ts`
  - for a photo, use only freely licensed images (CC0, public domain, CC BY or CC BY-SA), credited in `src/data/partPhotos.ts`, so they can be listed in `CREDITS.md`
- **Changing the checks:** layout and power rules decide what Gemini is allowed to save. Keep them strict: a layout should be safe to build exactly as drawn.

## A word on safety

The checks catch common mistakes, but they can't guarantee a circuit is safe. Before you power on, check the wiring against your parts' datasheets, especially polarity and supply voltage. If anything gets hot, unplug it.

## License

The code is under the **MIT license with the Commons Clause**: you can use, copy, change and share it, but you can't sell it. That includes charging for hosting or services whose value comes mainly from this software. See [LICENSE](LICENSE). Because of that condition, this is source-available software rather than open source in the [OSI](https://opensource.org/osd) sense.

The part photos in `public/parts/` aren't covered by that license. They come from Wikimedia Commons, each by its credited author under its own license (CC0, public domain, CC BY or CC BY-SA). See [CREDITS.md](CREDITS.md).
