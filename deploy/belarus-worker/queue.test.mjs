import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {readSummary,send} from './queue.mjs';

test('uses countTruck exclusively and preserves zero',()=>{
  const ports = ['А','Б'];
  const a = {name:'А', countTruck:0, truckLastDay:800, countCar:200};
  const b = {name:'б', countTruck:'263'};
  assert.deepEqual(readSummary({result:[b,a]},ports),[{port:'А',trucks:0},{port:'Б',trucks:263}]);
  for(const result of [[a],[a,b,b],[a,{...b,countTruck:null}],[a,{...b,countTruck:'—'}],[a,{...b,countTruck:1.5}]]){
    assert.equal(readSummary({result},ports),null);
  }
});

test('relay authenticates both path and exact UTF-8 body',async t=>{
  const key='fixture';
  t.mock.method(globalThis,'fetch',async (url, options)=>{
    const {body,headers,method,redirect}=options;
    const path='/integrations/belarus-queue/finish/';
    assert.equal(url,'https://truck.diwuzhou.cn'+path);
    assert.equal(redirect,'error');
    const message=[headers['X-Europe-Timestamp'],method,path,body].join('\n');
    assert.equal(createHmac('sha256',key).update(message).digest('hex'),headers['X-Europe-Signature']);
    return Response.json({status:'success'});
  });
  assert.equal((await send(key,'finish',{port:'Брест'})).status,'success');
});
