# Design tokens (Bento)

All visual styling must use `@adyen/bento-design-tokens` through the `style.token()` SCSS function.
**Never hardcode colors, spacing, borders, font sizes, or border radii.**
For component styling in general, see the [styling standards](../../docs/coding-standards/styling.md).

## How it works

`packages/shared/style/variable-generator.scss` looks up the token in the Bento token maps and returns a CSS variable:

```scss
style.token(spacer-040)
// → var(--adyen-sdk-spacer-040, var(--adyen-pe-bento-spacer-040))
```

- `--adyen-sdk-*` is the public name. The theme sets it, and integrators can override it.
- `--adyen-pe-bento-*` is Bento's default under a private name, set by [`rewriteBentoCssVariables`](../../config/vite/rewriteBentoCssVariables.ts) during the build. Do not use it directly.
- An unknown token fails the build with `Unknown Bento design token`.

## Using tokens

Import the style package in the component's `*.module.scss` file:

```scss
@use '@integration-components/style' as style;

.card {
    background-color: style.token(color-background-primary);
    border: style.token(border-width-s) solid style.token(color-outline-primary);
    border-radius: style.token(border-radius-m);
    color: style.token(color-label-primary);
    font-size: style.token(text-body-font-size);
    gap: style.token(spacer-040);
    padding: style.token(spacer-070) style.token(spacer-060);
}
```

Prefer `BentoTypography` over setting `text-*` tokens by hand.

Wrap tokens in `#{}` inside `calc()`:

```scss
max-width: calc(#{style.token(spacer-120)} * 2);
```

## Common tokens

These are the tokens used most. The full set is in `node_modules/@adyen/bento-design-tokens/dist/scss-map/bento/` (`aliases.scss`, `definitions.scss` and `components.scss`). `style.token()` accepts the color, text, focus ring, spacer, border, shadow, animation, media query, z-index, popover, toast and tooltip tokens.

### Colors

| Token                              | Purpose                     |
| ---------------------------------- | --------------------------- |
| `color-background-primary`         | Default background          |
| `color-background-primary-hover`   | Hover background            |
| `color-background-secondary`       | Alternate background        |
| `color-background-inverse-primary` | Inverted background         |
| `color-background-disabled`        | Disabled state background   |
| `color-label-primary`              | Default text color          |
| `color-label-secondary`            | Subdued text color          |
| `color-label-critical`             | Error text                  |
| `color-label-success`              | Success text                |
| `color-label-inverse-primary`      | Text on inverted background |
| `color-label-disabled`             | Disabled text               |
| `color-outline-primary`            | Default border color        |
| `color-outline-primary-active`     | Active border               |
| `color-outline-secondary`          | Alternate border            |
| `color-outline-tertiary`           | Alternate border            |

Components support light and dark themes, so choose a color by purpose, not by its value.

### Spacing

| Token        | Value |
| ------------ | ----- |
| `spacer-000` | 0     |
| `spacer-010` | 2px   |
| `spacer-020` | 4px   |
| `spacer-030` | 6px   |
| `spacer-040` | 8px   |
| `spacer-050` | 10px  |
| `spacer-060` | 12px  |
| `spacer-070` | 16px  |
| `spacer-080` | 20px  |
| `spacer-090` | 24px  |
| `spacer-100` | 32px  |
| `spacer-110` | 40px  |
| `spacer-120` | 48px  |
| `spacer-130` | 56px  |
| `spacer-140` | 64px  |

### Borders

| Token              | Value |
| ------------------ | ----- |
| `border-width-s`   | 1px   |
| `border-width-m`   | 2px   |
| `border-width-l`   | 3px   |
| `border-radius-xs` | 2px   |
| `border-radius-s`  | 4px   |
| `border-radius-m`  | 6px   |
| `border-radius-l`  | 8px   |
| `border-radius-xl` | 12px  |

### Typography

| Token                            | Value |
| -------------------------------- | ----- |
| `text-body-font-size`            | 14px  |
| `text-body-line-height`          | 20px  |
| `text-body-font-weight`          | 400   |
| `text-body-stronger-font-weight` | 500   |
| `text-caption-font-size`         | 12px  |
| `text-caption-line-height`       | 18px  |

## Breakpoints and hidden text

Components adapt to the width of their container, not the window. Use the container query mixins:

```scss
@use '@integration-components/style/breakpoints' as breakpoints;

.summary {
    @include breakpoints.adyen-pe-screen-md-and-up {
        flex-direction: row;
    }
}
```

Breakpoints are `sm` (480px), `md` (768px) and `lg` (1024px), each with `-and-up` and `-and-down` mixins.

For text that only screen readers should read, use the `adyen-pe-visually-hidden` mixin from `@integration-components/style/accessibility`.

## Checklist

- [ ] Colors use `style.token(color-*)`: no hex, rgb, or named colors
- [ ] Margins, padding and gaps use `style.token(spacer-*)`: no px values
- [ ] Borders and radii use `style.token(border-*)`
- [ ] Text uses `BentoTypography` or `style.token(text-*)`
- [ ] `calc()` wraps each token in `#{}`
- [ ] The component looks right in light and dark themes
