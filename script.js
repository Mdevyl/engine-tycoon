/**
 * ENGINE TYCOON: ULTIMATE FIX
 * Copyright (c) 2026. Tüm Hakları Saklıdır (All Rights Reserved).
 * Bu yazılımın izinsiz kopyalanması veya paylaşılması yasaktır.
 */

let money = 0;
let hasSoldFirstEngine = false;

const engineTypes = [
    { name: "V3 Eco", cyl: 3, price: 25, color: "#8bc34a", difficulty: 100, size: 1 },
    { name: "V4 Std", cyl: 4, price: 60, color: "#00bcd4", difficulty: 250, size: 2 },
    { name: "V6 Sport", cyl: 6, price: 180, color: "#3f51b5", difficulty: 600, size: 3 },
    { name: "V8 Muscle", cyl: 8, price: 500, color: "#9c27b0", difficulty: 1200, size: 4 },
    { name: "V12 Hyper", cyl: 12, price: 1800, color: "#e91e63", difficulty: 2500, size: 6 },
    { name: "W16 Bugatti", cyl: 16, price: 7000, color: "#f44336", difficulty: 5000, size: 8 }
];

let logistics = {
    trucks: [{ id:0, state: 'idle', progress: 0, loadValue: 0, trips: 0, maxTrips: 10, status: 'ok', loadText: '' }],
    truckCapacity: 2, truckSpeed: 1.0, capLevel: 1, speedLevel: 1, maxCapacity: 50, purchasedCapacity: 0, warehouseLevel: 0
};

let warehouseQueue = []; 
let factories = [{ id: 0, name: "Fabrika 1", slots: generateSlots(4) }];
factories[0].slots[0].unlocked = true;

let factoryBaseCost = 50000;
const slotUnlockBasePrice = 750;
const argeBaseCost = 500;
const staffBasePrice = { apprentice: 50, master: 150 };
let lastInvestTime = 0;

updateWarehouseCapacity();
renderFactories();
renderLogisticsPanel();

setInterval(() => {
    factories.forEach(factory => {
        factory.slots.forEach(slot => {
            if (slot.unlocked && !slot.paused) {
                let power = (slot.apprentices * 0.5) + (slot.masters * 2.0);
                if (power > 0) advanceSlot(slot, power);
            }
        });
    });

    processLogistics();
    updateDynamicUI();

}, 100);

function generateSlots(count) {
    let arr = [];
    for(let i=0; i<count; i++) arr.push({ id: i, unlocked: false, paused: false, currentProgress: 0, tier: 0, apprentices: 0, masters: 0, isStuck: false, uniqueId:'' });
    return arr;
}

function advanceSlot(slot, amount) {
    let engineInfo = engineTypes[slot.tier];
    let maxProgress = engineInfo.difficulty;

    if (slot.isStuck) {
        if (tryPushToWarehouse(slot, engineInfo)) {
            slot.isStuck = false; slot.currentProgress = 0;
        }
        return;
    }
    if (slot.currentProgress >= maxProgress) return;
    
    slot.currentProgress += amount;
    if (slot.currentProgress >= maxProgress) {
        if (!tryPushToWarehouse(slot, engineInfo)) {
            slot.isStuck = true; 
        } else {
            slot.currentProgress = 0;
            animShipping(slot.uniqueId);
        }
    }
}

function tryPushToWarehouse(slot, engineInfo) {
    let currentSize = calculateStoredSize();
    if (currentSize + engineInfo.size <= logistics.maxCapacity) {
        warehouseQueue.push({ price: engineInfo.price, size: engineInfo.size, name: engineInfo.name });
        updateWarehouseUI(); return true;
    }
    return false;
}
function calculateStoredSize() { return warehouseQueue.reduce((sum, item) => sum + item.size, 0); }

