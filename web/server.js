import {createServer} from 'node:http';
import {isIP} from 'node:net';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {pathToFileURL} from 'node:url';

const mime = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.json':'application/json', '.png':'image/png'};
export function makeServer() {
  return createServer(async (req,res) => {
    try {
      const url = new URL(req.url,'http://localhost');
      const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      const type = mime[extname(name)];
      if (!type || !/^(?:index\.html|(?:src|data|res\/assets\/icons|tests\/e2e)\/[a-zA-Z0-9_./-]+)$/.test(name) || name.includes('..')) {
        throw new Error('Unsupported path');
      }
      const data = await readFile(new URL(name,import.meta.url));
      res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'});
      res.end(data);
    } catch { res.writeHead(404); res.end('Not found'); }
  });
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const host = process.argv[2] || '127.0.0.1';
  const portText = process.argv[3] || process.env.PORT || '8080';
  const port = Number(portText);
  const ipVersion = isIP(host);
  if (!ipVersion || !/^\d+$/.test(portText) || port < 1 || port > 65535) {
    console.error('Expected an IPv4 or IPv6 address and a port from 1 to 65535.');
    process.exitCode = 1;
  } else {
    const urlHost = ipVersion === 6 ? '[' + host + ']' : host;
    makeServer().listen(port, host, () => console.log('WortDuell: http://' + urlHost + ':' + port + '/'));
  }
}
