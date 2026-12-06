// Figure 7. Keep the displayed cost rounded, but compare unrounded budgets.
(() => {
  const data=JSON.parse(document.getElementById('frontier-data').textContent);
  const plot=document.getElementById('frontier-plot'), readout=document.getElementById('readout');
  const color='#096fbe', base='#536985';
  let selected=data.findIndex(d=>d[0]==='Sonnet 5.5'&&d[3]==='capped'), width=0;
  const label=d=>(d[3]==='aspire'?'ASPIRE':'RALLY-Bob')+' · '+d[0]+
    (d[3]==='extended'?' · extended':d[3]==='capped'?' · ≤8 repairs':'');
  const money=n=>'$'+n.toFixed(2);
  const picker=document.createElement('select');
  picker.setAttribute('aria-label','Choose a harness, model and repair budget');
  data.map((d,i)=>({d,i})).sort((a,b)=>a.d[2]-b.d[2]).forEach(({d,i})=>picker.add(new Option(label(d),i)));
  const metrics=document.createElement('strong');
  // Let the selected label wrap on phones while keeping the native select.
  const control=document.createElement('span'), currentLabel=document.createElement('span');
  control.className='model-picker';
  currentLabel.setAttribute('aria-hidden','true');
  control.append(currentLabel,picker);
  readout.append(control,metrics);
  function select(i){
    selected=i;
    const d=data[i];
    picker.value=String(i);
    currentLabel.textContent=label(d);
    metrics.textContent=d[1].toFixed(1)+'% success · '+money(d[2])+' per task';
    plot.querySelectorAll('.model-point').forEach((el,j)=>{
      el.classList.toggle('chosen',j===i);
      el.setAttribute('aria-pressed',String(j===i));
    });
  }
  picker.addEventListener('change',()=>select(Number(picker.value)));
  function draw(){
    const w=plot.clientWidth;
    if(w<120||w===width)return;
    width=w;
    const small=w<520,h=small?295:Math.min(425,Math.round(w*.43)+35);
    const left=small?38:52, right=w-(small?20:32), top=32, bottom=h-53;
    const x=n=>left+(Math.log10(n)+1)*(right-left)/3;
    const y=n=>bottom-(bottom-top)*n/100;
    const el=(tag,attrs,content='')=>'<'+tag+' '+attrs+'>'+content+'</'+tag+'>';
    const text=(x,y,t,anchor='middle')=>el('text','x="'+x+'" y="'+y+'" text-anchor="'+anchor+'"',t);
    const path=(d,attr)=>el('path','d="'+d+'" fill="none" '+attr);
    let svg=text(1,14,'Success (%)','start');
    for(let t=0;t<=100;t+=20){
      svg+=path('M'+left+' '+y(t)+'H'+right,'stroke="#dbe6ef"')+text(left-8,y(t)+4,t,'end');
    }
    for(const t of (small?[.1,1,10,100]:[.1,.3,1,3,10,30,100])){
      svg+=path('M'+x(t)+' '+top+'V'+bottom,'stroke="#e6ebf0" stroke-dasharray="3 4"')+text(x(t),bottom+19,'$'+t);
    }
    svg+=text((left+right)/2,h-5,'API cost per task (log scale)');
    function frontier(rows,ref){
      const sorted=rows.slice().sort((a,b)=>a[2]-b[2]);let best=-1,line='';
      for(const [,score,cost] of sorted){
        if(score<=best)continue;
        line+=line?'H'+x(cost)+'V'+y(score):'M'+x(cost)+' '+y(score);
        best=score;
      }
      return path(line+'H'+right,'class="front-line" stroke="'+(ref?base:color)+'" stroke-width="'+(ref?2.2:3)+'" stroke-linejoin="round" '+(ref?'stroke-dasharray="6 5"':''));
    }
    svg+=frontier(data,false)+frontier(data.filter(d=>d[3]==='aspire'),true);
    data.forEach((d,i)=>{
      const [name,score,cost,mode]=d;
      const marker=mode==='aspire'?el('circle','r="5.7" fill="'+base+'" stroke="#fff" stroke-width="1.6"'):
        el('path','d="M0 -7 7 0 0 7 -7 0Z" fill="'+(mode==='extended'?'#fff':color)+'" stroke="'+color+'" stroke-width="2"');
      const title=label(d)+' · '+score.toFixed(1)+'% · '+money(cost);
      svg+=el('g','class="model-point" tabindex="0" focusable="true" role="button" aria-label="'+title+'" transform="translate('+x(cost)+' '+y(score)+')"',
        el('circle','class="hit-ring" r="11"')+marker);
    });
    plot.innerHTML='<svg viewBox="0 0 '+w+' '+h+'" role="group" aria-label="Success on LIBERO-Pro Goal by API cost per task">'+svg+'</svg>';
    plot.querySelectorAll('.model-point').forEach((point,i)=>{
      point.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')select(i);});
      for(const event of ['focus','click'])point.addEventListener(event,()=>select(i));
      point.addEventListener('keydown',e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();select(i);}
      });
    });
    select(selected);
  }
  draw();
  new ResizeObserver(draw).observe(plot);
  const figure=plot.closest('figure');
  const reveal=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting)){figure.classList.add('plotted');reveal.disconnect();}
  },{threshold:.1});
  reveal.observe(figure);
})();
