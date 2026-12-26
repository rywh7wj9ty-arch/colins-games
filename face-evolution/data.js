// Content for Future Face. All future states are informed extrapolation, not prediction.
export const PARAMS = [
  ['jaw','Jaw & teeth','Size of the lower jaw and tooth row'],
  ['progn','Face projection','How far the mouth and mid-face jut forward'],
  ['brow','Brow ridge','Bony bar above the eyes'],
  ['glob','Skull roundness','Tall, round (globular) vs long, low braincase'],
  ['cran','Braincase size','Overall size of the braincase'],
  ['occ','Back of skull','Projecting "bun" at the back of the head'],
  ['eyes','Eye size','Size of the eye region'],
  ['nose','Nose projection','How far the nose sticks out'],
  ['noseW','Nose width','Width of the nostrils and nasal opening'],
  ['cheek','Cheekbones','Width of the cheekbones'],
  ['chin','Chin','Forward projection of the chin'],
  ['faceH','Face height','Height of the face from brow to chin'],
];
const Z = {jaw:0,progn:0,brow:0,glob:0,cran:0,occ:0,eyes:0,nose:0,noseW:0,cheek:0,chin:0,faceH:0};
const P = o => Object.assign({}, Z, o);

export const S = {
  lieberman: ['Lieberman (2011) The Evolution of the Human Head. Harvard University Press','https://www.hup.harvard.edu/books/9780674046368'],
  hublin: ['Hublin et al. (2017) New fossils from Jebel Irhoud, Morocco. Nature','https://doi.org/10.1038/nature22336'],
  neubauer: ['Neubauer, Hublin & Gunz (2018) The evolution of modern human brain shape. Science Advances','https://doi.org/10.1126/sciadv.aao5961'],
  zink: ['Zink & Lieberman (2016) Impact of meat and Lower Palaeolithic food processing on chewing. Nature','https://doi.org/10.1038/nature16990'],
  cramon: ['von Cramon-Taubadel (2011) Global human mandibular variation reflects farming vs foraging. PNAS','https://doi.org/10.1073/pnas.1113050108'],
  cieri: ['Cieri et al. (2014) Craniofacial feminization, social tolerance and behavioural modernity. Current Anthropology','https://doi.org/10.1086/677209'],
  godinho: ['Godinho, Spikins & O\'Higgins (2018) Supraorbital morphology and social dynamics. Nature Ecology & Evolution','https://doi.org/10.1038/s41559-018-0528-0'],
  desilva: ['DeSilva et al. (2021) When and why did human brains decrease in size? Frontiers in Ecology and Evolution','https://doi.org/10.3389/fevo.2021.742639'],
  villmoare: ['Villmoare & Grabowski (2022) Did complex societies drive a reduction in brain size? A reassessment. Frontiers in Ecology and Evolution','https://doi.org/10.3389/fevo.2022.963568'],
  mitteroecker: ['Mitteroecker et al. (2016) Cliff-edge model of obstetric selection in humans. PNAS','https://doi.org/10.1073/pnas.1612410113'],
  hawks: ['Hawks et al. (2007) Recent acceleration of human adaptive evolution. PNAS','https://doi.org/10.1073/pnas.0707650104'],
  carter: ['Carter & Worthington (2015) Predictors of third molar agenesis: a meta-analysis. Journal of Dental Research','https://doi.org/10.1177/0022034515581644'],
  pearce: ['Pearce & Dunbar (2012) Latitudinal variation in light levels drives human visual system size. Biology Letters','https://doi.org/10.1098/rsbl.2011.0570'],
  roberts: ['Roberts et al. (2017) Effects of spaceflight on astronaut brain structure. NEJM','https://doi.org/10.1056/NEJMoa1705129'],
  nasem: ['National Academies (2017) Human Genome Editing: Science, Ethics, and Governance','https://doi.org/10.17226/24623'],
  smithErectus: ['Smithsonian Human Origins: Homo erectus','https://humanorigins.si.edu/evidence/human-fossils/species/homo-erectus'],
  smithHeid: ['Smithsonian Human Origins: Homo heidelbergensis','https://humanorigins.si.edu/evidence/human-fossils/species/homo-heidelbergensis'],
  smithNea: ['Smithsonian Human Origins: Homo neanderthalensis','https://humanorigins.si.edu/evidence/human-fossils/species/homo-neanderthalensis'],
  smithSap: ['Smithsonian Human Origins: Homo sapiens','https://humanorigins.si.edu/evidence/human-fossils/species/homo-sapiens'],
  wrangham: ['Wrangham (2009) Catching Fire: How Cooking Made Us Human','https://en.wikipedia.org/wiki/Catching_Fire:_How_Cooking_Made_Us_Human'],
};

