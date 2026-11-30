/* =====================================================================
   DATA — species and habitats. Pure description; add entries freely.
   Species fields
     habitats  ids of habitats the animal may be stocked in
     body      Registry.bodies key        behaviour  Registry.behaviours key
     len       adult length in cm         load       bioload units
     min/max   advised group size / hard cap; exclusive: only one per key
     zone      [lo, hi] share of the water column it uses
   ===================================================================== */
const fish = (id, name, latin, habitats, len, o) => Registry.addSpecies(Object.assign({ id, name, latin, habitats, len, body: 'fish', behaviour: 'swim', zone: [.2, .8], speed: 1, load: len, min: 1, max: 12 }, o));
const shrimp = (id, name, latin, habitats, len, look, o) => Registry.addSpecies(Object.assign({ id, name, latin, habitats, len, body: 'shrimp', behaviour: 'bottom', load: 1, min: 1, max: 20, speed: .8, rest: [1, 7], hop: .14, lift: .2, wag: 0, shrimp: look }, o));

/* ---- tropical freshwater community ---- */
fish('rummynose', 'Rummy-nose tetra', 'Petitella rhodostoma', ['community', 'iwagumi'], 4, { load: 3, min: 6, max: 40, school: 3.2, zone: [.25, .7], speed: 1.5, dart: .5, note: 'Tight shoaler. Keep six or more.',
  shape: { depth: .25, width: .12 }, fins: { tail: ['#f0f0f0', '#16161a'] }, fin: ['#c0c8c8', '#f0f4f4'], finOpacity: .6,
  paint: [['grad', '#84846c', '#c6cabc', '#eeeee6'], ['blob', .06, .45, .13, .32, '#e8201a', 1, .6], ['scales', .06]] });
fish('harlequin', 'Harlequin rasbora', 'Trigonostigma heteromorpha', ['community'], 3, { load: 3, min: 6, max: 16, school: 3, zone: [.35, .8], speed: 1.3, dart: .4, note: 'Peaceful shoaler. Keep six or more.',
  shape: { depth: .34, width: .13 }, fin: ['#e07a3a', '#f2c098'],
  paint: [['grad', '#9a5a3a', '#e2a078', '#f2d0bc'], ['blob', .72, .52, .25, .2, '#15101a', 1, .75], ['scales', .06]] });
fish('angelfish', 'Angelfish', 'Pterophyllum scalare', ['community'], 8, { load: 14, max: 3, zone: [.3, .8], speed: .45, pauseP: .5, turn: 1.6, wag: .07, note: 'Centrepiece cichlid. Will eat very small tankmates.',
  // Diamond body with a straight forehead and high snout; dorsal and anal fins continue the body as one big triangle,
  // the dorsal's top edge running back almost level to a trailing point; stripes carry on into the fins.
  shape: { depth: .64, width: .1, tail: { type: 'lyre', len: .42, h: .6 }, finFlex: .16,
    dorsal: { a: .32, b: .86, sweep: 3.4, shape: 'trail', e0: 1.0, e1: .8 }, anal: { a: .42, b: .88, sweep: .12, shape: 'trail', e0: 1.1, e1: 2.6 },
    pelvic: { t: .2, h: 1.0, dir: [.86, .5] }, pect: { h: .13 }, eye: { x: .17, y: .33, r: .058, iris: '#e4942a' } },
  fin: ['#d4dad8', '#eef2f2'], finPattern: .85, finOpacity: .78, sheenColor: '#9fd0ff', sheenK: .26,
  paint: [['grad', '#8e9a9a', '#cfd6d4', '#eef0ea'], ['blob', .45, .5, .4, .5, '#b8d4e6', .25, .2],
    ['vbars', [.3, .58], .02, '#2a2e30', .3, 0, 1, -.06], ['vbars', [.155], .028, '#121416', .9, .05, .95, -.03],
    ['vbars', [.45], .046, '#0e1012', .95, 0, 1, -.06], ['vbars', [.675], .04, '#121416', .9, 0, 1, -.06], ['vbars', [.96], .022, '#2a2e30', .6, .1, .9, 0],
    ['blob', .2, .78, .12, .14, '#c88a50', .35]] });
fish('gourami', 'Dwarf gourami', 'Trichogaster lalius', ['community'], 5, { load: 6, max: 2, zone: [.45, .95], speed: .6, pauseP: .4, note: 'Surface-dwelling labyrinth fish. One male per tank.',
  shape: { depth: .46, width: .16, p: .66, tail: { type: 'round', len: .2, h: .34 }, dorsal: { a: .3, b: .82, h: .14, shape: 'low', sweep: .4 }, anal: { a: .38, b: .86, h: .14, shape: 'low', sweep: .4 }, pelvic: { t: .3, h: .55 } },
  fin: ['#e0622e', '#38b0e0'],
  paint: [['grad', '#c8482a', '#e2622e', '#f09a52'], ['vbars', [.3, .38, .46, .54, .62, .7, .78, .86], .016, '#2ab8e8', .85], ['blob', .12, .6, .14, .3, '#2aa8d8', .7]] });
const CORY = { depth: .34, width: .24, p: .6, q: .6, belly: .75, tail: { len: .24, h: .34 }, dorsal: { a: .28, b: .46, h: .2 }, eye: { x: .1, y: .4, r: .035, iris: '#c8b060' } };
fish('cory', 'Bronze corydoras', 'Corydoras aeneus', ['community'], 6, { behaviour: 'bottom', load: 5, min: 4, max: 8, speed: .9, rest: [1, 5], wag: .1, note: 'Bottom-dwelling shoaler. Keep four or more.',
  shape: CORY, paint: [['grad', '#4a5a3a', '#8a8a5a', '#e0d0b0'], ['blob', .45, .4, .35, .14, '#3a6a4a', .6], ['scales', .08]] });
fish('bristlenose', 'Bristlenose pleco', 'Ancistrus cf. cirrhosus', ['community'], 11, { behaviour: 'bottom', load: 10, max: 1, speed: .5, rest: [5, 16], wag: .08, lift: .1, note: 'Algae grazer. One is plenty.',
  shape: { depth: .2, width: .3, p: .5, q: .55, belly: .5, tail: { type: 'round', len: .22, h: .3 }, dorsal: { a: .3, b: .5, h: .2 }, pect: { h: .2 } }, fin: ['#3a2c20', '#6a5840'],
  paint: [['grad', '#2a2018', '#4a3828', '#6a5840'], ['spots', 70, .008, .016, '#c8b080', .7]] });
fish('oto', 'Otocinclus', 'Otocinclus vittatus', ['community', 'shrimp', 'iwagumi'], 4, { behaviour: 'bottom', load: 2.5, min: 3, max: 8, speed: .9, rest: [2, 9], wag: .12, lift: .1, note: 'Tiny algae eater, safe with shrimp. Keep three or more.',
  shape: { depth: .2, width: .16, p: .5, q: .5, belly: .6, tail: { len: .22, h: .3 } }, paint: [['grad', '#6a6040', '#a89868', '#f0ece0'], ['blob', .55, .5, .5, .06, '#1c1810', .95, .7]] });
shrimp('amano', 'Amano shrimp', 'Caridina multidentata', ['community', 'shrimp', 'betta', 'iwagumi'], 4.5, { body: '#b4b49c', legs: '#c8c8b0', opacity: .62 }, { max: 8, note: 'Hard-working algae crew.' });

