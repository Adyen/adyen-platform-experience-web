# Testing Guidelines - Components

## What to Test

**Do test:**

- What users see and interact with
- Behavior that would break if the feature is broken
- Public API (props, callbacks, rendered output)

**Don't test:**

- Internal state variables or private methods
- Exact DOM structure or CSS classes (unless functional)
- Third-party library internals
- Implementation details that could change during refactoring

## Organization

Group related tests in describe blocks: rendering, interactions, edge cases.

```typescript
describe('MyComponent', () => {
    describe('Rendering', () => {
        test('should render with default props', () => {
            /* ... */
        });
    });

    describe('Interactions', () => {
        test('should call onClick when button is clicked', () => {
            /* ... */
        });
    });

    describe('Edge Cases', () => {
        test('should handle null props gracefully', () => {
            /* ... */
        });
    });
});
```

## Priority Order

### High Priority

1. Component renders expected content based on props
2. User interactions (clicks, typing, form submission) trigger correct behavior
3. Conditional rendering (loading states, error states, empty states)
4. Accessibility (ARIA attributes, keyboard navigation)
5. Callback props fire with correct arguments

## Setup

- Add `@vitest-environment jsdom` in a comment at the top of the file. Tests run without a DOM otherwise.
- Mount the component with `createApp` on a new element, and unmount the app in `afterEach`. The repository does not use `@vue/test-utils` or `@testing-library/vue`.
- Test flows that depend on layout, real Bento components or several components together with Playwright instead; see [integration tests](../integration.md).

[ComponentShell.test.ts](../../../packages/shared/core/src/vue/componentShell/ComponentShell.test.ts) is a small example.

## Mocking

- Keep mocks simple and behavior-focused
- Mock `@adyen/bento-vue3` components with minimal versions that expose the props and events the test needs
- Mock `useCoreContext()` with an `i18n.get` that returns the key, then assert on keys
- Reuse data from the domain's `mocks/` and `fixtures/` folders when it fits
- Create values that a `vi.mock` factory needs with `vi.hoisted()`

## Common Anti-Patterns

- Testing internal state instead of rendered output
- Over-specific assertions (exact DOM structure, innerHTML)
- Selecting by CSS class (select by role, label, text or `data-testid`)

## Test Naming

Write descriptive names that explain behavior:

- Good: "should disable submit button when form is invalid"
- Bad: "button test"

## Keep Tests Focused

- One primary assertion per test when possible
- Extract repetitive setup into helper functions

## Coverage Approach

Focus on behavior coverage, not line coverage percentages:

- Happy path for primary use case
- Key edge cases (empty, null, extreme values)
- Error states and error handling
- Critical accessibility features

## Balance DRY and Readability

Don't over-abstract tests. Sometimes repetition is clearer than excessive abstraction.

## Quality Checklist

- Elements selected by role, label, text or test ID, not by CSS class
- Testing user-visible behavior
- Accessibility features tested
- All user interactions tested
- Conditional rendering tested
- Callback props tested
- Edge cases covered
- Mocks are reused
- Every mounted app is unmounted
- Async operations awaited
- Test names are descriptive
