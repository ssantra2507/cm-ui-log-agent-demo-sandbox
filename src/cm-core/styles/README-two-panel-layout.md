# Two-Panel Layout Pattern

## Overview

The two-panel layout pattern (`two-panel-layout.scss`) provides a standardized, reusable layout for navigation/tree-based screens across the MIDAS+ Angular application. It ensures consistency in header styling, panel arrangement, and responsive behavior.

## When to Use

Use this pattern for screens that have:
- A left panel with tree/navigation (70% width by default)
- A right panel with details/actions (30% width by default)
- A header with title and actions
- Optional footer with form actions

## Examples

- **CPMS Mapping** (`cm-hcm-maintenance/cpms-mapping`) - Fully implemented with this pattern

## File Location

```
src/cm-core/styles/two-panel-layout.scss
```

## Usage

### 1. Import the Styles

In your component's SCSS file:

```scss
@import 'src/cm-core/styles/two-panel-layout';
```

### 2. Apply the HTML Structure

```html
<div class="two-panel-container">
  <!-- Header with title and actions -->
  <div class="two-panel-header">
    <div class="header-title">
      <h1>Your Screen Title</h1>
    </div>
    <div class="header-actions">
      <sympl-tertiary-button
        icon="si-help-circle"
        text="Help"
        (click)="loadHelpDocument()">
      </sympl-tertiary-button>
    </div>
  </div>

  <!-- Main content with two panels -->
  <div class="two-panel-content">
    <!-- Left panel: navigation/tree -->
    <div class="left-panel">
      <div class="panel-search">
        <sympl-search-box placeholder="Search..."></sympl-search-box>
      </div>
      <div class="panel-scroll">
        <!-- Your tree/navigation content -->
      </div>
    </div>

    <!-- Right panel: details/actions -->
    <div class="right-panel">
      <!-- Your detail content -->
    </div>
  </div>

  <!-- Optional footer for form actions -->
  <div class="two-panel-footer">
    <cm-form-footer
      [mode]="isInquiryMode ? 'inquiry' : 'edit'"
      (save)="onSave($event)"
      (cancelled)="onCancel()">
    </cm-form-footer>
  </div>
</div>
```

## Layout Variants

### Fixed Right Panel Width

Use when the right panel should be a specific width (e.g., 320px):

```html
<div class="two-panel-content fixed-right">
  <!-- panels -->
</div>
```

This sets: `grid-template-columns: 1fr 320px;`

### Equal Width Panels

Use when both panels should have equal width:

```html
<div class="two-panel-content equal-panels">
  <!-- panels -->
</div>
```

This sets: `grid-template-columns: 1fr 1fr;`

### Default (70/30 Split)

```html
<div class="two-panel-content">
  <!-- panels -->
</div>
```

This sets: `grid-template-columns: 70% 1fr;`

## Component Classes

### Container Classes

| Class | Purpose |
|-------|---------|
| `.two-panel-container` | Root container with full viewport height and background |
| `.two-panel-header` | Header section with title and actions |
| `.two-panel-content` | Main content area with grid layout |
| `.two-panel-footer` | Optional footer section |

### Panel Classes

| Class | Purpose |
|-------|---------|
| `.left-panel` | Left panel container (navigation/tree) |
| `.right-panel` | Right panel container (details/actions) |
| `.panel-search` | Search section at top of panel |
| `.panel-scroll` | Scrollable content area within panel |
| `.right-panel.padded` | Adds padding to right panel content |

### Utility Classes

| Class | Purpose |
|-------|---------|
| `.panel-section-header` | Section header with uppercase styling |
| `.panel-card` | Card-style content blocks within panels |
| `.panel-badge` | Badge/pill styling |
| `.panel-helper-text` | Helper text with subtle color |
| `.panel-empty-state` | Empty state container |
| `.panel-error-state` | Error state container |

## Empty/Error States

### Empty State

```html
<div class="panel-empty-state">
  <div class="empty-state-content">
    <sympl-icon name="si-inbox" size="lg" class="empty-state-icon"></sympl-icon>
    <h2 class="empty-state-title">No Data Found</h2>
    <p class="empty-state-message">No data is currently available.</p>
    <p class="empty-state-hint">Try refreshing or contact support.</p>
    <sympl-primary-button text="Refresh" (click)="refresh()"></sympl-primary-button>
  </div>
</div>
```

### Error State

```html
<div class="panel-error-state">
  <div class="error-state-content">
    <sympl-icon name="si-exclamation-circle" size="lg" class="error-state-icon"></sympl-icon>
    <h2 class="error-state-title">Unable to Load Data</h2>
    <p class="error-state-message">An error occurred.</p>
    <p class="error-state-hint">Please try again.</p>
    <sympl-primary-button text="Retry" (click)="retry()"></sympl-primary-button>
  </div>
</div>
```

## Customization

### Component-Specific Overrides

In your component's SCSS file, after importing the shared layout:

```scss
@import 'src/cm-core/styles/two-panel-layout';

// Component-specific overrides
.two-panel-content.fixed-right {
  grid-template-columns: 1fr 400px; // Wider right panel
}

.panel-scroll {
  padding: 0 1rem; // Custom padding
}
```

### Extending the Pattern

You can extend base classes using `@extend`:

```scss
.my-custom-panel {
  @extend .left-panel;
  // Additional custom styles
}
```

## Best Practices

1. **Always use semantic HTML structure** - Keep the header, content, and footer hierarchy
2. **Import once per component** - Import the shared layout in your component's SCSS file
3. **Use panel-scroll for scrollable areas** - Ensures proper overflow handling
4. **Apply min-height: 0** to flex children that need to shrink
5. **Use the provided utility classes** before creating custom ones
6. **Test with different content heights** to ensure proper scrolling behavior

## Migration from Legacy Patterns

If you're migrating from a form-based layout (using `cm-form-header` and `cm-form-footer`):

### Before (Form-based):

```html
<div class="custom-page">
  <cm-form-header title="My Form"></cm-form-header>
  <div class="custom-body">
    <!-- content -->
  </div>
  <cm-form-footer></cm-form-footer>
</div>
```

### After (Two-panel):

```html
<div class="two-panel-container">
  <div class="two-panel-header">
    <div class="header-title"><h1>My Form</h1></div>
    <div class="header-actions"><!-- actions --></div>
  </div>
  <div class="two-panel-content">
    <!-- panels -->
  </div>
  <div class="two-panel-footer">
    <cm-form-footer></cm-form-footer>
  </div>
</div>
```

## Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

Uses CSS Grid and Flexbox with proper fallbacks.

## Accessibility

- Semantic HTML structure
- Proper heading hierarchy (h1 for page title)
- ARIA labels on interactive elements
- Keyboard navigation support
- Focus management

## Related Files

- **Shared Layout**: `src/cm-core/styles/two-panel-layout.scss`
- **Example Implementation**: `src/cm-hcm-maintenance/cpms-mapping/`
- **Form Footer**: `src/cm-core/layout/form-footer/`
- **Module Form Styles**: `src/cm-core/styles/module-form.scss`

## Support

For questions or issues with this pattern, contact the UI Architecture team or refer to the Angular CLAUDE.md file.
