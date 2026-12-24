import * as C from './calc.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pesos = (c) => (c / 100).toLocaleString('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const fecha = (d) => d.toLocaleDateString('es-MX', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
const pct = (x) => x.toLocaleString('es-MX', { maximumFractionDigits: 1 }) + ' %';
const pon = (k, v, r = document) => $$(`[data-o="${k}"]`, r).forEach((e) => { e.textContent = v; });
const hoy = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

// Lee un campo. Si está fuera de rango lo marca y devuelve null.
function num(f, nombre) {
  const e = f.elements[nombre], v = e.value.trim() === '' ? NaN : Number(e.value);
  const ok = Number.isFinite(v) && v >= Number(e.min) && v <= Number(e.max) && (e.step !== '1' || Number.isInteger(v));
  e.setAttribute('aria-invalid', String(!ok));
  return ok ? v : null;
}
function aviso(f, malos) {
  const a = $('.aviso', f.parentElement) || $('.aviso'); if (!a) return;
  const e = malos && $('[aria-invalid="true"]', f);
  a.textContent = e ? `Revisa «${e.dataset.nombre}»: va de ${Number(e.min).toLocaleString('es-MX')} a ${Number(e.max).toLocaleString('es-MX')}${e.step === '1' ? ', sin decimales' : ''}.` : '';
}
const guarda = (f) => new URLSearchParams([...new FormData(f)].filter(([k]) => k)).toString();
function carga(f) {
  const p = new URLSearchParams(location.hash.slice(1));
  for (const [k, v] of p) { const e = f.elements[k]; if (!e) continue; if (e.type === 'date' && !/^\d{4}-\d\d-\d\d$/.test(v)) continue; e.value = v; }
}
async function copia(b, texto) {
  const antes = b.dataset.t || (b.dataset.t = b.textContent);
  try { await navigator.clipboard.writeText(texto); b.textContent = 'Copiado'; }
  catch { b.textContent = 'Tu navegador no dejó copiar'; }
  setTimeout(() => { b.textContent = antes; }, 1800);
}
function tabla(el, filas) {
  el.replaceChildren(...filas.map((f) => { const tr = document.createElement('tr'); f.forEach((c, i) => { const x = document.createElement(i ? 'td' : 'th'); if (!i) x.scope = 'row'; x.textContent = c; tr.append(x); }); return tr; }));
}
function botones(texto) {
  $('#copiar')?.addEventListener('click', (e) => copia(e.currentTarget, texto()));
  $('#enlace')?.addEventListener('click', (e) => copia(e.currentTarget, location.href.split('#')[0] + '#' + guarda($('form.cuenta'))));
  $('#imprimir')?.addEventListener('click', () => window.print());
}
const sigue = (f, fn) => { const g = () => fn(f); f.addEventListener('input', g); f.addEventListener('change', g); f.addEventListener('submit', (e) => { e.preventDefault(); g(); }); g(); };

const paginas = {
  inicio() {
    sigue($('#r-tanda'), (f) => {
      const n = num(f, 'n'), a = num(f, 'aporte'); aviso(f, n === null || a === null); if (n === null || a === null) return;
      const fr = C.FREC[f.elements.frec.value], t = C.tanda({ n, aporte: C.centavos(a) });
      pon('tanda', pesos(t.bolsa), f); pon('tanda-t', `${n} ${n === 1 ? fr.uno : fr.varios}`, f);
      $('#ir-tanda').href = 'calculadora-de-tandas/#' + guarda(f);
    });
    sigue($('#r-caja'), (f) => {
      const a = num(f, 'mio'), t = num(f, 'todos'), g = num(f, 'gano'); aviso(f, a === null || t === null || g === null);
      if (a === null || t === null || g === null) return;
      if (a > t) { $('.aviso', f.parentElement).textContent = 'Lo tuyo no puede ser más que lo de todos.'; return; }
      pon('caja', pesos(C.centavos(a) + C.reparte(C.centavos(g), [a, t - a])[0]), f);
    });
    sigue($('#r-prestamo'), (f) => {
      const m = num(f, 'monto'), i = num(f, 'tasa'), n = num(f, 'n'); aviso(f, m === null || i === null || n === null); if (m === null || i === null || n === null) return;
      const p = C.prestamo({ monto: C.centavos(m), tasa: C.tasaPorPago(i, 'mes', 'mensual'), n, tipo: 'fijo' });
      pon('pago', pesos(p.pago), f); pon('total', pesos(p.total), f);
      $('#ir-prestamo').href = 'calculadora-de-prestamos/#' + guarda(f) + '&tipo=fijo&por=mes&frec=mensual';
    });
  },
  tanda() {
    const f = $('form.cuenta'); f.elements.inicio.value = hoy(); carga(f); let texto = '';
    sigue(f, () => {
      const n = num(f, 'n'), a = num(f, 'aporte'), ini = f.elements.inicio.value, malo = n === null || a === null || !ini; aviso(f, malo); if (malo) return;
      const frec = f.elements.frec.value, fr = C.FREC[frec], pone = f.elements.pone.value === 'si';
      const t = C.tanda({ n, aporte: C.centavos(a), recibePone: pone }), d = C.fechas(ini, frec, n);
      pon('bolsa', pesos(t.bolsa)); pon('total', pesos(t.totalPorPersona)); pon('dura', `${n} ${fr.varios}`); pon('fin', fecha(d[n - 1]));
      tabla($('#tabla'), t.turnos.map((x, i) => [x.turno, fecha(d[i]), pesos(x.recibe), pesos(x.puesto), pesos(x.adelanto)]));
      texto = `Tanda de ${n} números\nCada quien pone ${pesos(C.centavos(a))} ${fr.al}\nA cada quien le tocan ${pesos(t.bolsa)}\n\n` + d.map((x, i) => `${i + 1}. ${fecha(x)}: `).join('\n');
    });
    botones(() => texto);
  },
  caja() {
    const f = $('form.cuenta'), cuerpo = $('#socios'); let texto = '';
    const fila = (a, p) => { const tr = $('#fila').content.firstElementChild.cloneNode(true); tr.children[1].firstElementChild.value = a; tr.children[2].firstElementChild.value = p; cuerpo.append(tr); numera(); };
    const numera = () => { $$('tr', cuerpo).forEach((tr, i) => { tr.children[0].textContent = 'Socio ' + (i + 1); $$('input', tr).forEach((e) => { e.setAttribute('aria-label', `${e.dataset.nombre}, socio ${i + 1}`); }); $('button', tr).setAttribute('aria-label', 'Quitar socio ' + (i + 1)); }); $('#mas').disabled = cuerpo.children.length >= 60; };
    carga(f);
    const p = new URLSearchParams(location.hash.slice(1)), A = p.getAll('a'), P = p.getAll('p');
    if (A.length && A.length === P.length) A.slice(0, 60).forEach((a, i) => fila(a, P[i])); else [[100, 24], [200, 24], [200, 24], [500, 12]].forEach((x) => fila(...x));
    const calcula = () => {
      const g = num(f, 'interes'), h = num(f, 'gastos'); let malo = g === null || h === null;
      const socios = $$('tr', cuerpo).map((tr) => { const [a, q] = $$('input', tr).map((e) => { const v = e.value.trim() === '' ? NaN : Number(e.value), ok = Number.isFinite(v) && v >= Number(e.min) && v <= Number(e.max) && (e.step !== '1' || Number.isInteger(v)); e.setAttribute('aria-invalid', String(!ok)); if (!ok) malo = true; return v; }); return { aporte: C.centavos(a), periodos: q }; });
      aviso(f, malo); if (malo) return;
      const r = C.caja({ socios, interes: C.centavos(g), gastos: C.centavos(h), modo: f.elements.modo.value });
      $$('tr', cuerpo).forEach((tr, i) => { tr.children[3].textContent = pesos(r.socios[i].ahorro); tr.children[4].textContent = pesos(r.socios[i].parte); tr.children[5].textContent = pesos(r.socios[i].total); });
      pon('ahorro', pesos(r.totalAhorro)); pon('neto', pesos(r.neto)); pon('reparte', pesos(r.totalAhorro + r.neto)); pon('rinde', r.totalAhorro ? pct((r.neto / r.totalAhorro) * 100) : '0 %');
      texto = 'Reparto de la caja de ahorro\n' + r.socios.map((s, i) => `Socio ${i + 1}: ahorró ${pesos(s.ahorro)}, le tocan ${pesos(s.parte)}, recibe ${pesos(s.total)}`).join('\n') + `\nTotal a repartir: ${pesos(r.totalAhorro + r.neto)}`;
    };
    $('#mas').addEventListener('click', () => { const u = cuerpo.lastElementChild; fila(u ? $$('input', u)[0].value : 100, u ? $$('input', u)[1].value : 24); calcula(); });
    cuerpo.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && cuerpo.children.length > 1) { b.closest('tr').remove(); numera(); calcula(); } });
    sigue(f, calcula); botones(() => texto);
  },
  prestamo() {
    const f = $('form.cuenta'); f.elements.inicio.value = C.fechas(hoy(), 'mensual', 2)[1].toISOString().slice(0, 10); carga(f); let texto = '';
    sigue(f, () => {
      const m = num(f, 'monto'), i = num(f, 'tasa'), n = num(f, 'n'), ini = f.elements.inicio.value, malo = m === null || i === null || n === null || !ini; aviso(f, malo); if (malo) return;
      const frec = f.elements.frec.value, fr = C.FREC[frec], tipo = f.elements.tipo.value;
      const p = C.prestamo({ monto: C.centavos(m), tasa: C.tasaPorPago(i, f.elements.por.value, frec), n, tipo }), d = C.fechas(ini, frec, n);
      const real = C.tasaReal(C.centavos(m), p.filas.map((x) => x.pago)) * fr.alAnio * 100;
      pon('pago', pesos(p.pago)); pon('cada', fr.al); pon('interes', pesos(p.interes)); pon('total', pesos(p.total)); pon('real', pct(real)); pon('fin', fecha(d[n - 1]));
      tabla($('#tabla'), p.filas.map((x, k) => [x.k, fecha(d[k]), pesos(x.pago), pesos(x.interes), pesos(x.capital), pesos(x.saldo)]));
      texto = `Préstamo de ${pesos(C.centavos(m))}\n${n} pagos de ${pesos(p.pago)} ${fr.al}${p.ultimo !== p.pago ? ` (el último, ${pesos(p.ultimo)})` : ''}\nTotal: ${pesos(p.total)}, de los cuales ${pesos(p.interes)} son interés\n\n` + p.filas.map((x, k) => `${x.k}. ${fecha(d[k])}: ${pesos(x.pago)}`).join('\n');
    });
    botones(() => texto);
  },
};
paginas[document.body.dataset.pagina]?.();