/* ---- coldwater freshwater ---- */
const GOLD = { depth: .36, width: .2, p: .62, tail: { type: 'fork', len: .42, h: .5 }, dorsal: { a: .32, b: .62, h: .16, shape: 'low', sweep: .5 }, finFlex: .35 };
fish('comet', 'Comet goldfish', 'Carassius auratus', ['goldfish'], 15, { load: 30, max: 3, zone: [.2, .85], speed: .55, wag: .13, metal: .2, note: 'Fast, long-bodied. Needs swimming room.',
  shape: GOLD, fin: ['#f07a18', '#f8d8b0'], paint: [['grad', '#e85a10', '#f58a1c', '#f8c060'], ['scales', .09]] });
fish('shubunkin', 'Shubunkin', 'Carassius auratus', ['goldfish'], 14, { load: 30, max: 3, zone: [.2, .85], speed: .55, wag: .13, note: 'Calico goldfish, hardy and active.',
  shape: GOLD, fin: ['#d8d8d8', '#f4f4f4'],
  paint: [['grad', '#8aa0b8', '#c8ccd0', '#eeeeee'], ['blob', .3, .35, .2, .3, '#e8621a', .9], ['blob', .7, .55, .18, .3, '#e8621a', .85], ['spots', 40, .008, .02, '#14141c', .85], ['scales', .08]] });
fish('fantail', 'Fantail goldfish', 'Carassius auratus', ['goldfish'], 11, { load: 25, max: 4, zone: [.15, .7], speed: .4, wag: .18, beat: 1.2, turn: 1.6, note: 'Round-bodied fancy. Slow, so feed generously.',
  shape: { depth: .6, width: .4, p: .6, q: .55, ped: .22, belly: 1.12, tail: { type: 'veil', len: .5, h: .75, droop: .15 }, dorsal: { a: .3, b: .62, h: .26, shape: 'low', sweep: .5 }, anal: { a: .62, b: .78, h: .14 }, finFlex: .45, eye: { x: .12, y: .4, r: .04, iris: '#e8c040' } },
  fin: ['#f08a3a', '#fff0e0'], paint: [['grad', '#e8501a', '#f27a1e', '#f8f0e8'], ['blob', .1, .3, .14, .25, '#e83a1a', .8], ['scales', .09]] });
fish('rosybarb', 'Rosy barb', 'Pethia conchonius', ['goldfish'], 7, { load: 4, min: 5, max: 12, school: 3, zone: [.25, .7], speed: 1.2, dart: .5, note: 'Subtropical shoaler, happy unheated. Keep five or more.',
  shape: { depth: .36, width: .15 }, fin: ['#e85a4a', '#1a1a1a'], paint: [['grad', '#7a8a4a', '#e07a6a', '#f0b0a0'], ['blob', .82, .5, .035, .12, '#141414', .9], ['scales', .1]] });
fish('loach', 'Weather loach', 'Misgurnus anguillicaudatus', ['goldfish'], 14, { behaviour: 'bottom', load: 9, max: 3, speed: .8, rest: [2, 8], wag: .22, lift: .07, note: 'Eel-like scavenger that sifts the gravel.',
  shape: { depth: .11, width: .1, p: .5, q: .4, ped: .6, tail: { type: 'round', len: .12, h: .13 }, dorsal: { a: .5, b: .62, h: .07 }, anal: { a: .7, b: .8, h: .05 }, eye: { x: .05, y: .42, r: .014, iris: '#c8b060' } },
  paint: [['grad', '#6a5a3a', '#a89060', '#e0d0a8'], ['spots', 90, .004, .01, '#3a2c1a', .8]] });

/* ---- tropical marine reef ---- */
fish('clown', 'Ocellaris clownfish', 'Amphiprion ocellaris', ['reef'], 7.5, { load: 8, max: 2, home: 'anemone', homeR: 8, zone: [.1, .5], speed: .9, wag: .2, beat: 1.3, dart: .6, note: 'Keep singly or as a pair. Hosts in the anemone.',
  shape: { depth: .42, width: .2, p: .66, tail: { type: 'round', len: .2, h: .36 }, dorsal: { a: .28, b: .74, h: .14, shape: 'low', sweep: .4 }, anal: { a: .62, b: .8, h: .12, shape: 'low' }, pect: { h: .16 }, eye: { x: .11, y: .42, r: .034, iris: '#e88a2a' } },
  fin: ['#f07a1c', '#101010'], paint: [['grad', '#e8641a', '#f27a1c', '#f08a2a'], ['vbars', [.26, .56, .92], .055, '#0e0e10', 1], ['vbars', [.26, .56, .92], .035, '#f8f8f8', 1]] });
fish('regal', 'Regal blue tang', 'Paracanthurus hepatus', ['reef'], 15, { load: 18, max: 1, zone: [.3, .85], speed: 1, turn: 2.2, note: 'Open-water swimmer. One per tank.',
  shape: { depth: .5, width: .14, p: .6, q: .6, tail: { type: 'trunc', len: .18, h: .34 }, dorsal: { a: .24, b: .86, h: .1, shape: 'low', sweep: .3 }, anal: { a: .5, b: .86, h: .09, shape: 'low', sweep: .3 } },
  fins: { tail: ['#f8d81a', '#f8d81a'], dorsal: ['#1e4ae8', '#080a1a'], anal: ['#1e4ae8', '#080a1a'], pect: ['#f8d81a', '#f8e85a'] }, fin: ['#1e4ae8', '#2a5af0'],
  paint: [['grad', '#1a3ad0', '#1e4ae8', '#2a5af0'], ['blob', .5, .36, .3, .12, '#080a1a', 1, .8], ['blob', .3, .42, .12, .2, '#080a1a', 1, .75], ['blob', .56, .5, .12, .07, '#1e4ae8', 1, .8], ['blob', .95, .5, .1, .3, '#f8d81a', 1, .7]] });
fish('yellowtang', 'Yellow tang', 'Zebrasoma flavescens', ['reef'], 13, { load: 16, max: 1, zone: [.2, .8], speed: .9, note: 'Constant grazer. One per tank.',
  shape: { depth: .66, width: .12, p: .62, q: .55, ped: .12, tail: { type: 'trunc', len: .18, h: .3 }, dorsal: { a: .22, b: .84, h: .2, shape: 'sail', sweep: .5 }, anal: { a: .46, b: .84, h: .2, shape: 'sail', sweep: .5 }, eye: { x: .14, y: .36, r: .034, iris: '#f0c81a' } },
  fin: ['#f8dc14', '#f0c80a'], paint: [['grad', '#f0c80a', '#f8dc14', '#f8e84a']] });
fish('chromis', 'Green chromis', 'Chromis viridis', ['reef'], 6, { load: 4, min: 5, max: 12, school: 3.5, zone: [.45, .9], speed: 1.4, dart: .5, metal: .3, note: 'Shimmering shoal for the upper water. Keep five or more.',
  shape: { depth: .4, width: .15, tail: { len: .28, h: .4 } }, fin: ['#8ae0c8', '#e0fff0'], paint: [['grad', '#5ab8a8', '#8ae0c8', '#d8f8e8'], ['scales', .08]] });
fish('gramma', 'Royal gramma', 'Gramma loreto', ['reef'], 6.5, { load: 5, max: 1, home: 'rock', homeR: 9, zone: [.1, .5], speed: .8, pauseP: .5, note: 'Cave dweller that hovers by its rock. One per tank.',
  shape: { depth: .3, width: .14, tail: { type: 'round', len: .2, h: .3 }, dorsal: { a: .26, b: .8, h: .1, shape: 'low' } },
  fins: { tail: ['#f8c81a', '#f8d84a'], dorsal: ['#a024d8', '#f8c81a'], anal: ['#a024d8', '#f8c81a'], pelvic: ['#a024d8', '#c060e8'], pect: ['#c890e8', '#e8d0f8'] },
  paint: [['grad', '#8a1ac8', '#a024d8', '#b040e0'], ['blob', .85, .5, .38, .6, '#f8c81a', 1, .6]] });
