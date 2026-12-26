import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {makeServer} from '../../server.js';
test('HTTP sunucusu HTML, modül, CSS ve JSON dosyalarını sunar',async t=>{
  const server=makeServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port+'/';
  const page=await (await fetch(base)).text();
  assert.match(page,/type="module"/);
  for(const dir of ['src','data']){
    for(const f of await readdir(new URL('../../'+dir+'/',import.meta.url),{recursive:true})){
      if(!/\.(js|css|json)$/.test(f))continue;
      const response=await fetch(base+dir+'/'+f.replaceAll('\\','/'));
      assert.equal(response.status,200,f);
      assert.ok((await response.text()).length);
    }
  }
});
