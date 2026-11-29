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
php=r'''<?php
require_once '/wordpress/wp-load.php';
$data = json_decode( <<<'JSON'
%s
JSON
, true );
$id = wp_insert_post( [ 'post_title' => 'State POC', 'post_status' => 'publish', 'post_type' => 'page', 'post_name' => 'state-poc' ] );
update_post_meta( $id, '_elementor_data', wp_slash( wp_json_encode( $data ) ) );
update_post_meta( $id, '_elementor_edit_mode', 'builder' );
update_post_meta( $id, '_elementor_template_type', 'wp-page' );
update_post_meta( $id, '_elementor_version', ELEMENTOR_VERSION );
update_post_meta( $id, '_wp_page_template', 'elementor_canvas' );
echo $id;
'''%json.dumps(data)
bp=json.load(open('tests/playwright/blueprints/local.json'))
bp["preferredVersions"]["php"]="8.3"
bp["landingPage"]="/state-poc/"
bp["steps"]=[s for s in bp["steps"] if not (s.get("command","").find("import-dir")>=0)]
bp["steps"].append({"step":"runPHP","code":php.replace("<?php\n","",1) if False else php})
json.dump(bp,open('blueprint.json','w'),indent=1)
