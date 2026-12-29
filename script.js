// Format angka ke Rupiah
const fmtRp = (num) => "Rp" + Math.round(num).toLocaleString("id-ID");

// Aturan Fraksi Harga (Tick Size) BEI
function getTickSize(price, isFca = false) {
  if (isFca) return 1;
  if (price < 200) return 1;
  if (price < 500) return 2;
  if (price < 2000) return 5;
  if (price < 5000) return 10;
  return 25;
}

// Pembulatan ke fraksi terdekat (floor untuk ARA, ceil untuk ARB agar tidak melewati batas)
function roundDownToTick(price, isFca = false) {
  const tick = getTickSize(price, isFca);
  return Math.floor(price / tick) * tick;
}

function roundUpToTick(price, isFca = false) {
  const tick = getTickSize(price, isFca);
  return Math.ceil(price / tick) * tick;
}

// Batas persentase ARA/ARB simetris BEI
function getLimitPercent(price, isFca = false) {
  if (isFca) return 0.10;
  if (price <= 200) return 0.35;
  if (price <= 5000) return 0.25;
  return 0.20;
}

// Hitung ARA dan ARB 1 hari berikutnya
function calcNextDayLimits(prevPrice, isFca = false) {
  const pct = getLimitPercent(prevPrice, isFca);
  const minPrice = isFca ? 1 : 50;

  // ARA tidak boleh melewati batas persentase
  let araRaw = prevPrice * (1 + pct);
  let ara = roundDownToTick(araRaw, isFca);
  if (ara <= prevPrice) ara = prevPrice + getTickSize(prevPrice, isFca);

  // ARB tidak boleh melewati batas persentase & batas harga bawah
  let arbRaw = prevPrice * (1 - pct);
  let arb = roundUpToTick(arbRaw, isFca);
  if (arb < minPrice) arb = minPrice;

  const araPct = ((ara - prevPrice) / prevPrice) * 100;
  const arbPct = ((arb - prevPrice) / prevPrice) * 100;

  return { ara, arb, araPct, arbPct };
}

// Render Tabel ARA/ARB
function renderAraTable() {
  const baseInput = Number(document.getElementById("basePrice").value);
  const days = Number(document.getElementById("daysCount").value);
  const isFca = document.getElementById("isFca").checked;
  const tbody = document.querySelector("#araTable tbody");
  const tickInfo = document.getElementById("tickInfo");

  if (!baseInput || baseInput < 1) return;

  tickInfo.textContent = `Fraksi Awal: Rp${getTickSize(baseInput, isFca)}`;
  tbody.innerHTML = "";

  let currentAraBase = baseInput;
  let currentArbBase = baseInput;

  for (let day = 1; day <= days; day++) {
    const up = calcNextDayLimits(currentAraBase, isFca);
    const down = calcNextDayLimits(currentArbBase, isFca);

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>Hari ke-${day}</td>
      <td class="ara-text">${fmtRp(up.ara)}</td>
      <td class="ara-text">+${up.araPct.toFixed(2)}%</td>
      <td class="arb-text">${fmtRp(down.arb)}</td>
      <td class="arb-text">${down.arbPct.toFixed(2)}%</td>
    `;
    tbody.appendChild(tr);

    currentAraBase = up.ara;
    currentArbBase = down.arb;
  }
}

// Manajemen Baris Kalkulator Average
const avgRowsEl = document.getElementById("avgRows");

function addAvgRow(price = "", lot = "") {
  const row = document.createElement("div");
  row.className = "avg-row";
  row.innerHTML = `
    <input type="number" class="avg-price" placeholder="Harga Beli (Rp)" value="${price}" min="1" step="1" />
    <input type="number" class="avg-lot" placeholder="Jumlah Lot" value="${lot}" min="1" step="1" />
    <button type="button" class="btn-remove">Hapus</button>
  `;
  row.querySelector(".btn-remove").addEventListener("click", () => {
    if (avgRowsEl.children.length > 1) {
      row.remove();
      calculateAverage();
    }
  });
  avgRowsEl.appendChild(row);
}

function calculateAverage() {
  const buyFeePct = Number(document.getElementById("buyFee").value) / 100 || 0;
  const sellFeePct = Number(document.getElementById("sellFee").value) / 100 || 0;
  const rows = avgRowsEl.querySelectorAll(".avg-row");

  let totalShares = 0;
  let totalRawCost = 0;

  rows.forEach((row) => {
    const price = Number(row.querySelector(".avg-price").value);
    const lot = Number(row.querySelector(".avg-lot").value);
    if (price > 0 && lot > 0) {
      const shares = lot * 100;
      totalShares += shares;
      totalRawCost += shares * price;
    }
  });

  if (totalShares === 0) {
    document.getElementById("resLot").textContent = "0 Lot";
    document.getElementById("resAvgRaw").textContent = "Rp0";
    document.getElementById("resAvgNet").textContent = "Rp0";
    document.getElementById("resTotalValue").textContent = "Rp0";
    document.getElementById("resBep").textContent = "Rp0";
    return;
  }

  const totalNetCost = totalRawCost * (1 + buyFeePct);
  const avgRaw = totalRawCost / totalShares;
  const avgNet = totalNetCost / totalShares;
  const bep = avgNet / (1 - sellFeePct);

  document.getElementById("resLot").textContent = `${(totalShares / 100).toLocaleString("id-ID")} Lot`;
  document.getElementById("resAvgRaw").textContent = fmtRp(avgRaw);
  document.getElementById("resAvgNet").textContent = fmtRp(avgNet);
  document.getElementById("resTotalValue").textContent = fmtRp(totalNetCost);
  document.getElementById("resBep").textContent = fmtRp(bep);
}

// Event Listeners
document.getElementById("btnCalcAra").addEventListener("click", renderAraTable);
document.getElementById("basePrice").addEventListener("input", renderAraTable);
document.getElementById("daysCount").addEventListener("change", renderAraTable);
document.getElementById("isFca").addEventListener("change", renderAraTable);

document.getElementById("btnAddRow").addEventListener("click", () => addAvgRow());
document.getElementById("btnCalcAvg").addEventListener("click", calculateAverage);
document.getElementById("btnResetAvg").addEventListener("click", () => {
  avgRowsEl.innerHTML = "";
  addAvgRow();
  addAvgRow();
  calculateAverage();
});

// Inisialisasi awal
renderAraTable();
addAvgRow(1000, 10);
addAvgRow(900, 20);
calculateAverage();
