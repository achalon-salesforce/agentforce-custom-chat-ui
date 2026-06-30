#!/usr/bin/env python3
"""
Local dev server for the SmartTeach Support drawer.

Serves static files from the project root and proxies /sts-api/* to the
Salesforce Agent API, swapping in a bearer token. The browser only ever talks
to localhost so there's no CORS to fight.

Run from project root:
    python3 scripts/dev-server.py
Then open http://localhost:8765/preview/index.html

Reads OAuth config from environment so secrets aren't checked in:
    SF_MY_DOMAIN, SF_CONSUMER_KEY, SF_CONSUMER_SECRET, SF_AGENT_API_HOST
or, if those aren't set, falls back to values inlined here for the may-golden
demo org. Never commit real credentials.
"""

import http.server
import json
import os
import socketserver
import ssl
import sys
import time
import urllib.parse
import urllib.request

# --- config ---------------------------------------------------------------

PORT = 8765

CONFIG = {
    'my_domain': os.environ.get('SF_MY_DOMAIN', ''),
    'agent_api_host': os.environ.get('SF_AGENT_API_HOST', 'https://api.salesforce.com'),
    'consumer_key': os.environ.get('SF_CONSUMER_KEY', ''),
    'consumer_secret': os.environ.get('SF_CONSUMER_SECRET', ''),
}

if not all([CONFIG['my_domain'], CONFIG['consumer_key'], CONFIG['consumer_secret']]):
    print(
        'ERROR: SF_MY_DOMAIN, SF_CONSUMER_KEY, and SF_CONSUMER_SECRET must be set.\n'
        '  export SF_MY_DOMAIN="https://your-domain.my.salesforce.com"\n'
        '  export SF_CONSUMER_KEY="..."\n'
        '  export SF_CONSUMER_SECRET="..."\n'
        '(see .env.example)',
        file=sys.stderr,
    )
    sys.exit(1)

PROXY_PREFIX = '/sts-api/'

# --- token cache ----------------------------------------------------------

_token = {'value': None, 'expires_at': 0}

def get_token() -> str:
    if _token['value'] and time.time() < _token['expires_at']:
        return _token['value']
    body = urllib.parse.urlencode({
        'grant_type': 'client_credentials',
        'client_id': CONFIG['consumer_key'],
        'client_secret': CONFIG['consumer_secret'],
    }).encode()
    req = urllib.request.Request(
        f"{CONFIG['my_domain']}/services/oauth2/token",
        data=body,
        method='POST',
        headers={'Content-Type': 'application/x-www-form-urlencoded'},
    )
    with urllib.request.urlopen(req, timeout=15) as r:
        data = json.loads(r.read())
    _token['value'] = data['access_token']
    _token['expires_at'] = time.time() + 25 * 60
    print(f"[proxy] minted token, expires in 25 min", file=sys.stderr)
    return _token['value']

# --- handler --------------------------------------------------------------

class Handler(http.server.SimpleHTTPRequestHandler):

    def do_GET(self):
        if self.path == '/sts-api/token':
            try:
                token = get_token()
                self._send_json(200, {'access_token': token})
            except Exception as e:
                self._send_json(500, {'error': str(e)})
            return
        if self.path.startswith('/sts-api/kav/'):
            kav_id = self.path[len('/sts-api/kav/'):]
            try:
                token = get_token()
                url = f"{CONFIG['my_domain']}/services/data/v66.0/sobjects/Knowledge__kav/{kav_id}?fields=Title,UrlName"
                req = urllib.request.Request(url, headers={'Authorization': f'Bearer {token}', 'Accept': 'application/json'})
                with urllib.request.urlopen(req, timeout=10) as r:
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/json')
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.end_headers()
                    self.wfile.write(r.read())
            except Exception as e:
                self._send_json(500, {'error': str(e)})
            return
        if self.path.startswith(PROXY_PREFIX):
            return self._proxy('GET')
        return super().do_GET()

    def do_POST(self):
        if self.path.startswith(PROXY_PREFIX):
            return self._proxy('POST')
        self.send_error(405, 'POST only allowed on /sts-api/*')

    def do_DELETE(self):
        if self.path.startswith(PROXY_PREFIX):
            return self._proxy('DELETE')
        self.send_error(405)

    def _proxy(self, method: str):
        path_after_prefix = self.path[len(PROXY_PREFIX):]
        target_url = f"{CONFIG['agent_api_host']}/einstein/ai-agent/v1/{path_after_prefix}"

        try:
            token = get_token()
        except Exception as e:
            self._send_json(500, {'error': f'token mint failed: {e}'})
            return

        body = None
        content_length = int(self.headers.get('Content-Length') or 0)
        if content_length:
            body = self.rfile.read(content_length)

        req = urllib.request.Request(
            target_url,
            data=body,
            method=method,
            headers={
                'Authorization': f'Bearer {token}',
                'Content-Type': 'application/json',
                'Accept': 'application/json',
            },
        )
        if 'x-session-end-reason' in {k.lower() for k in self.headers.keys()}:
            req.add_header('x-session-end-reason',
                self.headers.get('x-session-end-reason') or 'UserRequest')

        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                payload = r.read()
                self.send_response(r.status)
                self.send_header('Content-Type', r.headers.get('Content-Type', 'application/json'))
                self.send_header('Content-Length', str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)
                print(f"[proxy] {method} {target_url} -> {r.status}", file=sys.stderr)
        except urllib.error.HTTPError as e:
            err_body = e.read()
            self.send_response(e.code)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(err_body)))
            self.end_headers()
            self.wfile.write(err_body)
            print(f"[proxy] {method} {target_url} -> {e.code} {err_body[:200]!r}", file=sys.stderr)

    def _send_json(self, status: int, payload: dict):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        sys.stderr.write(f"[http] {self.address_string()} - {fmt % args}\n")


if __name__ == '__main__':
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('', PORT), Handler) as httpd:
        print(f"SmartTeach Support dev server: http://localhost:{PORT}/preview/index.html")
        print(f"Proxy prefix: {PROXY_PREFIX} -> {CONFIG['agent_api_host']}/einstein/ai-agent/v1/")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print('\nShutting down.')
