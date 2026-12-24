// Cuentas de RCM Studio. Todo en centavos enteros: nada se guarda ni se envía.
export const FREC = {
  semanal:    { al: 'a la semana',   uno: 'semana',   varios: 'semanas',   alAnio: 52 },
  catorcenal: { al: 'cada 14 días',  uno: 'catorcena', varios: 'catorcenas', alAnio: 26 },
  quincenal:  { al: 'a la quincena', uno: 'quincena', varios: 'quincenas', alAnio: 24 },
  mensual:    { al: 'al mes',        uno: 'mes',      varios: 'meses',     alAnio: 12 },
};
export const centavos = (n) => Math.round((Number(n) + Number.EPSILON) * 100);
const fin = (a, m) => new Date(Date.UTC(a, m + 1, 0)).getUTCDate();
const dia = (a, m, d) => new Date(Date.UTC(a, m, d));

// Fechas de cobro. Quincenal: el 15 y el último día del mes, después de la primera fecha.
export function fechas(inicio, frec, n) {
  const [a, m, d] = inicio.split('-').map(Number);
  const f0 = dia(a, m - 1, d), r = [f0];
  for (let i = 1; i < n; i++) {
    if (frec === 'mensual') {
      const mes = m - 1 + i, aa = a + Math.floor(mes / 12), mm = mes % 12;
      r.push(dia(aa, mm, Math.min(d, fin(aa, mm))));
    } else if (frec === 'quincenal') {
      const x = r[i - 1], A = x.getUTCFullYear(), M = x.getUTCMonth(), D = x.getUTCDate(), u = fin(A, M);
      r.push(D < 15 ? dia(A, M, 15) : D < u ? dia(A, M, u) : dia(A, M + 1, 15));
    } else r.push(new Date(f0.getTime() + i * (frec === 'semanal' ? 7 : 14) * 864e5));
  }
  return r;
}

// Tanda: n números, cada uno pone `aporte` (centavos) por periodo.
export function tanda({ n, aporte, recibePone = true }) {
  const ponen = recibePone ? n : n - 1, bolsa = ponen * aporte;
  const turnos = [];
  for (let t = 1; t <= n; t++) {
    const puesto = (recibePone ? t : t - 1) * aporte;   // lo que ya puso al recibir
    turnos.push({ turno: t, recibe: bolsa, puesto, adelanto: bolsa - puesto });
  }
  return { bolsa, totalPorPersona: ponen * aporte, turnos };
}

// Reparte `total` centavos según pesos, sin perder ni un centavo.
export function reparte(total, pesos) {
  const s = pesos.reduce((a, b) => a + b, 0);
  if (!s) return pesos.map(() => 0);
  const sig = total < 0 ? -1 : 1, T = Math.abs(total);
  const ex = pesos.map((p) => (T * p) / s), r = ex.map(Math.floor);
  let falta = T - r.reduce((a, b) => a + b, 0);
  ex.map((e, i) => [e - r[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, falta).forEach(([, i]) => r[i]++);
  return r.map((x) => x * sig);
}

// Caja de ahorro. socios: [{aporte, periodos}]. modo 'monto' o 'tiempo' (quien puso menos periodos entró después).
export function caja({ socios, interes, gastos = 0, modo = 'monto' }) {
  const ahorro = socios.map((s) => s.aporte * s.periodos);
  const pesos = modo === 'tiempo' ? socios.map((s) => (s.aporte * s.periodos * (s.periodos + 1)) / 2) : ahorro;
  const neto = interes - gastos, partes = reparte(neto, pesos);
  return {
    neto, totalAhorro: ahorro.reduce((a, b) => a + b, 0),
    socios: ahorro.map((a, i) => ({ ahorro: a, parte: partes[i], total: a + partes[i] })),
  };
}

// Tasa por pago a partir de una tasa en % al mes o al año.
export const tasaPorPago = (pct, por, frec) => (pct / 100) * (por === 'anio' ? 1 : 12) / FREC[frec].alAnio;

// Préstamo. tipo 'fijo' (interés sobre lo prestado) o 'saldo' (pagos iguales, interés sobre lo que se debe).
export function prestamo({ monto, tasa, n, tipo }) {
  const filas = []; let saldo = monto;
  if (tipo === 'fijo') {
    const it = Math.round(monto * tasa * n), pago = Math.round((monto + it) / n);
    let ri = it;
    for (let k = 1; k <= n; k++) {
      const ult = k === n, i = ult ? ri : Math.round(it / n), cap = ult ? saldo : pago - i;
      saldo -= cap; ri -= i; filas.push({ k, pago: cap + i, interes: i, capital: cap, saldo });
    }
  } else {
    const pago = tasa ? Math.round((monto * tasa) / (1 - Math.pow(1 + tasa, -n))) : Math.round(monto / n);
    for (let k = 1; k <= n; k++) {
      const i = Math.round(saldo * tasa), cap = k === n ? saldo : Math.min(saldo, pago - i);
      saldo -= cap; filas.push({ k, pago: cap + i, interes: i, capital: cap, saldo });
    }
  }
  const total = filas.reduce((a, f) => a + f.pago, 0);
  return { pago: filas[0].pago, ultimo: filas[n - 1].pago, total, interes: total - monto, filas };
}

// Tasa por pago que de verdad se cobra sobre lo que se va debiendo.
export function tasaReal(monto, pagos) {
  const vp = (i) => pagos.reduce((a, p, k) => a + p / Math.pow(1 + i, k + 1), 0);
  if (vp(0) <= monto) return 0;
  let a = 0, b = 1; while (vp(b) > monto && b < 1e6) b *= 2;
  for (let j = 0; j < 200; j++) { const m = (a + b) / 2; vp(m) > monto ? (a = m) : (b = m); }
  return (a + b) / 2;
}