function processLogistics() {
    logistics.trucks.forEach((truck) => {
        if (truck.trips >= truck.maxTrips) { truck.status = 'broken'; truck.state = 'broken'; }
        if (truck.state === 'broken') return;

        if (truck.state === 'idle') {
            if (warehouseQueue.length > 0) {
                if (warehouseQueue[0].size > logistics.truckCapacity) return; 

                let loadSize = 0, loadVal = 0, count = 0;
                while(warehouseQueue.length > 0) {
                    let nextItem = warehouseQueue[0];
                    if (loadSize + nextItem.size <= logistics.truckCapacity) {
                        let item = warehouseQueue.shift();
                        loadSize += item.size; loadVal += item.price; count++;
                    } else break;
                }
                if (loadSize > 0) {
                    truck.state = 'delivering'; truck.progress = 0;
                    truck.loadValue = loadVal; truck.loadText = `${count} motor`;
                    updateWarehouseUI();
                }
            }
        } 
        else if (truck.state === 'delivering') {
            truck.progress += 1.0 * logistics.truckSpeed;
            if (truck.progress >= 100) {
                money += truck.loadValue; hasSoldFirstEngine = true;
                truck.state = 'returning'; truck.progress = 0; truck.loadValue = 0; truck.trips++;
            }
        }
        else if (truck.state === 'returning') {
            truck.progress += 1.5 * logistics.truckSpeed;
            if (truck.progress >= 100) {
                truck.state = 'idle'; truck.progress = 0;
            }
        }
    });
}

function updateMaxTrips() {
    let newMax = 5 + (logistics.capLevel * 2) + (logistics.speedLevel * 2);
    logistics.trucks.forEach(t => t.maxTrips = newMax);
}

function getFleetRepairCost() {
    let totalCost = 0;
    let baseRepairPrice = 50 * (logistics.trucks.length * 0.5) * (logistics.capLevel * 0.5);
    logistics.trucks.forEach(t => {
        if (t.trips > 0) {
            let wear = t.trips / t.maxTrips;
            totalCost += Math.max(1, baseRepairPrice * wear);
        }
    });
    return Math.floor(totalCost);
}

function repairFleet() {
    let cost = getFleetRepairCost();
    if (money >= cost && cost > 0) {
        money -= cost;
        logistics.trucks.forEach(t => { t.trips = 0; t.status = 'ok'; if(t.state==='broken') t.state='idle'; });
        log("Filo bakımı yapıldı.", "#4caf50");
        renderLogisticsPanel();
    }
}

function calcMaxAffordable(currentPrice, growthRate, money) {
    let count = 0; let totalCost = 0; let nextPrice = currentPrice;
    for(let i=0; i<100; i++) {
        if ((totalCost + nextPrice) <= money) {
            totalCost += nextPrice;
            count++;
            nextPrice = Math.floor(nextPrice * growthRate);
        } else break;
    }
    return { count: count, cost: totalCost };
}

function updateDynamicUI() {
    document.getElementById('money').innerText = formatMoney(money);

    logistics.trucks.forEach((t, i) => {
        let elStatus = document.getElementById(`truck-status-${i}`);
        let elProg = document.getElementById(`truck-prog-${i}`);
        let elMaint = document.getElementById(`truck-maint-${i}`);
        let elCard = document.getElementById(`truck-card-${i}`);

        if(elStatus && elProg) {
            if(t.status === 'broken') elStatus.innerText = "ARIZALI 🛑";
            else if (t.state === 'idle') elStatus.innerText = "Boşta ⏳";
            else if (t.state === 'delivering') elStatus.innerText = `Gidiyor ($${formatMoney(t.loadValue)}) 🚛`;
            else if (t.state === 'returning') elStatus.innerText = "Dönüyor ↩️";

            if (t.state === 'delivering') { elProg.style.width = t.progress + "%"; elProg.style.background = "#4caf50"; }
            else if (t.state === 'returning') { elProg.style.width = (100 - t.progress) + "%"; elProg.style.background = "#ff9800"; }
            else elProg.style.width = "0%";

            let wear = t.trips / t.maxTrips;
            let color = wear < 0.5 ? '#4caf50' : (wear < 0.9 ? '#ff9800' : '#f44336');
            elMaint.style.width = `${(1-wear)*100}%`;
            elMaint.style.background = color;
            if(t.status==='broken') elCard.classList.add('broken'); else elCard.classList.remove('broken');
        }
    });

    factories.forEach(f => {
        f.slots.forEach(s => {
            if(s.unlocked) {
                let el = document.getElementById(`slot-${s.uniqueId}`);
                if(el) {
                    let engineInfo = engineTypes[s.tier];
                    let pct = (s.currentProgress / engineInfo.difficulty) * 100;
                    el.querySelector('.progress-fill').style.width = pct + "%";
                    
                    let activeCyls = Math.floor((s.currentProgress / engineInfo.difficulty) * engineInfo.cyl);
                    let cyls = el.querySelectorAll('.cylinder');
                    cyls.forEach((c, idx) => {
                        if(idx < activeCyls) c.classList.add('active'); else c.classList.remove('active');
                    });

                    if(s.isStuck) el.classList.add('full-stock'); else el.classList.remove('full-stock');
                    if(s.paused) el.classList.add('paused'); else el.classList.remove('paused');
                }
            }
        });
    });

    updateMaxLabels();

    let rCost = getFleetRepairCost();
    let btnRep = document.getElementById('btn-repair-all');
    btnRep.innerHTML = `🛠️ FİLO BAKIMI YAP (<span id="repair-cost">$${formatMoney(rCost)}</span>)`;
    let anyWear = logistics.trucks.some(t => t.trips > 0);
    btnRep.disabled = !anyWear || money < rCost;

    let ph = document.getElementById('phoneBtn');
    if(!hasSoldFirstEngine) ph.classList.add('locked'); else ph.classList.remove('locked');
}

