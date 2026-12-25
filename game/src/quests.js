// Saffron Vale — quests.js
// The four-beacon quest chain: oil by buggy, lighthouse by boat, mirrors and
// wisps in the marsh, the aurora peak on foot, then the glide home. Each
// stage hands over the next way of crossing the vale.
'use strict';
var SV = window.SV;

SV.NPCS = [
  {
    id: 'mara', name: 'Mara, Beacon Keeper', initial: 'M', color: '#b8563a',
    at: { x: -166, z: 108 }, cloak: 0x8a4a5e, trim: 0xe0a83c, hat: 'wide',
    lines: function (stage) {
      if (stage === 0) return [
        'You are the new lantern-keeper? Then the vale is yours to wake.',
        'First, my beacon here in the village. The lamp oil waits at the depot, south-west through the saffron fields.',
        'Load the crate, drive the buggy back to me, and we light it together.'
      ];
      if (stage === 1) return [
        'That is the oil! Pour it in, keeper — village first, as it should be.',
        'See how the fields answer? Tobin at the dock will lend you his boat now. The lighthouse is next, south-east over the water.'
      ];
      return [
        'The village lamps burn again because of you.',
        'Four beacons, four corners of the vale. Keep going, keeper.'
      ];
    }
  },
  {
    id: 'tobin', name: 'Tobin, Ferryman', initial: 'T', color: '#2e7d7b',
    at: { x: 190, z: 362 }, cloak: 0x2e5d7b, trim: 0xf0d9a8, hat: 'cap',
    lines: function (stage) {
      if (stage < 2) return [
        'Boat is mine, and she stays tied up while the village beacon is dark.',
        'Light Mara\'s lamp first. Then we talk about the lighthouse.'
      ];
      if (stage === 2) return [
        'Village light is back — good. Take my boat, she is yours until the lighthouse burns.',
        'Sail south-east between the rocks. Mind the shallows, and light that lamp before the sunset goes.'
      ];
      return [
        'Heard the lighthouse bell from here. Fine sailing, keeper.',
        'The marsh is next, north-east. Sella the warden knows its mirrors — and its wisps.'
      ];
    }
  },
  {
    id: 'sella', name: 'Sella, Marsh Warden', initial: 'S', color: '#51606e',
    at: { x: 202, z: -120 }, cloak: 0x3d4a5e, trim: 0x7df0d4, hat: null,
    lines: function (stage) {
      if (stage < 3) return [
        'Careful in my marsh, keeper. The wisps drift toward warm lanterns.',
        'Your pulse — F — will scatter them. Come back when the lighthouse burns and I will show you the mirrors.'
      ];
      if (stage === 3) return [
        'The marsh beacon went dark years ago. No oil reaches it, so we bounce light instead.',
        'Turn the three mirror towers with E until the shrine beam walks mirror to mirror into the beacon crystal.',
        'And keep your lantern pulse ready. The wisps hate being reminded of the sun.'
      ];
      return [
        'The marsh glows again, and the wisps have gone quiet. My thanks.',
        'Only the peak remains. Your climbing hooks will hold on the steep snow — light it under the aurora, then glide home.'
      ];
    }
  }
];

SV.STAGES = [
  { title: 'Load the lamp oil', log: 'Load the lamp oil at the depot' },
  { title: 'Deliver the oil to Mara', log: 'Drive the oil to the village beacon' },
  { title: 'Sail to the lighthouse', log: 'Sail to the lighthouse beacon' },
  { title: 'Turn the marsh mirrors', log: 'Bounce shrine light through 3 mirrors' },
  { title: 'Climb Aurora Peak', log: 'Light the peak beacon under the aurora' },
  { title: 'Glide home to the village', log: 'Glide down to Saffron Village' },
  { title: 'The vale is lit', log: 'All four beacons burn — free roam' }
];

// Current objective: one line of text plus the world point it points at.
SV.objective = function (G) {
  var P = SV.PLACES;
  switch (G.stage) {
    case 0: return { text: 'Load the lamp oil crate at the depot', x: P.depot.x + 4, z: P.depot.z + 2 };
    case 1: return { text: G.mode === 'buggy'
      ? 'Drive the oil north-east to Mara at the village beacon'
      : 'Get in the buggy (E) and drive the oil to Mara', x: -166, z: 108 };
    case 2: return G.mode === 'boat'
      ? { text: 'Sail south-east between the rocks to the lighthouse', x: P.beacon2.x, z: P.beacon2.z }
      : { text: 'Take Tobin\'s boat at the dock, south-east of the village', x: G.boat.x, z: G.boat.z };
    case 3: {
      var next = G.mirrors.findIndex(function (m) { return m.angleIdx !== m.correctIdx; });
      if (next === -1) return { text: 'The beam reaches the marsh beacon!', x: P.beacon3.x, z: P.beacon3.z };
      return { text: 'Turn mirror ' + (next + 1) + ' of 3 with E — F pulses wisps away',
               x: P.mirrors[next].x, z: P.mirrors[next].z };
    }
    case 4: return { text: 'Climb Aurora Peak, north-west, and light the last beacon', x: P.peak.x, z: P.peak.z };
    case 5: return { text: 'Leap and glide (Space / G) down to Saffron Village', x: P.village.x, z: P.village.z };
    default: return { text: 'All four beacons burn. The vale is yours to wander.', x: P.village.x, z: P.village.z };
  }
};

SV.questLogHtml = function (G) {
  var html = '<h2>The Four Beacons</h2>';
  SV.STAGES.forEach(function (s, i) {
    if (i === SV.STAGES.length - 1 && G.stage < 6) return;
    var cls = i < G.stage ? 'done' : (i === G.stage ? 'now' : 'todo');
    var mark = i < G.stage ? '&#10003;' : (i === G.stage ? '&#9654;' : '&#9675;');
    html += '<div class="' + cls + '">' + mark + ' ' + s.log + '</div>';
  });
  html += '<p style="color:#cbb8ff;font-size:16px">Unlocked: ' +
    ['buggy', G.boatUnlocked ? 'boat' : null, G.gliderUnlocked ? 'glider' : null,
     G.hooksUnlocked ? 'climbing hooks' : null].filter(Boolean).join(' &middot; ') +
    '<br>Shards: ' + G.shardCount + ' / 24<br>Press M or Esc to close.</p>';
  return html;
};
