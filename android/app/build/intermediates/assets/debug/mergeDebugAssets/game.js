const TYPES=['red','blue','green','yellow','purple'];
const SIZE=8;
const boardEl=document.getElementById('board');
let board=[],busy=false,score=0,moves=22,level=1,activePower=null;
let goals={},coinCount=120;
let saved=JSON.parse(localStorage.getItem('gemRush')||'{}');
coinCount=saved.coins??coinCount;
let unlocked=saved.unlocked||1;
let inventory=saved.inventory||{bomb:3,hammer:3,shuffle:2};

const levelDefs=[
 [22,1,1,1,1,1],[21,2,2,1,1,1],[20,3,2,2,1,1],[19,4,3,2,2,1],[18,5,3,3,2,2],
 [17,6,4,3,2,2],[16,7,4,3,3,2],[15,8,5,4,3,2],[14,9,5,4,3,3],[13,10,6,5,4,3]
];

function goalForLevel(n){
 const def=levelDefs[(n-1)%levelDefs.length];
 goals={};
 TYPES.slice(0,3+(n>3?1:0)+(n>7?1:0)).forEach((t,i)=>goals[t]=def[i+1]||4);
 moves=def[0];
}
function save(){localStorage.setItem('gemRush',JSON.stringify({coins:coinCount,unlocked,inventory,level}));}
function coinText(){document.getElementById('coinCount').textContent=coinCount;save();}
function updateInventory(){for(const k in inventory)document.getElementById(k+'Count').textContent=inventory[k];coinText();}
function initBoard(){
 board=[];
 for(let r=0;r<SIZE;r++){board[r]=[];for(let c=0;c<SIZE;c++){let type;do{type=TYPES[Math.floor(Math.random()*TYPES.length)]}while((c>=2&&board[r][c-1]?.type===type&&board[r][c-2]?.type===type)||(r>=2&&board[r-1][c]?.type===type&&board[r-2][c]?.type===type));board[r][c]={type,special:null};}}
 render();
}
function render(){
 boardEl.innerHTML='';
 for(let r=0;r<SIZE;r++)for(let c=0;c<SIZE;c++){
  const cell=document.createElement('div');cell.className='cell';cell.dataset.r=r;cell.dataset.c=c;
  if(board[r][c]){const g=document.createElement('div');const it=board[r][c];g.className=`gem ${it.type}${it.special?' special-'+it.special:''}`;g.dataset.special=it.special||'';cell.appendChild(g);}
  boardEl.appendChild(cell);
 }
 updateStats();
}
function updateStats(){
 document.getElementById('moves').textContent=moves;document.getElementById('score').textContent=score;
 document.getElementById('levelTitle').textContent=level;
 const el=document.getElementById('goalGems');el.innerHTML='';
 Object.entries(goals).forEach(([type,num])=>{const left=Math.max(0,num-(savedRun[type]||0));const d=document.createElement('div');d.className='goal-gem'+(left===0?' done':'');d.innerHTML=`<div class="gem ${type}" style="width:22px;height:22px"></div><span>${left}</span>`;el.appendChild(d);});
}
let savedRun={};

