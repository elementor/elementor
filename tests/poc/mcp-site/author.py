import json, sys
from mcp import run, raw

def st(action, key, value=None, trigger='click', **params):
    sa = {'action': action, 'key': key}
    if value is not None:
        sa['value'] = str(value)
    sa.update({k: str(v) for k, v in params.items()})
    return {'trigger': trigger, 'state_action': sa}

def anim(trigger='scrollIn', effect='fade', direction='', duration=700, delay=0):
    return {'trigger': trigger, 'animation': {'effect': effect, 'type': 'in', 'direction': direction,
            'timing_config': {'duration': {'unit': 'ms', 'size': duration}, 'delay': {'unit': 'ms', 'size': delay}}}}

class Doc:
    def __init__(self):
        self.config, self.style, self.inter = {}, {}, {}
        self.n = 0

    def node(self, tag, cid, children=(), cfg=None, css=None, inter=None):
        if cfg: self.config[cid] = cfg
        if css: self.style[cid] = css
        if inter: self.inter[cid] = inter
        inner = ''.join(children)
        return '<%s configuration-id="%s">%s</%s>' % (tag, cid, inner, tag)

    def box(self, cid, children, css=None, inter=None):
        return self.node('e-div-block', cid, children, css=css, inter=inter)

    def h(self, cid, text, tag='h2', css=None, inter=None):
        return self.node('e-heading', cid, cfg={'title': text, 'tag': tag}, css=css, inter=inter)

    def p(self, cid, text, css=None, inter=None):
        return self.node('e-paragraph', cid, cfg={'paragraph': text}, css=css, inter=inter)

    def btn(self, cid, text, inter, css=None):
        base = 'padding: 10px 18px; background: #4f46e5; color: #ffffff; border-radius: 8px; cursor: pointer; &.e--selected { background: #16a34a; } &.e--disabled { background: #9ca3af; cursor: not-allowed; } &:hover { background: #4338ca; }'
        return self.node('e-button', cid, cfg={'text': text}, css=base + ' ' + (css or ''), inter=inter)

COL = 'display: flex; flex-direction: column; '
ROW = 'display: flex; flex-direction: row; '
SECTION = COL + 'gap: 24px; padding: 56px 40px; '
CARD = COL + 'gap: 8px; padding: 20px; background: #f3f4f6; border-radius: 12px; cursor: pointer; flex-grow: 1; &.e--selected { background: #dcfce7; border-width: 2px; border-style: solid; border-color: #16a34a; }'

def push(post_id, d, xml):
    r = run('elementor/build-composition', {'post_id': post_id, 'xml_structure': xml, 'element_config': d.config,
            'style': d.style, 'interactions': d.inter, 'mode': 'replace_children'})
    ok = r.get('success')
    print('post', post_id, 'success', ok, 'warnings', json.dumps(r.get('warnings') or r.get('warning_details') or [])[:1500])
    if not ok: print(json.dumps(r)[:2000])
    return r

