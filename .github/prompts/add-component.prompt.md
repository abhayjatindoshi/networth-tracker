---
description: "Scaffold a new UI component with props interface, accessibility, and test"
agent: "agent"
tools: ["read", "edit", "search", "execute"]
---

# Add Component

Create a new reusable UI component following the project's patterns.

## Gather Context

1. Detect the UI framework (React, Vue, Svelte, Angular) from project config.
2. Check the styling approach (Tailwind, CSS modules, styled-components).
3. Review existing components in `components/` for conventions.

## What I Need From You

- **Component name** (e.g., "TaskCard", "MemberAvatar", "StatusBadge")
- **Brief description** of its purpose
- **Key props** it should accept (optional — I can infer from description)

## Implementation Steps

1. **Props interface** — typed props with defaults where appropriate.
2. **Component file** — clean, accessible markup with proper semantic HTML.
3. **Test file** — render test + interaction test if interactive.

## Checklist Before Done

- [ ] Props interface exported and well-typed
- [ ] Keyboard accessible (if interactive)
- [ ] ARIA attributes where semantic HTML isn't sufficient
- [ ] Follows project styling conventions
- [ ] At least 1 render test
