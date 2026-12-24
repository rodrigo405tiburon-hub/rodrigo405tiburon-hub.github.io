import * as L from './laboral.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pesos = (x) => (Math.abs(x) < 0.005 ? 0 : x).toLocaleString('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: Math.round(x * 100) % 100 ? 2 : 0, maximumFractionDigits: 2 });
const nf = (x, d = 2) => x.toLocaleString('es-MX', { maximumFractionDigits: d });
const pon = (k, v) => $$(`[data-o="${k}"]`).forEach((e) => { e.textContent = v; });
const hoy = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const plural = (n, a, b) => `${nf(n, 0)} ${n === 1 ? a : b}`;

function num(f, nombre) {
  const e = f.elements[nombre], v = e.value.trim() === '' ? NaN : Number(e.value);
  const ok = Number.isFinite(v) && v >= Number(e.min) && v <= Number(e.max) && (e.step !== '1' || Number.isInteger(v));
  e.setAttribute('aria-invalid', String(!ok));
  return ok ? v : null;
}
function aviso(f, malo, extra = '') {
  const a = $('.aviso', f), e = malo && $('[aria-invalid="true"]', f);
  a.textContent = e && e.type === 'number' ? `Revisa «${e.dataset.nombre}»: va de ${nf(Number(e.min))} a ${nf(Number(e.max))}${e.step === '1' ? ', sin decimales' : ''}.` : extra;
}
const guarda = (f) => new URLSearchParams([...new FormData(f)].filter(([k, v]) => k && v !== '')).toString();
function carga(f) {
  for (const [k, v] of new URLSearchParams(location.hash.slice(1))) {
    const e = f.elements[k]; if (!e || !e.tagName) continue;
    if (e.type === 'checkbox') { e.checked = v === 'si'; continue; }
    if (e.type === 'date' && !/^\d{4}-\d\d-\d\d$/.test(v)) continue;
    if (e.tagName === 'SELECT' && ![...e.options].some((o) => o.value === v)) continue;
    e.value = v.slice(0, e.maxLength > 0 ? e.maxLength : 300);
  }
}
async function copia(b, texto) {
  const antes = b.dataset.t || (b.dataset.t = b.textContent);
  try { await navigator.clipboard.writeText(texto); b.textContent = 'Copiado'; } catch { b.textContent = 'Tu navegador no dejó copiar'; }
  setTimeout(() => { b.textContent = antes; }, 1800);
}
function tabla(el, filas) {
  el.replaceChildren(...filas.map((f) => { const tr = document.createElement('tr'); f.forEach((c, i) => { const x = document.createElement(i ? 'td' : 'th'); if (!i) x.scope = 'row'; x.textContent = c; tr.append(x); }); return tr; }));
}
function botones(texto) {
  $('#copiar')?.addEventListener('click', (e) => copia(e.currentTarget, texto()));
  $('#enlace')?.addEventListener('click', (e) => copia(e.currentTarget, location.href.split('#')[0] + '#' + guarda($('form.cuenta'))));
  $$('#imprimir,.imprimir').forEach((b) => b.addEventListener('click', () => window.print()));
}
const sigue = (f, fn) => { const g = () => fn(f); f.addEventListener('input', g); f.addEventListener('change', g); f.addEventListener('submit', (e) => { e.preventDefault(); g(); }); g(); };
const DIV = { diario: 1, semanal: 7, quincenal: 15, mensual: 30 };
const alMes = (s, c) => (c === 'mensual' ? s : c === 'quincenal' ? s * 2 : (s / DIV[c]) * 30.4);