fish('banggai', 'Banggai cardinalfish', 'Pterapogon kauderni', ['reef'], 6, { load: 5, max: 4, zone: [.3, .7], speed: .4, pauseP: .8, note: 'Hovers almost motionless among the branches.',
  shape: { depth: .44, width: .16, tail: { type: 'fork', len: .36, h: .5 }, dorsal: { a: .3, b: .44, h: .4, sweep: .5, shape: 'tri' }, anal: { a: .56, b: .74, h: .3, shape: 'tri' }, pelvic: { t: .36, h: .3 }, eye: { x: .12, y: .4, r: .05, iris: '#d8d8d0' } },
  fin: ['#101014', '#e8e8e8'], paint: [['grad', '#b8b8b0', '#dcdcd4', '#f0f0ea'], ['vbars', [.13, .36, .66], .035, '#0c0c10', 1], ['spots', 26, .008, .014, '#ffffff', .95, .4, 1, .2, .8]] });
fish('firefish', 'Firefish goby', 'Nemateleotris magnifica', ['reef'], 7, { load: 4, max: 2, zone: [.2, .6], speed: .7, pauseP: .7, dart: .7, note: 'Timid dart goby. Hovers, then bolts.',
  shape: { depth: .17, width: .1, p: .5, q: .5, ped: .5, tail: { type: 'round', len: .2, h: .22 }, dorsal: { a: .2, b: .3, h: .34, sweep: .8, shape: 'tri' }, anal: { a: .5, b: .9, h: .06, shape: 'low' }, eye: { x: .07, y: .42, r: .03, iris: '#e8e0a0' } },
  fins: { tail: ['#e8421a', '#7a1a1a'], dorsal: ['#f8f0d0', '#f0d83a'] }, fin: ['#f0e8d8', '#e8421a'],
  paint: [['grad', '#f4f0e0', '#f8f4e8', '#fffaf0'], ['blob', .95, .5, .5, .6, '#e8421a', 1, .35], ['blob', .1, .4, .1, .3, '#f0d83a', .6]] });
shrimp('cleaner', 'Skunk cleaner shrimp', 'Lysmata amboinensis', ['reef'], 5.5, { body: '#d8281a', bands: [[0, .1, '#f8f8f8']], legs: '#f0e8e0', antennae: '#ffffff' }, { load: 2, max: 2, speed: .5, rest: [2, 8], note: 'Sets up a cleaning station on the rock.' });

/* ---- temperate marine rock pool ---- */
fish('shanny', 'Shanny', 'Lipophrys pholis', ['rockpool'], 10, { behaviour: 'bottom', load: 9, max: 3, speed: .9, rest: [3, 10], wag: .18, lift: .08, note: 'Common blenny. Perches on rock and watches you.',
  shape: { depth: .2, width: .17, p: .45, q: .45, ped: .4, tail: { type: 'round', len: .16, h: .2 }, dorsal: { a: .18, b: .9, h: .09, shape: 'low', sweep: .2 }, anal: { a: .5, b: .9, h: .06, shape: 'low', sweep: .2 }, pect: { h: .2 }, eye: { x: .07, y: .34, r: .03, iris: '#c84a2a' } },
  fin: ['#5a5a34', '#8a8458'], paint: [['grad', '#3a4024', '#6a6a3a', '#b8b088'], ['vbars', [.2, .36, .52, .68, .84], .05, '#2a2a18', .55], ['spots', 60, .005, .012, '#c8c090', .5]] });
fish('goby', 'Two-spotted goby', 'Pomatoschistus flavescens', ['rockpool'], 5, { load: 3, min: 5, max: 14, school: 4, zone: [.15, .55], speed: 1, dart: .6, note: 'Hovers in loose shoals around the weed. Keep five or more.',
  shape: { depth: .17, width: .12, p: .5, q: .5, ped: .45, tail: { type: 'round', len: .18, h: .2 }, dorsal: { a: .3, b: .42, h: .12 }, anal: { a: .6, b: .8, h: .07, shape: 'low' } },
  fin: ['#c8a868', '#f0e0c0'], finOpacity: .6, paint: [['grad', '#8a6a3a', '#c8a060', '#e8d8b0'], ['spots', 14, .008, .012, '#6ad8f0', .9, .15, .9, .35, .6], ['blob', .94, .5, .03, .16, '#0e0e10', 1], ['blob', .3, .5, .025, .13, '#0e0e10', .9]] });
fish('corkwing', 'Corkwing wrasse', 'Symphodus melops', ['rockpool'], 13, { load: 14, max: 2, zone: [.1, .6], speed: .8, pauseP: .3, note: 'Colourful inshore wrasse. Picks over the rocks all day.',
  shape: { depth: .36, width: .17, p: .6, tail: { type: 'round', len: .18, h: .32 }, dorsal: { a: .26, b: .8, h: .1, shape: 'low', sweep: .3 }, anal: { a: .56, b: .8, h: .09, shape: 'low' } },
  fin: ['#5a7a4a', '#3ab8c8'], paint: [['grad', '#3a6a3a', '#6a8a4a', '#c8b070'], ['vbars', [.3, .45, .6, .75], .04, '#2a4a3a', .4], ['spots', 50, .005, .01, '#3ab8c8', .7, 0, .5], ['blob', .93, .5, .03, .14, '#0e0e10', 1], ['scales', .1]] });
fish('stickleback', 'Fifteen-spined stickleback', 'Spinachia spinachia', ['rockpool'], 12, { load: 6, max: 2, zone: [.15, .5], speed: .5, pauseP: .8, wag: .06, note: 'Needle-thin ambusher that hangs in the kelp.',
  shape: { depth: .09, width: .07, p: .4, q: .4, ped: .25, tail: { type: 'round', len: .1, h: .12 }, dorsal: { a: .62, b: .74, h: .09 }, anal: { a: .62, b: .74, h: .09 }, pelvic: { t: .4, h: .03 }, eye: { x: .08, y: .42, r: .016, iris: '#d8c890' } },
  fin: ['#8a7a48', '#d8c890'], paint: [['grad', '#4a4024', '#8a7a48', '#e0d8b0'], ['vbars', [.3, .5, .7], .05, '#3a3018', .4]] });
shrimp('prawn', 'Common prawn', 'Palaemon serratus', ['rockpool'], 7, { body: '#c8c0a8', legs: '#d8c8a0', bands: [[.44, .47, '#6a4a2a'], [.55, .58, '#6a4a2a'], [.66, .69, '#6a4a2a'], [.77, .8, '#6a4a2a']], opacity: .5 }, { load: 2, max: 8, hop: .22, note: 'Glass-clear scavenger with tiger stripes.' });

