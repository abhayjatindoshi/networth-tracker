---
description: "Use when creating or modifying UI components"
applyTo: "**/components/**"
---

# Component Standards

## Structure
- One component per file. File name matches component name in PascalCase.
- Co-locate component-specific types, hooks, and utilities in the same directory.
- Keep components under 200 lines — extract sub-components when they grow.

## Props
- Define props with an explicit `interface` (e.g., `interface ButtonProps { ... }`).
- Destructure props in the function signature.
- Provide sensible defaults where appropriate.
- Use `children` prop for composition over configuration.

## Accessibility
- All interactive elements must be keyboard accessible.
- Include proper ARIA attributes when semantic HTML isn't sufficient.
- Images need `alt` text. Decorative images use `alt=""`.
- Form inputs need associated labels.

## Styling
- Use the project's established styling approach (CSS modules, Tailwind, styled-components, etc.) — detect from existing files.
- Never use inline styles for layout or theming.
- Support dark mode if the project has it configured.

## State Management
- Keep state as local as possible — lift only when siblings need it.
- Derive values from existing state instead of syncing separate state variables.
- Avoid `useEffect` for derived state.

## Performance
- Memoize expensive computations with `useMemo` or framework equivalent.
- Use lazy loading for heavy components not needed on initial render.
- Avoid creating new object/array references in render unless necessary.
