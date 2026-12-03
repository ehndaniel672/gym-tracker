// Stick-figure animations (F21): jointed figures moving between two key poses, drawn in code.
// Patterns were designed and checked in the prototype; angles in degrees, 0 = right, 90 = up.
export const PATTERNS = {"bench":{"view":"side","hip":[[88,60],[88,60]],"kf":[{"t":180,"u":-120,"f":70,"th":-30,"sh":-90},{"t":180,"u":90,"f":90,"th":-30,"sh":-90}],"hand":"plate","rects":[[40,63,56,5],[48,68,4,28],[86,68,4,28]],"lines":[],"cable":null},"row":{"view":"side","hip":[[52,58],[52,58]],"kf":[{"t":40,"u":-90,"f":-90,"th":-105,"sh":-95},{"t":40,"u":-150,"f":-100,"th":-105,"sh":-95}],"hand":"db","rects":[],"lines":[[55,63,79,43,5],[67,54,67,96,3]],"cable":null},"ohp":{"view":"side","hip":[[60,70],[60,70]],"kf":[{"t":92,"u":-60,"f":100,"th":0,"sh":-95},{"t":92,"u":95,"f":92,"th":0,"sh":-95}],"hand":"db","rects":[[46,72,30,4],[58,76,4,20]],"lines":[[51,73,49,30,4]],"cable":null},"pulldown":{"view":"side","hip":[[60,72],[60,72]],"kf":[{"t":100,"u":70,"f":85,"th":5,"sh":-90},{"t":100,"u":-110,"f":75,"th":5,"sh":-90}],"hand":"bar","rects":[[46,74,30,4],[58,78,4,18],[76,62,8,5]],"lines":[],"cable":[null,0]},"lateral":{"view":"front","hip":[[70,58],[70,58]],"kf":[{"t":90,"u":-82,"f":-75,"th":-93,"sh":-90},{"t":90,"u":-4,"f":2,"th":-93,"sh":-90}],"hand":"db","rects":[],"lines":[],"cable":null},"curl":{"view":"side","hip":[[68,56],[68,56]],"kf":[{"t":90,"u":-80,"f":-80,"th":-90,"sh":-90},{"t":90,"u":-80,"f":105,"th":-90,"sh":-90}],"hand":"bar","rects":[],"lines":[],"cable":null},"preacher":{"view":"side","hip":[[55,70],[55,70]],"kf":[{"t":85,"u":-40,"f":-30,"th":0,"sh":-90},{"t":85,"u":-40,"f":95,"th":0,"sh":-90}],"hand":"bar","rects":[[44,72,30,4],[54,76,4,20]],"lines":[[60,49,76,62,5],[70,58,70,96,3]],"cable":null},"pushdown":{"view":"side","hip":[[60,56],[60,56]],"kf":[{"t":82,"u":-100,"f":40,"th":-92,"sh":-90},{"t":82,"u":-100,"f":-90,"th":-92,"sh":-90}],"hand":"rope","rects":[],"lines":[],"cable":[100,4]},"seatedPress":{"view":"side","hip":[[55,70],[55,70]],"kf":[{"t":95,"u":-160,"f":10,"th":0,"sh":-95},{"t":95,"u":-5,"f":0,"th":0,"sh":-95}],"hand":"handle","rects":[[44,72,28,4],[54,76,4,20]],"lines":[[49,73,46,32,4]],"cable":null},"seatedRow":{"view":"side","hip":[[45,76],[45,76]],"kf":[{"t":88,"u":-10,"f":-10,"th":5,"sh":-30},{"t":95,"u":-165,"f":5,"th":5,"sh":-30}],"hand":"handle","rects":[[30,78,30,4],[84,70,3,18]],"lines":[],"cable":[92,52]},"pullup":{"view":"side","hip":[[70,71],[70,51]],"kf":[{"t":90,"u":90,"f":90,"th":-80,"sh":-150},{"t":90,"u":135,"f":0,"th":-80,"sh":-150}],"hand":"none","rects":[[40,7,60,3]],"lines":[],"cable":null,"noGround":true},"fly":{"view":"front","hip":[[70,58],[70,58]],"kf":[{"t":90,"u":5,"f":30,"th":-93,"sh":-90},{"t":90,"u":-40,"f":160,"th":-93,"sh":-90}],"hand":"handle","rects":[],"lines":[],"cable":null},"rearDelt":{"view":"front","hip":[[70,58],[70,58]],"kf":[{"t":90,"u":-40,"f":160,"th":-93,"sh":-90},{"t":90,"u":2,"f":0,"th":-93,"sh":-90}],"hand":"handle","rects":[],"lines":[],"cable":null},"squat":{"view":"side","hip":[[60,50],[45.5,67.2]],"kf":[{"t":90,"u":-120,"f":60,"th":-90,"sh":-90},{"t":55,"u":-155,"f":25,"th":-10,"sh":-105}],"hand":"plate","rects":[],"lines":[],"cable":null},"lunge":{"view":"side","hip":[[58,50],[40,67]],"kf":[{"t":90,"u":-97,"f":-90,"th":-75,"sh":-100},{"t":85,"u":-97,"f":-90,"th":-5,"sh":-90}],"hand":"db","rects":[],"lines":[],"cable":null},"hinge":{"view":"side","hip":[[62,52],[54,52]],"kf":[{"t":90,"u":-90,"f":-90,"th":-95,"sh":-90},{"t":20,"u":-90,"f":-90,"th":-80,"sh":-95}],"hand":"plate","rects":[],"lines":[],"cable":null},"hipThrust":{"view":"side","hip":[[62,78],[64,62]],"kf":[{"t":160,"u":-40,"f":-20,"th":40,"sh":-80},{"t":180,"u":-20,"f":-5,"th":0,"sh":-100}],"hand":"plate","rects":[[20,66,22,4],[28,70,4,26]],"lines":[],"cable":null},"legExt":{"view":"side","hip":[[55,70],[55,70]],"kf":[{"t":95,"u":-90,"f":-60,"th":0,"sh":-90},{"t":95,"u":-90,"f":-60,"th":0,"sh":-5}],"hand":"none","rects":[[44,72,30,4],[54,76,4,20]],"lines":[[49,73,46,32,4]],"cable":null},"legCurl":{"view":"side","hip":[[55,70],[55,70]],"kf":[{"t":95,"u":-90,"f":-60,"th":0,"sh":-5},{"t":95,"u":-90,"f":-60,"th":0,"sh":-100}],"hand":"none","rects":[[44,72,30,4],[54,76,4,20]],"lines":[[49,73,46,32,4]],"cable":null},"calf":{"view":"side","hip":[[62,52],[62,46]],"kf":[{"t":90,"u":-90,"f":-90,"th":-90,"sh":-90},{"t":90,"u":-90,"f":-90,"th":-90,"sh":-90}],"hand":"db","rects":[[52,92,22,6]],"lines":[],"cable":null},"crunch":{"view":"side","hip":[[60,60],[60,60]],"kf":[{"t":90,"u":130,"f":-50,"th":-90,"sh":180},{"t":25,"u":75,"f":-110,"th":-90,"sh":180}],"hand":"rope","rects":[],"lines":[],"cable":[60,0]},"plank":{"view":"side","hip":[[72,74],[72,71]],"kf":[{"t":168,"u":-90,"f":180,"th":-8,"sh":-8},{"t":172,"u":-90,"f":180,"th":-6,"sh":-6}],"hand":"none","rects":[],"lines":[],"cable":null},"walk":{"view":"side","hip":[[62,52],[62,50]],"kf":[{"t":88,"u":-70,"f":-40,"th":-65,"sh":-100},{"t":88,"u":-110,"f":-80,"th":-115,"sh":-95}],"hand":"none","rects":[[30,94,80,4]],"lines":[[100,94,104,60,3]],"cable":null},"ohExt":{"view":"side","hip":[[62,56],[62,56]],"kf":[{"t":90,"u":100,"f":260,"th":-90,"sh":-90},{"t":90,"u":100,"f":100,"th":-90,"sh":-90}],"hand":"rope","rects":[],"lines":[],"cable":[30,96]},"stand":{"view":"side","hip":[[62,52],[62,52]],"kf":[{"t":90,"u":-95,"f":-90,"th":-90,"sh":-90},{"t":90,"u":-95,"f":-90,"th":-90,"sh":-90}],"hand":"none","rects":[],"lines":[],"cable":null},"legPress":{"view":"side","hip":[[46,84],[46,84]],"kf":[{"t":150,"u":-50,"f":-20,"th":91.7,"sh":-21.7},{"t":150,"u":-50,"f":-20,"th":53.3,"sh":16.7}],"hand":"none","rects":[[36,87,22,4]],"lines":[[50,89,18,71,5],[42,91,42,96,3],[56,87,104,53,3]],"cable":null,"attach":[{"j":"foot","line":[-3,-7.6,6.2,5.6,4]}]},"inclineBench":{"view":"side","hip":[[80,70],[80,70]],"kf":[{"t":145,"u":-105,"f":75,"th":-15,"sh":-95},{"t":145,"u":95,"f":95,"th":-15,"sh":-95}],"hand":"plate","rects":[[78,74,18,4]],"lines":[[86,76,55,54,5],[86,78,86,96,3],[64,63,64,96,3]],"cable":null},"lyingLegCurl":{"view":"side","hip":[[75,62],[75,62]],"kf":[{"t":180,"u":-120,"f":-100,"th":0,"sh":-2},{"t":180,"u":-120,"f":-100,"th":0,"sh":100}],"hand":"none","rects":[[28,65,86,5],[36,70,4,26],[100,70,4,26]],"lines":[],"cable":null,"attach":[{"j":"foot","rect":[-3,-7,6,5]}]},"seatedCalf":{"view":"side","hip":[[56,62],[56,62]],"kf":[{"t":90,"u":-50,"f":-10,"th":-17.8,"sh":-86.5,"ft":15},{"t":90,"u":-40,"f":-5,"th":-0.1,"sh":-86.9,"ft":-30}],"hand":"none","foot":8,"rects":[[40,64,22,4],[78,87,16,10]],"lines":[[46,68,46,96,3]],"cable":null,"attach":[{"j":"knee","rect":[-6,-8,14,4]}]},"bulgarian":{"view":"side","hip":[[64,56],[58,71]],"kf":[{"t":88,"u":-90,"f":-90,"th":-58.5,"sh":-85.5,"th2":-135.3,"sh2":-171.6},{"t":80,"u":-95,"f":-92,"th":-6.0,"sh":-95.4,"th2":-130.5,"sh2":-221.3}],"hand":"db","rects":[[14,74,24,5],[18,79,4,17],[32,79,4,17]],"lines":[],"cable":null},"cableLateral":{"view":"front","hip":[[70,58],[70,58]],"kf":[{"t":90,"u":-80,"f":-110,"th":-93,"sh":-90,"u2":-85,"f2":-85},{"t":90,"u":-2,"f":4,"th":-93,"sh":-90,"u2":-85,"f2":-85}],"hand":"handle","oneHand":true,"rects":[[30,8,8,89]],"lines":[],"cable":[38,90]},"reverseFly":{"view":"top","hip":[[70,58],[70,58]],"kf":[{"t":90,"u":72,"f":112,"th":0,"sh":0},{"t":90,"u":-4,"f":2,"th":0,"sh":0}],"hand":"handle","rects":[[58,38,24,5],[64,10,12,26]],"lines":[],"cable":null,"noGround":true}};

