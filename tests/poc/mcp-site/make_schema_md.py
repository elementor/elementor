import json
data = json.load(open('/opt/cursor/artifacts/state-mcp-site-schema.json'))
index = {}
def walk(el, page):
    index[el['editor_settings']['title'] if el.get('editor_settings', {}).get('title') else el['id']] = (page, el)
    for c in el.get('elements', []):
        walk(c, page)
for page, d in data.items():
    for el in d['_elementor_data']:
        walk(el, page)

def interactions(el):
    raw = el.get('interactions')
    if not raw: return []
    if isinstance(raw, str): raw = json.loads(raw)
    return raw['items']

def trim(el, keep_children=()):
    out = {'id': el['id'], 'title': el['editor_settings'].get('title'), 'type': el.get('widgetType') or el['elType']}
    s = {k: v for k, v in el.get('settings', {}).items() if k in ('title', 'text', 'paragraph')}
    if s: out['settings'] = s
    if el.get('interactions'): out['interactions'] = el['interactions']
    cls = [v['variants'] for v in el.get('styles', {}).values()]
    states = sorted({v['meta']['state'] for vs in cls for v in vs if v['meta']['state']})
    if states: out['style_state_variants'] = states
    kids = [trim(index[k][1]) for k in keep_children]
    if kids: out['elements'] = kids
    return out

def block(titles):
    return '```json\n' + json.dumps([trim(index[t][1]) for t in titles], indent=2) + '\n```\n'

def compact(el):
    rows = []
    for it in interactions(el):
        v = it['value']
        if 'state_action' in v:
            sa = v['state_action']['value']
            rows.append('%s -> %s' % (v['trigger']['value'], ', '.join('%s=%s' % (k, x['value']) for k, x in sa.items())))
        else:
            a = v['animation']['value']
            rows.append('%s -> animation %s %s' % (v['trigger']['value'], a['effect']['value'], a['direction']['value']))
    return rows

patterns = [
 ('Pricing toggle (monthly/yearly)', 'Lumen Landing', ['pricing', 'bill-yearly', 'pro-card', 'pro-price', 'yearly-note'],
  'Scope root `pricing` declares `yearly=0`. The two billing buttons `set` it to 0/1 and mirror the active choice with the `e--selected` class (`state` param). Each price heading owns two items: `compute p_<plan> = base-delta*yearly` and `bind p_<plan>`. The Pro card runs `compare hl_pro = yearly>0` and gets `e--selected` (the highlight); the note uses `show_if yearly=1`.'),
 ('Filter gallery', 'Lumen Landing', ['gallery', 'f-design', 'g1'],
  'Scope root `gallery` declares `filter=all`. Filter buttons `set filter=<cat>` and reflect `e--selected`. Each card carries its own category as a `show_if filter=all,<cat>` item; hidden cards get `display:none`. No parent schema lists the cards.'),
 ('FAQ accordion with expand/collapse all', 'Lumen Landing', ['faq', 'q1', 'q1-a', 'expand-all', 'collapse-all'],
  'Scope root `faq` declares a dummy key. Each item `pick`s itself into the map `open` (value is irrelevant) and reflects `e--expanded`. The answer paragraph uses `show_if open=@parent` (visible when its parent item is in the map). `fill open=*` writes every known picker into the map; `reset` empties it.'),
 ('Wizard with progress indicator', 'Build your kit', ['wizard', 'wiz-next', 'dot2', 'panel-2', 'role-developer', 'confirm-role'],
  'Scope root `wizard` declares `step=1` and `role`. Back/Next are `step` items with `min=1,max=3` and automatically get `e--disabled` at the bounds. Panels use `show_if step=<n>`. Each progress dot runs `compare dkN = step>=N` and gets `e--selected`. `bind step` prints the number; role buttons `set role=<name>`, and the confirm heading `bind`s it.'),
 ('Configurator / cart with free-threshold and over-budget', 'Build your kit', ['cart', 'a1', 'seat-inc', 'free-setup', 'summary', 'sum-total', 'cart-reset'],
  'Scope root `cart` declares `qty=1`, `budget=150` and runs `compute total = picked*qty` (a map value is summed). Add-on cards `pick` their own price (value) and get `e--selected`. `free-setup` runs `compare free = total>=60` -> `e--selected`; `summary` runs `compare over = total>budget` -> `e--expanded` (red via style variant). `bind total` pulses through the motion engine. `reset` restores qty, budget and empties the picks.'),
 ('State plus animation on the same elements', 'Lumen Landing', ['hero-title', 'plans'],
  'Animation items (`load` slide, `scrollIn` fade/slide) live in the same `interactions.items` array as state items and use the same item shape; only one of `animation` / `state_action` is set per item. Every `bind` update additionally pulses the bound element via `motion-engine.js`.'),
]

