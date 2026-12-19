---
name: vb2007.hu
description: "Rack Front: one person's server rack, drawn flat. Labelled units, LEDs for state, keys that press."
colors:
  chrome: "oklch(0.25 0.055 157)"
  chrome-raised: "oklch(0.32 0.07 156)"
  on-chrome: "oklch(0.965 0.02 150)"
  on-chrome-soft: "oklch(0.965 0.02 150 / 0.72)"
  chrome-edge: "oklch(0.965 0.02 150 / 0.2)"
  ground: "oklch(0.925 0.03 152)"
  panel: "oklch(0.985 0.008 152)"
  strip: "oklch(0.955 0.022 152)"
  well: "oklch(0.945 0.022 152)"
  wash: "oklch(0.9 0.045 152)"
  ink: "oklch(0.21 0.035 160)"
  ink-soft: "oklch(0.41 0.04 158)"
  edge: "oklch(0.21 0.035 160 / 0.4)"
  hairline: "oklch(0.21 0.035 160 / 0.16)"
  green: "oklch(0.43 0.125 154)"
  green-deep: "oklch(0.33 0.095 155)"
  on-green: "oklch(0.985 0.01 150)"
  signal: "oklch(0.56 0.18 147)"
  led: "oklch(0.88 0.21 130)"
  key: "oklch(0.21 0.035 160)"
  key-deep: "oklch(0.1 0.02 160)"
  on-key: "oklch(0.985 0.01 150)"
  amber: "oklch(0.74 0.16 75)"
  on-amber: "oklch(0.25 0.05 80)"
  danger: "oklch(0.5 0.19 27)"
  danger-wash: "oklch(0.95 0.035 27)"
  ok-wash: "oklch(0.94 0.055 148)"
  syn-string: "oklch(0.48 0.13 38)"
  syn-number: "oklch(0.47 0.13 255)"
  syn-title: "oklch(0.46 0.15 330)"
  syn-type: "oklch(0.47 0.09 205)"
  syn-attr: "oklch(0.49 0.1 75)"
typography:
  display:
    fontFamily: "Mona Sans Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(1.625rem, 1.35rem + 1.1vw, 2.125rem)"
    fontWeight: 750
    lineHeight: 1.15
    letterSpacing: "-0.02em"
    fontVariation: "'wdth' 118"
  headline:
    fontFamily: "Mona Sans Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.015em"
    fontVariation: "'wdth' 118"
  title:
    fontFamily: "Mona Sans Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 680
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  row-name:
    fontFamily: "Mona Sans Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 650
    lineHeight: 1.3
  body:
    fontFamily: "Mona Sans Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Mona Sans Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
  code:
    fontFamily: "JetBrains Mono Variable, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
  tape:
    fontFamily: "JetBrains Mono Variable, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
  readout:
    fontFamily: "JetBrains Mono Variable, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    fontFeature: "'tnum'"
rounded:
  xs: "0.1875rem"
  sm: "0.375rem"
  md: "0.5rem"
  lg: "0.625rem"
spacing:
  sp-1: "0.25rem"
  sp-2: "0.5rem"
  sp-3: "0.75rem"
  sp-4: "1rem"
  sp-5: "1.25rem"
  sp-6: "1.75rem"
  sp-7: "2.5rem"
  sp-8: "4rem"
