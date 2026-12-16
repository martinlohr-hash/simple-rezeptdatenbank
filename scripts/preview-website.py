"""Local website preview with clean URLs and an optional isolated mock signup."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse
import argparse, json
p=argparse.ArgumentParser();p.add_argument('--mock-signup',action='store_true');p.add_argument('--port',type=int,default=8768);args=p.parse_args()
root=Path(__file__).resolve().parents[1]/'website'
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(root),**kw)
 def do_GET(self):
  path=urlparse(self.path).path
  if args.mock_signup and (path=='/landing.js' or path.startswith('/assets/landing.') and path.endswith('.js')):
   body=(root/path.lstrip('/')).read_text().replace('https://edtstcwavqaekjsyhtbv.supabase.co/functions/v1/bildad-waitlist','/__test-waitlist').encode()
   self.send_response(200);self.send_header('Content-Type','application/javascript');self.end_headers();self.wfile.write(body);return
  if path not in ['/'] and not Path(path).suffix and (root/(path.lstrip('/')+'.html')).exists():self.path=path+'.html'
  super().do_GET()
 def do_POST(self):
  if not args.mock_signup or self.path!='/__test-waitlist':self.send_error(404);return
  data=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
  email=data.get('email','')
  if not email.endswith('@example.invalid'):self.send_error(400,'Use reserved test addresses only');return
  self.send_response(502 if email.startswith('error') else 200);self.send_header('Content-Type','application/json');self.end_headers()
  self.wfile.write(json.dumps({'ok':True,'already_confirmed':email.startswith('confirmed')}).encode())
ThreadingHTTPServer(('127.0.0.1',args.port),Handler).serve_forever()