/* ---- Lake Malawi mbuna ---- */
const MBUNA = { depth: .33, width: .17, p: .6, q: .6, tail: { type: 'trunc', len: .2, h: .34 }, dorsal: { a: .24, b: .82, h: .11, shape: 'low', sweep: .35 }, anal: { a: .58, b: .8, h: .12, shape: 'sail', sweep: .6 }, pelvic: { t: .36, h: .16 } };
const mbuna = (id, name, latin, len, o) => fish(id, name, latin, ['malawi'], len, Object.assign({ load: 10, max: 8, zone: [.05, .6], speed: 1.1, dart: .7, turn: 3.2, shape: MBUNA }, o));
mbuna('yellowlab', 'Yellow lab', 'Labidochromis caeruleus', 9, { load: 9, note: 'The mildest mbuna. Good in groups.',
  fins: { dorsal: ['#f8d81a', '#0c0c0c'], anal: ['#f8d81a', '#0c0c0c'], pelvic: ['#f8d81a', '#0c0c0c'], pect: ['#f8e88a', '#ffffff'] }, fin: ['#f8d81a', '#f8e44a'], paint: [['grad', '#f0c40a', '#f8d81a', '#f8e44a'], ['scales', .07]] });
mbuna('cobalt', 'Cobalt blue zebra', 'Maylandia callainos', 10, { max: 6, note: 'Powder-blue rock grazer. One male, several females.',
  fin: ['#6aa8f8', '#c8e0ff'], paint: [['grad', '#4a8ae8', '#6aa8f8', '#a8d0ff'], ['vbars', [.3, .42, .54, .66, .78], .03, '#3a6ad0', .35], ['scales', .08]] });
mbuna('redzebra', 'Red zebra', 'Maylandia estherae', 10, { max: 6, note: 'Orange mbuna. Boisterous, so keep the tank busy.',
  fin: ['#f8842a', '#f8d0a0'], paint: [['grad', '#e8641a', '#f8842a', '#f8b06a'], ['scales', .08]] });
mbuna('acei', 'Yellow-tail acei', 'Pseudotropheus acei', 11, { min: 3, school: 4, zone: [.45, .9], speed: 1.2, note: 'Unusually for mbuna, it shoals in open water. Keep three or more.',
  fin: ['#f0d01a', '#f8e45a'], paint: [['grad', '#3a3a8a', '#5a5ab8', '#8a8ad0'], ['scales', .08]] });
fish('cuckoo', 'Cuckoo catfish', 'Synodontis multipunctatus', ['malawi'], 12, { behaviour: 'bottom', load: 10, max: 3, speed: 1.1, rest: [1, 6], wag: .14, lift: .12, note: 'Rift-lake catfish tough enough for mbuna.',
  shape: { depth: .26, width: .22, p: .55, q: .55, belly: .7, tail: { type: 'fork', len: .3, h: .4 }, dorsal: { a: .28, b: .42, h: .24 } },
  fin: ['#14100c', '#f8f8f0'], paint: [['grad', '#b89868', '#d8b888', '#f0e0c0'], ['spots', 45, .012, .024, '#14100c', .95]] });

/* ---- shrimp nano ---- */
shrimp('cherry', 'Red cherry shrimp', 'Neocaridina davidi', ['shrimp'], 2.8, { body: '#d0201a', legs: '#e86a5a' }, { load: .8, note: 'Hardy and prolific. The classic first shrimp.' });
shrimp('bluedream', 'Blue dream shrimp', 'Neocaridina davidi', ['shrimp'], 2.8, { body: '#1a3ac8', legs: '#4a6ae0' }, { load: .8, note: 'Colour form of the cherry. Will interbreed with reds.' });
shrimp('yellowshrimp', 'Yellow shrimp', 'Neocaridina davidi', ['shrimp'], 2.8, { body: '#f0c81a', legs: '#f8e06a' }, { load: .8, note: 'Colour form of the cherry. Will interbreed with reds.' });
shrimp('crystal', 'Crystal red shrimp', 'Caridina cantonensis', ['shrimp'], 2.6, { body: '#f4f4f0', bands: [[0, .2, '#d0201a'], [.42, .6, '#d0201a'], [.78, .92, '#d0201a']], legs: '#f0e0e0' }, { load: .8, max: 12, note: 'Likes softer, cooler water than cherries.' });
fish('chili', 'Chili rasbora', 'Boraras brigittae', ['shrimp'], 1.9, { load: 1, min: 6, max: 14, school: 3.5, zone: [.3, .8], speed: 1.6, note: 'Nano fish too small to bother adult shrimp. Keep six or more.',
  shape: { depth: .22, width: .11 }, fin: ['#e8402a', '#f8b0a0'], finOpacity: .6, paint: [['grad', '#b82a1a', '#e8402a', '#f08a6a'], ['blob', .5, .5, .4, .06, '#1a1014', .95, .7]] });

/* ---- betta ---- */
const BETTA = { depth: .3, width: .15, p: .6, q: .6, ped: .3, tail: { type: 'veil', len: .8, h: 1.0, droop: .28 }, dorsal: { a: .52, b: .82, h: .42, shape: 'sail', sweep: 1.1 }, anal: { a: .4, b: .88, h: .4, shape: 'low', sweep: 1.0 }, pelvic: { t: .3, h: .5 }, pect: { h: .16 }, finFlex: .5 };
const betta = (id, name, o) => fish(id, name, 'Betta splendens', ['betta'], 6.5, Object.assign({ load: 8, max: 1, exclusive: 'betta', zone: [.3, .92], speed: .45, pauseP: .7, turn: 1.8, wag: .1, beat: .7, note: 'One male only. He will fight any other betta.' }, o));
betta('bettared', 'Betta, red veiltail', { shape: BETTA, fin: ['#c0141a', '#e8483a'], paint: [['grad', '#7a0c10', '#b8141a', '#d83a2a'], ['scales', .1]] });
betta('bettablue', 'Betta, blue halfmoon', { shape: Object.assign({}, BETTA, { tail: { type: 'round', len: .75, h: 1.3, droop: 0 } }), fin: ['#1a3ac8', '#3ac8e8'], paint: [['grad', '#0a1a6a', '#1a3ac8', '#2a6ae0'], ['blob', .12, .45, .14, .4, '#101428', .8], ['scales', .1]] });
betta('bettakoi', 'Betta, koi plakat', { shape: Object.assign({}, BETTA, { tail: { type: 'round', len: .35, h: .5, droop: 0 }, dorsal: { a: .55, b: .8, h: .2, shape: 'sail', sweep: .8 }, anal: { a: .4, b: .86, h: .2, shape: 'low', sweep: .6 }, finFlex: .3 }), fin: ['#f8f0e8', '#e84a1a'],
  paint: [['grad', '#f0e8e0', '#f8f0e8', '#ffffff'], ['blob', .3, .4, .16, .3, '#e84a1a', .95], ['blob', .7, .55, .14, .3, '#e84a1a', .9], ['spots', 14, .01, .03, '#14141c', .9]] });
betta('bettablack', 'Betta, black crowntail', { shape: Object.assign({}, BETTA, { tail: { type: 'round', len: .7, h: 1.25, droop: .1 } }), fin: ['#121218', '#2a2c3a'], paint: [['grad', '#08080c', '#14141c', '#22222e'], ['scales', .12]] });
fish('ember', 'Ember tetra', 'Hyphessobrycon amandae', ['betta'], 2, { load: 1.2, min: 6, max: 12, school: 3.5, zone: [.3, .75], speed: 1.5, note: 'Calm, tiny shoaler that a betta usually ignores. Keep six or more.',
  shape: { depth: .26, width: .12 }, fin: ['#f07a1e', '#f8c090'], finOpacity: .6, paint: [['grad', '#d85a14', '#f07a1e', '#f8a85a']] });
