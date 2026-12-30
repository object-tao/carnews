// All parsing stays in the browser. The admin submits only the reviewed fields.
(() => {
  'use strict';
  function setup() {
    const sheet = document.querySelector('[data-queue-sheet]');
    const admin = document.querySelector('[data-queue-admin]');
    if (!sheet && !admin) return;
    const el = id => document.getElementById(id);
    const ports = admin ? JSON.parse(el('queue-names').textContent)
      : Array.from(document.querySelectorAll('input[data-port]'), e=>[e.dataset.port,e.dataset.cn]);
    const fields = ports.map((_,i)=>el((admin ? 'id_port_' : 'truck-')+i));
    const clock = el(admin ? 'id_observed' : 'queue-time');
    const normalize = s=>s.trim().toLowerCase().replace(/\s+/g,' ');
    const names = new Map();
    ports.forEach(([ru,cn],i)=>{names.set(normalize(ru),i); names.set(cn,i);});
    // Official page translated by the browser. Keep canonical port names on output.
    for (const [label,ru] of Object.entries({
      '贝尼亚科尼':'Бенякони', '格里戈罗夫什奇纳':'Григоровщина', '卡缅尼·洛格':'Каменный Лог',
      '科兹洛维奇家族':'Козловичи'
    })) if (names.has(normalize(ru))) names.set(label,names.get(normalize(ru)));
    const valid = s=>/^\d{1,6}$/.test(s) && Number(s)<=100000;
    function parse(raw) {
      const lines = raw.split(/\r?\n/).filter(s=>s.trim());
      if (lines.length>30) throw Error('请只粘贴七个口岸的汇总表。');
      const first = lines[0]?.match(/^明斯克时间[ \t]+(\d{4}-\d\d-\d\d \d\d:\d\d)$/);
      if (first) lines.shift();
      const matrix = lines.map(line=>line.split('\t').map(normalize));
      const headers = matrix.shift() || [];
      const cols = headers.map((s,i)=>/^(?:грузовые(?: автомобили| авто| тс)?|грузовики|фуры|количество грузовых автомобилей|货车(?:（辆）)?|排队货车(?:（辆）)?)$/.test(s)?i:-1).filter(i=>i>=0);
      // Icon headers lose their labels when copied. Only prefill the reviewed seven-column layout.
      const icons = headers.length===7 && /^(名称|наименование|название|пункт пропуска)$/.test(headers[0])
        && headers.slice(1,5).every(s=>!s) && /^(zo内车辆总数|всего тс в зо|всего тс)$/.test(headers[5])
        && /^(优先事项|приоритет|приоритеты|льготы)$/.test(headers[6]);
      if (icons) cols.push(2);
      if (cols.length!==1 || headers.length<2) throw Error('请复制带有货车列表头的表格（以制表符分列），或按口岸逐项填写。');
      const counts = new Map();
      for (const row of matrix) {
        const portsFound = row.filter(x=>names.has(x));
        if (!portsFound.length) continue;
        const i = names.get(portsFound[0]);
        if (portsFound.length!==1 || counts.has(i) || row.length!==headers.length)
          throw Error('口岸重复或表格列数不一致，请核对。');
        if (icons) {
          const values = row.slice(1).map(s=>/^\d{1,3} \d{3}$/.test(s) ? s.replace(' ','') : s);
          if (!names.has(row[0]) || !values.every(valid) ||
              values.slice(0,4).reduce((sum,n)=>sum+Number(n),0)!==Number(values[4]))
            throw Error('车型分项与车辆总数不符，请逐项核对。');
        }
        let v = row[cols[0]];
        if (/^\d{1,3} \d{3}$/.test(v)) v=v.replace(' ','');
        if (!valid(v)) throw Error(ports[i][1]+'的货车数缺失或无效，请核对。');
        counts.set(i, Number(v));
      }
      if (counts.size!==ports.length) throw Error('未识别全部七个口岸。请检查表头、口岸名称和货车数量。');
      return {counts, icons, stamp:first?.[1]};
    }
    el('queue-parse').addEventListener('click',()=>{
      if (admin) el('id_confirm').checked=false;
      const msg=el('queue-message');
      try {
        const {counts,icons,stamp}=parse(el('queue-paste').value);
        fields.forEach((f,i)=>{f.value=counts.get(i);});
        if (admin) el('id_screenshot').checked=false;
        clock.value=stamp ? (admin ? stamp : stamp.replace(' ','T')) : '';
        msg.textContent='已识别七项，合计 '+fields.reduce((sum,f)=>sum+Number(f.value),0)+' 辆。'+
          (icons ? '请确认名称后第 2 个数字对应货车图标。' : '') + (stamp ? '请复核时间和数量。' : '请填写官网读取时间。');
        if (sheet) update();
      } catch (e) {msg.textContent=e.message+' 未改动已填数字。';}
    });
    if (!sheet) return;
    const now = ()=>new Date(Date.now()+3*3600000).toISOString().slice(0,16);
    function update() {
      const ready = fields.filter(f=>valid(f.value));
      const total=ready.reduce((s,f)=>s+Number(f.value),0);
      el('queue-count').textContent='已填写 '+ready.length+' / '+ports.length+' 个口岸';
      el('queue-total').textContent=ready.length ? (ready.length===ports.length?'合计 ':'已填小计 ')+total.toLocaleString('zh-CN')+' 辆' : '等待填写';
      const stamp = Date.parse(clock.value+'+03:00');
      const ok = Number.isFinite(stamp) && stamp<=Date.now() && stamp>=Date.now()-86400000;
      el('queue-beijing').textContent=ok ? '北京时间 '+new Date(stamp+8*3600000).toISOString().slice(0,16).replace('T',' ') : '请选择过去 24 小时内的实际读取时间。';
      el('queue-copy').disabled=ready.length!==ports.length || !ok;
      el('queue-result').textContent='';
      el('queue-share').hidden=true;
    }
    el('queue-now').addEventListener('click',()=>{clock.value=now();update();});
    for (const field of [...fields,clock]) field.addEventListener('input',update);
    el('queue-copy').addEventListener('click',async()=>{
      update();
      if (el('queue-copy').disabled) return;
      const output = el('queue-share');
      output.value=['明斯克时间 '+clock.value.replace('T',' '),'口岸\t货车（辆）',
        ...fields.map((field,i)=>ports[i][0]+'\t'+Number(field.value))].join('\n');
      output.hidden=false;
      try {
        await navigator.clipboard.writeText(output.value);
        el('queue-result').textContent='已复制。请连同官网汇总截图一起发给管理员核对。';
      } catch {
        output.select();
        el('queue-result').textContent='请手动复制下方文字。';
      }
    });
    update();
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',setup);
  else setup();
})();
