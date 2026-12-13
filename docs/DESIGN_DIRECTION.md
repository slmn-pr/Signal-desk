# SignalDesk — Design Direction & UI/UX Guidelines

## 1. Design Vision

SignalDesk should feel like a modern, premium SaaS product built for real-world software teams.

The design should communicate clarity, simplicity, efficiency, and reliability.

The visual direction should be inspired by products such as Linear, Vercel, and Raycast. Use them as references for design quality and interaction patterns, not as templates to copy.

Core principles:

- Minimalism over visual complexity.
- Clarity over decoration.
- Functionality over unnecessary aesthetics.
- Consistency across all pages and components.
- Subtle visual details that create a polished experience.

## 2. Color Palette

Use an Indigo / Slate color direction with a light-first interface.

### Primary Colors

| Token          | Hex     | Usage                                 |
| -------------- | ------- | ------------------------------------- |
| Primary        | #5B5BD6 | Primary actions, links, active states |
| Primary Hover  | #4B4BC4 | Hover and pressed states              |
| Primary Subtle | #EEEEFF | Selected states and soft highlights   |
| Focus Ring     | #A5A6F6 | Keyboard focus indicators             |

### Neutral Colors

| Token          | Hex     | Usage                          |
| -------------- | ------- | ------------------------------ |
| App Background | #F7F8FC | Main application background    |
| Surface        | #FFFFFF | Cards, panels, dialogs         |
| Surface Subtle | #F1F3F7 | Secondary surfaces             |
| Text Primary   | #171923 | Main content and headings      |
| Text Secondary | #5F6675 | Supporting text                |
| Text Muted     | #8A91A1 | Metadata and placeholders      |
| Border         | #E4E7EC | Dividers and component borders |

### Semantic Colors

| Meaning     | Foreground | Background |
| ----------- | ---------- | ---------- |
| Success     | #15803D    | #ECFDF3    |
| Warning     | #B45309    | #FFFAEB    |
| Danger      | #B42318    | #FEF3F2    |
| Information | #2563EB    | #EFF6FF    |

### Feedback Status Colors

| Status       | Color   |
| ------------ | ------- |
| Open         | #64748B |
| Under Review | #B45309 |
| Planned      | #6D5BD0 |
| In Progress  | #2563EB |
| Completed    | #15803D |
| Declined     | #B42318 |

Status colors should be used primarily in small badges, labels, and status indicators. Avoid using them as large background areas.

### Dark Mode Direction

Dark mode may be introduced as a secondary theme.

Suggested foundation:

| Token            | Hex     |
| ---------------- | ------- |
| App Background   | #101116 |
| Surface          | #171922 |
| Elevated Surface | #1D2130 |
| Border           | #2B3040 |
| Text Primary     | #F3F4F6 |
| Text Secondary   | #B5BBC8 |
| Text Muted       | #858C9B |
| Primary          | #9290FF |

Dark mode should preserve the same visual identity and hierarchy as light mode.

## 3. Typography

- Use a modern, highly readable sans-serif typeface.
- Establish a consistent typographic hierarchy.
- Keep headings, body text, labels, and metadata visually distinct.
- Prioritize readability and consistent text spacing.
- Avoid oversized typography and excessive font-weight variations.

## 4. Layout & Composition

The interface should feel structured, balanced, and spacious without wasting screen space.

- Use a consistent spacing system.
- Maintain clear content hierarchy.
- Avoid overcrowded layouts.
- Use grids and flexible layouts where appropriate.
- Keep primary actions visually accessible.
- Make navigation predictable and consistent.

Public pages should be welcoming, accessible, and content-focused.

Management interfaces should prioritize information density, navigation, and operational efficiency.

## 5. Component Design

All components should follow a unified design system.

Pay particular attention to:

- Buttons and interactive states.
- Form fields and validation feedback.
- Feedback cards and voting controls.
- Status badges and labels.
- Navigation and menus.
- Modals, dialogs, and popovers.
- Tables, filters, and search interfaces.
- Toast notifications and system messages.

Components should have consistent dimensions, spacing, typography, borders, and interaction behavior.

Prefer reusable components over page-specific visual patterns.

## 6. Interaction & Motion

Interactions should feel responsive, smooth, and purposeful.

- Use subtle transitions for hover, focus, and state changes.
- Provide clear visual feedback for user actions.
- Prefer lightweight animations over attention-grabbing effects.
- Use optimistic UI updates where appropriate.
- Design loading, empty, success, and error states.
- Support keyboard navigation and meaningful focus states.

Animations must improve usability, not distract from content.

## 7. Responsive Experience

The product must provide a consistent experience across desktop, tablet, and mobile.

- Follow a mobile-responsive layout strategy.
- Adapt navigation patterns to smaller screens.
- Preserve access to important actions.
- Avoid horizontal overflow.
- Ensure controls remain comfortable to use on touch devices.
- Keep content readable at every viewport size.

Desktop should be the primary target for management workflows, while public-facing pages should receive equal attention on mobile.

## 8. Accessibility

- Maintain sufficient color contrast.
- Never communicate important information through color alone.
- Use semantic HTML and accessible interactive elements.
- Provide visible keyboard focus states.
- Use clear labels and meaningful error messages.
- Keep interaction patterns predictable.

## 9. Avoid These Design Patterns

- Generic admin dashboard templates.
- Excessive gradients and glassmorphism.
- Unnecessary decorative illustrations.
- Too many nested cards.
- Excessive shadows and borders.
- Inconsistent icon styles.
- Random colors and inconsistent component styling.
- Animations that reduce usability.
- Interfaces that look like unfinished wireframes.

## 10. Final Design Goal

The final result should look and feel like a production-ready SaaS application.

A user should immediately understand where they are, what they can do, and how to complete their tasks.

Build a clean, modern, minimal, and cohesive SaaS experience where every visual decision serves usability, clarity, or product identity.

**Design priority: Clarity first, consistency second, visual polish third.**