function updateMaxLabels() {
    let truckBase = 500 * Math.pow(1.5, logistics.trucks.length);
    let truckMult = (logistics.capLevel * 0.2) + (logistics.speedLevel * 0.2) + 1;
    let truckPrice = Math.floor(truckBase * truckMult);
    
    let maxTrucks = 0; let tm = money; let tb = truckBase; let tp = truckPrice;
    while(tm >= tp) { maxTrucks++; tm -= tp; tb = tb * 1.5; tp = Math.floor(tb*truckMult); if(maxTrucks>100) break; }
    setTxt('btn-max-truck', `MAX:${maxTrucks}`);

    let capCost = Math.floor(1000 * Math.pow(1.4, logistics.capLevel) * (1 + logistics.trucks.length * 0.1));
    let maxCap = calcMaxAffordable(capCost, 1.4, money);
    setTxt('btn-max-cap', `MAX:${maxCap.count}`);

    let speedCost = Math.floor(1000 * Math.pow(1.4, logistics.speedLevel) * (1 + logistics.trucks.length * 0.1));
    let maxSpeed = calcMaxAffordable(speedCost, 1.4, money);
    setTxt('btn-max-speed', `MAX:${maxSpeed.count}`);

    let wareCost = Math.floor(1000 * Math.pow(1.3, logistics.warehouseLevel));
    let maxWare = calcMaxAffordable(wareCost, 1.3, money);
    setTxt('btn-max-ware', `MAX:${maxWare.count}`);

    factories.forEach((f, fIdx) => {
        f.slots.forEach((s, sIdx) => {
            if(s.unlocked) {
                let appCost = Math.floor(staffBasePrice.apprentice * Math.pow(1.15, s.apprentices));
                let maxApp = calcMaxAffordable(appCost, 1.15, money);
                setTxt(`btn-max-app-${fIdx}-${sIdx}`, `M:${maxApp.count}`);

                let masCost = Math.floor(staffBasePrice.master * Math.pow(1.15, s.masters));
                let maxMas = calcMaxAffordable(masCost, 1.15, money);
                setTxt(`btn-max-mas-${fIdx}-${sIdx}`, `M:${maxMas.count}`);

                if(s.tier < engineTypes.length-1) {
                    let argeCost = Math.floor(argeBaseCost * Math.pow(2.5, s.tier));
                    let maxArge = 0; let mm = money; let t = s.tier;
                    while(t < engineTypes.length-1) {
                        let c = Math.floor(argeBaseCost*Math.pow(2.5,t));
                        if(mm>=c && engineTypes[t+1].size <= logistics.truckCapacity) { maxArge++; mm-=c; t++; } else break;
                    }
                    setTxt(`btn-max-arge-${fIdx}-${sIdx}`, `M:${maxArge}`);
                }
            }
        });
    });
}

function setTxt(id, txt) { let el = document.getElementById(id); if(el) el.innerText = txt; }