components:
  button-primary:
    backgroundColor: "{colors.key}"
    textColor: "{colors.on-key}"
    rounded: "{rounded.sm}"
    padding: "0.5rem 1rem"
    height: "2.5rem"
  button-secondary:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0.5rem 1rem"
    height: "2.5rem"
  button-secondary-hover:
    backgroundColor: "{colors.strip}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
  button-ghost-hover:
    backgroundColor: "{colors.wash}"
  button-sm:
    padding: "0.25rem 0.75rem"
    height: "2rem"
  button-disabled:
    backgroundColor: "{colors.well}"
    textColor: "{colors.ink-soft}"
  input:
    backgroundColor: "{colors.well}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0 0.75rem"
    height: "2.5rem"
  input-focus:
    backgroundColor: "{colors.panel}"
  unit:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "1rem"
  unit-head:
    backgroundColor: "{colors.strip}"
    typography: "{typography.title}"
    padding: "0.5rem 1rem"
    height: "2.875rem"
  tape:
    backgroundColor: "{colors.well}"
    typography: "{typography.tape}"
    rounded: "{rounded.xs}"
    padding: "0.0625rem 0.5rem"
  switch-track:
    backgroundColor: "{colors.well}"
    rounded: "{rounded.sm}"
    padding: "2px"
  switch-key-chosen:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    height: "2.125rem"
  result-slip:
    backgroundColor: "{colors.well}"
    rounded: "{rounded.md}"
    padding: "1rem"
  bar:
    backgroundColor: "{colors.chrome}"
    textColor: "{colors.on-chrome}"
    height: "3.5rem"
  bar-key-current:
    backgroundColor: "{colors.chrome-raised}"
    textColor: "{colors.on-chrome}"
    rounded: "{rounded.sm}"
    height: "2.125rem"
  menu-list:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.md}"
    padding: "0.25rem"
  message-success:
    backgroundColor: "{colors.ok-wash}"
    textColor: "{colors.green}"
    rounded: "{rounded.sm}"
    padding: "0.75rem"
  message-error:
    backgroundColor: "{colors.danger-wash}"
    textColor: "{colors.danger}"
    rounded: "{rounded.sm}"
    padding: "0.75rem"
---

# Design System: vb2007.hu

## Overview

**Creative North Star: "Rack Front"**

The site is the front of one person's server rack, drawn flat. Every panel is a labelled unit, and nothing is on it unless it shows state, names something or does something. The bar and the footer are deep green chrome, the page is a pale sage ground, and the tools sit on it as matte, opaque panels. State is an LED, a literal is a strip of mono label tape, a measure is a segment meter, and an API key's scopes are a port matrix.

The system is built around function, on Home too: Home is the tools themselves, one card whose head holds a Shorten / Paste / Upload switch. There is no hero, no marketing copy and no decoration that takes space from a tool. The one action that matters on a page is the "key": the strongest ink-on-light block (light-on-dark in the dark theme), marked by contrast and not by colour.

Both themes are first-class. The tokens live in `src/styles/tokens.css`, the shared vocabulary and motion in `src/styles/base.css`, the primitives in `src/components/ui/`. Some file names are older than the design: `StationBoard.vue` is the unit panel, `TicketSlip.vue` the result slip, and `src/constants/stops.ts` holds the navigation lists.

**Key Characteristics:**

- Green in several shades, lime for LEDs, ink for the key. Red means danger, amber means busy.
- Three opaque layers: ground, panel, sunk well. No glass, blur or translucent surfaces.
- Keys are keycaps: a top highlight, a 2px underside, and a press that takes the underside away.
- Mono type only for what is read literally: codes, keys, addresses, measurements.
- Dense and compact: a 15px text size, 2.5rem controls, 1rem panel padding.
- Reflows to 320 CSS px and a 32px browser font without sideways scrolling.

## Colors

A single green family carries the whole interface, from the near-black chrome to the pale ground, with lime as its lit companion. Values in the frontmatter are the light theme; the dark values are in `.impeccable/design.json` and both come from one `light-dark()` declaration per token.

### Primary

- **Rack Green** (`chrome`, `chrome-raised`): the bar and the footer in both themes. The raised shade is a bar key under the pointer or on the current page, and the drawer's opened group.
- **Working Green** (`green`, `green-deep`, `on-green`): links, a ticked checkbox, the focused field's border, success text, the text selection.
- **Ink Key** (`key`, `key-deep`, `on-key`): the primary key's face, its underside and its label. It is ink in the light theme and near-white in the dark one, so it is always the strongest block on the page.

### Secondary

- **Signal Green** (`signal`): a lit LED on a panel, a meter's lit run, the focus outline and ring. In the dark theme it turns lime.
- **LED Lime** (`led`): the lit LED on chrome (the current page in the bar), a lit port in the port matrix, and focus outlines on chrome. One value for both themes.

