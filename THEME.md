# Little Moon — Sky Blue Liquid-Glass Theme (`Sapphire Mist`)

## 1. Main 6-Stop Optical Palette (`c1`–`c6`)

All UI surfaces, typography, borders, shadows, and WebGL2 liquid-glass buttons derive strictly from these six calibrated stops:

| Stop | Token | Hex | RGB | Functional Role |
| :--- | :--- | :--- | :--- | :--- |
| **c1** | `--sky-c1` | `#041B38` | `4, 27, 56` | **Ink** — High-contrast primary headings, body text, rest button labels |
| **c2** | `--sky-c2` | `#09366E` | `9, 54, 110` | **Deep Press** — Active button press gradient, secondary text, divider accent |
| **c3** | `--sky-c3` | `#0E5CAD` | `14, 92, 173` | **Velvet Hover** — Hover mid-tone band (AA+ contrast with white text), eyebrows, focus hairline |
| **c4** | `--sky-c4` | `#1D8CF8` | `29, 140, 248` | **Core Sky Accent** — Primary liquid-glass fill, active pills, user chat bubbles, interactive rings |
| **c5** | `--sky-c5` | `#7AC4FF` | `122, 196, 255` | **Luminous Silk** — Liquid wave highlights, bottom caustic flares, outer click ripples, ambient glow |
| **c6** | `--sky-c6` | `#E9F5FF` | `233, 245, 255` | **Frosted Mist** — Translucent pastel glass base, focus whisper aura, canvas mist |

## 2. Semantic Matching Accents

| Theme | Role | Core Accent (`c4`) | Deep (`c2`) | Mist (`c6`) |
| :--- | :--- | :--- | :--- | :--- |
| **Mint Jade** | Success, Online, Applied, RLS | `#10B981` | `#064C39` | `#E7FBF3` |
| **Cherry Cola** | Error, Stop, Danger Actions | `#D4193C` | `#540012` | `#FFE7EA` |

## 3. Surfaces, Canvas & Borders

- **Main Page Canvas**:
  `radial-gradient(ellipse 85% 60% at 50% 8%, #FFFFFF 0%, #E9F5FF 58%, rgba(122, 196, 255, 0.22) 100%)`
- **Ambient Glow Washes**:
  Soft blurred radial orbs (`rgba(122, 196, 255, 0.24)` and `#FFFFFF`)
- **Frosted Glass Cards**:
  - Background: `rgba(255, 255, 255, 0.72)` with `backdrop-filter: blur(20px) saturate(145%)`
  - Border: `1.5px solid rgba(29, 140, 248, 0.18)`
  - Inner specular highlight: `inset 0 1.5px 1px rgba(255, 255, 255, 0.92)`
  - Elevation shadow: `0 12px 32px rgba(29, 140, 248, 0.10), 0 2px 8px rgba(4, 27, 56, 0.04)`
- **Chat Bubbles**:
  - User bubble: `linear-gradient(135deg, #1D8CF8 0%, #0E5CAD 100%)` with `#FFFFFF` text
  - Companion bubble: `rgba(255, 255, 255, 0.92)` with `1px solid rgba(29, 140, 248, 0.16)` and `#041B38` text

## 4. Liquid-Glass Button States (`LiquidGlassButton`)

- **Default (Rest)**: Frosted `c6` (`#E9F5FF`) glass body with `c5`/`c4` flowing silk waves, white top rim highlight, and crisp `c1` (`#041B38`) text.
- **Hover**: Transitions smoothly to velvet `c3`→`c4` (`#0E5CAD` → `#1D8CF8`), crisp `#FFFFFF` text, diagonal sheen sweep, cursor-tracked edge glow, and intensified `c5` bottom caustic flares.
- **Active / Press**: Compresses via spring (`scale: 0.97`, `y: 1`) into saturated `c2`→`c3` (`#09366E` → `#0E5CAD`) with expanding inner (`#FFFFFF` + `c6`) and outer (`c5`) ripples.
- **Focus Visible**: Offset crystal hairline (`c3` at 70% opacity) wrapped in a `c6` whisper halo.

## 5. CSS Variables Quick Copy

```css
:root {
  --sky-c1: #041B38;
  --sky-c2: #09366E;
  --sky-c3: #0E5CAD;
  --sky-c4: #1D8CF8;
  --sky-c5: #7AC4FF;
  --sky-c6: #E9F5FF;

  --mint-c4: #10B981;
  --ruby-c4: #D4193C;
}
```
