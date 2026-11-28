(() => {
  "use strict";
  const CHARACTER_KEY = "middleEarthPrototypeCharacter";
  const WORLD_KEY = "middleEarthWorldState";
  const locations = [
    { id:"shire",name:"Шир",region:"Эриадор",x:18,y:27,desc:"Зелёные холмы и тихие поселения хоббитов.",danger:0.08 },
    { id:"bree",name:"Бри",region:"Эриадор",x:34,y:34,desc:"Перекрёсток дорог и место встреч путников.",danger:0.12 },
    { id:"rivendell",name:"Ривенделл",region:"Эриадор",x:49,y:19,desc:"Укрытая долина эльфов среди гор.",danger:0.10 },
    { id:"misty",name:"Мглистые горы",region:"Горные земли",x:61,y:35,desc:"Высокие перевалы и опасные тропы.",danger:0.48 },
    { id:"erebor",name:"Эребор",region:"Рованион",x:83,y:20,desc:"Одинокая гора — древний дом гномов.",danger:0.22 },
    { id:"mirkwood",name:"Лихолесье",region:"Рованион",x:78,y:45,desc:"Дремучий лес на востоке Средиземья.",danger:0.58 },
    { id:"lorien",name:"Лориэн",region:"Рованион",x:58,y:57,desc:"Золотой лес, укрытый от посторонних глаз.",danger:0.18 },
    { id:"rohan",name:"Рохан",region:"Южные земли",x:43,y:69,desc:"Широкие равнины и земли коневодов.",danger:0.25 },
    { id:"gondor",name:"Гондор",region:"Южные земли",x:32,y:86,desc:"Южное королевство людей.",danger:0.18 },
    { id:"mordor",name:"Мордор",region:"Восток",x:69,y:85,desc:"Тёмная земля за Чёрными вратами.",danger:0.82 },
    { id:"ironhills",name:"Железные Холмы",region:"Рованион",x:94,y:34,desc:"Восточные владения гномов.",danger:0.30 },
    { id:"greyhavens",name:"Серые Гавани",region:"Запад",x:5,y:54,desc:"Эльфийские гавани на западном побережье.",danger:0.08 }
  ];
  const links = [["shire","bree"],["bree","rivendell"],["rivendell","misty"],["misty","erebor"],["misty","mirkwood"],["mirkwood","erebor"],["misty","lorien"],["lorien","rohan"],["rohan","gondor"],["rohan","mordor"],["mirkwood","ironhills"],["shire","greyhavens"],["bree","greyhavens"]];
  const realmStart = {"Гондор":"gondor","Рохан":"rohan","Дейл":"erebor","Бри":"bree","Ривенделл":"rivendell","Лихолесье":"mirkwood","Лориэн":"lorien","Серые Гавани":"greyhavens","Эребор":"erebor","Железные Холмы":"ironhills","Синие горы":"erebor","Шир":"shire","Мордор":"mordor","Изенгард":"rohan","Мглистые горы":"misty"};
  const byId = Object.fromEntries(locations.map(x => [x.id,x]));
  const enemyPools = [
    { max:0.15, names:["Волки","Разбойники"], hp:[18,24], attack:[3,5], xp:12 },
    { max:0.30, names:["Орки-разведчики","Варги"], hp:[25,34], attack:[5,8], xp:20 },
    { max:0.55, names:["Горные орки","Паучьи твари"], hp:[34,46], attack:[7,11], xp:30 },
    { max:0.75, names:["Сильные орки","Варги-вожаки"], hp:[45,60], attack:[9,14], xp:42 },
    { max:1, names:["Мордорские уруки","Тёмные стражи"], hp:[58,78], attack:[12,18], xp:55 }
  ];
  const readJSON = key => { try { return JSON.parse(localStorage.getItem(key)||"null"); } catch (_) { return null; } };
  const currentCharacter = () => { const c=readJSON(CHARACTER_KEY); return c&&c.name?c:null; };
  const now = () => Date.now();
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  function saveState(state){ try{localStorage.setItem(WORLD_KEY,JSON.stringify(state));}catch(e){console.warn("Не удалось сохранить мир",e);} }
  function getState(character){
    const saved=readJSON(WORLD_KEY);
    if(saved&&saved.characterName===character.name&&byId[saved.locationId]){
      if(!Array.isArray(saved.visited)) saved.visited=[saved.locationId];
      if(!saved.journey) saved.journey=null;
      if(!saved.battle) saved.battle=null;
      return saved;
    }
    const start=realmStart[character.realm]||"bree";
    const state={characterName:character.name,locationId:start,visited:[start],journey:null,battle:null,lastSeenAt:now(),travelLog:[]};
    saveState(state); return state;
  }
  function ensureInterface(){
    const tabs=document.querySelector(".tabs"),game=document.getElementById("gameScreen");
    if(!tabs||!game||document.querySelector('[data-tab="world"]')) return false;
    const tab=document.createElement("button");tab.className="tab";tab.dataset.tab="world";tab.textContent="Мир";tabs.appendChild(tab);
    const panel=document.createElement("section");panel.className="tab-panel hidden";panel.id="worldPanel";
    panel.innerHTML=`<div class="panel-heading"><h3>Карта Средиземья</h3><span class="muted" id="worldRegion">—</span></div>
      <p class="hint">Путешествуй по дорогам Средиземья. В пути время идёт даже тогда, когда тебя нет в игре.</p>
      <div class="me-map-wrap"><div class="me-map" id="meMap" role="group" aria-label="Схематичная карта Средиземья"><svg class="me-map-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg><div class="me-map-label north">СЕВЕР</div><div class="me-map-label south">ЮГ</div></div></div>
      <div class="me-location-card" id="meLocationCard" aria-live="polite"></div>
      <div class="me-travel-card" id="meTravelCard" aria-live="polite"></div>
      <div class="me-battle-card hidden" id="meBattleCard" aria-live="polite"></div>
      <div class="me-destinations" id="meDestinations"></div>
      <div class="me-travel-log" id="meTravelLog"></div>`;
    game.insertBefore(panel,game.querySelector(".secondary"));return true;
  }
  function openTab(name){
    document.querySelectorAll(".tabs .tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));
    ["character","equipment","inventory","world"].forEach(id=>{const p=document.getElementById(id+"Panel");if(p)p.classList.toggle("hidden",id!==name);});
  }
  function connected(a,b){return links.some(([x,y])=>(x===a&&y===b)||(x===b&&y===a));}
  function routeMinutes(a,b){const p=byId[a],q=byId[b];const d=Math.hypot(p.x-q.x,p.y-q.y);return Math.round(clamp(d*2.2,8,95));}
  function pickEnemy(danger){const pool=enemyPools.find(x=>danger<=x.max)||enemyPools[enemyPools.length-1];const i=Math.floor(Math.random()*pool.names.length);return {name:pool.names[i],maxHealth:pool.hp[0]+Math.floor(Math.random()*(pool.hp[1]-pool.hp[0]+1)),health:0,attack:pool.attack[0]+Math.floor(Math.random()*(pool.attack[1]-pool.attack[0]+1)),xp:pool.xp};}
  function startTravel(destinationId,state){
    if(state.journey||state.battle||!connected(state.locationId,destinationId)||!byId[destinationId])return;
    const from=byId[state.locationId],to=byId[destinationId],minutes=routeMinutes(from.id,to.id);
    const danger=clamp((from.danger+to.danger)/2,0,1);
    const hasEncounter=Math.random()<danger;
    const start=now(),duration=minutes*60000;
    state.journey={fromId:from.id,toId:to.id,startedAt:start,arrivalAt:start+duration,durationMs:duration,encounterAt:hasEncounter?start+Math.floor(duration*(0.2+Math.random()*0.58)):null,encounterChecked:false};
    state.travelLog=[{time:start,text:`Ты отправился из ${from.name} в ${to.name}.`}].concat(state.travelLog||[]).slice(0,8);
    saveState(state);renderMap(state);
  }
  function getCombatStats(character){
    const p=character.progression||{},stats=p.stats||{};let weapon=5,armor=0;
    (character.inventory||[]).forEach(item=>{
      const equipped=Object.values(character.equipment||{}).includes(item.id);
      if(!equipped||item.artifact===false&&Number(item.durability)<=0)return;
      if(item.type==="weapon")weapon+=3+(Number(item.levelRequirement)||1);
      if(item.type==="shield"||item.type==="armor")armor+=2;
    });
    return {attack:Math.max(4,weapon+Math.floor((Number(stats.strength)||5)*0.8)),defense:Math.max(0,armor+Math.floor((Number(stats.endurance)||5)*0.35)),agility:Number(stats.agility)||5};
  }
  function getEnemyCount(danger){return danger>0.7?2+Math.floor(Math.random()*2):danger>0.35?1+Math.floor(Math.random()*2):1;}
  function beginEncounter(state,character,offline){
    const j=state.journey;if(!j||j.encounterChecked)return;
    j.encounterChecked=true;j.paused=true;j.pausedAt=j.encounterAt||now();j.encounterLocation={x:Math.round((byId[j.fromId].x+byId[j.toId].x)/2),y:Math.round((byId[j.fromId].y+byId[j.toId].y)/2)};
    const danger=clamp((byId[j.fromId].danger+byId[j.toId].danger)/2,0,1),count=getEnemyCount(danger);
    const enemies=Array.from({length:count},()=>{const e=pickEnemy(danger);e.health=e.maxHealth;return e;});
    state.battle={enemies,round:0,log:[`На дороге появились враги. Ты укрылся неподалёку от места столкновения.`],status:"active",createdAt:now(),offlineEncounter:!!offline};
    state.travelLog=[{time:now(),text:`Путешествие остановлено: встреча с противником на пути к ${byId[j.toId].name}.`}].concat(state.travelLog||[]).slice(0,8);
    if(offline){autoBattleRounds(state,character,50);state.battle.log.push("Автоматическое сражение прошло, пока тебя не было в игре. Путешествие остановлено до твоего возвращения.");}
    saveState(state);
  }
  function characterHealth(character){const p=character.progression||{};p.resources=p.resources||{};if(!Number.isFinite(Number(p.resources.health)))p.resources.health=100;return p.resources.health;}
  function setCharacterHealth(character,value){character.progression=character.progression||{};character.progression.resources=character.progression.resources||{};character.progression.resources.health=Math.max(1,Math.floor(value));localStorage.setItem(CHARACTER_KEY,JSON.stringify(character));}
  function damageEquippedWeapon(character,amount){
    const ids=Object.values(character.equipment||{});const item=(character.inventory||[]).find(x=>ids.includes(x.id)&&x.type==="weapon"&&!x.artifact&&Number(x.durability)>0);
    if(item)item.durability=Math.max(0,Number(item.durability)-amount);
  }
  function autoBattleRounds(state,character,rounds){
    const battle=state.battle;if(!battle||battle.status!=="active")return;
    const stats=getCombatStats(character);
    for(let n=0;n<rounds&&battle.enemies.some(e=>e.health>0);n++){
      battle.round++;
      for(const enemy of battle.enemies){if(enemy.health<=0)continue;const hit=Math.max(2,stats.attack+Math.floor(Math.random()*5)-Math.floor(enemy.attack*0.25));enemy.health=Math.max(0,enemy.health-hit);if(enemy.health>0){const dodge=Math.random()<Math.min(.3,stats.agility*.012);if(!dodge){const c=currentCharacter()||character;const hp=characterHealth(c);setCharacterHealth(c,hp-Math.max(1,enemy.attack-stats.defense));}}}
      }
    const updated=currentCharacter()||character;damageEquippedWeapon(updated,Math.max(1,rounds));localStorage.setItem(CHARACTER_KEY,JSON.stringify(updated));
    const hp=characterHealth(updated);
    if(hp<=1&&battle.enemies.some(e=>e.health>0)){battle.status="retreated";battle.log.push("Персонаж отступил и укрылся. Враги остались на дороге.");}
    if(battle.enemies.every(e=>e.health<=0)){battle.status="won";battle.log.push("Все противники повержены. Путь всё ещё остановлен до возвращения игрока.");}
    else if(battle.status==="active")battle.log.push("Автоматический бой приостановлен: оставшиеся противники ждут твоего решения.");
    state.battle=battle;saveState(state);
  }
  function processJourney(state,character,offline){
    const j=state.journey;if(!j)return;
    if(offline&&state.battle&&state.battle.status==="active"){autoBattleRounds(state,character,50);state.battle.log.push("Автоматический бой продолжался, пока тебя не было в игре.");saveState(state);return;}
    if(!j.encounterChecked&&j.encounterAt&&now()>=j.encounterAt){beginEncounter(state,character,offline);return;}
    if(!j.encounterChecked&&now()>=j.arrivalAt){arrive(state);return;}
  }
  function arrive(state){const j=state.journey;if(!j)return;state.locationId=j.toId;if(!state.visited.includes(j.toId))state.visited.push(j.toId);state.travelLog=[{time:now(),text:`Ты прибыл в ${byId[j.toId].name}.`}].concat(state.travelLog||[]).slice(0,8);state.journey=null;saveState(state);}
  function fightRound(state){
    const character=currentCharacter(),battle=state.battle;if(!character||!battle||!["active","retreated"].includes(battle.status))return;
    battle.status="active";
    const stats=getCombatStats(character);battle.round++;
    for(const enemy of battle.enemies){if(enemy.health<=0)continue;const damage=Math.max(3,stats.attack+Math.floor(Math.random()*7)-Math.floor(enemy.attack*.2));enemy.health=Math.max(0,enemy.health-damage);battle.log.push(`Ты наносишь ${enemy.name} ${damage} ед. урона.`);if(enemy.health>0){const incoming=Math.max(1,enemy.attack-stats.defense-Math.floor(Math.random()*3));const hp=characterHealth(character);setCharacterHealth(character,hp-incoming);battle.log.push(`${enemy.name} наносит ${incoming} ед. урона.`);}}
    damageEquippedWeapon(character,1);localStorage.setItem(CHARACTER_KEY,JSON.stringify(character));
    const fresh=currentCharacter()||character;
    if(characterHealth(fresh)<=1&&battle.enemies.some(e=>e.health>0)){battle.status="retreated";battle.log.push("Ты отступил и укрылся неподалёку. Путешествие остаётся остановленным.");}
    else if(battle.enemies.every(e=>e.health<=0)){battle.status="won";battle.log.push("Победа! Дорога свободна. Реши, когда продолжить путешествие.");}
    state.battle=battle;saveState(state);renderMap(state);
  }
  function resumeTravel(state){if(!state.journey)return;if(state.battle&&state.battle.status==="active")return;state.battle=null;const j=state.journey;const pauseTime=Number(j.pausedAt)||now();const elapsedBeforeEncounter=Math.max(0,pauseTime-j.startedAt);const remaining=Math.max(60000,j.durationMs-elapsedBeforeEncounter);j.startedAt=now();j.durationMs=remaining;j.arrivalAt=now()+remaining;j.encounterAt=null;j.encounterChecked=true;j.paused=false;j.pausedAt=null;state.travelLog=[{time:now(),text:"Ты покинул укрытие и продолжил путь."}].concat(state.travelLog||[]).slice(0,8);saveState(state);renderMap(state);}
  function renderTravel(state){
    const box=document.getElementById("meTravelCard"),battleBox=document.getElementById("meBattleCard");if(!box||!battleBox)return;
    const j=state.journey;
    if(!j){box.innerHTML=`<strong>Путешествие не начато</strong><p>Выбери соседнюю локацию на карте или в списке дорог.</p>`;box.classList.remove("paused");}
    else if(state.battle){const pauseTime=Number(j.pausedAt)||now();const left=Math.max(0,j.durationMs-Math.max(0,pauseTime-j.startedAt));box.classList.add("paused");box.innerHTML=`<strong>Путешествие остановлено</strong><p>Место столкновения между ${byId[j.fromId].name} и ${byId[j.toId].name}. Ты укрылся неподалёку. Оставшееся время пути: ${formatTime(left)}.</p>`;}
    else{const left=Math.max(0,j.arrivalAt-now()),progress=clamp((now()-j.startedAt)/Math.max(1,j.durationMs)*100,0,100);box.classList.remove("paused");box.innerHTML=`<div class="me-travel-head"><strong>Путь: ${byId[j.fromId].name} → ${byId[j.toId].name}</strong><b>${Math.floor(progress)}%</b></div><div class="me-travel-progress"><i style="width:${progress}%"></i></div><p>До прибытия: <b>${formatTime(left)}</b> · Путешествие продолжается в реальном времени.</p>`;}
    if(state.battle){const b=state.battle;const enemies=b.enemies.map((e,i)=>`<div class="me-enemy"><div><b>${e.name}</b><small>${Math.max(0,e.health)} / ${e.maxHealth} здоровья</small></div><div class="me-enemy-bar"><i style="width:${clamp(e.health/e.maxHealth*100,0,100)}%"></i></div></div>`).join("");const logs=(b.log||[]).slice(-5).map(x=>`<p>${escapeHTML(x)}</p>`).join("");let actions="";if(b.status==="active"||b.status==="retreated")actions=`<button class="me-action" data-battle="fight">${b.status==="retreated"?"Продолжить бой":"Сразиться"}</button><button class="me-action secondary-action" data-battle="retreat">Отступить и продолжить путь</button>`;else actions=`<button class="me-action" data-battle="resume">Продолжить путешествие</button>`;battleBox.classList.remove("hidden");battleBox.innerHTML=`<div class="me-battle-title">${b.status==="active"?"ВРАЖЕСКОЕ СТОЛКНОВЕНИЕ":b.status==="won"?"ПРОТИВНИКИ ПОБЕЖДЕНЫ":"ОТСТУПЛЕНИЕ"}</div>${enemies}<div class="me-battle-log">${logs}</div><div class="me-battle-actions">${actions}</div>`;}
    else{battleBox.classList.add("hidden");battleBox.innerHTML="";}
    battleBox.querySelectorAll("[data-battle]").forEach(button=>button.addEventListener("click",()=>{const action=button.dataset.battle;if(action==="fight")fightRound(state);else if(action==="retreat"){state.battle.status="retreated";state.battle.log.push("Ты решил не продолжать бой и отступил.");saveState(state);resumeTravel(state);}else if(action==="resume")resumeTravel(state);}));
  }
  function formatTime(ms){const total=Math.ceil(ms/60000);if(total<1)return "меньше минуты";const h=Math.floor(total/60),m=total%60;return h?`${h} ч ${m} мин`:`${m} мин`;}
  function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function renderMap(state){
    const map=document.getElementById("meMap");if(!map)return;const current=byId[state.locationId];document.getElementById("worldRegion").textContent=current.region;
    const svg=map.querySelector("svg");svg.innerHTML=links.map(([a,b])=>{const p=byId[a],q=byId[b];return `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" />`;}).join("");
    map.querySelectorAll(".me-map-node").forEach(n=>n.remove());
    locations.forEach(location=>{const node=document.createElement("button");node.type="button";node.className="me-map-node";node.style.left=location.x+"%";node.style.top=location.y+"%";node.textContent=location.name;node.title=location.desc;node.disabled=!!state.journey||!!state.battle||(location.id!==state.locationId&&!connected(state.locationId,location.id));if(location.id===state.locationId){node.classList.add("current");node.setAttribute("aria-current","location");}else if(state.visited.includes(location.id))node.classList.add("visited");node.addEventListener("click",()=>startTravel(location.id,state));map.appendChild(node);});
    document.getElementById("meLocationCard").innerHTML=`<div class="me-current-label">ТЕКУЩЕЕ МЕСТОПОЛОЖЕНИЕ</div><strong>${current.name}</strong><p>${current.desc}</p>`;
    const destinations=locations.filter(l=>connected(state.locationId,l.id));const list=document.getElementById("meDestinations");list.innerHTML=destinations.length?`<div class="me-dest-title">Куда можно отправиться</div>`+destinations.map(l=>`<button class="me-destination" data-destination="${l.id}" ${state.journey||state.battle?"disabled":""}><span>${l.name}</span><small>${routeMinutes(state.locationId,l.id)} мин · опасность ${Math.round((byId[state.locationId].danger+l.danger)*50)}%</small><b>→</b></button>`).join(""):"<p class=\"hint\">Поблизости пока нет известных дорог.</p>";
    list.querySelectorAll("[data-destination]").forEach(b=>b.addEventListener("click",()=>startTravel(b.dataset.destination,state)));
    renderTravel(state);const log=document.getElementById("meTravelLog");log.innerHTML=(state.travelLog||[]).slice(0,5).map(x=>`<p>${escapeHTML(x.text)}</p>`).join("");
  }
  function init(){
    if(!ensureInterface())return;
    let character=null,state=null,started=false;
    const tab=document.querySelector('[data-tab="world"]');
    tab.addEventListener("click",()=>{openTab("world");character=currentCharacter()||character;if(character){state=getState(character);renderMap(state);}});
    function boot(){
      const fresh=currentCharacter();if(!fresh)return false;
      character=fresh;state=getState(character);
      // При первом открытии после отсутствия в игре обрабатываем события, наступившие офлайн.
      processJourney(state,character,true);renderMap(state);
      if(!started){
        started=true;
        setInterval(()=>{
          const latest=currentCharacter();if(!latest)return;
          if(latest.name!==state.characterName){character=latest;state=getState(character);}
          else character=latest;
          processJourney(state,character,false);
          if(document.getElementById("worldPanel"))renderMap(state);
        },1000);
        document.addEventListener("visibilitychange",()=>{if(!document.hidden){const latest=currentCharacter();if(latest){character=latest;if(latest.name!==state.characterName)state=getState(latest);processJourney(state,character,false);renderMap(state);}}});
      }
      return true;
    }
    if(boot())return;
    // Персонаж может быть создан уже после загрузки страницы.
    const gameScreen=document.getElementById("gameScreen");
    if(gameScreen){const observer=new MutationObserver(()=>{if(boot())observer.disconnect();});observer.observe(gameScreen,{attributes:true,attributeFilter:["class"]});}
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