function renderLogisticsPanel() {
    let container = document.getElementById('logistics-controls-container');
    let tPrice = Math.floor(500 * Math.pow(1.5, logistics.trucks.length) * ((logistics.capLevel * 0.2) + (logistics.speedLevel * 0.2) + 1));
    let wCost = Math.floor(1000 * Math.pow(1.3, logistics.warehouseLevel));
    let cCost = Math.floor(1000 * Math.pow(1.4, logistics.capLevel) * (1 + logistics.trucks.length * 0.1));
    let sCost = Math.floor(1000 * Math.pow(1.4, logistics.speedLevel) * (1 + logistics.trucks.length * 0.1));

    container.innerHTML = `
    <div class="control-group">
        <div class="btn-logistics" onclick="buyTruck(false)"><div>KAMYON AL<br><span style="color:#ffcc80">$${formatMoney(tPrice)}</span></div><button class="btn-max" id="btn-max-truck" onclick="event.stopPropagation(); buyTruck(true)">MAX:0</button></div>
        <div class="btn-logistics" onclick="buyWarehouseSpace()"><div>DEPO +50<br><span style="color:#ffcc80">$${formatMoney(wCost)}</span></div><button class="btn-max" id="btn-max-ware" onclick="event.stopPropagation(); upgradeLogistics('warehouse', true)">MAX:0</button></div>
    </div>
    <div class="control-group">
        <div class="btn-logistics" onclick="upgradeLogistics('cap', false)"><div>KAPASİTE +1<br><span style="color:#ffcc80">$${formatMoney(cCost)}</span></div><button class="btn-max" id="btn-max-cap" onclick="event.stopPropagation(); upgradeLogistics('cap', true)">MAX:0</button></div>
        <div class="btn-logistics" onclick="upgradeLogistics('speed', false)"><div>HIZ ARTTIR<br><span style="color:#ffcc80">$${formatMoney(sCost)}</span></div><button class="btn-max" id="btn-max-speed" onclick="event.stopPropagation(); upgradeLogistics('speed', true)">MAX:0</button></div>
    </div>`;

    let statusDiv = document.getElementById('fleet-status');
    statusDiv.innerHTML = "";
    logistics.trucks.forEach((t, i) => {
        statusDiv.innerHTML += `
        <div class="truck-card" id="truck-card-${i}">
            <div>Kamyon ${i+1}</div>
            <div style="font-size:9px; color:#cfd8dc; margin-top:2px; font-weight:bold; min-height:12px;" id="truck-status-${i}">...</div>
            <div class="maintenance-bar-bg"><div class="maintenance-bar-fill" id="truck-maint-${i}"></div></div>
            <div class="truck-progress" id="truck-prog-${i}"></div>
        </div>`;
    });
    document.getElementById('truck-cap-display').innerText = logistics.truckCapacity;
    document.getElementById('truck-speed-display').innerText = logistics.truckSpeed.toFixed(1);
}

function renderFactories() {
    let w = document.getElementById('factories-wrapper');
    w.innerHTML = "";
    factories.forEach((f, fIdx) => {
        f.slots.forEach((s, sIdx) => s.uniqueId = `${fIdx}-${sIdx}`);
        let h = `<div class="factory-container"><div class="factory-title">${f.name}</div><div class="slots-grid">`;
        
        f.slots.forEach((s, sIdx) => {
            if(s.unlocked) {
                let eng = engineTypes[s.tier];
                let cylHtml = ""; for(let k=0;k<eng.cyl;k++) cylHtml+=`<div class="cylinder"></div>`;

                let argeBtn = "";
                if(s.tier < engineTypes.length-1) {
                    let argeCost = Math.floor(argeBaseCost * Math.pow(2.5, s.tier));
                    argeBtn = `<div style="display:flex; align-items:center;"><button class="btn-arge" onclick="upgradeSlotModel(${fIdx},${sIdx},event,false)">⬆ Arge $${formatMoney(argeCost)}</button><button class="btn-max" id="btn-max-arge-${fIdx}-${sIdx}" onclick="upgradeSlotModel(${fIdx},${sIdx},event,true)">M:0</button></div>`;
                }

                let appCost = Math.floor(staffBasePrice.apprentice * Math.pow(1.15, s.apprentices));
                let masCost = Math.floor(staffBasePrice.master * Math.pow(1.15, s.masters));
                let pauseIcon = s.paused ? "▶" : "⏸";

                h+=`
                <div class="slot-card" id="slot-${s.uniqueId}" onclick="clickSlot(${fIdx},${sIdx})">
                    <div class="slot-header"><div style="display:flex;align-items:center;"><div class="btn-pause" onclick="togglePause(${fIdx},${sIdx},event)">${pauseIcon}</div><span class="engine-badge" style="background:${eng.color}">${eng.name} (${eng.size}B)</span></div>${argeBtn}</div>
                    <div class="engine-visual">${cylHtml}</div>
                    <div class="progress-bg"><div class="progress-fill" style="width:0%"></div></div>
                    <div class="staff-grid">
                        <div class="staff-row"><div class="staff-btn" onclick="hireStaff(${fIdx},${sIdx},'apprentice',event,false)"><span>Çırak: ${s.apprentices}</span><span>$${formatMoney(appCost)}</span></div><button class="btn-max" id="btn-max-app-${fIdx}-${sIdx}" onclick="hireStaff(${fIdx},${sIdx},'apprentice',event,true)">M:0</button></div>
                        <div class="staff-row"><div class="staff-btn" onclick="hireStaff(${fIdx},${sIdx},'master',event,false)"><span>Usta: ${s.masters}</span><span>$${formatMoney(masCost)}</span></div><button class="btn-max" id="btn-max-mas-${fIdx}-${sIdx}" onclick="hireStaff(${fIdx},${sIdx},'master',event,true)">M:0</button></div>
                    </div>
                </div>`;
            } else { h+=`<div class="slot-card locked" onclick="unlockSlot(${fIdx},${sIdx})">🔒 Aç: $${formatMoney(slotUnlockBasePrice)}</div>`; }
        });
        h+=`</div></div>`; w.innerHTML += h;
    });
    renderLogisticsPanel();
}