// Timeline anchors: u is slider position 0..1000, y is years relative to today.
export const ANCHORS = [
  {u:0, y:-1800000, id:'erectus'},
  {u:150, y:-600000, id:'heid'},
  {u:270, y:-300000, id:'sapiens'},
  {u:350, y:-35000, id:'ice'},
  {u:390, y:-12000, id:'farm'},
  {u:420, y:0, id:'today'},
  {u:500, y:10000, id:'f10'},
  {u:600, y:50000, id:'f50'},
  {u:700, y:100000, id:'f100'},
  {u:850, y:250000, id:'f250'},
  {u:1000, y:500000, id:'f500'},
];

export const PAST = {
  erectus: P({jaw:0.9, progn:0.8, brow:1.0, glob:-1.0, cran:-0.5, occ:0.5, eyes:0, nose:0.05, noseW:0.6, cheek:0.5, chin:-1.0, faceH:0.45}),
  heid:    P({jaw:0.8, progn:0.6, brow:0.85, glob:-0.65, cran:-0.12, occ:0.35, noseW:0.5, nose:0.15, cheek:0.4, chin:-0.9, faceH:0.5}),
  sapiens: P({jaw:0.45, progn:0.2, brow:0.5, glob:-0.6, cran:-0.05, occ:0.45, noseW:0.3, cheek:0.25, chin:-0.15, faceH:0.25}),
  ice:     P({jaw:0.3, progn:0.05, brow:0.28, glob:0.0, cran:0.12, occ:0.2, noseW:0.1, cheek:0.35, chin:0.15, faceH:-0.05}),
  farm:    P({jaw:0.2, progn:0.03, brow:0.16, glob:0.02, cran:0.1, occ:0.1, cheek:0.18, chin:0.08}),
  today:   P({}),
};
export const NEANDERTHAL = P({jaw:0.7, progn:0.85, brow:0.75, glob:-0.55, cran:0.12, occ:0.9, nose:0.55, noseW:0.85, cheek:-0.25, chin:-0.85, faceH:0.6, eyes:0.15});

export const SCENARIOS = {
  natural: {name:'Natural trend', short:'Natural', blurb:'Past trends simply carry on: softer food, smaller jaws, flatter faces, rounder skulls. Change slows over time.',
    f10:  P({jaw:-0.08, progn:-0.03, brow:-0.08, glob:0.05, chin:-0.03, faceH:-0.05, cheek:-0.03}),
    f50:  P({jaw:-0.25, progn:-0.09, brow:-0.25, glob:0.15, chin:-0.1, faceH:-0.15, eyes:0.05, cheek:-0.08, occ:-0.1, cran:-0.03}),
    f100: P({jaw:-0.4, progn:-0.14, brow:-0.4, glob:0.25, chin:-0.17, faceH:-0.25, eyes:0.1, cheek:-0.12, occ:-0.15, cran:-0.02, nose:-0.05}),
    f250: P({jaw:-0.64, progn:-0.21, brow:-0.62, glob:0.45, chin:-0.3, faceH:-0.45, eyes:0.24, cheek:-0.2, occ:-0.25, cran:0.0, nose:-0.1, noseW:-0.08}),
    f500: P({jaw:-0.85, progn:-0.28, brow:-0.8, glob:0.65, chin:-0.4, faceH:-0.62, eyes:0.36, cheek:-0.26, occ:-0.32, cran:0.02, nose:-0.15, noseW:-0.12}),
  },
  space: {name:'Space / low gravity', short:'Low-g', blurb:'A thought experiment: generations living in low gravity and dim light far from the Sun. Pure speculation.',
    f10:  P({jaw:-0.1, brow:-0.1, glob:0.08, eyes:0.06, faceH:-0.06, chin:-0.04}),
    f50:  P({jaw:-0.35, progn:-0.1, brow:-0.35, glob:0.25, eyes:0.22, faceH:-0.2, chin:-0.12, cheek:-0.1, occ:-0.15, nose:-0.1}),
    f100: P({jaw:-0.55, progn:-0.16, brow:-0.55, glob:0.4, eyes:0.38, faceH:-0.32, chin:-0.2, cheek:-0.16, occ:-0.22, cran:0.05, nose:-0.18, noseW:-0.1}),
    f250: P({jaw:-0.8, progn:-0.24, brow:-0.8, glob:0.6, eyes:0.6, faceH:-0.48, chin:-0.32, cheek:-0.25, occ:-0.3, cran:0.1, nose:-0.28, noseW:-0.2}),
    f500: P({jaw:-1.0, progn:-0.3, brow:-0.95, glob:0.8, eyes:0.8, faceH:-0.62, chin:-0.42, cheek:-0.32, occ:-0.36, cran:0.14, nose:-0.35, noseW:-0.28}),
  },
  tech: {name:'Tech-driven', short:'Tech', blurb:'Medicine and gene editing take over: natural selection on the face mostly switches off and changes are chosen, not evolved.',
    f10:  P({jaw:-0.06, brow:-0.04, chin:0.04}),
    f50:  P({jaw:-0.15, brow:-0.1, chin:0.1, eyes:0.03, cran:0.05, glob:0.04}),
    f100: P({jaw:-0.2, brow:-0.14, chin:0.14, eyes:0.05, cran:0.08, glob:0.06, faceH:-0.04}),
    f250: P({jaw:-0.24, brow:-0.17, chin:0.17, eyes:0.07, cran:0.1, glob:0.08, faceH:-0.06}),
    f500: P({jaw:-0.26, brow:-0.18, chin:0.18, eyes:0.08, cran:0.12, glob:0.1, faceH:-0.08}),
  },
};