def landing(pid):
    d = Doc()
    hero = d.box('hero', [
        d.h('hero-title', 'Lumen: the workspace that ships with you', 'h1', 'color: #ffffff; font-size: 44px;', [anim('load', 'slide', 'bottom', 800)]),
        d.p('hero-sub', 'Plan, design and launch from one place. Pick a plan, browse the work, ask us anything.', 'color: #c7d2fe;', [anim('load', 'fade', '', 900, 200)]),
    ], COL + 'gap: 16px; padding: 96px 40px; background: #1e1b4b;')

    plan_cards = []
    for cid, name, monthly, drop, hl in [('starter', 'Starter', 10, 2, ('yearly<1', 'hl_starter')), ('pro', 'Pro', 30, 6, ('yearly>0', 'hl_pro')), ('team', 'Team', 80, 16, None)]:
        inter = [st('compare', hl[1], hl[0], 'load', state='e--selected')] if hl else None
        plan_cards.append(d.box(cid + '-card', [
            d.h(cid + '-name', name, 'h3'),
            d.box(cid + '-price-row', [
                d.h(cid + '-price', str(monthly), 'span', 'font-size: 36px;', [st('compute', 'p_' + cid, '%d-%d*yearly' % (monthly, drop), 'load'), st('bind', 'p_' + cid, None, 'load')]),
                d.p(cid + '-unit', '$ / month'),
            ], ROW + 'gap: 8px; align-items: baseline;'),
        ], CARD + ' cursor: default;', inter))
    pricing = d.box('pricing', [
        d.h('pricing-title', 'Simple pricing', 'h2', inter=[anim('scrollIn', 'fade', '', 600)]),
        d.box('billing-toggle', [
            d.btn('bill-monthly', 'Monthly', [st('set', 'yearly', 0, state='e--selected')]),
            d.btn('bill-yearly', 'Yearly (save 20%)', [st('set', 'yearly', 1, state='e--selected')]),
        ], ROW + 'gap: 8px;'),
        d.p('yearly-note', 'Billed annually. You get 2 months free.', 'color: #16a34a;', [st('show_if', 'yearly', '1', 'load')]),
        d.box('plans', plan_cards, ROW + 'gap: 16px;', [anim('scrollIn', 'slide', 'bottom', 700)]),
    ], SECTION, [st('declare', 'yearly', 0, 'load')])

    items = [('g1', 'Brand refresh', 'design'), ('g2', 'Mobile app', 'dev'), ('g3', 'Launch campaign', 'marketing'),
             ('g4', 'Design system', 'design'), ('g5', 'API platform', 'dev'), ('g6', 'Newsletter', 'marketing')]
    cards = [d.box(cid, [d.h(cid + '-t', title, 'h3'), d.p(cid + '-c', cat.title())], CARD + ' cursor: default; flex-basis: 30%;',
                   [st('show_if', 'filter', 'all,' + cat, 'load'), anim('scrollIn', 'scale', '', 500)]) for cid, title, cat in items]
    gallery = d.box('gallery', [
        d.h('gallery-title', 'Recent work', 'h2'),
        d.box('filters', [d.btn('f-' + k, k.title(), [st('set', 'filter', k, state='e--selected')]) for k in ['all', 'design', 'dev', 'marketing']], ROW + 'gap: 8px;'),
        d.box('gallery-grid', cards, ROW + 'gap: 16px; flex-wrap: wrap;'),
    ], SECTION, [st('declare', 'filter', 'all', 'load')])

    faqs = [('q1', 'Can I change plans later?', 'Yes, upgrade or downgrade any time.'), ('q2', 'Is there a free trial?', 'Every plan includes 14 days free.'),
            ('q3', 'Do you offer refunds?', 'Full refund within 30 days.'), ('q4', 'Can I invite my team?', 'Team plan includes unlimited seats.')]
    faq_items = [d.box(cid, [d.h(cid + '-q', q, 'h3'), d.p(cid + '-a', a, inter=[st('show_if', 'open', '@parent', 'load')])],
                       CARD + ' &.e--expanded { background: #e0e7ff; }', [st('pick', 'open', 1, state='e--expanded')]) for cid, q, a in faqs]
    faq = d.box('faq', [
        d.h('faq-title', 'Questions', 'h2'),
        d.box('faq-controls', [d.btn('expand-all', 'Expand all', [st('fill', 'open', '*')]), d.btn('collapse-all', 'Collapse all', [st('reset', 'all')])], ROW + 'gap: 8px;'),
        d.box('faq-list', faq_items, COL + 'gap: 12px;'),
    ], SECTION, [st('declare', 'faqscope', 'x', 'load')])
    return d, hero + pricing + gallery + faq