fish('pygmy', 'Pygmy corydoras', 'Corydoras pygmaeus', ['betta', 'shrimp'], 2.6, { behaviour: 'bottom', load: 1.5, min: 4, max: 8, speed: 1, rest: [1, 5], wag: .1, note: 'Thumbnail-sized catfish. Keep four or more.',
  shape: CORY, paint: [['grad', '#6a6a5a', '#b8b8a8', '#f0f0e8'], ['blob', .55, .5, .5, .05, '#141414', .95, .7]] });

/* ---- anatomy and skin, per species ----
   head.brow: forehead steepness; head.mouthY: mouth height (-1 under the chin .. +1 on top)
   flat: cross-section (lower = flatter flanks); metal: guanine reflectance; smooth: no visible scales */
const ANATOMY = {
  rummynose:  { head: { brow: .2, mouthY: .1 }, metal: .4, sheenColor: '#d8ecff' },
  harlequin:  { head: { brow: .25, mouthY: .35 }, metal: .22 },
  angelfish:  { head: { brow: .7, mouthY: 0 }, metal: .3, sheenColor: '#9fd0ff', sheenK: .26 },
  gourami:    { head: { brow: .35, mouthY: .4 }, flat: .7, metal: .2, sheenColor: '#7fd0ff', sheenK: .28 },
  cory:       { head: { brow: .75, mouthY: -.5 }, flat: 1, barbels: { n: 4, len: .07 }, metal: .25 },
  bristlenose:{ head: { brow: .45, mouthY: -.85 }, flat: .95, smooth: true, metal: .05, rough: .6 },
  oto:        { head: { brow: .4, mouthY: -.7 }, flat: .95, smooth: true, metal: .1 },
  comet:      { head: { brow: .3, mouthY: .05 }, metal: .32 },
  shubunkin:  { head: { brow: .3, mouthY: .05 }, metal: .12, rough: .5 },
  fantail:    { head: { brow: .45, mouthY: .05 }, flat: 1, metal: .3 },
  rosybarb:   { head: { brow: .35, mouthY: 0 }, metal: .3 },
  loach:      { head: { brow: .3, mouthY: -.35 }, flat: 1, barbels: { n: 6, len: .06 }, smooth: true, metal: .05, rough: .55 },
  clown:      { head: { brow: .35, mouthY: .05 }, flat: .85, metal: .06, rough: .5 },
  regal:      { head: { brow: .75, mouthY: .1 }, flat: .65, metal: .08, smooth: true },
  yellowtang: { head: { brow: .85, mouthY: .12 }, flat: .6, metal: .06, smooth: true },
  chromis:    { head: { brow: .35, mouthY: .1 }, metal: .32, sheenColor: '#a8ffe8', sheenK: .25 },
  gramma:     { head: { brow: .3, mouthY: .05 }, metal: .1 },
  banggai:    { head: { brow: .45, mouthY: .1 }, metal: .3 },
  firefish:   { head: { brow: .3, mouthY: .25 }, smooth: true, metal: .08 },
  shanny:     { head: { brow: 1, mouthY: -.15 }, flat: 1, smooth: true, metal: .04, rough: .55 },
  goby:       { head: { brow: .4, mouthY: .1 }, flat: .95, metal: .15 },
  corkwing:   { head: { brow: .45, mouthY: 0 }, metal: .14 },
  stickleback:{ head: { brow: .1, mouthY: .2 }, smooth: true, metal: .2 },
  yellowlab:  { head: { brow: .6, mouthY: -.05 }, metal: .1 },
  cobalt:     { head: { brow: .65, mouthY: -.05 }, metal: .14 },
  redzebra:   { head: { brow: .6, mouthY: -.05 }, metal: .12 },
  acei:       { head: { brow: .55, mouthY: 0 }, metal: .14 },
  cuckoo:     { head: { brow: .5, mouthY: -.4 }, flat: 1, barbels: { n: 6, len: .16, fwd: .6 }, smooth: true, metal: .05, rough: .55 },
  chili:      { head: { brow: .2, mouthY: .3 }, metal: .18 },
  bettared:   { head: { brow: .3, mouthY: .4 }, metal: .25, sheenColor: '#ff8a8a' },
  bettablue:  { head: { brow: .3, mouthY: .4 }, metal: .3, sheenColor: '#80a8ff', sheenK: .3 },
  bettakoi:   { head: { brow: .3, mouthY: .4 }, metal: .2 },
  ember:      { head: { brow: .2, mouthY: .1 }, metal: .22 },
  pygmy:      { head: { brow: .75, mouthY: -.5 }, flat: 1, barbels: { n: 4, len: .07 }, metal: .2 }
};
/* body silhouette per species (see SILHOUETTES); pelvicW narrows the pelvic fins into feelers */
const BODY = {
  rummynose: 'fusiform', harlequin: 'oval', angelfish: 'diamond', gourami: 'oval', cory: 'cory', bristlenose: 'pleco', oto: 'pleco',
  comet: 'carp', shubunkin: 'carp', fantail: 'fancy', rosybarb: 'oval', loach: 'eel', clown: 'oval', regal: 'tang', yellowtang: 'tang',
  chromis: 'oval', gramma: 'fusiform', banggai: 'oval', firefish: 'goby', shanny: 'goby', goby: 'goby', corkwing: 'oval', stickleback: 'stick',
  yellowlab: 'oval', cobalt: 'oval', redzebra: 'oval', acei: 'oval', cuckoo: 'cory', chili: 'fusiform', bettared: 'betta', bettablue: 'betta',
  bettakoi: 'betta', ember: 'fusiform', pygmy: 'cory'
};
const PELVIC_W = { angelfish: .012, gourami: .008, banggai: .02, bettared: .03, bettablue: .03 };
for (const id in ANATOMY) {
  const sp = Registry.species[id], a = ANATOMY[id];
  if (!sp) throw new Error('ANATOMY: unknown species ' + id);
  sp.shape = Object.assign({}, sp.shape);                   // own copy: several species share shape presets
  for (const k of ['head', 'flat', 'barbels']) if (a[k] !== undefined) sp.shape[k] = a[k];
  for (const k of ['metal', 'rough', 'smooth', 'sheenColor', 'sheenK']) if (a[k] !== undefined) sp[k] = a[k];
}
for (const id in BODY) {
  const sp = Registry.species[id]; if (!sp) throw new Error('BODY: unknown species ' + id);
  sp.shape = Object.assign({}, sp.shape, { sil: BODY[id] }); delete sp.shape.flat;
  if (PELVIC_W[id]) sp.shape.pelvic = Object.assign({}, sp.shape.pelvic, { w: PELVIC_W[id] });
}


Registry.species.angelfish.asset = 'angelfish';
Registry.species.gourami.asset = 'gourami';
// Rummy-nose tetra: Blender model (metres, SL 40 mm), schools of up to 40
Object.assign(Registry.species.rummynose, { asset: 'rummynose', assetScale: 100 / 4 });
// Black crowntail betta: Blender model (metres, SL 50 mm; long crowntail fins on their own bones)
Object.assign(Registry.species.bettablack, { asset: 'betta', assetScale: 100 / 4.5, len: 4.5, cap: [.6, .45], hero: true, labyrinth: true });   // hero model: fin physics, ripple, flare/breathe/rest
// Harlequin rasbora: Blender model (metres, SL 30 mm; meshopt-compressed, iridescence/specular/clearcoat via glTF extensions)
Object.assign(Registry.species.harlequin, { asset: 'harlequin', assetScale: 100 / 3 });
// Amano shrimp: Blender model (metres, 45 mm), driven by its own walking/grazing/swimming clips
Object.assign(Registry.species.amano, { asset: 'amano', assetBody: 'gltf-walker', assetScale: 100 / 4.5, speed: .45, turnRate: 1.4, escape: .3, range: 9, rest: [2, 10],
  walk: { stride: .012, turnRate: 50 * Math.PI / 180 } });