### Tertiary

- **Busy Amber** (`amber`, `on-amber`): a busy LED, pulsing. Nothing else.
- **Fault Red** (`danger`, `danger-wash`): errors, destructive keys, a full meter, a fault LED. `ok-wash` is the matching success ground.

### Neutral

- **Sage Ground** (`ground`): the page.
- **Panel** (`panel`): a unit's face, a secondary key, a menu, the chosen key of a switch.
- **Label Strip** (`strip`): a unit's head, an opened form's ground, a hovered row or secondary key.
- **Sunk Well** (`well`): fields, the switch's track, label tape, the result slip, the dropzone, a disabled key.
- **Wash** (`wash`): the ground of a hovered ghost key or menu item.
- **Ink** and **Soft Ink** (`ink`, `ink-soft`): text, and its quieter second voice for labels, notes and readouts.
- **Edge** and **Hairline** (`edge`, `hairline`): the border of a control, and the border of a panel or the rule between rows.
- **Syntax hues** (`syn-*`): one hue per kind of token, each at 5:1 or more on a panel and a well in both themes. Keywords use Working Green and comments Soft Ink.

### Named Rules

**The Green House Rule.** Green is the dominant colour, in several shades, and lime is its only companion. There is no pink and no third accent hue in the interface. The syntax hues are the one exception and never leave the code sheet.

**The Key Rule.** The one action that matters is marked by ink and white contrast, never by a hue. A page has one primary key in view per job; everything else is a secondary or ghost key.

**The LED Rule.** An LED is a state: on, off, busy, fault or the current page. It is never an ornament, and it always sits beside the word that says the same thing.

**The Signal Colours Rule.** Red is for danger only and amber for busy only. Neither is used to decorate or to rank.

**The One Declaration Rule.** A colour that differs between themes is one `light-dark()` declaration. The `light-theme` and `dark-theme` classes on `<html>` only switch `color-scheme`. The colours on chrome and the LED lime are single values because the chrome is dark in both themes.

## Typography

**Display Font:** Mona Sans Variable, at 118% width (with system-ui, sans-serif)
**Body Font:** Mona Sans Variable, at its normal width
**Label/Mono Font:** JetBrains Mono Variable (with ui-monospace, Menlo, monospace)

**Character:** One variable family does everything; its width axis, not a second face, makes a heading. The mono face is a tool for literals and sits a step smaller than the text beside it because it runs wide.

### Hierarchy

- **Display** (750, `clamp(1.625rem, 1.35rem + 1.1vw, 2.125rem)`, 1.15, 118% width): a page's name, once per page.
- **Headline** (700, 1.375rem, 1.15, 118% width): a section inside a page, and the large figure beside a meter.
- **Title** (680, 1.0625rem, 1.2): a unit's name in its label strip.
- **Row name** (650, 0.9375rem, 1.3, normal width): the name of a row or a list item.
- **Body** (400, 0.9375rem, 1.5): running text, capped at 68ch.
- **Label** (600, 0.8125rem, soft ink): field labels, notes, hints. Sentence case, never uppercase.
- **Code** (JetBrains Mono, 0.875rem): a mono field, the code sheet.
- **Tape** (JetBrains Mono 500, 0.8125rem) and **Readout** (JetBrains Mono 500, 0.75rem, tabular figures): a literal on label tape, and a measured figure.

### Named Rules

**The Literal Rule.** JetBrains Mono is for codes, keys, addresses, measurements and readouts only. Prose, labels, names and keys' labels are in Mona Sans.

**The Width Rule.** Hierarchy comes from width and weight in one family. Headings do not get a second typeface, uppercase or wide tracking.

## Layout

A page is a sticky bar, one centred column and a footer. Spacing is a 4px scale used in rem (`sp-1` 0.25rem to `sp-8` 4rem); a panel's parts are 1rem apart, panels 1.25rem from each other, and a workspace's columns 1.75rem.