export const PATTERN_LABEL = {
  bench: 'Bench press', seatedPress: 'Seated press', fly: 'Fly', ohp: 'Overhead press', lateral: 'Lateral raise',
  rearDelt: 'Rear delt', row: 'Row', seatedRow: 'Seated row', pulldown: 'Pulldown', pullup: 'Pull-up', curl: 'Curl',
  preacher: 'Preacher curl', pushdown: 'Pushdown', ohExt: 'Overhead extension', squat: 'Squat', lunge: 'Lunge',
  hinge: 'Hinge', hipThrust: 'Hip thrust', legExt: 'Leg extension', legCurl: 'Leg curl (seated)', calf: 'Calf raise',
  legPress: 'Leg press', inclineBench: 'Incline press', lyingLegCurl: 'Leg curl (lying)', seatedCalf: 'Calf raise (seated)',
  bulgarian: 'Split squat (rear foot up)', cableLateral: 'Lateral raise (cable)', reverseFly: 'Reverse fly (machine)',
  crunch: 'Crunch', plank: 'Plank', walk: 'Treadmill', stand: 'Standing',
}

// Built-in exercises → pattern. Exercises can override it with their own `anim` (editor).
const DEFAULT_ANIM = {
  'lat-pulldown': 'pulldown', 'lat-pulldown-close': 'pulldown', 'cable-pushdown-bar': 'pushdown', 'seated-row': 'seatedRow',
  'chest-supported-row': 'row', 'rope-overhead-ext': 'ohExt', 'rope-pushdown': 'pushdown', skullcrusher: 'ohExt',
  'single-arm-pushdown': 'pushdown', 'chest-press-machine-old': 'seatedPress', 'chest-press-machine': 'seatedPress',
  'bench-press': 'bench', 'db-bench-press': 'bench', 'cable-fly-low-high': 'fly', 'cable-crossover': 'fly', 'pec-deck': 'fly',
  'hammer-curl': 'curl', 'rope-curl': 'curl', 'preacher-machine': 'preacher', 'ez-bar-curl': 'curl', 'shoulder-press': 'ohp',
  'cable-lateral-raise': 'cableLateral', 'db-lateral-raise': 'lateral', 'face-pull': 'rearDelt', 'reverse-pec-deck': 'reverseFly',
  'twisting-crunch': 'crunch', 'side-reach': 'crunch', 'ab-crunch-machine': 'crunch', plank: 'plank', 'seated-calf': 'seatedCalf',
  'standing-calf': 'calf', 'leg-press': 'legPress', 'leg-extension': 'legExt', 'seated-leg-curl': 'legCurl', 'lying-leg-curl': 'lyingLegCurl',
  'hack-squat': 'squat', 'rdl-db': 'hinge', 'rdl-bb': 'hinge', lunge: 'lunge', 'goblet-squat': 'squat',
  'bulgarian-split-squat': 'bulgarian', 'hip-thrust': 'hipThrust', treadmill: 'walk', 'back-squat': 'squat', 'pull-up': 'pullup',
  'incline-db-press': 'inclineBench', 'kneeling-cable-crunch': 'crunch', 'machine-shoulder-press': 'ohp',
}
export const hasDefaultAnim = (ex) => !!(ex && DEFAULT_ANIM[ex.id])
export const animFor = (ex) => (ex && (ex.anim || DEFAULT_ANIM[ex.id])) || 'stand'
const handFor = (ex, p) => {
  if (p.hand === 'none') return 'none'
  const eq = (ex && ex.equipment) || ''
  if (/dumbbell/.test(eq)) return 'db'
  if (/bodyweight/.test(eq)) return 'none'
  return p.hand
}

