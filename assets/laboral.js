// Cuentas laborales y de precio de RCM Studio. Pesos con decimales; se redondea a centavos en cada renglón.
// PARA ACTUALIZAR: cambiar V y TARIFA cuando salgan la UMA (INEGI, enero), la tarifa (Anexo 8 RMF) y el decreto del subsidio 2027.
export const V = {
  uma: 117.31, umaMes: 3566.22,               // INEGI, 8 ene 2026. Vigente hasta el 31 ene 2027
  sm: { general: 348.12, frontera: 462.91 },  // CONASAMI, DOF 21 dic 2026. Desde el 1 ene 2027
  subsidioPct: 0.1502, subsidioTope: 11492.66, // Decreto DOF 31 dic 2025
};
// Anexo 8 RMF 2026, DOF 28 dic 2025: [límite inferior, cuota fija, %]
export const TARIFA = {
  semanal: [[0.01,0,1.92],[194.47,3.71,6.4],[1650.68,96.95,10.88],[2900.88,232.96,16],[3372.12,308.35,17.92],[4037.33,427.56,21.36],[8142.76,1304.45,23.52],[12834.09,2407.86,30],[24502.46,5908.35,32],[32669.92,8521.94,34],[98009.67,30737.49,35]],
  quincenal: [[0.01,0,1.92],[416.71,7.95,6.4],[3537.16,207.75,10.88],[6216.16,499.2,16],[7225.96,660.75,17.92],[8651.41,916.2,21.36],[17448.76,2795.25,23.52],[27501.61,5159.7,30],[52505.26,12660.75,32],[70006.96,18261.3,34],[210020.71,65866.05,35]],
  mensual: [[0.01,0,1.92],[844.6,16.22,6.4],[7168.52,420.95,10.88],[12598.03,1011.68,16],[14644.65,1339.14,17.92],[17533.65,1856.84,21.36],[35362.84,5665.16,23.52],[55736.69,10457.09,30],[106410.51,25659.23,32],[141880.67,37009.69,34],[425642,133488.54,35]],
};
export const PER = {
  semanal:   { dias: 7,  max: 7,       nombre: 'a la semana' },
  quincenal: { dias: 15, max: 365 / 24, nombre: 'a la quincena' },
  mensual:   { dias: 30, max: 365 / 12, nombre: 'al mes' },
};
export const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
export function impuesto(base, per) {
  if (base < 0.01) return 0;
  const t = TARIFA[per].findLast((x) => base >= x[0]);
  return r2(t[1] + ((base - t[0]) * t[2]) / 100);
}
// Días de vacaciones en el año de servicio n (1, 2, 3…). LFT art. 76.
export const vacaciones = (n) => (n <= 5 ? 10 + 2 * n : 20 + 2 * Math.ceil((n - 5) / 5));
export const integrado = (diario, anio = 1, agui = 15, prima = 25) => r2(diario * (1 + (agui + (vacaciones(anio) * prima) / 100) / 365));

export function nomina({ bruto, per, zona = 'general', anio = 1, agui = 15 }) {
  const { dias, max } = PER[per], sm = V.sm[zona], diario = bruto / dias;
  const menos = bruto < sm * dias - 0.5, minimo = !menos && bruto <= sm * max + 0.5;
  const sdi = integrado(diario, anio, agui), sbc = Math.min(sdi, 25 * V.uma);
  const antes = impuesto(bruto, per);
  const alMes = per === 'mensual' ? bruto : (bruto / dias) * 30.4;
  const cuotaMes = r2(V.umaMes * V.subsidioPct);
  const subsidio = alMes > V.subsidioTope ? 0 : per === 'mensual' ? cuotaMes : r2((cuotaMes / 30.4) * dias);
  const libre = minimo || menos;
  const isr = libre ? 0 : r2(Math.max(0, antes - subsidio));
  const imss = libre ? 0 : r2(sbc * dias * 0.02375 + Math.max(0, sbc - 3 * V.uma) * dias * 0.004);
  return { bruto, diario, sdi, antes, subsidio, isr, imss, neto: r2(bruto - isr - imss), minimo, menos };
}
// Sueldo bruto más bajo con el que se recibe al menos `neto`.
export function brutoPara(neto, o) {
  let a = neto, b = neto * 2 + 100;
  for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (nomina({ ...o, bruto: m }).neto >= neto) b = m; else a = m; }
  return r2(b);
}

const DIA = 864e5;
export const utc = (s) => { const [a, m, d] = s.split('-').map(Number); return Date.UTC(a, m - 1, d); };
export const diasEntre = (a, b) => Math.round((utc(b) - utc(a)) / DIA) + 1; // cuenta los dos extremos