Object.assign(Registry.species.gourami, { assetScale: 20, cap: [.42, .3] });        // Blender model in metres, SL 5 cm
Object.assign(Registry.species.angelfish, { speed: .4, pauseP: .6, turn: 1.3, dart: .45, pitchMax: .28, cap: [.42, .55] });        // rigged glTF model (procedural body stays as the fallback)

/* =====================================================================
   HABITATS
   ===================================================================== */
const SOIL = { type: 'soil', base: '#1a1410', pal: ['#2a2018', '#3a2c20', '#14100c', '#4a3a2a'] };
const FLAKES = { type: 'flakes', colors: ['#c8522a', '#d8a02a', '#5a7a2a', '#8a3a1a'], sink: [1.6, 3.2], size: [.22, .4], n: 16 };

Registry.addHabitat({
  id: 'community', enclosure: 'aquarium', group: 'Aquariums', name: 'Planted community', tags: ['Freshwater', 'Tropical'], params: ['24–26 °C', 'pH 6.5–7.2', '200 L'],
  blurb: 'Soft-water shoals over a planted aquascape.', dims: [100, 48, 42], capacity: 140,
  water: { fog: '#0c2a26', vis: 230, light: '#fff1d6', sun: 1.3, caustic: .45, rays: .1, back: ['#0a1a1c', '#020506'], env: ['#dff0e8', '#3a5a50', '#1a1a12'] },
  substrate: Object.assign({ depth: 5, slope: .9, rough: .35 }, SOIL), food: FLAKES,
  stock: { rummynose: 11, harlequin: 7, angelfish: 2, gourami: 1, cory: 5, bristlenose: 1, amano: 3 },
  decor(k, W, H, D) {
    const pts = k.wood(-W * .16, -D * .1, { h: 26, n: 4, r: 2.4 }), mossy = { color: '#8a857c', tint: '#4a6a3a', tintAmt: .5, tintTop: true };
    k.rock(W * .3, -D * .18, 9, mossy); k.rock(W * .2, D * .02, 5); k.rock(-W * .4, -D * .22, 6.5, mossy); k.rock(W * .38, D * .12, 3.5);
    k.plants('vallis', { x0: -W * .48, x1: -W * .26, z0: -D * .46, z1: -D * .3, n: 5 }); k.plants('vallis', { x0: W * .3, x1: W * .48, z0: -D * .46, z1: -D * .32, n: 4 });
    k.plants('stem', { x0: -W * .2, x1: W * .1, z0: -D * .45, z1: -D * .3, n: 11 }); k.plants('stem', { x0: W * .08, x1: W * .28, z0: -D * .44, z1: -D * .32, n: 7 }, { c0: '#6a3a1a', c1: '#e0482a' });
    k.plants('sword', [[-W * .3, -D * .08], [W * .08, -D * .16, 1.15]]); k.plants('crypt', { x0: -W * .1, x1: W * .3, z0: -D * .12, z1: D * .12, n: 6 });
    k.plants('anubias', pts.slice(0, 3).map(p => [p[0], p[2], .8, p[1]])); k.moss(pts.slice(3, 8), 1.6);
    k.plants('carpet', { x0: -W * .48, x1: W * .48, z0: D * .12, z1: D * .47, n: 520 }); k.bubbles(W * .45, -D * .4);
  }
});

Registry.addHabitat({
  id: 'iwagumi', enclosure: 'aquarium', group: 'Aquariums', name: 'Iwagumi (after Takashi Amano)', tags: ['Freshwater', 'Tropical', 'Nature Aquarium'], params: ['24–26 °C', 'pH 6.0–7.0', 'CO₂', '650 L'],
  blurb: 'Nature Aquarium: a stone arrangement over a lawn of carpet plants, in the Iwagumi style Takashi Amano made famous.', dims: [180, 60, 60], capacity: 260,
  water: { fog: '#18322e', vis: 420, light: '#fffaf0', sun: 1.45, caustic: .5, rays: .12, back: ['#8aa69c', '#1c2e2a'], env: ['#f0f8f2', '#4a6a5e', '#1a1c14'] },
  substrate: Object.assign({ depth: 7, slope: 1.3, rough: .25 }, SOIL), food: FLAKES,
  stock: { rummynose: 40, oto: 6, amano: 10 },
  decor(k, W, H, D) {
    const S = 1.55;                                     // stone scale for the 180 cm tank
    // Seiryu-like stone: blue-grey with pale weathering on the upper faces, sharp texture
    const stone = (o) => Object.assign({ style: 'craggy', color: '#7a7e84', tint: '#c4c6c0', tintAmt: .35, tintTop: true, freq: 2, sink: .26 }, o);
    // main group on the left golden section: oyaishi (main), fukuishi (secondary), soeishi (supporting)
    const oya = k.rock(-W * .12, -D * .08, 9.5 * S, stone({ sx: .95, sy: 1.6, sz: .72 }));
    k.rock(-W * .245, -D * .01, 6.5 * S, stone({ sx: 1.05, sy: 1.15, sz: .8 }));
    k.rock(-W * .02, D * .03, 4.6 * S, stone({ sx: 1.1, sy: .95, sz: .85 }));
    // echo group on the right, smaller, leaning the same way
    k.rock(W * .23, -D * .13, 6 * S, stone({ sx: .9, sy: 1.3, sz: .75 })); k.rock(W * .33, -D * .04, 3.8 * S, stone({ sx: 1.1, sy: .9, sz: .85 }));
    // suteishi: small accent stones that lead the eye
    [[-W * .37, D * .2, 2.4], [W * .09, D * .22, 2], [W * .41, D * .17, 2.2], [-W * .05, -D * .3, 3], [W * .15, D * .05, 1.6]].forEach(([x, z, r]) => k.rock(x, z, r * S, stone({ sx: 1.2, sy: .75, sz: 1 })));
    // a lawn of fine carpet over the whole floor, hairgrass at the stone bases and along the back
    k.plants('carpet', { x0: -W * .48, x1: W * .48, z0: -D * .46, z1: D * .47, n: 5200 }, { c0: '#2e7a22', c1: '#8ad450' });
    const hair = { n: [16, 24], len: [4.5, 11], wid: .09, tilt: [0, .3], curl: [0, .3], segs: 5, jit: .8, c0: '#2a6a1e', c1: '#9adc5a' };
    k.plants('carpet', { x0: -W * .48, x1: W * .48, z0: -D * .46, z1: -D * .2, n: 300 }, hair);
    k.plants('carpet', [[-W * .17, -D * .02], [-W * .07, -D * .03], [-W * .3, D * .05], [-W * .2, D * .06], [W * .03, D * .09], [W * .19, -D * .06], [W * .28, -D * .1], [W * .37, D * .01], [-W * .1, -D * .2, 1.2], [W * .25, -D * .22, 1.2]], hair);
    k.bubbles(W * .46, -D * .42);
    return oya;
  }
});

