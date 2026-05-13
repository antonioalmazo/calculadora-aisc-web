import React, { useState, useMemo, useEffect } from 'react';
import { W_SHAPES } from '../logic/w-shapes';
import { checkBeam } from '../logic/aisc-calc';
import IOSDevice from './ios-frame';

const CONV = {
  Fy:  { SI: 1,         US: 6.894757 },   // ksi -> MPa
  L:   { SI: 1,         US: 25.4 },       // in -> mm
  M:   { SI: 1,         US: 1.355818 },   // kip-ft -> kNm
  P:   { SI: 1,         US: 4.4482216 },  // kip -> kN
};
const UNIT_LABEL = {
  Fy: { SI: 'MPa',  US: 'ksi' },
  L:  { SI: 'mm',   US: 'in' },
  M:  { SI: 'kNm',  US: 'kip-ft' },
  P:  { SI: 'kN',   US: 'kip' },
};

function fmt(n, dec = 2) {
  if (!isFinite(n) || isNaN(n)) return '—';
  return n.toFixed(dec).replace('.', ',');
}

function num(s) {
  if (s === '' || s == null) return 0;
  const t = String(s).replace(',', '.').trim();
  const v = parseFloat(t);
  return isNaN(v) ? 0 : v;
}

function RadioRow({ label, options, value, onChange }) {
  return (
    <div style={ss.radioRow}>
      <div style={ss.radioLabel}>{label}</div>
      <div style={ss.radioGroup}>
        {options.map((o) => (
          <button key={o.v} onClick={() => onChange(o.v)} style={ss.radioBtn}>
            <span style={{
              ...ss.radioCircle,
              borderColor: '#fff',
            }}>
              {value === o.v && <span style={ss.radioDot} />}
            </span>
            <span style={ss.radioText}>{o.label}</span>
          </button>
        ))}
      </div_>
    </div>
  );
}

function NumIn({ label, sub, value, onChange, half = false }) {
  return (
    <div style={{ ...ss.inCell, ...(half ? { gridColumn: 'auto' } : {}) }}>
      <div style={ss.inLabel}>
        {label}
        {sub && <div style={ss.inSub}>{sub}</div>}
      </div_>
      <input
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={ss.inField}
      />
    </div_>
  );
}

