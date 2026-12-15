const $ = id => document.getElementById(id);
const COLORS = [
  {id:"rose",name:"Rosa",color:"#d96d88",tint:"#f9e7eb",skin:"#fbd9c0"},
  {id:"blue",name:"Azul",color:"#3f8fd6",tint:"#e0eefb",skin:"#f3c9a5"},
  {id:"green",name:"Verde",color:"#4fa05f",tint:"#e3f3e5",skin:"#d9a577"},
  {id:"red",name:"Vermelho",color:"#d6453b",tint:"#fae3df",skin:"#a96f4a"}
];
const CHECKPOINTS=[4,8,12,16,20,24];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const state={
  players:COLORS.map(c=>({...c,position:0,challenges:0,finished:false})),
  current:0,started:false,rolling:false,moving:false,run:0,roll:null,destination:null,
  pendingChallenge:null,pendingSpecial:null,completed:0,deck:[],lastRoll:null
};

// Desenho simples de um elfo: gorro pontudo com pompom, orelhas, rosto e gola
function elfSVG(c,skin){
  return `<svg class="elf-svg" viewBox="0 0 40 44" aria-hidden="true"><path d="M20 3Q28 14 31 21H9Q12 14 20 3Z" fill="${c}"/><circle cx="20" cy="3.5" r="3" fill="#fff"/><rect x="8" y="19" width="24" height="5" rx="2.5" fill="#fff"/><path d="M9 29L1 24L9.5 23.5ZM31 29L39 24L30.5 23.5Z" fill="${skin}"/><circle cx="20" cy="30" r="11" fill="${skin}"/><circle cx="16" cy="29" r="1.6" fill="#263a30"/><circle cx="24" cy="29" r="1.6" fill="#263a30"/><circle cx="13.5" cy="33" r="2" fill="#f58a8a" opacity=".55"/><circle cx="26.5" cy="33" r="2" fill="#f58a8a" opacity=".55"/><path d="M16.5 34Q20 37.5 23.5 34" stroke="#263a30" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M11 41Q20 46 29 41V44H11Z" fill="${c}"/></svg>`;
}
function escapeHTML(v){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

function buildTracks(){
  const tracks=$("tracks");tracks.innerHTML="";
  state.players.forEach((p,index)=>{
    const row=document.createElement("div");row.className="track-row";
    const card=document.createElement("div");card.className="elf-card";
    card.style.background=p.tint;card.style.color=p.color;card.style.borderColor=p.color+"66";
    card.innerHTML=`<div class="elf-avatar">${elfSVG(p.color,p.skin)}</div><div class="elf-meta"><strong>${escapeHTML(p.name)}</strong><small id="elf-progress-${index}">${p.position}/24 casas</small><div class="elf-progress"><i id="elf-bar-${index}" style="width:${p.position/24*100}%"></i></div></div>`;
    const cells=document.createElement("div");cells.className="track-cells";
    for(let n=1;n<=24;n++){
      const cell=document.createElement("div");cell.className="track-cell";cell.dataset.player=index;cell.dataset.position=n;
      cell.style.setProperty("--c",p.color);
      if(CHECKPOINTS.includes(n))cell.classList.add("milestone");
      if(n===24)cell.classList.add("finish-cell");
      const marker=n===24?"🏁":CHECKPOINTS.includes(n)?"⭐":"";
      cell.innerHTML=`<span class="cell-number">${n}</span>${marker?`<span class="marker">${marker}</span>`:""}`;
      cells.appendChild(cell);
    }
    row.append(card,cells);tracks.appendChild(row);
  });
  renderPawns();
}
function renderPawns(movingIndex=-1){
  document.querySelectorAll(".track-cell .pawn").forEach(el=>el.remove());
  document.querySelectorAll(".track-cell.current").forEach(el=>el.classList.remove("current"));
  state.players.forEach((p,i)=>{
    const q=n=>document.querySelector(`.track-cell[data-player="${i}"][data-position="${n}"]`);
    if(p.position>0){
      const cell=q(p.position);
      if(cell){
        const pawn=document.createElement("span");pawn.className="pawn"+(i===movingIndex?" hop":"");
        pawn.innerHTML=elfSVG(p.color,p.skin);cell.appendChild(pawn);cell.classList.add("current");
      }
    }
    const progress=$(`elf-progress-${i}`),bar=$(`elf-bar-${i}`);
    if(progress)progress.textContent=p.finished?"CHEGOU!":`${p.position}/24 casas`;
    if(bar)bar.style.width=`${p.position/24*100}%`;
    if(p.finished&&q(24))q(24).classList.add("is-finished");
    for(let n=1;n<p.position;n++){const c=q(n);if(c)c.classList.add("passed");}
  });
}
function renderStatus(){
  const p=state.players[state.current],arrived=state.players.filter(x=>x.finished).length;
  $("challengeCount").textContent=`${state.completed}/24`;
  $("activeElfIcon").innerHTML=elfSVG(p.color,p.skin);$("activeElfIcon").style.background=p.tint;
  $("activeElfName").textContent=p.name;$("activeElfName").style.color=p.color;
  $("activeElfState").textContent=p.finished?"Já está na linha de chegada":`${p.position} de 24 casas`;
  $("turnPill").textContent=`Elfo ${state.current+1}`;
  $("teamPercent").textContent=`${arrived*25}%`;
  $("teamBar").style.width=`${arrived*25}%`;
  $("teamArrival").textContent=`${arrived} de 4 elfos na chegada`;
  $("waitingStatus").textContent=arrived?`${state.players.filter(x=>x.finished).map(x=>x.name).join(", ")} aguardando na chegada.`:"Todos ainda estão na jornada!";
  const off=!state.started||p.finished||state.moving||!!state.pendingChallenge||!!state.pendingSpecial;
  $("diceLaunch").disabled=off;$("diceLaunch").style.opacity=off?".4":"1";
}
function render(){buildTracks();renderStatus();}
function nextPlayer(){
  if(state.players.every(p=>p.finished)){win();return;}
  for(let step=1;step<=4;step++){
    const candidate=(state.current+step)%4;
    if(!state.players[candidate].finished){state.current=candidate;break;}
  }
  renderStatus();
}
function startGame(){
  state.players.forEach(p=>{
    const value=$(`name-${p.id}`).value.trim();
    p.name=value||p.name;p.position=0;p.challenges=0;p.finished=false;
  });
  state.started=true;state.current=0;$("setupPanel").classList.add("hidden-panel");render();
}
function openDice(){
  const p=state.players[state.current];if(!state.started||p.finished||state.rolling||state.moving)return;
  state.roll=null;state.destination=null;
  $("diceModalTitle").textContent=`A vez de ${p.name}!`;
  $("rollBadge").textContent="";setDie($("rollingDie"),state.lastRoll||1,false);$("rollingDie").classList.remove("throw");
  $("diceModalText").textContent="Toque em rolar para descobrir quantas casas avançar.";
  $("rollNowButton").classList.remove("hidden");$("moveButton").classList.add("hidden");$("cancelDiceButton").classList.add("hidden");
  $("diceModal").showModal();
}
// ANG: rotação que leva a face N (1 a 6) para a frente, voltada para quem olha de cima
const ANG={1:[0,0],6:[0,180],3:[0,-90],4:[0,90],2:[-90,0],5:[90,0]};
const PIPS={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
// Dado 3D: cubo com seis faces; faces opostas somam 7
function buildDie(el){
  const order=[1,6,3,4,2,5];
  el.innerHTML='<div class="cube">'+order.map(n=>`<div class="face f${n}">${[...Array(9).keys()].map(i=>`<i${PIPS[n].includes(i)?' class="p"':''}></i>`).join("")}</div>`).join("")+'</div>';
  el._x=0;el._y=0;
}
function setDie(el,n,spin){
  const cube=el.firstChild,[bx,by]=ANG[n];let x=bx,y=by;
  if(spin){x=Math.ceil((el._x+720-bx)/360)*360+bx;y=Math.ceil((el._y+1080-by)/360)*360+by;}
  cube.style.transition=spin?"transform 1.5s cubic-bezier(.2,.7,.2,1)":"none";
  cube.style.transform=`rotateX(-16deg) rotateX(${x}deg) rotateY(${y}deg)`;
  el._x=x;el._y=y;
}
// Única fonte do número: state.roll. Dado grande, dado lateral e selo mostram sempre o mesmo valor.
function showRoll(n){
  setDie($("rollingDie"),n,false);setDie($("sideDie"),n,false);
  const b=$("rollBadge");b.textContent=n;b.classList.remove("show");void b.offsetWidth;b.classList.add("show");
}
function rollAnimated(){
  if(state.rolling)return;state.rolling=true;
  $("rollNowButton").classList.add("hidden");$("cancelDiceButton").classList.add("hidden");
  const p=state.players[state.current];state.roll=Math.floor(Math.random()*6)+1;
  const rawTarget=Math.min(24,p.position+state.roll);
  // Nenhuma casa de desafio (4, 8, 12, 16, 20, 24) pode ser pulada.
  const checkpoint=CHECKPOINTS.find(mark=>mark>p.position&&mark<=rawTarget);
  state.destination=checkpoint||rawTarget;
  const die=$("rollingDie");$("diceModalText").textContent="O dado está rolando…";$("rollBadge").textContent="";
  die.classList.remove("throw");void die.offsetWidth;die.classList.add("throw");setDie(die,state.roll,true);
  setTimeout(()=>{
    state.rolling=false;state.lastRoll=state.roll;die.classList.remove("throw");
    showRoll(state.roll);
    const spaces=state.destination-p.position;
    $("diceModalText").textContent=spaces<state.roll?`Saiu ${state.roll}, mas há uma casa ⭐ no caminho. ${p.name} avançará ${spaces} ${spaces===1?"casa":"casas"} até ela.`:`${p.name} avançará ${spaces} ${spaces===1?"casa":"casas"}.`;
    $("moveAmount").textContent=`(${spaces})`;
    $("moveButton").classList.remove("hidden");$("cancelDiceButton").classList.remove("hidden");
  },1650);
}
// O elfo anda casa por casa, com um pulinho em cada uma
async function moveElf(){
  if(state.destination===null||state.moving)return;
  const idx=state.current,p=state.players[idx],run=state.run,total=state.destination-p.position;
  state.moving=true;$("diceModal").close();renderStatus();
  if(matchMedia("(max-width:860px)").matches)document.querySelectorAll(".track-row")[idx]?.scrollIntoView({block:"center",behavior:"smooth"});
  for(let s=0;s<total;s++){
    p.position++;renderPawns(idx);
    $("activeElfState").textContent=`${p.position} de 24 casas`;
    await sleep(340);
    if(run!==state.run)return;
  }
  state.moving=false;state.destination=null;
  renderStatus();landOnSpace(p);
}
const Q=(k,e,q,...a)=>({k,e,q,a}),P=(k,e,q)=>({k,e,q});
const CARDS=[
Q("Pergunta sobre animais","🐱","Qual animal faz “miau”?","Gato","Cachorro","Vaca"),
Q("Pergunta sobre animais","🐮","Qual animal nos dá leite?","Vaca","Leão","Sapo"),
Q("Pergunta sobre animais","🐘","Qual animal tem uma tromba bem grande?","Elefante","Coelho","Pato"),
Q("Pergunta sobre animais","🐟","Qual animal vive na água e tem nadadeiras?","Peixe","Galinha","Cavalo"),
Q("Pergunta sobre animais","🐰","Qual animal pula e adora cenoura?","Coelho","Tartaruga","Girafa"),
Q("Pergunta sobre animais","🦁","Qual animal é o rei da selva?","Leão","Abelha","Porco"),
Q("Pergunta sobre cores","🍌","De que cor é a banana madura?","Amarela","Azul","Roxa"),
Q("Pergunta sobre cores","🌳","De que cor são as folhas das árvores?","Verdes","Rosas","Pretas"),
Q("Pergunta sobre cores","🌤️","De que cor é o céu num dia limpo?","Azul","Vermelho","Marrom"),
Q("Pergunta sobre cores","🍓","De que cor é o morango maduro?","Vermelho","Verde","Preto"),
Q("Pergunta sobre cores","🥕","De que cor é a cenoura?","Laranja","Azul","Branca"),
Q("Pergunta sobre cores","❄️","De que cor é a neve?","Branca","Verde","Rosa"),
Q("Pergunta sobre lugares","🏫","Onde as crianças aprendem e brincam com os colegas?","Na escola","No mar","Na lua"),
Q("Pergunta sobre lugares","🏖️","Onde a gente encontra areia e ondas?","Na praia","Na cozinha","Na biblioteca"),
Q("Pergunta sobre lugares","🛏️","Onde a gente dorme à noite?","Na cama","Na piscina","Na geladeira"),
Q("Pergunta sobre lugares","🍳","Em que lugar da casa a comida é preparada?","Na cozinha","No quarto","Na garagem"),
Q("Pergunta sobre lugares","🐄","Onde vivem as vacas e as galinhas?","Na fazenda","Na lua","No fundo do mar"),
Q("Pergunta sobre lugares","🏥","Aonde vamos quando precisamos de um médico?","No hospital","No circo","No zoológico"),
Q("Pergunta sobre lugares","🎅","Onde mora o Papai Noel?","No Polo Norte","Na praia","No deserto"),
P("Desafio de cores","🔴","Corram e peguem um objeto VERMELHO. Mostrem para todos!"),
P("Desafio de cores","🔵","Corram e peguem um objeto AZUL. Mostrem para todos!"),
P("Desafio de cores","🟢","Corram e peguem um objeto VERDE. Mostrem para todos!"),
P("Desafio de cores","🟡","Corram e peguem um objeto AMARELO. Mostrem para todos!"),
P("Desafio de cores","⚪","Corram e peguem um objeto BRANCO. Mostrem para todos!"),
P("Desafio de cores","🟣","Corram e peguem um objeto ROXO ou ROSA. Mostrem para todos!"),
P("Desafio de animais","🐸","Imitem um sapo pulando: croac, croac!"),
P("Desafio de animais","🐘","Imitem um elefante balançando a tromba!"),
P("Desafio de animais","🦁","Imitem um leão dando um grande rugido!"),
P("Desafio de animais","🐵","Imitem um macaco coçando a barriga!"),
P("Desafio de animais","🐶","Imitem um cachorro latindo e abanando o rabo!"),
P("Desafio de animais","🦆","Imitem um pato andando e fazendo quá, quá!")
];
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
// Baralho embaralhado: cada desafio sai uma única vez por partida
function drawCard(){if(!state.deck.length)state.deck=shuffle(CARDS.slice());return state.deck.pop();}
function landOnSpace(p){
  const pos=p.position;
  if(CHECKPOINTS.includes(pos)&&p.challenges<pos/4){showChallenge(p,pos/4);return;}
  if(pos>=24&&p.challenges>=6){finishElf(p);return;}
  nextPlayer();
}
function showChallenge(p,number){
  const card=drawCard();state.pendingChallenge={player:p,number};renderStatus();
  $("challengeEmoji").textContent=card.e;$("challengeKind").textContent=card.k;
  $("challengeTitle").textContent=`${p.name}: desafio ${number} de 6`;$("challengeText").textContent=card.q;
  const box=$("answers");box.innerHTML="";
  box.classList.toggle("hidden",!card.a);$("physicalBox").classList.toggle("hidden",!!card.a);$("challengeComplete").classList.toggle("hidden",!!card.a);
  if(card.a)shuffle(card.a.map((t,i)=>({t,ok:i===0}))).forEach(o=>{
    const b=document.createElement("button");b.className="answer";b.textContent=o.t;
    b.onclick=()=>{
      if(o.ok){b.classList.add("ok");[...box.children].forEach(x=>x.disabled=true);setTimeout(completeChallenge,800);}
      else{b.classList.add("bad");b.disabled=true;}
    };
    box.appendChild(b);
  });
  $("challengeModal").showModal();
}
function completeChallenge(){
  if(!state.pendingChallenge)return;
  const {player,number}=state.pendingChallenge;
  player.challenges=Math.max(player.challenges,number);state.completed++;
  state.pendingChallenge=null;$("challengeModal").close();
  if(number===6&&player.position>=24)finishElf(player);else{renderStatus();nextPlayer();}
}
function finishElf(p){
  p.finished=true;p.position=24;state.pendingChallenge=null;renderPawns();renderStatus();
  if(state.players.every(x=>x.finished)){win();return;}
  nextPlayer();
}
function win(){$("victoryModal").showModal();}
function resetGame(){
  state.run++;
  state.players.forEach(p=>{p.position=0;p.challenges=0;p.finished=false;});
  state.current=0;state.started=false;state.rolling=false;state.moving=false;state.roll=null;state.destination=null;state.pendingChallenge=null;state.pendingSpecial=null;state.completed=0;
  setDie($("sideDie"),5,false);state.deck=[];state.lastRoll=null;
  $("setupPanel").classList.remove("hidden-panel");
  ["diceModal","challengeModal","victoryModal"].forEach(id=>$(id).close());
  render();
}
function makeSnow(){
  const box=$("snow");
  for(let i=0;i<38;i++){
    const f=document.createElement("span");f.className="flake";f.textContent=i%3?"❄":"•";
    f.style.left=Math.random()*100+"%";f.style.fontSize=(8+Math.random()*14)+"px";
    f.style.setProperty("--dx",(Math.random()*80-40)+"px");
    f.style.animationDuration=(9+Math.random()*12)+"s";f.style.animationDelay=(-Math.random()*20)+"s";
    box.appendChild(f);
  }
}
$("startButton").addEventListener("click",startGame);
$("diceLaunch").addEventListener("click",openDice);
$("rollNowButton").addEventListener("click",rollAnimated);
$("moveButton").addEventListener("click",moveElf);
$("cancelDiceButton").addEventListener("click",()=>$("diceModal").close());
$("challengeComplete").addEventListener("click",completeChallenge);
$("challengeModal").addEventListener("cancel",e=>e.preventDefault());
$("rulesButton").addEventListener("click",()=>$("rulesModal").showModal());
$("resetButton").addEventListener("click",resetGame);
$("againButton").addEventListener("click",resetGame);
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>$(b.dataset.close).close()));
buildDie($("sideDie"));buildDie($("rollingDie"));setDie($("sideDie"),5,false);setDie($("rollingDie"),1,false);document.querySelectorAll("[data-elf]").forEach(el=>{const p=COLORS[+el.dataset.elf];el.innerHTML=elfSVG(p.color,p.skin);});
$("comicStart").addEventListener("click",()=>$("comicModal").close());
$("comicButton").addEventListener("click",()=>$("comicModal").showModal());
makeSnow();render();$("comicModal").showModal();