Registry.addHabitat({
  id: 'goldfish', enclosure: 'aquarium', group: 'Aquariums', name: 'Coldwater goldfish', tags: ['Freshwater', 'Coldwater'], params: ['16–22 °C', 'pH 7.0–7.8', '410 L'],
  blurb: 'Unheated river-stone tank for goldfish and friends.', dims: [150, 55, 50], capacity: 150,
  water: { fog: '#12302a', vis: 240, light: '#f4f6e8', caustic: .5, rays: .12, back: ['#10242a', '#03080a'], env: ['#e8f4f0', '#40605a', '#2a2a20'] },
  substrate: { type: 'gravel', base: '#3a342c', pal: ['#8a7a62', '#a89878', '#6a5a48', '#c8b898', '#5a5248'], depth: 5, slope: .5, rough: .3 },
  food: { type: 'pellets', colors: ['#8a5a2a', '#a86a2a', '#6a4a22'], sink: [3, 5], size: [.3, .42], n: 14 },
  stock: { comet: 1, shubunkin: 1, fantail: 2, rosybarb: 6, loach: 1 },
  decor(k, W, H, D) {
    const st = { color: '#9a958a', sy: .7 };
    k.rock(-W * .3, -D * .15, 11, st); k.rock(-W * .2, D * .05, 6, st); k.rock(W * .32, -D * .2, 13, st); k.rock(W * .2, -D * .02, 5.5, st); k.rock(W * .42, D * .12, 4, st); k.rock(-W * .02, -D * .3, 7, st);
    k.pebbles(1900, ['#8a7a62', '#a89878', '#6a5a48', '#c8b898', '#5a5248', '#b0a898'], .5, 1.25);
    k.plants('vallis', { x0: -W * .48, x1: -W * .3, z0: -D * .46, z1: -D * .32, n: 5 }); k.plants('vallis', { x0: W * .1, x1: W * .26, z0: -D * .46, z1: -D * .36, n: 3 });
    k.plants('fern', [[-W * .3, -D * .15], [W * .32, -D * .2, 1.2], [-W * .02, -D * .3]]); k.plants('anubias', [[-W * .2, D * .05], [W * .2, -D * .02], [W * .36, -D * .12, 1.2]]);
    k.bubbles(-W * .08, -D * .38); k.bubbles(W * .46, -D * .4);
  }
});

Registry.addHabitat({
  id: 'reef', enclosure: 'aquarium', group: 'Aquariums', name: 'Coral reef', tags: ['Saltwater', 'Tropical'], params: ['25–26 °C', 'SG 1.025', 'pH 8.2', '360 L'],
  blurb: 'Indo-Pacific reef with stony corals and an anemone.', dims: [130, 55, 50], capacity: 108,
  water: { absorb: [.0065, .0022, .0008], fog: '#08284a', vis: 320, light: '#cfe0ff', sun: 1.35, caustic: .6, rays: .14, back: ['#0a2a5a', '#020818'], env: ['#d8e8ff', '#2a4a7a', '#1a1a2a'] },
  substrate: { type: 'sand', base: '#c4baa4', pal: ['#ddd2bc', '#b2a68e', '#9a8c74', '#ece2ce'], depth: 4, slope: .4, rough: .4 },
  rock: { base: '#6a5a6a', pal: ['#8a6a8a', '#5a4a52', '#9a8a8a', '#7a4a7a'] },
  food: { type: 'pellets', colors: ['#7a3a2a', '#a85a2a', '#3a5a2a'], sink: [2, 4], size: [.2, .32], n: 16 },
  stock: { clown: 2, regal: 1, yellowtang: 1, chromis: 6, gramma: 1, banggai: 2, firefish: 1, cleaner: 1 },
  decor(k, W, H, D) {
    const lr = { style: 'craggy', color: '#8a7a80', tint: '#8a4a9a', tintAmt: .7 };
    k.rockPile(-W * .26, -D * .12, 7, 9, W * .13, lr); k.rockPile(W * .24, -D * .15, 8, 9.5, W * .14, lr); k.rock(0, -D * .25, 7, lr); k.rock(-W * .02, D * .12, 4, lr);
    [['branch', -W * .3, -D * .1, 11, '#e85a9a', '#ffd0e8'], ['branch', W * .3, -D * .18, 12, '#4a9ae8', '#d0f0ff'], ['branch', W * .18, -D * .05, 8, '#b8e04a', '#f8ffd0'], ['branch', -W * .18, -D * .2, 9, '#f0903a', '#fff0c0'],
      ['fan', -W * .42, -D * .25, 16, '#8a2ad0', '#d08af8'], ['fan', W * .44, -D * .2, 14, '#e0402a', '#f8a080'], ['branch', W * .02, -D * .27, 8, '#a04ae0', '#f0d0ff'], ['branch', W * .38, D * .08, 6, '#3ad0b0', '#e0fff8']]
      .forEach(c => k.coral(c[0], c[1], c[2], c[3], c[4], c[5]));
    k.anemone(-W * .02, D * .12, 6, '#c8a070', '#f060a0');
    k.plants('zoa', { x0: -W * .34, x1: -W * .14, z0: -D * .04, z1: D * .1, n: 40 }); k.plants('zoa', { x0: W * .1, x1: W * .3, z0: -D * .02, z1: D * .1, n: 40 }, { c0: '#2a4ad0', c1: '#5af0c0' });
    k.plants('macro', [[W * .43, D * .18], [-W * .45, D * .12]]);
  }
});

Registry.addHabitat({
  id: 'rockpool', enclosure: 'aquarium', group: 'Aquariums', name: 'Atlantic rock pool', tags: ['Saltwater', 'Coldwater'], params: ['12–15 °C', 'SG 1.026', 'chilled', '240 L'],
  blurb: 'Temperate British shoreline with kelp and wrack.', dims: [110, 48, 45], capacity: 80,
  water: { absorb: [.007, .0022, .0038], fog: '#0e3028', vis: 180, light: '#e0f0e0', sun: 1.1, caustic: .5, rays: .16, back: ['#0c2a26', '#020a08'], env: ['#d0e8e0', '#2a5048', '#1a1c14'], motes: 320 },
  substrate: { type: 'gravel', base: '#3a3a38', pal: ['#6a6a68', '#8a8880', '#4a4a48', '#a8a090', '#5a5048'], depth: 4.5, slope: .5, rough: .4 },
  rock: { base: '#4a4844', pal: ['#5a5852', '#3a3834', '#6a6a60', '#7a7468'] },
  food: { type: 'pellets', colors: ['#7a4a3a', '#a86a4a'], sink: [2.5, 4.5], size: [.22, .34], n: 14 },
  stock: { shanny: 2, goby: 8, corkwing: 1, stickleback: 1, prawn: 4 },
  decor(k, W, H, D) {
    const br = { color: '#77776e', tint: '#c0b8a8', tintAmt: .45 };
    k.rockPile(-W * .3, -D * .15, 5, 11, W * .12, br); k.rockPile(W * .28, -D * .1, 5, 10, W * .12, br); k.rock(W * .02, -D * .28, 8, br); k.rock(-W * .05, D * .15, 4, br);
    k.pebbles(1500, ['#6a6a68', '#8a8880', '#4a4a48', '#a8a090', '#5a5048', '#b8b0a0'], .5, 1.3);
    k.plants('kelp', { x0: -W * .46, x1: W * .46, z0: -D * .46, z1: -D * .3, n: 7 }); k.plants('wrack', { x0: -W * .42, x1: W * .42, z0: -D * .25, z1: D * .1, n: 14 });
    k.plants('lettuce', { x0: -W * .4, x1: W * .4, z0: -D * .1, z1: D * .3, n: 8 }); k.plants('macro', { x0: -W * .4, x1: W * .4, z0: -D * .2, z1: D * .2, n: 6 });
    [[-W * .22, -D * .02], [-W * .3, D * .05], [W * .2, D * .02], [W * .34, -D * .05], [-W * .05, D * .15], [W * .04, -D * .22]].forEach(p => k.anemone(p[0], p[1], 2.4, '#a8181a', '#e84a3a', false));
  }
});

