import json, http.cookiejar, urllib.request, urllib.parse
BASE='http://127.0.0.1:9400'
jar=http.cookiejar.CookieJar()
op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
def _get(url):
    return op.open(url,timeout=600).read().decode()
op.open(BASE+'/wp-admin/',timeout=600).read()
NONCE=_get(BASE+'/wp-admin/admin-ajax.php?action=rest-nonce')
def call(tool,inp):
    req=urllib.request.Request(BASE+'/?rest_route=/elementor/v1/mcp-proxy',data=json.dumps({'tool':tool,'input':inp}).encode(),headers={'Content-Type':'application/json','X-WP-Nonce':NONCE})
    try:
        return json.loads(op.open(req,timeout=900).read().decode())
    except urllib.error.HTTPError as e:
        return {'http_error':e.code,'body':e.read().decode()[:2000]}
def resource(uri):
    req=urllib.request.Request(BASE+'/?rest_route=/elementor/v1/mcp-proxy&uri='+urllib.parse.quote(uri),headers={'X-WP-Nonce':NONCE})
    return op.open(req,timeout=600).read().decode()
def raw(post_id):
    req=urllib.request.Request(BASE+'/?rest_route=/poc/v1/data/%d'%post_id,headers={'X-WP-Nonce':NONCE})
    return json.loads(op.open(req,timeout=600).read().decode())
def ability(ability_id,inp):
    req=urllib.request.Request(BASE+'/?rest_route=/wp-abilities/v1/abilities/'+ability_id+'/run',data=json.dumps({'input':inp}).encode(),headers={'Content-Type':'application/json','X-WP-Nonce':NONCE})
    try:
        return json.loads(op.open(req,timeout=900).read().decode())
    except urllib.error.HTTPError as e:
        return {'http_error':e.code,'body':e.read().decode()[:2000]}
def run(ability_id,inp):
    req=urllib.request.Request(BASE+'/?rest_route=/poc/v1/run',data=json.dumps({'ability':ability_id,'input':inp}).encode(),headers={'Content-Type':'application/json','X-WP-Nonce':NONCE})
    try:
        return json.loads(op.open(req,timeout=900).read().decode())
    except urllib.error.HTTPError as e:
        return {'http_error':e.code,'body':e.read().decode()[:2000]}