// Info cards. "why" items are the drivers; src keys refer to S.
export const CARDS = {
  erectus: {title:'Homo erectus', when:'About 1.8 million years ago', tag:'Fossil record',
    what:['Long, low braincase, about 600 to 1,100 cc of brain (we average about 1,350 cc)','Thick, bar-like brow ridge and a flat, sloping forehead','Big jaw and teeth, face juts forward, no chin'],
    why:['A tough, raw diet needed big chewing muscles and teeth','Meat eating and slicing, pounding and later cooking food began to shrink the chewing apparatus'],
    src:['smithErectus','zink','wrangham']},
  heid: {title:'Homo heidelbergensis', when:'About 600,000 years ago', tag:'Fossil record',
    what:['Bigger brain (about 1,100 to 1,400 cc) in a still long, low skull','Massive double-arched brow ridge, broad face, large nose','Large jaw, still no chin'],
    why:['Likely common ancestor of Neanderthals and us','Brain growth continued while the face stayed robust'],
    src:['smithHeid','lieberman']},
  sapiens: {title:'Early Homo sapiens', when:'About 300,000 years ago (Jebel Irhoud, Morocco)', tag:'Fossil record',
    what:['A small, flat, tucked-in face that already looks modern','But a long, low braincase rather than our round one','Moderate brow ridge, chin starting to appear'],
    why:['The modern face came first; the round (globular) skull evolved gradually over the next 250,000 years','Brain reorganisation, not just size, reshaped the skull'],
    src:['hublin','neubauer','smithSap']},
  ice: {title:'Ice Age humans', when:'About 35,000 years ago (e.g. Cro-Magnon)', tag:'Fossil record',
    what:['Fully round modern skull','On average slightly bigger brains and sturdier jaws than people today','Broad, short faces with strong cheekbones'],
    why:['Hunter-gatherer diets were still tough to chew','Brow ridges shrank as societies became more tolerant and cooperative (the "self-domestication" idea)'],
    src:['neubauer','cieri','godinho']},
  farm: {title:'First farmers', when:'About 12,000 years ago', tag:'Fossil record',
    what:['Jaws and teeth get smaller and teeth start to crowd','More impacted or missing wisdom teeth'],
    why:['Farming brought soft, cooked, processed foods, so jaws grew less and smaller jaws were no disadvantage','Average brain size may have dipped since then, but this is debated'],
    src:['cramon','desilva','villmoare']},
  today: {title:'Today', when:'2026', tag:'Baseline',
    what:['The starting point: a real 3D scan of a living person','About 1 in 4 people are now missing at least one wisdom tooth'],
    why:['Every future face here is this scan digitally reshaped along the trends from the past','Faces vary hugely between people; this is one face standing in for all of us'],
    src:['carter','lieberman']},
  neanderthal: {title:'Neanderthal (cousin)', when:'About 400,000 to 40,000 years ago', tag:'Sister lineage, not our ancestor',
    what:['Big brain (about 1,500 cc) in a long skull with a rear "bun"','Mid-face pushed forward around a very large nose','Double-arched brow ridge, receding chin'],
    why:['A separate branch that split from our line; most people outside Africa carry about 1 to 2% Neanderthal DNA','Shown for comparison only, so it sits off the main timeline'],
    src:['smithNea','lieberman']},
};