function findMatches(){
 const set=new Map();
 for(let r=0;r<SIZE;r++){let run=[];for(let c=0;c<=SIZE;c++){const cur=c<SIZE?board[r][c]:null;if(cur&&run.length&&cur.type===run[0].type&&run.length)run.push(cur);else{if(run.length>=3)setRun(set,run,'row');run=cur?[cur]:[];}}}
 for(let c=0;c<SIZE;c++){let run=[];for(let r=0;r<=SIZE;r++){const cur=r<SIZE?board[r][c]:null;if(cur&&run.length&&cur.type===run[0].type)run.push(cur);else{if(run.length>=3)setRun(set,run,'col');run=cur?[cur]:[];}}}
 return set;
}
function setRun(set,run,dir){run.forEach((it,i)=>set.set(`${it.r||''}-${it.c||''}`,{r:it.r,c:it.c}));}
// assign coordinates dynamically because board entries need positions
function findMatchesFix(){
 const set=new Map();
 for(let r=0;r<SIZE;r++){let start=0;for(let c=1;c<=SIZE;c++){if(c<SIZE&&board[r][c]&&board[r][start]&&board[r][c].type===board[r][start].type)continue;let len=c-start;if(len>=3&&board[r][start])for(let k=start;k<c;k++)set.set(`${r}-${k}`,{r,c:k,dir:'row'});start=c;}}
 for(let c=0;c<SIZE;c++){let start=0;for(let r=1;r<=SIZE;r++){if(r<SIZE&&board[r][c]&&board[start][c]&&board[r][c].type===board[start][c].type)continue;let len=r-start;if(len>=3&&board[start][c])for(let k=start;k<r;k++)set.set(`${k}-${c}`,{r:k,c,dir:'col'});start=r;}}
 return set;
}
let dragGesture=null;
boardEl.addEventListener('pointerdown',e=>{
 const cell=e.target.closest('.cell');if(!cell)return;
 const r=+cell.dataset.r,c=+cell.dataset.c;
 if(activePower){e.preventDefault();usePower(activePower,r,c);return;}
 if(busy)return;
 boardEl.setPointerCapture?.(e.pointerId);
 dragGesture={pointerId:e.pointerId,r,c,lastR:r,lastC:c,x:e.clientX,y:e.clientY,swapping:false};
 e.preventDefault();
});
boardEl.addEventListener('pointermove',e=>{
 if(!dragGesture||dragGesture.pointerId!==e.pointerId||dragGesture.swapping||busy)return;
 const dx=e.clientX-dragGesture.x,dy=e.clientY-dragGesture.y;
 const threshold=Math.min(dragGesture.cellSize||80,44);
 if(Math.max(Math.abs(dx),Math.abs(dy))<threshold)return;
 const dr=Math.abs(dy)>Math.abs(dx)?Math.sign(dy):0;
 const dc=dr===0?Math.sign(dx):0;
 if(!dr&&!dc)return;
 const r=dragGesture.r,c=dragGesture.c;
 const nr=r+dr,nc=c+dc;
 if(nr<0||nr>=SIZE||nc<0||nc>=SIZE)return;
 dragGesture.swapping=true;
 swap(r,c,nr,nc).finally(()=>{dragGesture=null;});
 e.preventDefault();
});
boardEl.addEventListener('pointerup',()=>{dragGesture=null;});
boardEl.addEventListener('pointercancel',()=>{dragGesture=null;});
async function swap(r1,c1,r2,c2){busy=true;
 [board[r1][c1],board[r2][c2]]=[board[r2][c2],board[r1][c1]];render();await wait(180);
 const matches=findMatchesFix();if(!matches.size){[board[r1][c1],board[r2][c2]]=[board[r2][c2],board[r1][c1]];render();busy=false;return;}
 moves--;await resolve(matches,r1,c1,r2,c2);busy=false;checkEnd();}
async function resolve(initial){let matches=initial;let chain=0;
 while(matches.size){chain++;await popMatches(matches,chain);matches=findMatchesFix();}}
