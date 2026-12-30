import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {readArchive,readSummary,send} from './queue.mjs';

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

const ports = ['Бенякони','Берестовица','Брест','Брузги','Григоровщина','Каменный Лог','Козловичи'];
const keys = ['benekainys','berestovitsa','brest','bruzgi','grigorov','stone_log','kozlovichi'];
const midnight = Date.parse('2026-12-29T21:00:00Z');
const fixture = () => Object.fromEntries(keys.map((key,i)=>[key,{
  timestamps:[midnight-7200000,midnight], labels:['29 Dec, 22:00','30 Dec, 00:00'],
  trucks:[405,[460,0,null,0,285,440,390][i]],cars:[999,999]
}]));

test('single Minsk slot, no unverified zeroes or car counts',()=>{
  const data=readArchive(fixture(),ports,midnight+15*60000);
  assert.equal(data.observed_at,'2026-12-29T21:00:00.000Z');
  assert.deepEqual(data.rows.map(r=>r.trucks),[460,null,null,null,285,440,390]);
});
test('reject yesterday, duplicate slots, inconsistent labels or missing data',()=>{
  for (const patch of [s=>s.timestamps[1]-=7200000,s=>s.timestamps[0]=midnight,
    s=>s.labels[1]='30 Dec, 02:00',s=>s.trucks.pop(),s=>s.trucks[1]=-1]){
    const data=fixture();
    patch(data.stone_log);
    assert.throws(()=>readArchive(data,ports,midnight+5*60000));
  }
  assert.throws(()=>readArchive(fixture(),ports,midnight+7200000),/archive_pending/);
});