def builder(pid):
    d = Doc()
    steps = [('1', 'Choose your role', [d.btn('role-' + r.lower(), r, [st('set', 'role', r, state='e--selected')]) for r in ['Designer', 'Developer', 'Marketer']]),
             ('2', 'Pick your focus', [d.p('focus-copy', 'We will tailor templates to your role.')]),
             ('3', 'Confirm', [d.box('confirm-row', [d.p('confirm-lbl', 'You chose:'), d.h('confirm-role', 'Not chosen', 'span', inter=[st('bind', 'role', None, 'load')])], ROW + 'gap: 8px;')])]
    panels = [d.box('panel-' + n, [d.h('panel-t' + n, t, 'h3')] + body, COL + 'gap: 12px; padding: 20px; background: #f3f4f6; border-radius: 12px;', [st('show_if', 'step', n, 'load')]) for n, t, body in steps]
    dots = [d.h('dot' + n, n, 'span', 'width: 32px; height: 32px; text-align: center; border-radius: 16px; background: #e5e7eb; &.e--selected { background: #4f46e5; color: #ffffff; }', [st('compare', 'dk' + n, 'step>=' + n, 'load', state='e--selected')]) for n in '123']
    wizard = d.box('wizard', [
        d.h('wiz-title', 'Get started', 'h2', inter=[anim('load', 'fade', '', 600)]),
        d.box('progress', dots + [d.p('step-lbl', 'Step'), d.h('step-num', '1', 'span', inter=[st('bind', 'step', None, 'load')]), d.p('step-of', 'of 3')], ROW + 'gap: 8px; align-items: center;'),
        d.box('panels', panels, COL),
        d.box('wiz-nav', [d.btn('wiz-back', 'Back', [st('step', 'step', -1, min=1, max=3)]), d.btn('wiz-next', 'Next', [st('step', 'step', 1, min=1, max=3)])], ROW + 'gap: 8px;'),
    ], SECTION, [st('declare', 'step', 1, 'load'), st('declare', 'role', 'Not chosen', 'load')])

    addons = [('a1', 'Analytics', 20), ('a2', 'Priority support', 35), ('a3', 'Extra storage', 15), ('a4', 'Automations', 40)]
    cards = [d.box(cid, [d.h(cid + '-t', n, 'h3'), d.p(cid + '-p', '$%d / seat' % price)], CARD, [st('pick', 'picked', price)]) for cid, n, price in addons]
    cart = d.box('cart', [
        d.h('cart-title', 'Configure your plan', 'h2', inter=[anim('scrollIn', 'fade', '', 600)]),
        d.box('addons', cards, ROW + 'gap: 12px;', [anim('scrollIn', 'slide', 'bottom', 700)]),
        d.box('seats', [d.p('seats-lbl', 'Seats'), d.btn('seat-dec', '-', [st('step', 'qty', -1, min=1, max=10)]), d.h('seat-num', '1', 'span', inter=[st('bind', 'qty', None, 'load')]), d.btn('seat-inc', '+', [st('step', 'qty', 1, min=1, max=10)])], ROW + 'gap: 12px; align-items: center;'),
        d.box('free-setup', [d.p('free-copy', 'Free onboarding unlocks at $60 / month')], CARD + ' cursor: default;', [st('compare', 'free', 'total>=60', 'load', state='e--selected')]),
        d.box('summary', [d.p('sum-lbl', 'Monthly total ($):'), d.h('sum-total', '0', 'span', 'font-size: 32px;', [st('bind', 'total', None, 'load')]), d.p('sum-budget', '(budget $150)')],
              ROW + 'gap: 12px; align-items: baseline; padding: 20px; background: #dcfce7; border-radius: 12px; &.e--expanded { background: #fecaca; }', [st('compare', 'over', 'total>budget', 'load', state='e--expanded')]),
        d.btn('cart-reset', 'Reset', [st('reset', 'all')]),
    ], SECTION, [st('declare', 'qty', 1, 'load'), st('declare', 'budget', 150, 'load'), st('compute', 'total', 'picked*qty', 'load')])
    return d, wizard + cart

if __name__ == '__main__':
    out = {}
    for title, fn in [('Lumen Landing', landing), ('Build your kit', builder)]:
        page = run('elementor/create-page', {'title': title, 'template': 'elementor_canvas'})
        pid = page['id']
        d, xml = fn(pid)
        push(pid, d, xml)
        pub = run('elementor/publish-document', {'post_id': pid})
        print('publish', json.dumps(pub)[:300])
        out[title] = pid
    json.dump(out, open('/tmp/poc/pages.json', 'w'))
    print(out)
