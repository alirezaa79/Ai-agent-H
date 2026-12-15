export function buildPersianTicTacToeHtml(): string {
  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>بازی دوز هوشمند</title>
  <style>
    * { box-sizing: border-box; font-family: Tahoma, system-ui, sans-serif; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0f172a; color: #f8fafc; padding: 16px; }
    .box { width: 100%; max-width: 340px; background: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 20px; text-align: center; }
    h1 { margin: 0 0 6px; font-size: 20px; }
    .status { color: #cbd5e1; font-size: 14px; margin-bottom: 16px; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 16px; }
    .cell { aspect-ratio: 1; border: 1px solid #475569; border-radius: 12px; background: #0f172a; color: #f8fafc; font-size: 32px; font-weight: 700; cursor: pointer; }
    .cell.x { color: #fb923c; }
    .cell.o { color: #38bdf8; }
    .btn { width: 100%; padding: 10px; border: 0; border-radius: 10px; background: #ea580c; color: #fff; font-size: 14px; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <div class="box">
    <h1>بازی دوز تعاملی</h1>
    <div id="status" class="status">نوبت شما (X)</div>
    <div id="grid" class="grid"></div>
    <button id="reset" class="btn">شروع مجدد</button>
  </div>
  <script>
    const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    let board = Array(9).fill('');
    let done = false;
    const grid = document.getElementById('grid');
    const status = document.getElementById('status');

    function winner(b) {
      for (const [a,c,d] of wins) {
        if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
      }
      return b.includes('') ? null : 'draw';
    }

    function render() {
      grid.innerHTML = '';
      board.forEach((v, i) => {
        const btn = document.createElement('button');
        btn.className = 'cell ' + (v === 'X' ? 'x' : v === 'O' ? 'o' : '');
        btn.textContent = v;
        btn.onclick = () => move(i);
        grid.appendChild(btn);
      });
    }

    function move(i) {
      if (done || board[i]) return;
      board[i] = 'X';
      let w = winner(board);
      if (w) return finish(w);
      const empty = board.map((v, idx) => v ? -1 : idx).filter(v => v >= 0);
      if (empty.length) {
        const pick = empty[Math.floor(Math.random() * empty.length)];
        board[pick] = 'O';
        w = winner(board);
        if (w) return finish(w);
      }
      render();
    }

    function finish(w) {
      done = true;
      render();
      status.textContent = w === 'X' ? 'تبریک! شما برنده شدید.' : w === 'O' ? 'ربات برنده شد!' : 'بازی مساوی شد.';
    }

    document.getElementById('reset').onclick = () => {
      board = Array(9).fill('');
      done = false;
      status.textContent = 'نوبت شما (X)';
      render();
    };
    render();
  </script>
</body>
</html>`;
}

export function buildLoanCalculatorHtml(): string {
  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>ماشین‌حساب قسط و سود بانکی</title>
  <style>
    * { box-sizing: border-box; font-family: Tahoma, system-ui, sans-serif; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f8fafc; color: #0f172a; padding: 16px; }
    .card { width: 100%; max-width: 380px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 20px; }
    h1 { margin: 0 0 14px; font-size: 18px; }
    label { display: block; font-size: 13px; color: #475569; margin-top: 10px; }
    input { width: 100%; margin-top: 4px; padding: 10px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 14px; }
    .res { margin-top: 16px; padding: 14px; background: #f1f5f9; border-radius: 10px; }
    .big { font-size: 20px; font-weight: 700; color: #ea580c; margin-top: 4px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>محاسبه‌گر اقساط وام</h1>
    <label>مبلغ وام (میلیون تومان)</label>
    <input id="amount" type="number" value="100" />
    <label>نرخ سود سالانه (درصد)</label>
    <input id="rate" type="number" value="23" />
    <label>مدت بازپرداخت (ماه)</label>
    <input id="months" type="number" value="36" />
    <div class="res">
      <div>مبلغ هر قسط ماهانه:</div>
      <div id="monthly" class="big">—</div>
      <div id="total" style="margin-top:8px;font-size:13px;color:#475569"></div>
    </div>
  </div>
  <script>
    function calc() {
      const p = Number(document.getElementById('amount').value || 0) * 1000000;
      const r = Number(document.getElementById('rate').value || 0) / 100 / 12;
      const n = Math.max(1, Number(document.getElementById('months').value || 1));
      const m = r === 0 ? p / n : (p * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
      document.getElementById('monthly').textContent = Math.round(m).toLocaleString('fa-IR') + ' تومان';
      document.getElementById('total').textContent = 'کل بازپرداخت: ' + Math.round(m * n).toLocaleString('fa-IR') + ' تومان';
    }
    ['amount','rate','months'].forEach(id => document.getElementById(id).addEventListener('input', calc));
    calc();
  </script>
</body>
</html>`;
}
