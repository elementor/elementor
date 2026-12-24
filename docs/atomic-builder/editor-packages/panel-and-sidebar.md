# Elements Panel and Sidebar

> Audience: external
> Related: [extending-editor.md](extending-editor.md)

How a third-party plugin adds UI to the editor's elements panel and sidebar.

The atomic panel and the sidebar exist only when both `e_atomic_elements` and `e_editor_experience` are active.

## Load your script

Depend on the packages you use:

```php
add_action( 'elementor/editor/v2/scripts/enqueue/before', function () {
    wp_enqueue_script(
        'my-plugin-editor',
        plugins_url( 'editor.js', __FILE__ ),
        [ 'react', 'elementor-v2-editor-elements-panel', 'elementor-v2-editor-sidebar' ],
        '1.0.0',
        true
    );
} );
```

## Elements panel

### Tab

```js
window.elementorV2.editorElementsPanel.injectTab( {
    id: 'my-plugin',
    label: 'My Plugin',
    component: MyTab,
} );
```

| Argument | Description |
|----------|-------------|
| `id` | Unique tab id |
| `label` | Tab title |
| `component` | React component, rendered without props |
| `panel` | Optional: `'atomic'` or `'legacy'`. Omit to add the tab to both panels |
| `position` | Optional: tab position in the legacy panel only |

Tabs added directly with `$e.components.get( 'panel/elements' ).addTab()` appear only in the legacy panel.

### Section

A category you add is a section in both panels.

```php
add_action( 'elementor/elements/categories_registered', function ( $elements_manager ) {
    $elements_manager->add_category( 'my-plugin', [
        'title' => 'My Plugin',
    ] );
} );
```

Assign a widget to it:

```php
public function get_categories() {
    return [ 'my-plugin' ];
}
```

- `'active' => false` renders the section collapsed.
- `'hideIfEmpty' => false` shows the section without widgets.
- The atomic panel ignores `icon`, `sort` and `promotion`.
- Widgets in built-in categories such as `general` or `basic` are not listed in the atomic panel unless they are atomic.

### Widgets

The widget's base class decides which editing panel opens:

| Base class | Editing panel | Listed in |
|------------|---------------|-----------|
| `Widget_Base` | Legacy | Legacy panel, and the atomic panel when in your category |
| `Atomic_Widget_Base` | Atomic | Atomic panel |

See [create-atomic-widget](../examples/create-atomic-widget.md).

## Sidebar

`sidebarTools` is the top of the sidebar, `sidebarFooter` the bottom.

```js
const { sidebarTools, sidebarFooter } = window.elementorV2.editorSidebar;

sidebarTools.registerAction( {
    id: 'my-plugin-tool',
    group: 'design',
    props: { title: 'My Tool', icon: MyIcon, onClick: openMyTool },
} );

sidebarFooter.registerAction( {
    id: 'my-plugin-footer',
    group: 'document',
    props: { title: 'My Settings', icon: MyIcon, onClick: openMySettings },
} );
```

| Argument | Description |
|----------|-------------|
| `id` | Unique item id |
| `group` | `sidebarTools`: `elements` or `design`. `sidebarFooter`: `document` |
| `priority` | Optional: lower comes first (default `10`) |
| `props` | `title`, `icon` (React component), `onClick`, and optionally `selected`, `disabled`, `visible` |
| `useProps` | Alternative to `props`: a hook that returns them, for dynamic state |

Also available:

- `registerToggleAction()`: a button with a `selected` state.
- `registerCustom()`: render your own component, passed as `props.component`.
