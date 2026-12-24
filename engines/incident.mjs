/** Input readings refer to the optical assembly as measured at full power.
 * Loss is ADDITIONAL diffusion only. One EV is a factor of two in light.
 * A pulse and a continuous beam may be added only in the exposure domain.
 */
export const apSource = 'https://help.aputure.com/en/ls600d-pro/photometrics-and-specifications';
const profiles600 = {
  bare: [22150,2600,1020], hyper: [98500,8500,3000], fresnel15: [224200,29300,10580]
};
const specs={
 'aputure-600d-pro':{points:profiles600,source:apSource},
 'aputure-amaran-300c':{points:{bare:[9370,1140,448],hyper:[26580,2351,848]},source:'https://help.amarancreators.com/en/amaran-150c-300c/photometrics-technical-specifications'},
 'aputure-amaran-200x-s':{points:{bare:[6400,764,291],hyper:[45400,4630,1635]},source:'https://help.amarancreators.com/en/amaran-100xs-200xs/technical-specifications-photometrics'},
 'nanlite-forza-500b-ii':{points:{bare:[22550,2715,1120]},secondary:true,source:'https://www.bhphotovideo.com/c/product/1736660-REG/nanlite_forza500bii_forza_500b_ii_led.html/reviews'}
};
const distances = [1,3,5];
function interpolate(points,d) {
  const i = distances.findIndex(x=>x>=d);
  if (distances[i]===d) return points[i];
  const t=Math.log(d/distances[i-1])/Math.log(distances[i]/distances[i-1]);
  return points[i-1]*(points[i]/points[i-1])**t;
}

export function incident(input,env) {
  const {get,range,fail,snap,round,label,mood}=env;
  const n=(name,def,min,max)=>range(input[name]??def,name,min,max);
  const iso=n('iso',100,25,102400), speed=n('shutterDenom',125,1,8000);
  const c=n('meterConstant',250,100,500), tr=n('transmission',1,.01,1);
  function exposure(h){
    const t=h===null?null:Math.sqrt(h*iso/c);
    const f=t===null?null:t*Math.sqrt(tr);
    const step=v=>v===null?null:snap(v);
    const tag=(prefix,v)=>v===null?null:prefix+(v<.5||v>128?Number(v.toPrecision(3)):step(v));
    return {f_stop_exact:f===null?null:round(f,4), t_stop_exact:t===null?null:round(t,4),
      f_stop_nearest_third:step(f),f_stop_label:tag('f/',f),t_stop_label:tag('T',t)};
  }
  function light(fill) {
    const k=s=>fill?'fill'+s[0].toUpperCase()+s.slice(1):s;
    const name=input[k('fixtureId')]??'aputure-600d-pro';
    const s=get(name);
    if(!s) fail('Unknown fixture',k('fixtureId'));
    const flash=s.category==='strobe',ap=specs[name],profiles=ap?.points??{};
    const distance=n(k('distanceM'),input.distanceM??2.5,.3,30);
    const loss=n(k('modifierLossStops'),0,0,8), pct=n(k('dimmerPercent'),100,1,100);
    const gain=n(k('modifierGainStops'),0,0,6);
    const cfg=input[k('profile')]??'inverse';
    const reading=input[k('reading')];
    let base=s.lux_at_1m, reference='inverse', ref=1, basis=s.photometric_basis;
    let factor=2**(gain-loss)*pct/100;
    if (reading!=null) {
      if(cfg!=='inverse'||typeof reading!=='object'||reading.unit!==(flash?'lx.s':'lx'))fail('Expected a full-output reading in '+(flash?'lx.s':'lx')+' without another profile.',k('reading'));
      base=range(reading.value,'reading.value',.0001,1e9);
      ref=range(reading.distanceM,'reading.distanceM',.3,30);
      reference='user';basis='Full-output incident measurement at reference distance';
    } else if(cfg!=='inverse') {
      if(!ap||!Object.hasOwn(profiles,cfg)||distance<1||distance>5)fail('Choose an available axial profile within 1–5 m.',k('profile'));
      base=interpolate(profiles[cfg],distance);
      reference=cfg;ref=distance;basis='5600 K · axial 1, 3, 5 m · log-log interpolation';
    }
    factor*=(ref/distance)**2;
    const lux=flash?null:base*factor;
    const h=base==null?null:flash?base*factor:lux/speed;
    const detail={fixture_id:name,display_name:s.display_name,category:s.category,
      photometric_basis:basis,profile:reference,source_url:ap&&!reading?ap.source:null,
      status: h===null?'needs_flash_reading':reading?'meter_reference':ap?.secondary?'reseller_estimate':ap?'manufacturer_estimate':'unverified_reference',
      lux_at_1m:flash?null:reading?base*ref**2:profiles[cfg]?.[0]??s.lux_at_1m,
      distance_m:distance,modifier_loss_stops:loss,modifier_gain_stops:gain,dimmer_percent:pct,
      lux:flash?null:round(lux,3),foot_candles:flash?null:round(lux/10.76391,3),
      ev_iso100:flash?null:round(Math.log2(lux*100/c),2),lux_seconds:h===null?null:round(h,6),
      ...exposure(h)};
    return {detail,h,lux,factor,flash};
  }
  const a=light(false),b=input.fillFixtureId?light(true):null;
  let ratios=null;
  if(b) {
    const relative=a.h===null&&b.h===null&&a.detail.fixture_id===b.detail.fixture_id;
    const known=a.h!==null&&b.h!==null;
    if(relative||known) {
      const r=relative?a.factor/b.factor:a.h/b.h;
      const sum=known?a.h+b.h:null, e=exposure(sum);
      ratios={basis:relative?'relative_identical_heads':'incident_exposure',ratio_value:round(r,4),ratio_label:label(r),
        stops_difference:round(Math.log2(r),2),combined_highlight_to_shadow_ratio_value:round(1+r,4),
        combined_highlight_to_shadow_ratio_label:label(1+r),mood_profile:mood(r),
        combined_lux:a.flash||b.flash?null:round(a.lux+b.lux,2),
        combined_lux_seconds:known?round(sum,6):null,combined_f_stop_exact:e.f_stop_exact,
        combined_t_stop_exact:e.t_stop_exact,combined_f_stop_label:e.f_stop_label,combined_t_stop_label:e.t_stop_label};
    }
  }
  return {formulas:{inverse_square_law:'E = Eref × (dref/d)² × 2^(gain−loss) × output fraction',
      incident_exposure:'H = lux × t or integrated flash lx.s, T = sqrt(H × ISO / C), N = T × sqrt(transmission)',incident_constant_c:c},
    assumptions:['On axis, linear optical output, no occlusion or bounce, full pulse within sync.','Modifier gain and loss are additional to the chosen profile. No angular IES data.'],
    camera_settings:{iso,transmission:tr,shutter_denom:speed,shutter_seconds:1/speed,shutter_label:'1/'+speed+'s'},
    key:a.detail,fill:b?.detail??null,key_to_fill:ratios,
    strobe_sync_note:a.flash||b?.flash?'Full pulse only, no HSS. Enter incident lx.s measured for the head and modifier. Ws alone do not determine exposure.':null};
}
