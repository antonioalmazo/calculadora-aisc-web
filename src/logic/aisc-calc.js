// AISC 360-16 — Chapter F (Flexure), G (Shear), E (Compression), D (Tension), H (Combined)
// Internal units: SI throughout — Fy [MPa], lengths [mm], forces [N], moments [N·mm]

export const E_MPA = 200000; // Modulus of elasticity, MPa

const IN = 25.4;
const IN2 = 645.16;
const IN3 = 16387.064;
const IN4 = 416231.4256;

export function unpackShape(row) {
  const [name, d, bf, tf, tw, Sx, Zx, Iy, Sy, Zy, J, ry, hTw] = row;
  const d_  = d  * IN;
  const bf_ = bf * IN;
  const tf_ = tf * IN;
  const tw_ = tw * IN;
  const Sx_ = Sx * IN3;
  const Zx_ = Zx * IN3;
  const Iy_ = Iy * IN4;
  const Sy_ = Sy * IN3;
  const Zy_ = Zy * IN3;
  const J_  = J  * IN4;
  const ry_ = ry * IN;
  const ho_ = d_ - tf_;
  const rts_ = Math.sqrt(Iy_ * ho_ / (2 * Sx_));
  const A_ = 2 * bf_ * tf_ + (d_ - 2 * tf_) * tw_;
  const Ix_ = Sx_ * d_ / 2;
  const rx_ = Math.sqrt(Ix_ / A_);
  return {
    name, d: d_, bf: bf_, tf: tf_, tw: tw_,
    Sx: Sx_, Zx: Zx_, Iy: Iy_, Sy: Sy_, Zy: Zy_,
    J: J_, ry: ry_, hTw,
    ho: ho_, rts: rts_, A: A_, rx: rx_,
  };
}

export function Mn_major(p, Fy, Lb, Cb) {
  const { Sx, Zx, J, ry, ho, rts, bf, tf, hTw } = p;
  const Mp = Fy * Zx;
  const c = 1.0;

  let Mn_LTB;
  if (!Lb || Lb <= 0) {
    Mn_LTB = Mp;
  } else {
    const Lp = 1.76 * ry * Math.sqrt(E_MPA / Fy);
    const Jc_Sxho = (J * c) / (Sx * ho);
    const term = Math.sqrt(Jc_Sxho * Jc_Sxho + 6.76 * Math.pow(0.7 * Fy / E_MPA, 2));
    const Lr = 1.95 * rts * (E_MPA / (0.7 * Fy)) * Math.sqrt(Jc_Sxho + term);

    if (Lb <= Lp) {
      Mn_LTB = Mp;
    } else if (Lb <= Lr) {
      Mn_LTB = Math.min(Cb * (Mp - (Mp - 0.7 * Fy * Sx) * (Lb - Lp) / (Lr - Lp)), Mp);
    } else {
      const Lb_rts = Lb / rts;
      const Fcr = (Cb * Math.PI * Math.PI * E_MPA) / (Lb_rts * Lb_rts)
                * Math.sqrt(1 + 0.078 * Jc_Sxho * Lb_rts * Lb_rts);
      Mn_LTB = Math.min(Fcr * Sx, Mp);
    }
  }

  const lam_f  = bf / (2 * tf);
  const lam_pf = 0.38 * Math.sqrt(E_MPA / Fy);
  const lam_rf = 1.0  * Math.sqrt(E_MPA / Fy);
  let Mn_FLB;
  if (lam_f <= lam_pf) {
    Mn_FLB = Mp;
  } else if (lam_f <= lam_rf) {
    Mn_FLB = Mp - (Mp - 0.7 * Fy * Sx) * (lam_f - lam_pf) / (lam_rf - lam_pf);
  } else {
    const kc = Math.max(0.35, Math.min(0.76, 4 / Math.sqrt(hTw)));
    Mn_FLB = 0.9 * E_MPA * kc * Sx / (lam_f * lam_f);
  }

  return Math.min(Mn_LTB, Mn_FLB);
}

export function Mn_minor(p, Fy) {
  const { bf, tf, Sy, Zy } = p;
  const Mp = Math.min(Fy * Zy, 1.6 * Fy * Sy);
  const lam_f  = bf / (2 * tf);
  const lam_pf = 0.38 * Math.sqrt(E_MPA / Fy);
  const lam_rf = 1.0  * Math.sqrt(E_MPA / Fy);
  if (lam_f <= lam_pf) return Mp;
  if (lam_f <= lam_rf) {
    return Mp - (Mp - 0.7 * Fy * Sy) * (lam_f - lam_pf) / (lam_rf - lam_pf);
  }
  const Fcr = 0.69 * E_MPA / (lam_f * lam_f);
  return Math.min(Fcr * Sy, Mp);
}