export const FUTURE_CARDS = {
  natural: {
    f10:{title:'+10,000 years', what:['Hardly any visible change: about 400 generations','Slightly smaller jaws and teeth; more people born without wisdom teeth','Regional differences in faces blur as populations keep mixing'],
      why:['Soft, processed food keeps reducing the load on the jaw while it grows','Global travel means gene flow mixes populations far more than in the past'], src:['cramon','carter','hawks']},
    f50:{title:'+50,000 years', what:['Brow ridges flatten further, face a little shorter','Jaw and tooth row noticeably smaller','Braincase slightly rounder'],
      why:['The gracilisation trend of the last 300,000 years carries on','With little pressure for chewing power, big jaws give no advantage'], src:['lieberman','neubauer','cieri']},
    f100:{title:'+100,000 years', what:['Smaller jaw and chin, face tucked further under the braincase','Eyes look relatively larger as the face around them shrinks','Brain size roughly stable in this scenario'],
      why:['Brain size has shrunk a little in the last few thousand years, but scientists disagree on when and why','Caesarean births may let larger-headed babies survive, which could push the other way'], src:['desilva','villmoare','mitteroecker']},
    f250:{title:'+250,000 years', what:['As long again as our species has existed so far','Short, flat, small face under a tall, round skull','Wisdom teeth probably gone, small chin'],
      why:['Extrapolating the change from early Homo sapiens (300,000 years ago) to today','Keeping some youthful (neotenous) features into adulthood fits the self-domestication trend'], src:['hublin','neubauer','godinho']},
    f500:{title:'+500,000 years', what:['Small, short, flat face; small jaw and chin','Faint brow, tall globular skull, relatively large eyes','Roughly as different from us as we are from Homo heidelbergensis'],
      why:['This is where the past trend leads if nothing else changes, which is a big if','Evolution has no goal; a new climate, disease, diet or technology could send it anywhere'], src:['lieberman','zink','hawks']},
  },
  space: {
    f10:{title:'+10,000 years · low gravity', what:['Very little change in 400 generations','Astronauts today get puffy faces and bone loss, but those are not inherited'],
      why:['Microgravity shifts fluid to the head and even moves the brain upward in the skull','Only genetic changes that help people have more children can evolve'], src:['roberts']},
    f50:{title:'+50,000 years · low gravity', what:['Lighter jaw and neck, slightly bigger eyes'],
      why:['Less mechanical loading means less need for heavy bone and muscle','People at high, dim latitudes have larger eye sockets, hinting eyes track light levels'], src:['pearce','lieberman']},
    f100:{title:'+100,000 years · low gravity', what:['Bigger eyes, smaller face, rounder skull'], why:['Speculative: dim light far from the Sun could favour bigger eyes','Weak gravity might relax selection on skeletal strength'], src:['pearce','roberts']},
    f250:{title:'+250,000 years · low gravity', what:['Large eyes, delicate face, tall rounded skull'], why:['Small, isolated space colonies would evolve faster by chance (genetic drift)'], src:['hawks']},
    f500:{title:'+500,000 years · low gravity', what:['The most altered face here: big eyes, tiny jaw, high round cranium'], why:['Pure speculation built on a few real effects of light and gravity','Real space settlers would almost certainly use medicine and gene editing too'], src:['pearce','roberts','nasem']},
  },
  tech: {
    f10:{title:'+10,000 years · tech-driven', what:['Faces stay almost the same'], why:['Medicine removes most of the natural selection that once shaped faces','Gene editing could prevent things like impacted wisdom teeth'], src:['nasem']},
    f50:{title:'+50,000 years · tech-driven', what:['Small, chosen tweaks: neater jaw, slightly stronger chin'], why:['Changes driven by choice and fashion, not by who survives'], src:['nasem']},
    f100:{title:'+100,000 years · tech-driven', what:['Slightly larger braincase allowed'], why:['Routine caesareans remove the birth-canal limit on baby head size'], src:['mitteroecker']},
    f250:{title:'+250,000 years · tech-driven', what:['Still very close to today'], why:['If technology controls our biology, the face may barely evolve at all'], src:['nasem','hawks']},
    f500:{title:'+500,000 years · tech-driven', what:['A face you would still recognise as one of us'], why:['This path shows that technology could freeze or override natural trends entirely'], src:['nasem','mitteroecker']},
  },
};

export const ABOUT = [
  'This is informed extrapolation, not a prediction. Nobody can know how the human face will look in 500,000 years.',
  'Evolution has no direction or goal. Traits change only when they affect who has more children, or by chance. A new climate, disease, diet, or technology could send things anywhere.',
  'The past section is based on fossils. The future section takes the documented trends of the last 300,000 years (smaller jaws and teeth, flatter and shorter faces, smaller brow ridges, rounder skulls) and carries them forward, slowing down over time.',
  'Brain size: average brain size may have fallen a little over the last 3,000 to 10,000 years, but this is debated. Caesarean births may allow bigger baby heads. The natural scenario keeps brain size roughly stable.',
  'Gene editing and medicine could override all of this, which the Tech-driven scenario shows.',
  'Version 1. This version will always stay at rywh7wj9ty-arch.github.io/colins-games/face-evolution/v1/.',
  'The head is the "Infinite" 3D scan of Lee Perry-Smith (CC BY 3.0, Infinite-Realities / triplegangers.com), digitally reshaped in your browser. It stands in for everyone; real faces vary hugely.',
];