async function popMatches(matches,chain=1){
 const coords=[...matches.values()];let rowMax=0,colMax=0;
 coords.forEach(p=>{if(p.dir==='row')rowMax++;else colMax++;});
 coords.forEach(p=>{const el=boardEl.children[p.r*SIZE+p.c];if(el)el.classList.add('pop');const it=board[p.r][p.c];if(it&&goals[it.type]!=null)savedRun[it.type]=(savedRun[it.type]||0)+1;score+=chain*20;});
 await wait(300);
 const colorOrder={};coords.forEach(p=>{const it=board[p.r]?.[p.c];if(it)colorOrder[it.type]=(colorOrder[it.type]||0)+1});
 coords.forEach(p=>{
  const it=board[p.r][p.c];
  if(it?.special==='bomb') for(let rr=p.r-1;rr<=p.r+1;rr++)for(let cc=p.c-1;cc<=p.c+1;cc++)if(board[rr]?.[cc])matches.set(`${rr}-${cc}`,{r:rr,c:cc,dir:'row'});
  board[p.r][p.c]=null;
 });
 for(let c=0;c<SIZE;c++){let write=SIZE-1;for(let r=SIZE-1;r>=0;r--){if(board[r][c]){board[write][c]=board[r][c];if(write!==r)board[r][c]=null;write--;}}for(let r=write;r>=0;r--)board[r][c]={type:TYPES[Math.floor(Math.random()*TYPES.length)],special:null};}
 render();await wait(240);
 updateStats();
}
function wait(ms){return new Promise(r=>setTimeout(r,ms));}
function usePower(kind,r,c){
 if(inventory[kind]<=0){toast('Δεν έχεις '+({bomb:'βόμβες',hammer:'σφυριά',shuffle:'ανακατέματα'}[kind]),true);return;}
 busy=true;
 inventory[kind]--;activePower=null;document.querySelectorAll('.power.active').forEach(x=>x.classList.remove('active'));
 if(kind==='bomb'){for(let rr=r-1;rr<=r+1;rr++)for(let cc=c-1;cc<=c+1;cc++)if(board[rr]?.[cc])board[rr][cc]=null;collapse();setTimeout(()=>{busy=false;checkEnd()},500)}
 if(kind==='hammer'){board[r][c]=null;collapse();setTimeout(()=>{busy=false;checkEnd()},500)}
 if(kind==='shuffle'){shuffleBoard();busy=false;}
 updateInventory();render();
}
function collapse(){for(let c=0;c<SIZE;c++){let write=SIZE-1;for(let r=SIZE-1;r>=0;r--){if(board[r][c]){board[write][c]=board[r][c];if(write!==r)board[r][c]=null;write--;}}for(let r=write;r>=0;r--)board[r][c]={type:TYPES[Math.floor(Math.random()*TYPES.length)],special:null}}}
function shuffleBoard(){let gems=[];for(let r=0;r<SIZE;r++)for(let c=0;c<SIZE;c++)gems.push(board[r][c]);for(let i=gems.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[gems[i],gems[j]]=[gems[j],gems[i]]}let i=0;for(let r=0;r<SIZE;r++)for(let c=0;c<SIZE;c++)board[r][c]=gems[i++];render();}
function toast(text,danger=false){const t=document.getElementById('toast');t.textContent=text;t.style.background=danger?'rgba(190,83,99,.94)':'rgba(61,45,104,.92)';t.classList.add('show');setTimeout(()=>t.classList.remove('show'),1000)}
function checkEnd(){const won=Object.entries(goals).every(([t,n])=>(savedRun[t]||0)>=n);if(won){coinCount+=30;unlocked=Math.max(unlocked,level+1);toast('Μπράβο! +30 νομίσματα');save();openModal('win');}else if(moves<=0){toast('Τέλος κινήσεων');openModal('lose');}}

const modal=document.getElementById('modal'),modalContent=document.getElementById('modalContent');
function openModal(type){modal.classList.add('open');if(type==='shop'){
 modalContent.innerHTML=`<h2>Κατάστημα</h2><div class="shop-grid">${[['bomb','💣','Βόμβα'],['hammer','🔨','Σφυρί'],['shuffle','↻','Ανακάτεμα']].map(([k,icon,name])=>`<div class="shop-item"><span class="power-bubble ${k}">${icon}</span><b>${name}</b><button data-buy="${k}">● 25</button></div>`).join('')}</div>`;
 modalContent.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>buy(b.dataset.buy));
 }else if(type==='levels'){let html='<h2>Πίστες</h2><div class="level-grid">';for(let i=1;i<=12;i++)html+=`<button class="level-btn ${i>unlocked?'locked':i===level?'current':''}" data-level="${i}" ${i>unlocked?'disabled':''}>${i>unlocked?'🔒':i}</button>`;html+='</div>';modalContent.innerHTML=html;modalContent.querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>{level=+b.dataset.level;startLevel();modal.classList.remove('open')});
 }else{const won=type==='win';modalContent.innerHTML=`<h2>${won?'Νίκη!':'Προσπάθησε ξανά'}</h2><div style="font-size:58px;margin:8px">${won?'🏆':'🧩'}</div><p>${won?'Η πίστα ολοκληρώθηκε με επιτυχία!':'Δεν πετύχανες τον στόχο εγκαίρως.'}</p><button class="icon-btn" style="width:170px;height:46px;font-size:14px" id="againBtn">${won?'Επόμενη πίστα':'Νέα προσπάθεια'}</button>`;document.getElementById('againBtn').onclick=()=>{if(won)level=Math.min(unlocked,level+1);startLevel();modal.classList.remove('open')};}
}
function buy(kind){if(coinCount<25){toast('Δεν έχεις αρκετά νομίσματα',true);return;}coinCount-=25;inventory[kind]=(inventory[kind]||0)+1;updateInventory();toast('Αγοράστηκε!');}