function ProfileSelect({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    if (!q.trim()) return W_SHAPES;
    const qu = q.trim().toUpperCase();
    return W_SHAPES.filter(r => r[0].includes(qu));
  }, [q]);

  return (
    <div style={ss.inCell}>
      <div style={ss.inLabel}>Perfil</div>
      <button onClick={() => { setOpen(true); setQ(''); }} style={ss.profileBtn}>
        <span style={{ color: '#000', fontWeight: 600 }}>{value}</span>
        <SteelI />
      </button
>
      {open && (
        <div style={ss.modalBackdrop} onClick={() => setOpen(false)}>
          <div style={ss.modal} onClick={(e) => e.stopPropagation()}>
            <div style={ss.modalHeader}>
              <span style={{ color: '#fff', fontWeight: 600 }}>Seleccionar perfil W</span>
              <button onClick={() => setOpen(false)} style={ss.modalClose}>✕</button>
            </div>
            <input
              autoFocus
              type="text"
              placeholder="Buscar (ej. W21, W14X90)..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={ss.modalSearch}
            />
            <div style={ss.modalList}>
              {list.length === 0 && (
                <div style={ss.modalEmpty}>Sin resultados</div>
              )}
              {list.map((r) => (
                <button
                  key={r[0]}
                  onClick={() => { onChange(r[0]); setOpen(false); }}
                  style={{
                    ...ss.modalItem,
                    background: r[0] === value ? '#1f1f1f' : 'transparent',
                  }}
                >
                  {r[0]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SteelI({ size = 26, color = '#fff' }) {
  return (
    <svg width={size} height={size * 0.85} viewBox="0 0 26 22" style={{ marginLeft: 8 }}>
      <rect x="2"  y="2"  width="22" height="3" fill={color} />
      <rect x="2"  y="17" width="22" height="3" fill={color} />
      <rect x="11" y="5"  width="4"  height="12" fill={color} />
    </svg>
  );
}

function StatusChip({ pass }) {
  return (
    <span style={{
      display: 'inline-block', width: 22, height: 22, marginLeft: 10,
      verticalAlign: 'middle',
      background: pass ? '#22c55e' : '#ef4444',
      border: '1px solid ' + (pass ? '#16a34a' : '#b91c1c'),
    }} />
  );
}

function ResultsCard({ r }) {
  if (!r) {
    return (
      <div style={ss.resultsCard}>
        <div style={ss.resultsTitle}>Verificación AISC 360-16</div>
        <div style={ss.resultsHint}>Ingresa los valores y pulsa <b>Calcular</b>.</div>
      </div>
    );
  }
  return (
    <div style={ss.resultsCard}>
      <div style={ss.resultsTitle}>Verificación AISC 360-16</div>
      <div style={ss.shapeRow}>
        <span style={ss.shapeName}>{r.shape}</span>
        <SteelI size={28} />
      </div>
      <div style={ss.usingLine}>
        Usando Capítulo H: ({r.eqn}) {r.code}
      </div>
      <div style={ss.resultLine}>Pr/Pc  término = {fmt(r.rPr)}</div>
      <div style={ss.resultLine}>Mrx/Mcx término = {fmt(r.rMx)}</div>
      <div style={ss.resultLine}>Mry/Mcy término = {fmt(r.rMy)}</div>
      <div style={ss.resultLine}>
        Suma de ({r.eqn}) = {fmt(r.sum)}
        <StatusChip pass={r.passH1} />
      </div>
      <div style={ss.resultLine}>
        Cortante Vr/Vc = {fmt(r.rV)}
        <StatusChip pass={r.passV} />
      </div>
      <div style={ss.verdict}>
        {r.passH1 && r.passV
          ? <span style={{ color: '#22c55e' }}>✓ PASA</span>
          : <span style={{ color: '#ef4444' }}>✗ NO PASA</span>}
      </div>
    </div>
  );
}

export default function App() {
  const [code, setCode]   = useState('LRFD');
  const [units, setUnits] = useState('SI');
  const [shape, setShape] = useState('W21X73');

  const [fy,  setFy]  = useState('350');
  const [cb,  setCb]  = useState('1.0');
  const [lb,  setLb]  = useState('9500');
  const [lcx, setLcx] = useState('');
  const [lcy, setLcy] = useState('');
  const [lcz, setLcz] = useState('');
  const [mrx, setMrx] = useState('192.32');
  const [mry, setMry] = useState('');
  const [pr,  setPr]  = useState('');
  const [vry, setVry] = useState('40.32');

  const [result, setResult] = useState(null);
  const [prevUnits, setPrevUnits] = useState('SI');

  useEffect(() => {
    if (units === prevUnits) return;
    const factor = (sys) => sys === 'US'
      ? { Fy: 1/CONV.Fy.US, L: 1/CONV.L.US, M: 1/CONV.M.US, P: 1/CONV.P.US }
      : { Fy:   CONV.Fy.US, L:   CONV.L.US, M:   CONV.M.US, P:   CONV.P.US };
    const f = factor(units);
    const conv = (s, k) => {
      if (s === '') return '';
      const v = num(s) * f[k];
      return v.toFixed(k === 'Fy' ? 1 : 2).replace(/\.?0+$/, '');
    };
    setFy(conv(fy, 'Fy'));
    setLb(conv(lb, 'L'));
    setLcx(conv(lcx, 'L'));
    setLcy(conv(lcy, 'L'));
    setLcz(conv(lcz, 'L'));
    setMrx(conv(mrx, 'M'));
    setMry(conv(mry, 'M'));
    setPr(conv(pr, 'P'));
    setVry(conv(vry, 'P'));
    setPrevUnits(units);
    setResult(null);
  }, [units]);

  const lbl = (k) => UNIT_LABEL[k][units];

  function calculate() {
    const row = W_SHAPES.find(s => s[0] === shape);
    if (!row) return;
    const Fy_si  = num(fy)  * CONV.Fy[units];
    const Lb_si  = num(lb)  * CONV.L[units];
    const Lcx_si = num(lcx) * CONV.L[units];
    const Lcy_si = num(lcy) * CONV.L[units];
    const Lcz_si = num(lcz) * CONV.L[units];
    const Mrx_si = num(mrx) * CONV.M[units];
    const Mry_si = num(mry) * CONV.M[units];
    const Pr_si  = num(pr)  * CONV.P[units];
    const Vry_si = num(vry) * CONV.P[units];

    const r = checkBeam({
      shape: row,
      Fy: Fy_si,
      Cb: num(cb) || 1.0,
      Lb: Lb_si,
      Lcx: Lcx_si, Lcy: Lcy_si, Lcz: Lcz_si,
      Mrx: Mrx_si, Mry: Mry_si,
      Pr: Pr_si, Vry: Vry_si,
      code,
    });
    setResult(r);
  }

  return (
    <IOSDevice width={402} height={874} dark={true}>
      <div style={ss.app}>
        <div style={ss.header}>
          <div style={ss.title}>Verificación de Viga</div>
          <div style={ss.subtitle}>AISC 360-16 · Perfiles W</div>
        </div_>

        <RadioRow
          label="Código:"
          options={[{v:'LRFD', label:'LRFD'}, {v:'ASD', label:'ASD'}]}
          value={code} onChange={setCode}
        />
        <div style={ss.thinDiv} />
        <RadioRow
          label="Unidades:"
          options={[{v:'US', label:'US'}, {v:'SI', label:'SI (métrico)'}]}
          value={units} onChange={setUnits}
        />
        <div style={ss.thinDiv} />

        <div style={ss.inputGrid}>
          <div style={{ gridColumn: '1 / -1' }}>
            <ProfileSelect value={shape} onChange={setShape} />
          </div_>
          <NumIn label={`Fy (${lbl('Fy')})`}  value={fy}  onChange={setFy} />
          <NumIn label="Cb"                    value={cb}  onChange={setCb} />
          <NumIn label={`Lb (${lbl('L')})`}    value={lb}  onChange={setLb} />
          <NumIn label={`Lcx (${lbl('L')})`}   value={lcx} onChange={setLcx} />
          <NumIn label={`Lcy (${lbl('L')})`}   value={lcy} onChange={setLcy} />
          <NumIn label={`Lcz (${lbl('L')})`}   value={lcz} onChange={setLcz} />
          <NumIn label={`Mrx (${lbl('M')})`}   value={mrx} onChange={setMrx} />
          <NumIn label={`Mry (${lbl('M')})`}   value={mry} onChange={setMry} />
          <NumIn label={`Pr (${lbl('P')})`} sub="(C = +ve)" value={pr} onChange={setPr} />
          <NumIn label={`Vry (${lbl('P')})`}   value={vry} onChange={setVry} />
        </div_>

        <button onClick={calculate} style={ss.calcBtn}>CALCULAR</button>

        <ResultsCard r={result} />

        <div style={ss.foot}>
          Engine: AISC 360-16 · Cap. F, G, H · {W_SHAPES.length} perfiles W
        </div_>
      </div_>
    </IOSDevice>
  );
}

const ss = {
  app: {
    background: '#000',
    color: '#fff',
    minHeight: '100%',
    paddingTop: 54,
    paddingBottom: 60,
    fontFamily: '-apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif',
    fontSize: 15,
  },
  header: {
    padding: '8px 18px 14px',
  },
  title: { fontSize: 22, fontWeight: 700, letterSpacing: -0.3 },
  subtitle: { fontSize: 12, color: 'rgba(255,255,255,0.55)', marginTop: 2, letterSpacing: 0.3 },
  radioRow: {
    display: 'flex',
    alignItems: 'center',
    padding: '10px 18px',
    gap: 10,
  },
  radioLabel: {
    minWidth: 78,
    fontSize: 15,
    fontWeight: 500,
  },
  radioGroup: {
    display: 'flex',
    gap: 20,
    flex: 1,
  },
  radioBtn: {
    appearance: 'none',
    background: 'transparent',
    border: 'none',
    color: '#fff',
    padding: 0,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    cursor: 'pointer',
    fontSize: 15,
  },
  radioCircle: {
    display: 'inline-block',
    width: 18, height: 18,
    borderRadius: '50%',
    border: '1.5px solid #fff',
    position: 'relative',
    boxSizing: 'border-box',
  },
  radioDot: {
    position: 'absolute',
    top: '50%', left: '50%',
    transform: 'translate(-50%, -50%)',
    width: 10, height: 10,
    borderRadius: '50%',
    background: '#fff',
  },
  radioText: { fontSize: 15 },
  thinDiv: {
    height: 1,
    background: 'rgba(255,255,255,0.18)',
    margin: '0 18px',
  },
  inputGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    columnGap: 14,
    rowGap: 10,
    padding: '14px 18px 4px',
  },
  inCell: {},
  inLabel: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.85)',
    marginBottom: 4,
    minHeight: 18,
  },
  inSub: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.55)',
    lineHeight: 1,
  },
  inField: {
    width: '100%',
    background: '#fff',
    color: '#000',
    border: '1px solid #fff',
    borderRadius: 0,
    height: 34,
    padding: '0 8px',
    fontSize: 15,
    fontFamily: 'inherit',
    boxSizing: 'border-box',
    outline: 'none',
  },
  profileBtn: {
    width: '100%',
    height: 40,
    background: '#fff',
    color: '#000',
    border: 'none',
    padding: '0 10px',
    fontSize: 17,
    fontWeight: 600,
    fontFamily: 'inherit',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    cursor: 'pointer',
  },
  modalBackdrop: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.6)',
    zIndex: 100,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modal: {
    background: '#111',
    color: '#fff',
    width: '100%',
    maxWidth: 340,
    maxHeight: '70vh',
    border: '1px solid #333',
    display: 'flex',
    flexDirection: 'column',
  },
  modalHeader: {
    padding: '12px 14px',
    fontSize: 14,
    fontWeight: 600,
    borderBottom: '1px solid #333',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalClose: {
    background: 'transparent',
    color: '#fff',
    border: 'none',
    fontSize: 18,
    cursor: 'pointer',
    padding: 0,
    width: 24, height: 24,
  },
  modalSearch: {
    margin: 10,
    height: 34,
    border: '1px solid #444',
    background: '#000',
    color: '#fff',
    padding: '0 10px',
    fontSize: 14,
    fontFamily: 'inherit',
    outline: 'none',
  },
  modalList: {
    overflow: 'auto',
    flex: 1,
    padding: '4px 0',
  },
  modalItem: {
    width: '100%',
    textAlign: 'left',
    background: 'transparent',
    color: '#fff',
    border: 'none',
    padding: '10px 16px',
    fontSize: 15,
    fontFamily: 'inherit',
    cursor: 'pointer',
    borderBottom: '1px solid rgba(255,255,255,0.06)',
  },
  modalEmpty: {
    padding: 20,
    textAlign: 'center',
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
  },
  calcBtn: {
    display: 'block',
    width: 'calc(100% - 36px)',
    margin: '14px 18px 14px',
    height: 46,
    background: '#fff',
    color: '#000',
    border: 'none',
    fontSize: 16,
    fontWeight: 700,
    letterSpacing: 1.2,
    fontFamily: 'inherit',
    cursor: 'pointer',
  },
  resultsCard: {
    margin: '0 18px',
    padding: '14px 0 18px',
    borderTop: '1px solid rgba(255,255,255,0.18)',
  },
  resultsTitle: {
    fontSize: 17,
    fontWeight: 700,
    marginBottom: 10,
  },
  resultsHint: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 13,
  },
  shapeRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  shapeName: { fontSize: 18, fontWeight: 600 },
  usingLine: {
    fontSize: 14,
    marginBottom: 8,
  },
  resultLine: {
    fontSize: 14,
    lineHeight: 1.9,
    fontVariantNumeric: 'tabular-nums',
  },
  verdict: {
    marginTop: 12,
    fontSize: 17,
    fontWeight: 800,
    letterSpacing: 1,
  },
  foot: {
    padding: '4px 18px 30px',
    fontSize: 10,
    color: 'rgba(255,255,255,0.35)',
    textAlign: 'center',
  },
};