export function aguinaldo({ diario, mensual, dias = 15, trabajados = 365 }) {
  const bruto = r2((diario * dias * Math.min(trabajados, 365)) / 365), exento = r2(Math.min(bruto, 30 * V.uma)), gravado = r2(bruto - exento);
  let isr = 0, tasa = 0;
  if (gravado > 0) { // Reglamento de la LISR, art. 174
    const prom = (gravado / 365) * 30.4;
    tasa = (impuesto(mensual + prom, 'mensual') - impuesto(mensual, 'mensual')) / prom;
    isr = r2(gravado * tasa);
  }
  return { bruto, exento, gravado, isr, tasa, neto: r2(bruto - isr) };
}

export function antiguedad(ingreso, salida) {
  const i = new Date(utc(ingreso)), fin = utc(salida); let n = 0;
  const aniv = (k) => Date.UTC(i.getUTCFullYear() + k, i.getUTCMonth(), i.getUTCDate());
  while (aniv(n + 1) <= fin) n++;
  return { anios: n, dias: Math.round((fin - aniv(n)) / DIA) + 1 };
}
export function finiquito({ diario, ingreso, salida, motivo = 'renuncia', agui = 15, prima = 25, porPagar = 0, vacPend = 0, zona = 'general', veinte = false }) {
  const { anios, dias } = antiguedad(ingreso, salida), sm = V.sm[zona], servicio = anios + Math.min(dias, 365) / 365;
  const ene = salida.slice(0, 4) + '-01-01', delAnio = Math.min(365, diasEntre(utc(ingreso) > utc(ene) ? ingreso : ene, salida));
  const vacDer = vacaciones(anios + 1), vacProp = (vacDer * Math.min(dias, 365)) / 365;
  const sdi = integrado(diario, anios + 1, agui, prima), topePA = Math.min(Math.max(diario, sm), 2 * sm);
  const x = {
    sueldo: r2(diario * porPagar), aguinaldo: r2((diario * agui * delAnio) / 365),
    vacaciones: r2(diario * vacProp), pendientes: r2(diario * vacPend), prima: r2((diario * (vacProp + vacPend) * prima) / 100),
    antiguedad: motivo !== 'renuncia' || anios >= 15 ? r2(topePA * 12 * servicio) : 0,
    tres: motivo === 'injustificado' ? r2(sdi * 90) : 0,
    veinte: motivo === 'injustificado' && veinte ? r2(sdi * 20 * servicio) : 0,
  };
  const total = r2(Object.values(x).reduce((a, b) => a + b, 0)), separacion = x.antiguedad + x.tres + x.veinte;
  const aniosISR = anios + (dias > 182.5 ? 1 : 0);
  const exento = r2(Math.min(x.aguinaldo, 30 * V.uma) + Math.min(x.prima, 15 * V.uma) + Math.min(separacion, 90 * V.uma * aniosISR));
  return { ...x, total, exento, resto: r2(total - exento), anios, dias, servicio, delAnio, vacDer, vacProp, sdi, topePA };
}

// Precio de venta. modo 'venta': la ganancia es % del precio; 'costo': % del costo.
export function precio({ costo, piezas = 1, pct, modo = 'venta', redondeo = 0.5 }) {
  const c = costo / piezas, exacto = modo === 'venta' ? c / (1 - pct / 100) : c * (1 + pct / 100);
  const p = redondeo ? r2(Math.ceil(r2(exacto) / redondeo - 1e-9) * redondeo) : r2(exacto);
  return { unidad: c, exacto, precio: p, gana: p - c, ganaPaquete: (p - c) * piezas, sobreVenta: ((p - c) / p) * 100, sobreCosto: ((p - c) / c) * 100 };
}

// Días de descanso obligatorio 2027 (LFT art. 74). El 6 de junio es la jornada electoral federal.
export const FERIADOS = {
  '2027-01-01': 'Año Nuevo', '2027-02-01': 'Día de la Constitución', '2027-03-15': 'Natalicio de Benito Juárez', '2027-05-01': 'Día del Trabajo',
  '2027-06-06': 'Jornada electoral', '2027-09-16': 'Día de la Independencia', '2027-11-15': 'Día de la Revolución', '2027-12-25': 'Navidad',
};
export const iso = (t) => new Date(t).toISOString().slice(0, 10);
// Días de pago: 15 y último. Si cae en fin de semana o descanso, el hábil anterior.
export function pagos(anio = 2027) {
  const r = [];
  for (let m = 0; m < 12; m++) for (const d of [15, 0]) {
    let t = Date.UTC(anio, d ? m : m + 1, d);
    while ([0, 6].includes(new Date(t).getUTCDay()) || FERIADOS[iso(t)]) t -= DIA;
    r.push(iso(t));
  }
  return r;
}