md = ['# State via interactions: stored schema of the MCP-built site\n',
 'Source: `/opt/cursor/artifacts/state-mcp-site-schema.json` holds the full `_elementor_data` of both pages as stored after save (Lumen Landing post %d, Build your kit post %d). The `_elementor_data` meta value is a JSON string; the export parses it once, nothing else is changed. Authored with `elementor/build-composition` (`interactions` map, `style` strings), then `elementor/publish-document`.\n' % (data['Lumen Landing']['post_id'], data['Build your kit']['post_id']),
 '## (a) Shape of `interactions`\n',
 '```json\n{ "interactions": { "version": 1, "items": [ <interaction-item>, ... ] } }\n```\n',
 'An element carries at most 5 items (validated on save). Each item is `{ "$$type": "interaction-item", "value": {...} }`:\n',
 '| field | type | notes |\n|---|---|---|',
 '| `interaction_id` | string prop | assigned on save (`<postId>-<elementId>-<hash>`) |',
 '| `trigger` | string prop | `load`, `scrollIn`, `scrollOut`, `scrollOn`, `hover`, `click`. State items use `load` (setup/derive) or `click` |',
 '| `animation` | `animation-preset-props` | animation items only; absent on state items |',
 '| `state_action` | `state-action` | state items only; replaces `animation` |',
 '| `breakpoints` | `interaction-breakpoints` | optional, excluded breakpoints |\n',
 '`state_action` = `{ "$$type": "state-action", "value": { ... } }` with string props:\n',
 '| field | type | meaning |\n|---|---|---|',
 '| `action` | enum string | `declare`, `set`, `toggle`, `step`, `bind`, `pick`, `compute`, `compare`, `reset`, `show_if`, `fill` |',
 '| `key` | string `^[a-z][a-z0-9_-]{0,31}$` | name in the scope (use `[a-zA-Z0-9_]` for keys used in expressions). `reset` uses `all` |',
 '| `value` | string | required except for `toggle`, `bind`, `reset`. `declare`: default; `set`: literal; `step`: delta; `pick`: this element\'s price; `compute`: arithmetic over keys (`+ - *`, a map value is summed); `compare`: `a>b`, `>=`, `<`, `<=`; `show_if`: comma list (or `@parent`); `fill`: comma ids or `*` |',
 '| `min`, `max` | numeric string, optional | `step` clamp; at a bound the element gets `e--disabled` |',
 '| `state` | class state, optional | one of the class states (`e--selected`, `e--disabled`, `e--expanded`, ...). `set`: class while key equals value; `pick`: class while picked (default `e--selected`); `compare`: class while true |\n',
 'Scope: nearest ancestor-or-self element with a `declare` item (marked `data-e-state-scope` at runtime); an element with no such ancestor is its own scope. Runtime state is per page load and per scope.\n',
 '## (b) Patterns\n']
for name, page, titles, why in patterns:
    md.append('### %s (%s)\n' % (name, page))
    md.append(why + '\n')
    md.append('Items at a glance:\n')
    for t in titles:
        md.append('- `%s`: %s' % (t, '; '.join(compact(index[t][1])) or '(no interactions)'))
    md.append('\nStored JSON (trimmed to the relevant elements; `interactions` is verbatim):\n')
    md.append(block(titles))
open('/opt/cursor/artifacts/state-mcp-site-schema.md', 'w').write('\n'.join(md))
print(len('\n'.join(md)))