const SEG = { t: 30, u: 17, f: 16, th: 20, sh: 20 }
const HAND = { plate: [4, 14], db: [9, 4], bar: [5, 5], handle: [3, 8], rope: [3, 9], none: [0, 0] }
const pt = (o, a, l) => { const r = (a * Math.PI) / 180; return [o[0] + l * Math.cos(r), o[1] - l * Math.sin(r)] }
const pts = (a) => a.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')

// Geometry of one frame; ph 0 → 1 is the move from the first to the second pose.
export function pose(name, ex, ph) {
  const p = PATTERNS[name] || PATTERNS.stand
  const k0 = p.kf[0], k1 = p.kf[1], k = {}
  for (const x of Object.keys(k0)) k[x] = k0[x] + (k1[x] - k0[x]) * ph
  const hip = [p.hip[0][0] + (p.hip[1][0] - p.hip[0][0]) * ph, p.hip[0][1] + (p.hip[1][1] - p.hip[0][1]) * ph]
  const sh = pt(hip, k.t, SEG.t), head = pt(sh, k.t, 9)
  const arms = [], legs = []
  let trunk
  if (p.view === 'top') {
    // seen from above: shoulder line, head in the middle, arms sweep in the horizontal plane
    const c = [hip[0], hip[1] - 6]
    for (const s of [1, -1]) {
      const so = [c[0] + 9 * s, c[1]]
      const e = pt(so, s === 1 ? k.u : 180 - k.u, SEG.u)
      arms.push([so, e, pt(e, s === 1 ? k.f : 180 - k.f, SEG.f)])
    }
    trunk = [arms[1][0], arms[0][0]]
    return finish(p, ex, k, arms, legs, trunk, c)
  } else if (p.view === 'front') {
    for (const s of [1, -1]) {
      const so = [sh[0] + 9 * s, sh[1] + 2]
      const u = s === -1 && k.u2 != null ? k.u2 : k.u, f = s === -1 && k.f2 != null ? k.f2 : k.f
      const e = pt(so, s === 1 ? u : 180 - u, SEG.u)
      arms.push([so, e, pt(e, s === 1 ? f : 180 - f, SEG.f)])
      const ho = [hip[0] + 4 * s, hip[1]], kn = pt(ho, s === 1 ? k.th : 180 - k.th, SEG.th)
      legs.push([ho, kn, pt(kn, k.sh, SEG.sh)])
    }
    trunk = [arms[1][0], [sh[0], sh[1] + 2], arms[0][0], [sh[0], sh[1] + 2], hip]
  } else {
    const e = pt(sh, k.u, SEG.u), kn = pt(hip, k.th, SEG.th), an = pt(kn, k.sh, SEG.sh)
    arms.push([sh, e, pt(e, k.f, SEG.f)])
    legs.push(p.foot ? [hip, kn, an, pt(an, k.ft, p.foot)] : [hip, kn, an])
    if (k.th2 != null) { const k2 = pt(hip, k.th2, SEG.th); legs.push([hip, k2, pt(k2, k.sh2, SEG.sh)]) }
    trunk = [hip, sh]
  }
  return finish(p, ex, k, arms, legs, trunk, head)
}