function buyTruck(isMax) {
    let base = 500 * Math.pow(1.5, logistics.trucks.length);
    let mult = (logistics.capLevel * 0.2) + (logistics.speedLevel * 0.2) + 1;
    let price = Math.floor(base * mult);
    let maxT = 5 + (logistics.capLevel * 2) + (logistics.speedLevel * 2);

    if (!isMax) {
        if (money >= price) { money -= price; logistics.trucks.push(createTruck(maxT)); }
    } else {
        let m = money;
        while(m >= price) {
             m -= price; logistics.trucks.push(createTruck(maxT));
             base = 500 * Math.pow(1.5, logistics.trucks.length); price = Math.floor(base * mult);
        }
        money = m;
    }
    renderLogisticsPanel();
}

function createTruck(maxT) { return { id: logistics.trucks.length, state: 'idle', progress: 0, loadValue: 0, trips:0, maxTrips: maxT, status:'ok', loadText: '' }; }

function upgradeLogistics(type, isMax) {
    let base = 1000, level = 0, growth = 1.4, fleetMult = 1 + (logistics.trucks.length * 0.1);
    if (type === 'cap') level = logistics.capLevel;
    else if (type === 'speed') level = logistics.speedLevel;
    else if (type === 'warehouse') { base = 1000; level = logistics.warehouseLevel; growth = 1.3; fleetMult = 1; }

    let currentCost = Math.floor(base * Math.pow(growth, level) * fleetMult);

    if (!isMax) {
        if (money >= currentCost) { money -= currentCost; applyLogisticsUpgrade(type); }
    } else {
        let info = calcMaxAffordable(currentCost, growth, money);
        if (info.count > 0) { money -= info.cost; for(let i=0;i<info.count;i++) applyLogisticsUpgrade(type); }
    }
    updateMaxTrips(); renderLogisticsPanel();
}

function applyLogisticsUpgrade(type) {
    if(type==='cap') { logistics.capLevel++; logistics.truckCapacity++; }
    if(type==='speed') { logistics.speedLevel++; logistics.truckSpeed+=0.2; }
    if(type==='warehouse') { logistics.warehouseLevel++; logistics.purchasedCapacity+=50; updateWarehouseCapacity(); }
}

function upgradeSlotModel(fIdx, sIdx, e, isMax) {
    e.stopPropagation();
    const slot = factories[fIdx].slots[sIdx];
    let base = argeBaseCost; let growth = 2.5;
    let currentCost = Math.floor(base * Math.pow(growth, slot.tier));
    
    let nextEng = engineTypes[slot.tier + 1];
    if (nextEng && nextEng.size > logistics.truckCapacity) { showWarning(); return; }

    if (!isMax) {
        if (money >= currentCost && slot.tier < engineTypes.length-1) { money -= currentCost; slot.tier++; slot.currentProgress=0; }
    } else {
        while(slot.tier < engineTypes.length-1) {
            currentCost = Math.floor(base * Math.pow(growth, slot.tier));
            nextEng = engineTypes[slot.tier + 1];
            if(money >= currentCost && nextEng.size <= logistics.truckCapacity) { money -= currentCost; slot.tier++; slot.currentProgress=0; } else { if(money >= currentCost) showWarning(); break; }
        }
    }
    renderFactories();
}

