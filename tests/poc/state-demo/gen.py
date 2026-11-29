import json
S=lambda v:{"$$type":"string","value":v}
def item(trigger,action,key,value=None):
    sa={"action":S(action),"key":S(key)}
    if value is not None: sa["value"]=S(value)
    return {"$$type":"interaction-item","value":{"trigger":S(trigger),"state_action":{"$$type":"state-action","value":sa}}}
def inter(*items): return json.dumps({"items":list(items),"version":1})
def style(cid,props,state=None):
    return {cid:{"id":cid,"label":"local","type":"class","variants":[{"meta":{"breakpoint":"desktop","state":state},"props":props}]}}
def size(n): return {"$$type":"size","value":{"size":n,"unit":"px"}}
def color(c): return {"$$type":"color","value":c}
def bg(c): return {"$$type":"background","value":{"color":color(c)}}
def cls(c): return {"$$type":"classes","value":[c]}
def box(i,children,interactions=None,styles=None,css=None):
    el={"id":i,"elType":"e-div-block","settings":{"classes":cls(css) if css else {"$$type":"classes","value":[]}},"elements":children,"isInner":False,"styles":styles or {},"editor_settings":[],"version":"0.0"}
    if interactions: el["interactions"]=interactions
    return el
def heading(i,text,interactions=None):
    el={"id":i,"elType":"widget","widgetType":"e-heading","settings":{"title":{"$$type":"escaped-html","value":text},"tag":S("h2")},"elements":[],"isInner":False,"styles":{},"editor_settings":[],"version":"0.0"}
    if interactions: el["interactions"]=interactions
    return el
def button(i,text,interactions):
    return {"id":i,"elType":"widget","widgetType":"e-button","settings":{"text":{"$$type":"escaped-html","value":text}},"elements":[],"isInner":False,"styles":{},"editor_settings":[],"interactions":interactions,"version":"0.0"}
def counter(n):
    return box("cnt"+n,[
        heading("num"+n,"0",inter(item("load","bind","count"))),
        box("row"+n,[
            button("inc"+n,"+",inter(item("click","step","count","1"))),
            button("dec"+n,"-",inter(item("click","step","count","-1"))),
        ],styles=style("e-row"+n+"-a",{"display":S("flex"),"gap":size(8)}),css="e-row"+n+"-a")
    ],interactions=inter(item("load","declare","count","0")),
      styles=style("e-cnt"+n+"-a",{"padding":size(16),"margin":size(8),"background":bg("#eef2ff")}),css="e-cnt"+n+"-a")
card_styles={}
card_styles.update(style("e-card-a",{"padding":size(24),"margin":size(8),"background":bg("#f3f4f6"),"cursor":S("pointer")}))
card_styles["e-card-a"]["variants"].append({"meta":{"breakpoint":"desktop","state":"e--selected"},"props":{"background":bg("#16a34a")}})
card=box("card1",[heading("cardt","Click to select")],interactions=inter(item("click","toggle","selected")),styles=card_styles,css="e-card-a")
data=[counter("1"),counter("2"),card]

def hbox(i,children,css_id,props,interactions=None,extra_variants=None):
    st=style(css_id,props)
    for v in extra_variants or []: st[css_id]["variants"].append(v)
    return box(i,children,interactions=interactions,styles=st,css=css_id)
def variant(state,props): return {"meta":{"breakpoint":"desktop","state":state},"props":props}
def sbutton(i,text,interactions,css_id):
    b=button(i,text,interactions)
    b["settings"]["classes"]=cls(css_id)
    b["styles"]=style(css_id,{"padding":size(8),"background":bg("#4f46e5"),"color":color("#ffffff")})
    b["styles"][css_id]["variants"].append(variant("e--disabled",{"background":bg("#9ca3af"),"cursor":S("not-allowed")}))
    return b
def item_card(n,name,price):
    cid="e-pcard%s-a"%n
    return hbox("pc"+n,[heading("pn"+n,name),heading("pp"+n,"$"+price)],cid,
        {"padding":size(16),"margin":size(8),"background":bg("#f3f4f6"),"cursor":S("pointer")},
        interactions=inter(item("click","pick","picked",price)),
        extra_variants=[variant("e--selected",{"background":bg("#16a34a")})])
def with_params(it,**kw):
    for k,v in kw.items(): it["value"]["state_action"]["value"][k]=S(v)
    return it
cards=hbox("cards",[item_card("1","Venue","100"),item_card("2","Music","80"),item_card("3","Cake","40"),item_card("4","Photos","60")],"e-cards-a",{"display":S("flex")})
stepper=hbox("stp",[
    sbutton("gdec","-",inter(with_params(item("click","step","guests","-1"),min="1",max="6")),"e-gdec-a"),
    heading("gnum","2",inter(item("load","bind","guests"))),
    sbutton("ginc","+",inter(with_params(item("click","step","guests","1"),min="1",max="6")),"e-ginc-a")],
    "e-stp-a",{"display":S("flex"),"gap":size(12),"padding":size(8)})
summary=hbox("sum",[heading("tlabel","Total ($):"),heading("tnum","0",inter(item("load","bind","total")))],"e-sum-a",
    {"display":S("flex"),"gap":size(12),"padding":size(16),"margin":size(8),"background":bg("#dcfce7")},
    interactions=inter(with_params(item("load","compare","over","total>budget"),state="e--expanded")),
    extra_variants=[variant("e--expanded",{"background":bg("#fecaca")})])
reset=sbutton("rst","Reset",inter(item("click","reset","all")),"e-rst-a")
party=box("pp",[heading("ptitle","Party Planner (budget $400)"),cards,stepper,summary,reset],
    interactions=inter(item("load","declare","guests","2"),item("load","declare","budget","400"),item("load","compute","total","picked*guests")),
    styles=style("e-pp-a",{"padding":size(16)}),css="e-pp-a")
pages=[("State POC","state-poc",data),("Party Planner","party-planner",[party])]
php=r'''<?php
require_once '/wordpress/wp-load.php';
foreach ( json_decode( <<<'JSON'
%s
JSON
, true ) as $page ) {
	$id = wp_insert_post( [ 'post_title' => $page['title'], 'post_status' => 'publish', 'post_type' => 'page', 'post_name' => $page['slug'] ] );
	update_post_meta( $id, '_elementor_data', wp_slash( wp_json_encode( $page['data'] ) ) );
	update_post_meta( $id, '_elementor_edit_mode', 'builder' );
	update_post_meta( $id, '_elementor_template_type', 'wp-page' );
	update_post_meta( $id, '_elementor_version', ELEMENTOR_VERSION );
	update_post_meta( $id, '_wp_page_template', 'elementor_canvas' );
	echo $id . "\\n";
}
'''%json.dumps([{"title":t,"slug":sl,"data":d} for t,sl,d in pages])
bp=json.load(open('tests/playwright/blueprints/local.json'))
bp["preferredVersions"]["php"]="8.3"
bp["landingPage"]="/state-poc/"
bp["steps"]=[s for s in bp["steps"] if not (s.get("command","").find("import-dir")>=0)]
bp["steps"].append({"step":"runPHP","code":php.replace("<?php\n","",1) if False else php})
json.dump(bp,open('tests/poc/state-demo/blueprint.json','w'),indent=1)