Registry.addHabitat({
  id: 'malawi', enclosure: 'aquarium', group: 'Aquariums', name: 'Lake Malawi rockscape', tags: ['Freshwater', 'Tropical', 'Hard water'], params: ['24–27 °C', 'pH 7.8–8.6', '410 L'],
  blurb: 'African rift-lake cichlids over stacked boulders.', dims: [150, 55, 50], capacity: 165,
  water: { absorb: [.0055, .002, .001], fog: '#0c2c4a', vis: 280, light: '#e8f2ff', caustic: .55, rays: .12, back: ['#0e3a66', '#041020'], env: ['#e0f0ff', '#2a507a', '#2a2418'] },
  substrate: { type: 'sand', base: '#c8b890', pal: ['#d8c8a0', '#b8a880', '#e8d8b8', '#a89870'], depth: 4, slope: .3, rough: .3 },
  rock: { base: '#7a7266', pal: ['#8a8274', '#6a6258', '#9a9488', '#5a5248'] },
  food: { type: 'pellets', colors: ['#3a5a2a', '#5a6a2a', '#7a5a2a'], sink: [3, 5], size: [.24, .36], n: 18 },
  stock: { yellowlab: 5, cobalt: 3, redzebra: 3, acei: 4, cuckoo: 1 },
  decor(k, W, H, D) {
    const mr = { color: '#a09888', sy: .8 };
    k.rockPile(-W * .3, -D * .12, 11, 10, W * .14, mr); k.rockPile(W * .12, -D * .2, 9, 10, W * .12, mr); k.rockPile(W * .38, -D * .05, 6, 8, W * .07, mr); k.rock(-W * .05, D * .18, 5, mr);
    k.plants('vallis', { x0: -W * .08, x1: W * .0, z0: -D * .45, z1: -D * .36, n: 3 }); k.pebbles(500, ['#8a8274', '#6a6258', '#b8b0a0', '#d8c8a0'], .4, .9);
  }
});

Registry.addHabitat({
  id: 'shrimp', enclosure: 'aquarium', group: 'Speciality tanks', name: 'Shrimp nano', tags: ['Freshwater', 'Nano'], params: ['21–24 °C', 'pH 6.5–7.5', '40 L'],
  blurb: 'Mossy nano cube for dwarf shrimp colonies.', dims: [45, 30, 30], capacity: 40,
  water: { absorb: [.009, .0035, .006], fog: '#102a1e', vis: 130, light: '#fff4dc', caustic: .4, rays: .08, back: ['#0a1410', '#020403'], env: ['#e0f0e0', '#3a5a40', '#1a1810'], motes: 90 },
  substrate: Object.assign({ depth: 3.2, slope: .8, rough: .3 }, SOIL),
  food: { type: 'pellets', colors: ['#3a5a2a', '#6a4a2a'], sink: [2.5, 4], size: [.12, .18], n: 8 },
  stock: { cherry: 8, bluedream: 4, yellowshrimp: 3, crystal: 3, amano: 2, chili: 7 },
  decor(k, W, H, D) {
    const pts = k.wood(-W * .1, -D * .05, { h: 11, n: 3, r: 1.0 }), cr = { style: 'craggy', color: '#84827a' };
    k.moss(pts, 1.3); k.rock(W * .28, -D * .15, 4.5, cr); k.rock(W * .16, D * .02, 2.4, cr); k.rock(-W * .36, -D * .2, 3.2, cr);
    k.mossBall(W * .3, D * .22, 1.8); k.mossBall(-W * .26, D * .26, 1.5); k.mossBall(W * .05, D * .3, 1.3);
    k.plants('stem', { x0: -W * .46, x1: W * .46, z0: -D * .46, z1: -D * .32, n: 14 }, { len: [8, 17], gap: 1, leafLen: 1.3, leafWid: .42 });
    k.plants('crypt', { x0: -W * .4, x1: W * .4, z0: -D * .25, z1: 0, n: 5 }, { scale: .55 }); k.plants('anubias', pts.slice(0, 2).map(p => [p[0], p[2], .45, p[1]]));
    k.plants('carpet', { x0: -W * .48, x1: W * .48, z0: -D * .05, z1: D * .47, n: 420 }, { len: [.6, 1.4], wid: .13, jit: .5 }); k.bubbles(W * .42, -D * .38);
  }
});

Registry.addHabitat({
  id: 'betta', enclosure: 'aquarium', group: 'Speciality tanks', name: 'Betta blackwater', tags: ['Freshwater', 'Tropical', 'Nano'], params: ['25–27 °C', 'pH 6.0–7.0', '30 L'],
  blurb: 'Dark, tannin-stained still water under floating plants.', dims: [40, 28, 28], capacity: 24,
  water: { absorb: [.004, .008, .02], fog: '#2a2410', vis: 105, light: '#ffe8c0', sun: .95, caustic: .3, rays: .15, back: ['#100c06', '#030201'], env: ['#f0e4c8', '#5a4a2a', '#1a140c'], motes: 80, rim: .9, rimColor: '#dfe8ff' },
  substrate: { type: 'sand', base: '#4a4234', pal: ['#5a5040', '#3a3428', '#6a5e48'], depth: 2.8, slope: .6, rough: .3 },
  food: { type: 'pellets', colors: ['#7a3a22', '#9a5a2a'], sink: [1.5, 2.5], size: [.12, .17], n: 6 },
  stock: { bettablack: 1, ember: 6, pygmy: 4, amano: 1 },
  decor(k, W, H, D) {
    // lush planted betta tank: tall background, dense crypt/fern midground, low carpet at the sides,
    // open sand front-centre for viewing, plenty of floaters for shade and resting
    const pts = k.wood(W * .12, -D * .1, { h: 10, n: 3, r: .9 });
    k.plants('vallis', { x0: -W * .48, x1: -W * .28, z0: -D * .46, z1: -D * .3, n: 7 });
    k.plants('stem', { x0: -W * .3, x1: W * .02, z0: -D * .45, z1: -D * .3, n: 12 });
    k.plants('stem', { x0: W * .02, x1: W * .2, z0: -D * .44, z1: -D * .32, n: 6 }, { c0: '#6a3a1a', c1: '#e0482a' });
    k.plants('vallis', { x0: W * .28, x1: W * .48, z0: -D * .46, z1: -D * .3, n: 6 });
    k.plants('sword', [[-W * .12, -D * .3, .6], [W * .38, -D * .2, .55]]);
    k.plants('crypt', { x0: -W * .45, x1: -W * .05, z0: -D * .28, z1: D * .05, n: 9 }, { scale: .65 });
    k.plants('crypt', { x0: W * .2, x1: W * .45, z0: -D * .2, z1: D * .1, n: 6 }, { scale: .55 });
    k.plants('fern', [[-W * .3, -D * .2, .75], [W * .34, -D * .25, .65], [W * .05, -D * .05, .5]]);
    k.plants('anubias', pts.slice(0, 3).map(p => [p[0], p[2], .6, p[1]])); k.moss(pts.slice(3, 8), 1.2);
    k.plants('carpet', { x0: -W * .48, x1: -W * .1, z0: D * .1, z1: D * .45, n: 900 });
    k.plants('carpet', { x0: W * .15, x1: W * .48, z0: D * .12, z1: D * .45, n: 700 });
    k.rock(-W * .3, -D * .1, 3.5); k.floaters(16); k.litter(5); k.mossBall(W * .3, D * .2, 1.4);
  }
});