const interstitial=document.getElementById('interstitial');
function showInterstitial(){
 const close=document.getElementById('interstitialClose');let left=5;
 close.disabled=true;close.textContent=left;interstitial.classList.add('open');
 const timer=setInterval(()=>{left--;close.textContent=left>0?left:'×';if(left<=0){clearInterval(timer);close.disabled=false;}},650);
}
closeInterstitial=()=>interstitial.classList.remove('open');
document.getElementById('interstitialClose').onclick=closeInterstitial;
document.getElementById('bannerAd').onclick=()=>toast('Sponsor: Gem Adventures');

function purchaseCoins(amount,price){
 if(!window.AndroidBilling){toast('Αγορά διαθέσιμη στην έκδοση Play Store',true);return;}
 window.AndroidBilling.purchaseCoins(String(amount),String(price));
}
function addPurchasedCoins(amount){coinCount+=amount;coinText();toast(`Προστέθηκαν ${amount} νομίσματα`);}
window.addPurchasedCoins=addPurchasedCoins;

const originalOpenModal=openModal;
openModal=function(type){
 if(type==='shop'){
  modal.classList.add('open');
  modalContent.innerHTML=`<h2>Κατάστημα</h2><div class="shop-grid">${[['bomb','💣','Βόμβα'],['hammer','🔨','Σφυρί'],['shuffle','↻','Ανακάτεμα']].map(([k,icon,name])=>`<div class="shop-item"><span class="power-bubble ${k}">${icon}</span><b>${name}</b><button data-buy="${k}">● 25</button></div>`).join('')}</div><hr style="border:0;border-top:1px solid #e8e1ed;margin:14px 0"><h3 style="margin:5px">Πακέτα νομισμάτων</h3><div class="coin-pack-grid"><div class="coin-pack"><div class="coins"><span>●</span><b>500</b></div><button data-coins="500" data-price="1.99">€1.99</button></div><div class="coin-pack"><div class="coins"><span>●</span><b>1.500</b></div><button data-coins="1500" data-price="4.99">€4.99</button></div></div><p class="iap-note">Ασφαλής αγορά μέσω Google Play. Δεν πραγματοποιείται χρέωση σε αυτό το preview.</p>`;
  modalContent.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>buy(b.dataset.buy));
  modalContent.querySelectorAll('[data-coins]').forEach(b=>b.onclick=()=>purchaseCoins(+b.dataset.coins,b.dataset.price));
 }else originalOpenModal(type);
}
document.getElementById('modalClose').onclick=()=>modal.classList.remove('open');modal.onclick=e=>{if(e.target===modal)modal.classList.remove('open')};
document.getElementById('shopBtn').onclick=()=>openModal('shop');document.querySelector('.brand').onclick=()=>openModal('levels');
document.querySelectorAll('.power').forEach(b=>b.onclick=()=>{
 const kind=b.dataset.power;
 if(inventory[kind]<=0){toast('Κάνε αγορά στο κατάστημα',true);openModal('shop');return;}
 if(busy){toast('Περίμενε τη κίνηση');return;}
 activePower=activePower===kind?null:kind;
 document.querySelectorAll('.power.active').forEach(x=>x.classList.toggle('active',x===b&&!!activePower));
 b.classList.toggle('active',!!activePower);
 toast(activePower?'Επίλεξε πλακίδιο':'Ανενεργό');
});
function changeLevel(next){if(next<1)return;if(next>unlocked){toast('Ολοκλήρωσε πρώτα την πίστα');return;}level=next;if(window.AndroidAds)window.AndroidAds.showInterstitial();else showInterstitial();setTimeout(()=>{closeInterstitial();startLevel();},3500);}
document.getElementById('prevLevel').onclick=()=>changeLevel(level-1);document.getElementById('nextLevel').onclick=()=>changeLevel(level+1);
function startLevel(){goalForLevel(level);savedRun={};score=0;busy=false;activePower=null;document.querySelectorAll('.power.active').forEach(x=>x.classList.remove('active'));save();initBoard();}
startLevel();updateInventory();