function finish(p, ex, k, arms, legs, trunk, head) {
  const hand = handFor(ex, p), hs = HAND[hand] || HAND.bar
  const h0 = arms[0][2]
  const rects = [...(p.rects || [])], lines = [...(p.lines || [])]
  for (const a of p.attach || []) {
    const j = a.j === 'knee' ? legs[0][1] : a.j === 'hand' ? h0 : legs[0][legs[0].length - 1]
    if (a.rect) rects.push([j[0] + a.rect[0], j[1] + a.rect[1], a.rect[2], a.rect[3]])
    if (a.line) lines.push([j[0] + a.line[0], j[1] + a.line[1], j[0] + a.line[2], j[1] + a.line[3], a.line[4]])
  }
  const handArms = p.oneHand ? arms.slice(0, 1) : arms
  return {
    view: p.view, ground: !p.noGround, rects, lines,
    cable: p.cable ? [p.cable[0] == null ? h0[0] : p.cable[0], p.cable[1], h0[0], h0[1]] : null,
    legs: legs.map(pts), arms: arms.map(pts), trunk: pts(trunk), head,
    hands: hand === 'none' ? [] : handArms.map((a) => [a[2][0] - hs[0] / 2, a[2][1] - hs[1] / 2, hs[0], hs[1]]),
  }
}