// ---------- Hojas para imprimir ----------
function hojas(html, ap = false) {
  const h = $('#hoja'); h.innerHTML = html;
  let t = $('#tam'); if (!t) { t = document.createElement('style'); t.id = 'tam'; document.head.append(t); }
  t.textContent = `@page{size:letter ${ap ? 'landscape' : 'portrait'};margin:0}`;
  const ajusta = () => { h.style.zoom = Math.min(1, ($('.mesa').clientWidth || 816) / (ap ? 1056 : 816)); };
  ajusta(); hojas.fn && removeEventListener('resize', hojas.fn); hojas.fn = ajusta; addEventListener('resize', ajusta);
}
const PIE = '<div class="pie"><span>Formato gratis de rcmstudio.me</span></div>';
// #blanco: hoja sin nombre ni folio, para los PDF en blanco
const BL = location.hash === '#blanco';
const casa = (f, tam = 22) => BL ? `<div style="min-height:${tam * 2}px"></div>` : `<div><div class="an casa" style="font-size:${tam}px">${esc(f.negocio.value || f.negocio.placeholder)}</div><div class="datosn">${esc([f.dir?.value, f.tel?.value && 'Tel. ' + f.tel.value].filter(Boolean).join(' · '))}</div></div>`;
const filas = (n, celdas) => `<tr>${'<td></td>'.repeat(celdas)}</tr>`.repeat(n);
const nfolio = (n) => (BL ? 'Folio ______' : String(n).padStart(4, '0'));
function papel(arma, ap) {
  const f = $('form.cuenta'); carga(f);
  sigue(f, () => { const malo = [...f.elements].filter((e) => e.type === 'number' && (e.required || e.value !== '')).map((e) => num(f, e.name)).includes(null); aviso(f, malo); if (!malo) arma(f.elements); });
  botones(() => '');
}

const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const may = (s) => s[0].toUpperCase() + s.slice(1);