- **Page widths** (`PageSection.vue`): wide 82rem (lists, workspaces, admin), medium 62rem (the admin overview and OAuth clients, one board each), narrow 32rem (login, register, single forms). The gutter is `clamp(1rem, 3vw, 2rem)`.
- **The bar** (`AppNavbar.vue`): sticky, 3.5rem tall, as wide as the wide page. Below 60rem its keys fold into a drawer that drops from under the bar, where each key is 2.75rem tall and a group opens in place.
- **Home** (`HomeWorkbench.vue`): one centred card. It is 42rem wide for Shorten, 50rem for Upload and 72rem for Paste, and travels between the sizes when the switch changes. Its controls are a size larger than on the tool pages. Paste's text area is most of a phone's screen; from 62rem it takes the height the bar, the card and the footer leave. Upload's dropzone has 2.5rem of padding above and below; from 62rem a short window takes some of it back, down to 0.5rem. Both keep the footer in view, as Shorten does. From 62rem, a window up to 45rem tall (a maximised laptop browser) also gives the card the room around it: the gaps under the bar and above the footer shrink to `--sp-4`, and the head's padding slims, so both cards fit down to 40rem. Above 40rem the gap under the bar takes back half of the extra height, meeting its usual size at 45rem; the footer's gap stays at `--sp-4`, and any height left over sits above the footer.
- **Tool pages**: from 62rem a workspace of two columns, the composer beside its list, with the composer sticky. The list is the wider column for Shorten and Upload, the composer for Pastebin. Below 62rem they stack, composer first.
- **Account page** (`AccountPanel.vue`): two columns of unit panels from 62rem, one column below.
- **Rows**: a row measures its own panel with a container query, not the window. In a wide panel the name and note sit on the left and the key on the right; in a narrow one (about 30rem) the key moves under the note.
- **Unit padding**: 1rem, 1.25rem from 40rem.

### Named Rules

**The Reflow Rule.** Nothing scrolls sideways at 320 CSS px or with a 32px browser font. Grid columns are `minmax(0, …)`, long literals break anywhere, and a key's label wraps before the key outgrows its container.

**The Function First Rule.** Space belongs to the tools. No hero, no marketing copy, no decorative element on any page, Home included.

**The One Bar Rule.** The navbar is the way to every tool. Tools are direct keys, Integrations is a group, the account is a group (Settings, API keys, Log out). Account pages have no navigation of their own.

## Elevation & Depth

Depth is physical and opaque: three layers (ground, panel, well), a 1px top highlight on anything raised, a short cast shadow under it, and an inner shade in anything sunk. Shadows are structural, not ambient, and they do not change on hover. The exact values are the `--shadow-*` tokens, listed in the sidecar.

### Shadow Vocabulary

- **Lift** (`--shadow-lift`): a unit panel. A top highlight, a 1px contact shadow and a tight cast under the bottom edge.
- **Sunk** (`--shadow-sunk`): a field, a switch's track, an empty checkbox, the result slip. An inner top shade.
- **Pop** (`--shadow-pop`): a menu floating over the page.
- **Keycap** (in `BaseButton.vue`): a top highlight, a solid 2px underside in the key's deep colour, and a cast. Pressing moves the key down 2px and removes the underside.
- **Ring** (`--ring`): a focused field, 3px of Signal Green at 40%.

### Named Rules

**The Opaque Rule.** No glass, blur or translucent surfaces. Alpha is only for edges, hairlines, soft ink on chrome, highlights and shadows.

**The Press Rule.** A key shows that it can be pressed by its underside and answers by losing it. Hover changes a key's colour, never its height.

## Shapes

Corners are small and get smaller with the part: 0.625rem for a unit panel, 0.5rem for a menu, the result slip and the dropzone, 0.375rem for keys, fields and messages, 0.1875rem for label tape and checkboxes. LEDs are the only circles (0.5rem). Every border is 1px: an edge on controls, a hairline on panels and between rows. An off LED's ring is a 2px border (`--led-edge`). A dashed 1.5px border means a drop target and nothing else. Meters are cut into segments with a 2px gap by a mask, not drawn as rounded pills.

