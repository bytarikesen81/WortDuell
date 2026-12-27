import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { makeServer } from '../../server.js';
test("HTTP server delivers HTML, modules, styles, and JSON", async (text) => {
    const server = makeServer();
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    text.after(() => server.close());
    const baseUrl = 'http://127.0.0.1:' + server.address().port + '/';
    const page = await (await fetch(baseUrl)).text();
    assert.match(page, /type="module"/);
    for (const direction of ['src', 'data']) {
        for (const callback of await readdir(new URL('../../' + direction + '/', import.meta.url), { recursive: true })) {
            if (!/\.(js|css|json)$/.test(callback))
                continue;
            const response = await fetch(baseUrl + direction + '/' + callback.replaceAll('\\', '/'));
            assert.equal(response.status, 200, callback);
            assert.ok((await response.text()).length);
        }
    }
});
