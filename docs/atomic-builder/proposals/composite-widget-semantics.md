# Prototype: composite widget semantics and MCP App previews

Status: prototype on branch `claude/elementor-agentic-web-data-452bfd`, behind the hidden `e_composite_widgets` experiment.

## The idea

A composite widget already has a stable identity (`id`, `version`) and named parts, and every copy on a page is stamped with that identity. This prototype adds one optional block to a definition that says what the widget **means**. That single mapping then feeds every agent-facing output:

| Output | Audience | Where |
|---|---|---|
| JSON-LD (`schema.org`) on the published page | Search engines and agents that crawl the site | `semantics/json-ld-printer.php` |
| `semantics` in the MCP preview result | The site creator's agent | `mcp/preview/preview-widget-ability.php` |
| Interactive card in the chat (MCP Apps, `ui://`) | The site creator | `mcp/preview/widget-preview-app.html` |

## The definition block

```json
"semantics": {
	"type": "Offer",
	"properties": {
		"name":        { "part": "title",  "prop": "title" },
		"price":       { "part": "price",  "prop": "paragraph", "parse": "price" },
		"url":         { "part": "button", "prop": "link" },
		"description": { "repeater": "features", "part": "feature_text", "prop": "paragraph" }
	}
}
```

- The rules are validated at registration (`definitions/validation/semantics-rules.php`): the part and prop must exist, and a part inside a repeater must name its repeater, in which case the property gets one value per item.
- The pricing-card example in `schema/examples/pricing-card.json` carries this block.
- A pricing card on a page becomes:

```json
{ "@type": "Offer", "name": "Pro", "price": "29", "priceCurrency": "USD",
  "description": ["Unlimited sites", "Priority support"] }
```

## The MCP App preview

- **`elementor/preview-composite-widget`** (model and app). Takes `widget_id` (plus optional `presets` and `items`), or `post_id` + `element_id` for a copy already on a page. It returns the schema.org record, the preset choices and a render call. Its `_meta.ui.resourceUri` points at the card.
- **`elementor/render-composite-widget-preview`** (app only, `visibility: ["app"]`). Returns the HTML and the CSS the copy needs: atomic base, widget, global class and local style layers, plus the kit CSS. The card calls it, so the markup stays out of the model's context, and switching a preset in the card re-renders without involving the model.
- **`ui://elementor/composite-widget-preview`** (`text/html;profile=mcp-app`). A hand-written MCP Apps view, no SDK: initialize handshake, host theme, preset buttons, links opened through the host, and a "What agents read" panel.

The WordPress MCP adapter already passes tool and resource `_meta`, `ui://` URIs and custom MIME types, so no adapter change was needed.

## Not done and known gaps

- **Not tried in a real MCP Apps host.** Claude and ChatGPT were not tested. The view follows the 2026-01-26 spec, but the spec leaves the `ui/initialize` params loosely defined.
- **Prices are parsed from text.** `$` is assumed to be USD. The real fix is a typed price prop, or binding the part to the product it shows (WooCommerce).
- **Model context.** The adapter sends a tool's full JSON as model text. The app-only render tool works around this, but hosts without MCP Apps would still list it.
- **JSON-LD scope.** It covers the main document only. Headers, footers and templates are not included, and there's no dedupe with SEO plugins' JSON-LD.
- **Markdown and Agent Ready.** Semantics are not yet used by the Markdown endpoint (`render_markdown`) or by the Agent Ready WebMCP tools.
- **Visitor-side previews.** There is none. That needs a public, anonymous, read-only tool set. The current server is the authenticated admin one.
- **Pricing card is not registered by default.** To try it, register it with `add_action( 'elementor/composite-widgets/register', fn( $r ) => $r->register_from_json( ELEMENTOR_PATH . 'modules/composite-widgets/schema/examples/pricing-card.json' ) );` and clear the Elementor cache, since the compiled definitions cache holds the semantics.

## Tests

- `tests/phpunit/elementor/modules/composite-widgets/semantics/test-semantics.php` runs DB-less: `tests/phpunit/run-unit.sh <file> --colors=never`.
- `tests/phpunit/elementor/modules/composite-widgets/mcp/test-widget-preview.php` needs the full suite.
