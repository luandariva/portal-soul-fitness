# Design System Strategy: Kinetic Editorial

## 1. Overview & Creative North Star
The Creative North Star for this design system is **"The Kinetic Athlete."** 

Unlike generic fitness apps that rely on heavy borders and static grids, this system celebrates movement through **Kinetic Editorial** design. We bridge the gap between high-end fashion typography (Syne) and high-performance technical utility (Space Grotesk). The visual language moves away from "app-like" containers toward a layered, immersive experience that feels as fluid as a well-executed workout. 

Key signatures include intentional asymmetry, overlapping "S" brand silhouettes as background motifs, and a transition from flat 2D layouts to a multi-dimensional, tonal architecture.

---

## 2. Colors & Surface Architecture

The palette is anchored in a high-contrast relationship between deep, authoritative Navy and high-energy Vibrant Orange.

### Core Palette
*   **Primary (Navy):** `#000666` — The foundation of trust and professional performance.
*   **Secondary (Orange):** `#ff6d00` — The spark of energy. Use for high-priority CTAs and kinetic highlights.
*   **Tertiary (Deep Warmth):** `#380b00` — Used for subtle depth in dark mode or specialized high-intensity data points.
*   **Surface:** `#f8f9ff` — A crisp, cool-toned white that keeps the interface breathing.

### The "No-Line" Rule
**Explicit Instruction:** 1px solid borders are strictly prohibited for sectioning. 
Structure must be achieved through **Tonal Shifting**. To separate a sidebar from a main feed, use `surface-container-low` against `surface`. To separate a card, let its `surface-container-lowest` value create a natural break against a `surface-container` background.

### Glass & Gradient Signature
To elevate the brand beyond a "standard template," use **Backdrop-Blur Glassmorphism** for floating navigation and top-level modals. 
*   **The "Energy Gradient":** Use a linear transition from `primary` (#000666) to `primary_container` (#1a237e) at a 135-degree angle for hero sections to create a sense of forward motion.

---

## 3. Typography: The Editorial Tension

The system uses a sophisticated typographic pairing to balance "Soul" (Humanity) and "Fitness" (Technicality).

*   **Display & Headlines (Syne):** This is our "Soul." Syne provides a wide, almost architectural presence. Use `display-lg` and `headline-lg` with tight tracking (-2%) to create bold, editorial statements that feel premium.
*   **Body & Utility (Space Grotesk):** This is our "Fitness." It is highly legible and rhythmic. All body copy, labels, and titles use this font to ensure a technical, professional feel.
*   **Data & Metrics (JetBrains Mono):** For heart rates, rep counts, and timestamps. Using a monospaced font conveys precision and clinical accuracy in training data.

---

## 4. Elevation & Depth: Tonal Layering

We reject traditional drop shadows in favor of **Ambient Depth**.

*   **The Layering Principle:** Stack surfaces like sheets of physical material. 
    *   *Base:* `surface`
    *   *Section:* `surface-container-low`
    *   *Card:* `surface-container-lowest`
*   **Ambient Shadows:** If an element must float (e.g., a FAB or a detached header), use a shadow with a blur radius of 32px or higher, set to 6% opacity. Use a tint of the `primary` color for the shadow rather than pure black to maintain "color soul."
*   **The Ghost Border:** For accessibility in input fields, use `outline-variant` at 15% opacity. It should be felt, not seen.

---

## 5. Components

### Buttons: The Kinetic Trigger
*   **Primary:** Solid `secondary` (Orange) with `on_secondary` (White) text. 16px corner radius. No border.
*   **Secondary:** Ghost style. Transparent background with a `secondary` (Orange) "Ghost Border" (20% opacity) and Orange text.
*   **State:** On hover, primary buttons should shift 2px upward with a soft ambient shadow, simulating a physical press.

### Cards: The Nested Container
*   **Rule:** Forbid divider lines. Use `spacing-8` (2rem) of vertical white space to separate content blocks.
*   **Styling:** Use `rounded-lg` (16px). Cards should use `surface-container-lowest` to "pop" against a `surface-container` background.

### Input Fields: High-Performance Utility
*   **Style:** Minimalist. No background fill. Only a bottom "Ghost Border" using `outline-variant` at 40% opacity. 
*   **Active State:** The bottom border transforms into a 2px solid `secondary` (Orange) line. Labels shift to `label-sm` using `Space Grotesk`.

### Chips & Badges
*   **Action Chips:** Small `rounded-full` (9999px) capsules using `primary_container` with `on_primary_container` text. These should feel like technical gear tags.

---

## 6. Do’s and Don'ts

### Do
*   **Do** use the Soul Fitness 'S' as a large, low-opacity (3-5%) background watermark to break up large white spaces.
*   **Do** embrace asymmetry. Align text to the left while keeping imagery or data points slightly offset to the right.
*   **Do** use JetBrains Mono for every single numerical value. It reinforces the "Soul Fitness" commitment to data-driven results.

### Don't
*   **Don't** use pure black (#000000). Use the Deep Navy `primary` for all high-contrast needs.
*   **Don't** use 1px borders to separate list items. Use a `0.5rem` spacing gap or a subtle shift to `surface-container-low`.
*   **Don't** use standard "Material Design" shadows. If it doesn't look like ambient light in a premium gym studio, it’s too heavy.