function hireStaff(fIdx, sIdx, type, e, isMax) {
    e.stopPropagation();
    const slot = factories[fIdx].slots[sIdx];
    let count = (type === 'apprentice') ? slot.apprentices : slot.masters;
    let base = (type === 'apprentice') ? staffBasePrice.apprentice : staffBasePrice.master;
    let currentCost = Math.floor(base * Math.pow(1.15, count));
    
    if (!isMax) {
        if(money >= currentCost) { money -= currentCost; if(type==='apprentice') slot.apprentices++; else slot.masters++; }
    } else {
        let info = calcMaxAffordable(currentCost, 1.15, money);
        if(info.count > 0) { money -= info.cost; if(type==='apprentice') slot.apprentices+=info.count; else slot.masters+=info.count; }
    }
    renderFactories();
}

function clickSlot(fIdx, sIdx) { const slot = factories[fIdx].slots[sIdx]; if(!slot.unlocked || slot.isStuck || slot.paused) return; advanceSlot(slot, 10); }
function togglePause(fIdx, sIdx, e) { e.stopPropagation(); factories[fIdx].slots[sIdx].paused = !factories[fIdx].slots[sIdx].paused; renderFactories(); }
function unlockSlot(fIdx, sIdx) { if(money >= slotUnlockBasePrice) { money -= slotUnlockBasePrice; factories[fIdx].slots[sIdx].unlocked = true; renderFactories(); } }
function buyNewFactory() { let c = factoryBaseCost * Math.pow(2, factories.length - 1); if (money >= c) { money -= c; let n = factories.length; factories.push({ id: n, name: `Fabrika ${n+1}`, slots: generateSlots(4) }); factories[n].slots[0].unlocked=true; updateWarehouseCapacity(); renderFactories(); document.getElementById('newFactoryCost').innerText = `Maliyet: $${formatMoney(factoryBaseCost * Math.pow(2, factories.length - 1))}`; } }
function updateWarehouseCapacity() { logistics.maxCapacity = (factories.length * 50) + logistics.purchasedCapacity; }
function animShipping(uid) { let el = document.getElementById(`slot-${uid}`); if(el) { let v = el.querySelector('.engine-visual'); v.style.transform = "translateX(50px)"; v.style.opacity="0"; setTimeout(()=>{v.style.transition="none";v.style.transform="translateX(-50px)";},200); setTimeout(()=>{v.style.transition="all 0.2s";v.style.transform="translateX(0)";v.style.opacity="1";},250);} }
function updateWarehouseUI() { let u = calculateStoredSize(); document.getElementById('warehouse-used').innerText = u; document.getElementById('warehouse-max').innerText = logistics.maxCapacity; document.getElementById('warehouse-bar').style.width = Math.min(100, (u/logistics.maxCapacity)*100) + "%"; }

function openPhone() { if(!hasSoldFirstEngine) { log("Borsa Kapalı! Teslimat yapmalısın.", "red"); return; } document.getElementById('phoneModal').style.display = "flex"; let val = money + (factories.length * 50000) + (logistics.trucks.length * 2000); document.getElementById('stock-val').innerText = "$" + formatMoney(val); let btn = document.getElementById('btn-invest'); if (Date.now() - lastInvestTime < 60000) btn.disabled = true; else btn.disabled = false; }
function closePhone() { document.getElementById('phoneModal').style.display = "none"; }
function callInvestor() { let val = money + (factories.length * 50000) + (logistics.trucks.length * 2000); let r = Math.floor(val * 0.03); money += r; lastInvestTime = Date.now(); closePhone(); log(`Yatırım alındı: $${formatMoney(r)}`, "#ffd700"); }

function showWarning() { let w = document.getElementById('warning-msg'); w.style.display = 'block'; setTimeout(() => w.style.display = 'none', 3000); }
function formatMoney(n) { if(n>=1000000) return (n/1000000).toFixed(2)+"M"; if(n>=1000) return (n/1000).toFixed(1)+"K"; return Math.floor(n); }
function log(m, c="#0f0") { document.getElementById('log').innerHTML = `<span style="color:${c}">> ${m}</span>`; }