export function Vn_calc(p, Fy) {
  const { d, tw, hTw } = p;
  const Aw = d * tw;
  const lim = 2.24 * Math.sqrt(E_MPA / Fy);
  let phi_v, Cv1;
  if (hTw <= lim) {
    phi_v = 1.0; Cv1 = 1.0;
  } else {
    phi_v = 0.9;
    const kv = 5.34;
    const lim2 = 1.10 * Math.sqrt(kv * E_MPA / Fy);
    Cv1 = (hTw <= lim2) ? 1.0 : (lim2 / hTw);
  }
  const Vn = 0.6 * Fy * Aw * Cv1;
  return { Vn, phi_v };
}

export function Pn_calc(p, Fy, Pr_signed, Lcx, Lcy, Lcz) {
  const { A, rx, ry } = p;
  if (Pr_signed < 0) {
    return { Pn: Fy * A, mode: 'tension' };
  }
  let slend = 0;
  if (Lcx && Lcx > 0) slend = Math.max(slend, Lcx / rx);
  if (Lcy && Lcy > 0) slend = Math.max(slend, Lcy / ry);
  if (Lcz && Lcz > 0) slend = Math.max(slend, Lcz / ry);

  if (slend === 0) return { Pn: Fy * A, mode: 'yield' };

  const Fe = Math.PI * Math.PI * E_MPA / (slend * slend);
  let Fcr;
  if (Fy / Fe <= 2.25) Fcr = Math.pow(0.658, Fy / Fe) * Fy;
  else                 Fcr = 0.877 * Fe;
  return { Pn: Fcr * A, mode: 'compression' };
}

export function checkBeam({
  shape, Fy, Cb = 1.0, Lb = 0, Lcx = 0, Lcy = 0, Lcz = 0,
  Mrx = 0, Mry = 0, Pr = 0, Vry = 0, code = 'LRFD',
}) {
  const p = unpackShape(shape);

  const Mnx = Mn_major(p, Fy, Lb, Cb);
  const Mny = Mn_minor(p, Fy);
  const { Vn, phi_v } = Vn_calc(p, Fy);
  const { Pn, mode: pMode } = Pn_calc(p, Fy, Pr, Lcx, Lcy, Lcz);

  const phi_b = 0.9, om_b = 1.67;
  const phi_c = 0.9, om_c = 1.67;
  const om_v = 1.50;
  const om_v_used = (phi_v === 1.0) ? 1.50 : 1.67;

  const isLRFD = (code === 'LRFD');
  const Mcx = isLRFD ? phi_b * Mnx : Mnx / om_b;
  const Mcy = isLRFD ? phi_b * Mny : Mny / om_b;
  const Vc  = isLRFD ? phi_v * Vn  : Vn  / om_v_used;
  const Pc  = isLRFD ? phi_c * Pn  : Pn  / om_c;

  const Mrx_Nmm = Math.abs(Mrx) * 1e6;
  const Mry_Nmm = Math.abs(Mry) * 1e6;
  const Vry_N   = Math.abs(Vry) * 1e3;
  const Pr_abs_N = Math.abs(Pr) * 1e3;

  const rPr = Pc > 0 ? Pr_abs_N / Pc : 0;
  const rMx = Mcx > 0 ? Mrx_Nmm / Mcx : 0;
  const rMy = Mcy > 0 ? Mry_Nmm / Mcy : 0;
  const rV  = Vc  > 0 ? Vry_N   / Vc  : 0;

  let eqn, sum;
  if (rPr >= 0.2) {
    eqn = 'H1-1a';
    sum = rPr + (8 / 9) * (rMx + rMy);
  } else {
    eqn = 'H1-1b';
    sum = rPr / 2 + (rMx + rMy);
  }

  return {
    shape: p.name,
    code,
    eqn,
    Mnx, Mny, Vn, Pn,
    Mcx, Mcy, Vc, Pc,
    rPr, rMx, rMy, rV, sum,
    passH1: sum <= 1.0,
    passV: rV <= 1.0,
  };
}