## Components

### Keys (`BaseButton.vue`)

Keycaps that press.

- **Shape:** 0.375rem corners, 2.5rem tall (2rem small), `0.5rem 1rem` padding, weight 620. The label stays on one line where it fits and wraps in a narrower container.
- **Primary:** the Ink Key face with its deep underside. Hover mixes 22% green into the face.
- **Secondary:** a panel-coloured face with an edge border and a hairline underside. Hover turns it to the strip colour.
- **Ghost:** no face or border until hover, then the wash. For Cancel and other ways out.
- **Active:** moves down 2px and loses the underside in 50ms.
- **Disabled or blocked:** flat, on the well. A primary key keeps its ink, paler (58%), so it is still the page's darkest block.
- **Loading:** a small spinner after the label. **Error:** the key turns red and shakes once.
- **Delete** (`ConfirmDeleteButton.vue`): a ghost key that, once pressed, turns red and asks to confirm in place.
- **Confirm panel** (Reset MFA, Suspend, an OAuth client's Rotate secret and Delete): where an action breaks something beyond the row, its key opens an inset strip panel that says what goes, with a red submit key and a ghost Cancel; Escape closes it.

### Unit panel (`StationBoard.vue`, `.unit` and `.unit__head`)

The raised panel that pages are built from: a panel face, a hairline border, 0.625rem corners, the lift shadow, and a label strip on top (2.875rem, strip colour) with the unit's name on the left and a readout or key on the right.

### Fields (`BaseInput.vue`, `BaseTextarea.vue`, `BaseSelect.vue`, `BaseCheckbox.vue`)

- **Style:** a sunk well with an edge border, 2.5rem tall, 0.375rem corners, the label above in soft ink.
- **Hover:** the border turns to soft ink. **Focus:** the field rises to the panel colour, with a green border and the ring.
- **Error:** a red border and a red message under it, which drops in. **Hint:** soft ink under the field.
- **Checkbox:** a 1.25rem sunk box that fills green with a tick.

### Switch (`SegmentedControl.vue`)

A sunk track with keys in it; the chosen key is the one raised out of it, on the panel colour with a highlight and a small cast. Home's tool switch is this control, a size larger, in the card's head.

### State: LED, pill, message

- **LED** (`.led`): a 0.5rem dot. Lit is Signal Green (lime on chrome), off is a hollow ring (a 2px border, never an inset shadow, which some Gecko versions draw off-centre), busy is amber and pulses, fault is red.
- **Status pill** (`StatusPill.vue`) and row badges: an LED and its word.
- **Message** (`StatusMessage.vue`): an icon and text on a wash (success, error) or a well (info), with a border in its own colour. It drops in.

### Label tape, readout, result slip

- **Label tape** (`.tape`): a literal the user reads or copies, in mono on a well with a hairline border.
- **Readout** (`.readout`): a measured figure in soft ink, mono, tabular.
- **Result slip** (`TicketSlip.vue`): what a tool made, as a sunk strip with the link in mono and its keys under it. It prints out from the left once (520ms).

### Segment meter (`.segbar`; `UsageMeter.vue`, `UploadProgress.vue`, `AdminQuotaMeter.vue`, `MailBudgetMeter.vue`)

A sunk bar cut into segments (32 unless set), lit in Signal Green from the left, true to scale. Any use at all shows at least a few pixels. Full is every segment lit in red. A meter comes with its figure and scale as text; the mail meter adds ticks at its stops and lists them in words.

### Port matrix (`ApiKeyForm.vue`)

An API key's scopes as a grid: one area a line, Read and Write in two 3rem columns that line up. An empty port is a sunk box; a chosen one is an ink socket with its lime LED on.

### Rows (`AccountPanel.vue`, the list and admin components)

A row is a name, an LED state, a soft-ink note and one key, with a hairline above it. What the key opens takes the full row and drops in.

**The Opener Rule.** A row's opener is a secondary key. The form it opens carries the primary key, with a ghost Cancel beside it.

A secret the API shows once (an API key's token, an OAuth client's secret) gets `ApiKeyTokenPanel.vue` at the top of its board: a strip panel with the value in a well, a red "won't be shown again" line, Copy and "I've saved it". It takes the focus when it opens and stays until saved, whatever the list below does.

### Size editor (`AdminSizeEditor.vue`)

A size in bytes as an amount and a unit (B, kB, MB, GB, TB), with the primary Save key and a secondary key back to the default ("Use default quota"). Its copy comes whole from the caller (`SizeEditorTexts`), and each editor names its form and unit select apart from the others on the page. It opens on the size in force, in the largest unit that states it exactly (down to bytes), so opening it or saving another field never rewrites a size. A limit is stated exactly too (`formatExactBytes`, e.g. "1,500,000 bytes"), never rounded. On an admin user page, Upload storage stacks the quota and the per-file limit, each with its figure and note beside its editor (under it below 40rem), with a hairline between them. On the admin overview, Upload settings gives the default quota and the default file size limit each its own ledger row with the editor under it; a long exact figure wraps within half the row, mid-number if it must. Their reset key ("Use API default quota") always works, since the API doesn't say whether a setting is already its own default (vb2007/vb2007.hu-api#635), and its line names the size it landed on.

### Code sheet (`PasteContent.vue`)

A paste as a well with an edge border, a line-number gutter in soft ink and the syntax hues. A Markdown paste renders as a page on the panel colour.

### Navigation (`AppNavbar.vue`, `NavMenu.vue`, `AppFooter.vue`)

- **Bar keys:** soft text on chrome, 2.125rem tall, weight 560, each tool with a hollow LED. Hover raises the key to the lighter chrome. The current page's key stays raised with its LED lit lime.
- **Groups:** a key with a chevron opens a panel-coloured menu with the pop shadow; in the drawer it opens in place on chrome.
- **Register** is the bar's one key: light on the chrome.
- **Footer:** the same chrome, the site's name, contact links and the tool links in soft text.
- **Tool directory** (`ToolDirectory.vue`): a panel of rows, one per tool, used by the not-found page and the admin overview.

### Motion

Short and physical, on `cubic-bezier(0.16, 1, 0.3, 1)`: 130ms for colour and press, 240ms for things that arrive, 520ms for a meter's run, the slip and Home's card resizing.

- A page seats with a 0.5rem rise (`route`); it never slides sideways.
- A list's first rows arrive 35ms apart (`.stagger`, `row-in`).
- Something opened in place drops in 0.375rem (`open`).
- The theme changes as one cross-fade of the whole page.
- With reduced motion, every animation and transition is cut to nothing and the theme swaps.

## Do's and Don'ts

### Do:

- **Do** build a page from unit panels with a label strip, and put the tool itself first.
- **Do** give each job one primary key and make every other key secondary or ghost.
- **Do** pair every LED with a word, and every meter with its figure as text.
- **Do** put codes, keys, addresses and measurements in JetBrains Mono, on label tape where they can be copied.
- **Do** write each themed colour as one `light-dark()` token and check both themes.
- **Do** lay rows out with container queries and `minmax(0, …)` columns, and check 320 CSS px and a 32px browser font.
- **Do** keep the focus outline: 2px of Signal Green, or LED Lime on chrome.

### Don't:

- **Don't** add a hero, marketing copy or a decorative element, on Home or anywhere else.
- **Don't** use glass, blur or a translucent surface; depth is opaque layers, a highlight, a cast and a press.
- **Don't** add pink or a third accent hue, or mark the main action with a colour instead of the ink key.
- **Don't** use an LED, red or amber as decoration.
- **Don't** set prose, labels or key labels in mono, or set labels in uppercase.
- **Don't** make a row's opener a primary key, or give account pages a sub-navbar.
- **Don't** use a raw colour or a new shadow in a component; take a token.
- **Don't** let anything scroll sideways.