const paginas = {
  finiquito() {
    const f = $('form.cuenta'); f.elements.salida.value = hoy(); f.elements.ingreso.value = `${Number(hoy().slice(0, 4)) - 2}-03-01`; carga(f); let texto = '';
    sigue(f, () => {
      const k = ['sueldo', 'porPagar', 'vacPend', 'agui', 'prima'].map((x) => num(f, x)), E = f.elements, ing = E.ingreso.value, sal = E.salida.value;
      const orden = ing && sal && ing <= sal && ing >= '1950-01-01';
      E.ingreso.setAttribute('aria-invalid', String(!orden));
      $('#veinte').hidden = E.motivo.value !== 'injustificado';
      const malo = k.includes(null) || !orden; aviso(f, malo, orden ? '' : 'La fecha de entrada debe ser anterior a la de salida.'); if (malo) return;
      const diario = k[0] / DIV[E.cada.value], r = L.finiquito({ diario, ingreso: ing, salida: sal, motivo: E.motivo.value, agui: k[3], prima: k[4], porPagar: k[1], vacPend: k[2], zona: E.zona.value, veinte: E.veinte.checked });
      const F = [['Días trabajados sin pagar', `${nf(k[1])} × ${pesos(diario)}`, r.sueldo], ['Aguinaldo proporcional', `${nf(k[3])} días × ${r.delAnio}/365 del año`, r.aguinaldo],
        ['Vacaciones proporcionales', `${nf(r.vacProp)} días, de ${r.vacDer} del año ${r.anios + 1}`, r.vacaciones], ['Vacaciones de años pasados', `${nf(k[2])} días sin tomar`, r.pendientes], ['Prima vacacional', `${nf(k[4])} % de las vacaciones`, r.prima]];
      if (r.antiguedad) F.push(['Prima de antigüedad', `12 días × ${nf(r.servicio)} años, con tope de ${pesos(r.topePA)} al día`, r.antiguedad]);
      if (r.tres) F.push(['Indemnización de 3 meses', `90 días × ${pesos(r.sdi)}, sueldo integrado`, r.tres]);
      if (r.veinte) F.push(['20 días por año', `20 × ${nf(r.servicio)} años × ${pesos(r.sdi)}`, r.veinte]);
      const V = F.filter((x) => x[2] > 0); tabla($('#tabla'), [...V.map((x) => [x[0], x[1], pesos(x[2])]), ['Total antes de impuestos', '', pesos(r.total)]]);
      pon('total', pesos(r.total)); pon('que', E.motivo.value === 'injustificado' ? 'Finiquito más liquidación, antes de impuestos' : 'Tu finiquito, antes de impuestos');
      pon('tiempo', `${plural(r.anios, 'año', 'años')} y ${plural(r.dias === 365 ? 364 : r.dias - 1, 'día', 'días')}`); pon('diario', pesos(diario)); pon('exento', pesos(r.exento)); pon('resto', pesos(r.resto));
      $('.ojo').textContent = diario < L.V.sm[E.zona.value] - 0.01 ? `Ese sueldo es menor que el salario mínimo de 2027, ${pesos(L.V.sm[E.zona.value])} al día.` : E.motivo.value === 'renuncia' && r.anios < 15 ? 'En una renuncia, la prima de antigüedad se paga desde los 15 años de servicio.' : '';
      texto = `Cálculo aproximado, antes de impuestos\nEntrada: ${ing}. Salida: ${sal}\n` + V.map((x) => `${x[0]}: ${pesos(x[2])}`).join('\n') + `\nTotal: ${pesos(r.total)}\nrcmstudio.me/calculadora-de-finiquito`;
    });
    botones(() => texto);
  },
  aguinaldo() {
    const f = $('form.cuenta'); const a = Number(hoy().slice(0, 4)) + (hoy().slice(5) > '12-20' ? 1 : 0); f.elements.desde.value = `${a}-01-01`; f.elements.hasta.value = `${a}-12-31`; carga(f); let texto = '';
    sigue(f, () => {
      const s = num(f, 'sueldo'), d = num(f, 'dias'), E = f.elements, de = E.desde.value, ha = E.hasta.value, mismo = de && ha && de <= ha && de.slice(0, 4) === ha.slice(0, 4);
      E.desde.setAttribute('aria-invalid', String(!mismo)); const malo = s === null || d === null || !mismo; aviso(f, malo, mismo ? '' : 'Las dos fechas deben ser del mismo año, y la primera antes que la segunda.'); if (malo) return;
      const t = Math.min(365, L.diasEntre(de, ha)), diario = s / DIV[E.cada.value], r = L.aguinaldo({ diario, mensual: alMes(s, E.cada.value), dias: d, trabajados: t });
      pon('neto', pesos(r.neto)); pon('bruto', pesos(r.bruto)); pon('exento', pesos(r.exento)); pon('gravado', pesos(r.gravado)); pon('isr', pesos(r.isr)); pon('trab', plural(t, 'día', 'días')); pon('diario', pesos(diario));
      tabla($('#tabla'), [15, 20, 30, 40].map((x) => { const y = L.aguinaldo({ diario, mensual: alMes(s, E.cada.value), dias: x, trabajados: t }); return [`${x} días`, pesos(y.bruto), pesos(y.isr), pesos(y.neto)]; }));
      texto = `Aguinaldo aproximado\nSueldo diario: ${pesos(diario)}, ${t} días trabajados, ${d} días de aguinaldo\nAntes de impuestos: ${pesos(r.bruto)}\nISR estimado: ${pesos(r.isr)}\nQueda: ${pesos(r.neto)}\nrcmstudio.me/calculadora-de-aguinaldo`;
    });
    botones(() => texto);
  },
  nomina() {
    const f = $('form.cuenta'); carga(f); let texto = '';
    sigue(f, () => {
      const s = num(f, 'sueldo'), an = num(f, 'anio'), ag = num(f, 'agui'), E = f.elements, malo = s === null || an === null || ag === null; aviso(f, malo); if (malo) return;
      const o = { per: E.per.value, zona: E.zona.value, anio: an, agui: ag }, bruto = E.es.value === 'neto' ? L.brutoPara(s, o) : s, r = L.nomina({ ...o, bruto });
      const inv = E.es.value === 'neto';
      pon('que', inv ? 'El sueldo bruto debe ser de' : 'Te queda'); pon('grande', pesos(inv ? bruto : r.neto)); pon('bruto', pesos(bruto)); pon('isr', pesos(r.isr)); pon('imss', pesos(r.imss)); pon('neto', pesos(r.neto)); pon('sdi', pesos(r.sdi));
      $('.ojo').textContent = r.menos ? `Ese sueldo es menor que el salario mínimo de 2027: ${pesos(L.V.sm[o.zona])} al día.` : r.minimo ? 'Es el salario mínimo: no se le retiene ISR y su cuota del IMSS la paga el patrón.' : '';
      tabla($('#tabla'), [['Sueldo bruto', '', pesos(bruto)], ['ISR según la tarifa', r.minimo || r.menos ? 'No se retiene a quien solo gana el mínimo' : 'Antes del subsidio', pesos(r.minimo || r.menos ? 0 : r.antes)], ['Subsidio para el empleo', r.subsidio ? 'Se resta del ISR; no se paga en efectivo' : `Solo hasta ${pesos(L.V.subsidioTope)} al mes`, pesos(r.minimo || r.menos ? 0 : -Math.min(r.subsidio, r.antes))], ['Cuota del IMSS', `Sobre un salario integrado de ${pesos(r.sdi)} al día`, pesos(r.imss)], ['Neto a pagar', '', pesos(r.neto)]]);
      texto = `Nómina aproximada ${L.PER[o.per].nombre}\nBruto: ${pesos(bruto)}\nISR: ${pesos(r.isr)}\nIMSS del trabajador: ${pesos(r.imss)}\nNeto: ${pesos(r.neto)}\nrcmstudio.me/calculadora-de-nomina`;
    });
    botones(() => texto);
  },
  precio() {
    const f = $('form.cuenta'); carga(f); let texto = '';
    sigue(f, () => {
      const c = num(f, 'costo'), p = num(f, 'piezas'), g = num(f, 'pct'), E = f.elements, modo = E.modo.value; let malo = [c, p, g].includes(null);
      if (!malo && modo === 'venta' && g >= 100) { E.pct.setAttribute('aria-invalid', 'true'); aviso(f, false, 'Ganar 100 % del precio no se puede: el producto tendría que salirte gratis. Prueba «del costo».'); return; }
      aviso(f, malo); if (malo) return;
      const red = Number(E.red.value), r = L.precio({ costo: c, piezas: p, pct: g, modo, redondeo: red });
      pon('precio', pesos(r.precio)); pon('unidad', pesos(r.unidad)); pon('gana', pesos(r.gana)); pon('paquete', pesos(r.ganaPaquete)); pon('venta', nf(r.sobreVenta, 1) + ' %'); pon('scosto', nf(r.sobreCosto, 1) + ' %');
      tabla($('#tabla'), [10, 15, 20, 25, 30, 35, 40].map((x) => { const v = L.precio({ costo: c, piezas: p, pct: x, modo: 'venta', redondeo: red }), k = L.precio({ costo: c, piezas: p, pct: x, modo: 'costo', redondeo: red }); return [x + ' %', pesos(v.precio), pesos(v.gana), pesos(k.precio), pesos(k.gana)]; }));
      texto = `Costo por pieza: ${pesos(r.unidad)}\nPrecio de venta: ${pesos(r.precio)}\nGano ${pesos(r.gana)} por pieza y ${pesos(r.ganaPaquete)} por paquete\nrcmstudio.me/calculadora-precio-de-venta`;
    });
    botones(() => texto);
  },
  calendario() {
    papel((E) => {
      const lun = E.inicia.value === 'lunes', modo = E.pago.value, quin = new Set(modo === 'quincena' ? L.pagos() : []);
      const esPago = (d, t) => quin.has(d) || (modo === 'viernes' && t.getUTCDay() === 5) || (modo === 'sabado' && t.getUTCDay() === 6);
      const cab = [...Array(7)].map((_, i) => (i + (lun ? 1 : 0)) % 7), nom = esc(E.negocio.value.trim());
      const semanas = (m) => { const p = new Date(Date.UTC(2027, m, 1)), n = new Date(Date.UTC(2027, m + 1, 0)).getUTCDate(), v = (p.getUTCDay() - (lun ? 1 : 0) + 7) % 7, c = [...Array(v).fill(0), ...Array.from({ length: n }, (_, i) => i + 1)]; while (c.length % 7) c.push(0); return Array.from({ length: c.length / 7 }, (_, i) => c.slice(i * 7, i * 7 + 7)); };
      const clave = (m, d) => `2027-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const ley = Object.entries(L.FERIADOS).map(([d, n]) => `<span><b>${Number(d.slice(8))} ${MES[d.slice(5, 7) - 1].slice(0, 3)}</b> ${n}</span>`).join('');
      if (E.formato.value === 'anual') {
        const m12 = MES.map((x, m) => `<div class="mes"><h3>${may(x)}</h3><table><tr>${cab.map((d) => `<th>${DS[d][0].toUpperCase()}</th>`).join('')}</tr>${semanas(m).map((s) => `<tr>${s.map((d) => { if (!d) return '<td></td>'; const k = clave(m, d), t = new Date(k), fs = [0, 6].includes(t.getUTCDay()); return `<td class="${fs ? 'fin-s' : ''}">${L.FERIADOS[k] ? `<span class="fes">${d}</span>` : esPago(k, t) ? `<span class="pago">${d}</span>` : d}</td>`; }).join('')}</tr>`).join('')}</table></div>`).join('');
        hojas(`<div class="pag"><div style="display:flex;align-items:flex-end;justify-content:space-between;gap:20px"><div class="an" style="font-size:64px;line-height:.95">2027</div><div class="an" style="font-size:24px;text-align:right;overflow-wrap:anywhere">${nom}</div></div><div class="anual">${m12}</div><div class="leyenda">${ley}</div><div class="pie"><span>Círculo relleno: descanso obligatorio (LFT, art. 74).${modo !== 'no' ? ' Círculo vacío: día de pago.' : ''}</span><span>rcmstudio.me</span></div></div>`);
      } else {
        hojas(MES.map((x, m) => { const S = semanas(m), alto = Math.floor(600 / S.length); return `<div class="pag ap"><div style="display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:12px"><div class="an" style="font-size:50px;line-height:1">${may(x)} 2027</div><div class="an" style="font-size:22px;text-align:right;overflow-wrap:anywhere">${nom}</div></div><table class="grande-m"><tr>${cab.map((d) => `<th>${may(DS[d])}</th>`).join('')}</tr>${S.map((s) => `<tr>${s.map((d) => { if (!d) return `<td class="v" style="height:${alto}px"></td>`; const k = clave(m, d), t = new Date(k), fe = L.FERIADOS[k]; return `<td class="${fe ? 'f' : ''}" style="height:${alto}px">${d}${fe ? `<small>${fe}</small>` : ''}${esPago(k, t) ? '<small>Día de pago</small>' : ''}</td>`; }).join('')}</tr>`).join('')}</table><div class="pie"><span>En color: descanso obligatorio (LFT, art. 74).</span><span>rcmstudio.me</span></div></div>`; }).join(''), true);
      }
    });
  },
  comanda() {
    papel((E) => {
      const seis = E.porhoja.value === '6', n = seis ? 6 : 4, pre = E.precios.checked; let k = Number(E.folio.value), out = '';
      for (let h = 0; h < Number(E.hojas.value); h++) out += `<div class="pag" style="padding:20px"><div style="display:grid;grid-template-columns:repeat(${seis ? 3 : 2},1fr);grid-template-rows:1fr 1fr;height:100%">${[...Array(n)].map(() => `<div style="border:1px dashed #9aa6a0;padding:${seis ? 10 : 16}px;display:flex;flex-direction:column;min-width:0"><div class="cab">${casa(E, seis ? 15 : 19)}<div class="folio" style="font-size:${seis ? 14 : 17}px">${nfolio(k++)}</div></div><div class="lin"><span>Mesa</span><span>Personas</span></div><div class="lin"><span>Atiende</span><span>Hora</span></div><table style="margin-top:9px"><colgroup><col style="width:${seis ? 38 : 44}px"><col>${pre ? `<col style="width:${seis ? 54 : 74}px">` : ''}</colgroup><tr><th>Cant.</th><th>Platillo y notas</th>${pre ? '<th>Importe</th>' : ''}</tr>${filas(pre ? 11 : 12, pre ? 3 : 2)}</table>${pre ? '<div class="lin" style="margin-top:4px"><span class="sin"></span><span>Total $</span></div>' : ''}<div class="pie"><span>${esc(E.nota.value)}</span></div></div>`).join('')}</div></div>`;
      hojas(out);
    });
  },
  orden() {
    papel((E) => {
      let k = Number(E.folio.value), out = ''; const INV = ['Espejos', 'Antena', 'Tapetes', 'Estéreo', 'Gato', 'Llave de cruz', 'Refacción', 'Herramienta', 'Extintor', 'Encendedor', 'Tapón de gasolina', 'Documentos'];
      const auto = '<svg viewBox="0 0 250 118" width="250" height="118" fill="none" stroke="#131a22" stroke-width="1.5" aria-hidden="true"><rect x="14" y="20" width="222" height="78" rx="28"/><path d="M78 28q-12 31 0 62l22-8V36zM184 30q9 29 0 58l-20-7V37z"/><path d="M104 27h56l-4 8h-48zM104 91h56l-4-8h-48z"/><path d="M132 27v8M132 83v8M22 34q10 2 14 8M22 84q10-2 14-8M230 34l-8 6M230 84l-8-6"/><path d="M74 20l-6-9h9l4 9M74 98l-6 9h9l4-9"/></svg>';
      for (let h = 0; h < Number(E.hojas.value); h++) out += `<div class="pag"><div class="cab">${casa(E, 28)}<div class="folio"><small style="font-size:12px;color:#131a22">Orden de servicio</small><br>${nfolio(k++)}</div></div>
<div class="lin"><span>Recibido, fecha y hora</span><span>Entrega prometida</span></div><div class="lin"><span class="dos">Cliente</span><span>Teléfono</span></div><div class="lin"><span>Marca</span><span>Modelo</span><span>Año</span><span>Color</span></div><div class="lin"><span>Placas</span><span>Kilometraje</span><span class="dos">Serie (NIV)</span></div>
<div style="display:grid;grid-template-columns:1fr 262px;gap:16px;margin:12px 0 4px"><div><b>El vehículo trae</b><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px 8px;margin-top:7px">${INV.map((x) => `<span><i class="cua"></i>${x}</span>`).join('')}</div><div style="margin-top:12px"><b>Gasolina</b> &nbsp; ${['Vacío', '¼', '½', '¾', 'Lleno'].map((x) => `<i class="cua"></i>${x} &nbsp; `).join('')}</div><div style="margin-top:12px"><b>Testigos encendidos</b> &nbsp; ${['Motor', 'ABS', 'Bolsas', 'Aceite', 'Batería'].map((x) => `<i class="cua"></i>${x} &nbsp; `).join('')}</div></div><div><b>Marca golpes y rayones</b>${auto}</div></div>
<div class="lin"><span>Qué pide o qué falla</span></div><div class="lin"><span></span></div>
<table style="margin-top:12px"><colgroup><col style="width:56px"><col><col style="width:112px"><col style="width:112px"></colgroup><tr><th>Cant.</th><th>Trabajo o refacción</th><th>Mano de obra</th><th>Refacciones</th></tr>${filas(Number(E.renglones.value), 4)}</table>
<div style="display:grid;grid-template-columns:1fr 250px;gap:22px;margin-top:8px"><div style="font-size:11px;line-height:1.4;white-space:pre-line">${esc(E.nota.value)}</div><div>${['Total', 'Anticipo', 'Resta'].map((x) => `<div class="lin"><span>${x} $</span></div>`).join('')}</div></div>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:26px;margin-top:auto;padding-top:34px;text-align:center;font-size:11px">${['Autoriza el presupuesto (cliente)', 'Recibe el vehículo (taller)', 'Recibe de conformidad (cliente)'].map((x) => `<span style="border-top:1px solid #131a22;padding-top:4px">${x}</span>`).join('')}</div><div class="pie" style="margin-top:8px"><span>Formato gratis de rcmstudio.me</span></div></div>`;
      hojas(out);
    });
  },
  nota() {
    papel((E) => {
      const copia = E.tipo.value === 'copia'; let k = Number(E.folio.value), out = ''; const kg = E.kilo.value;
      const una = (fol, para) => `<div style="flex:1;padding:16px 26px;display:flex;flex-direction:column;min-height:0"><div class="cab">${casa(E, 22)}<div class="folio">${nfolio(fol)}${para ? `<br><small style="font-size:11px;color:#131a22;font-weight:600">${para}</small>` : ''}</div></div><div class="lin"><span class="dos">Cliente</span><span>Teléfono</span></div><div class="lin"><span>Recibida</span><span>Entrega, día y hora</span><span>Bultos</span></div>
<table style="margin-top:9px"><colgroup><col style="width:92px"><col><col style="width:92px"><col style="width:104px"></colgroup><tr><th>Kilos o piezas</th><th>Servicio</th><th>Precio</th><th>Importe</th></tr><tr><td></td><td>Lavado por kilo</td><td>${kg ? '$' + esc(kg) : ''}</td><td></td></tr>${filas(7, 4)}</table>
<div style="display:grid;grid-template-columns:1fr 210px;gap:20px;margin-top:5px"><div><div class="lin"><span>Prendas</span></div><div class="lin"><span>Manchas o daños</span></div><div style="font-size:11px;margin-top:8px;white-space:pre-line">${esc(E.nota.value)}</div></div><div>${['Total', 'Anticipo', 'Resta'].map((x) => `<div class="lin"><span>${x} $</span></div>`).join('')}</div></div><div class="pie"><span>Firma de quien recoge: ______________________</span><span>rcmstudio.me</span></div></div>`;
      for (let h = 0; h < Number(E.hojas.value); h++) { const a = k++, b = copia ? a : k++; out += `<div class="pag" style="padding:12px 0">${una(a, copia ? 'Cliente' : '')}<div style="border-top:1px dashed #9aa6a0"></div>${una(b, copia ? 'Negocio' : '')}</div>`; }
      hojas(out);
    });
  },
  antibioticos() {
    papel((E) => {
      const C = [['Fecha de compra', 66], ['Fecha de venta o desecho', 72], ['Nombre genérico o de marca', 0], ['Presentación', 104], ['Entró', 44], ['Se vendió', 48], ['Se desechó', 52], ['Quedan', 50], ['Núm. de receta', 60], ['Quien receta', 118], ['Cédula', 66], ['Domicilio de quien receta', 130]]; let k = Number(E.folio.value), out = '';
      for (let h = 0; h < Number(E.hojas.value); h++) out += `<div class="pag ap" style="padding:30px"><div class="cab">${casa(E, 22)}<div class="folio"><small style="font-size:12px;color:#131a22">Registro de antibióticos</small><br>Hoja ${BL ? '____' : k++}</div></div><div class="lin" style="margin-bottom:8px"><span>Mes y año</span><span class="dos">Antibiótico, si llevas una hoja por producto</span><span>Llenó</span></div><table><colgroup>${C.map((c) => `<col${c[1] ? ` style="width:${c[1]}px"` : ''}>`).join('')}</colgroup><tr>${C.map((c) => `<th style="height:42px;font-size:11px;padding:0 4px">${c[0]}</th>`).join('')}</tr>${filas(Number(E.renglones.value), 12)}</table><div class="pie"><span>Si retienes la receta, escribe su número consecutivo y puedes omitir los datos de quien receta. Guarda recetas y registro 365 días.</span><span>rcmstudio.me</span></div></div>`;
      hojas(out, true);
    });
  },
};
paginas[document.body.dataset.pagina]?.();
