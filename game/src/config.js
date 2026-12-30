// Hammer House — shared constants: sheet geometry, teams, shot calls, ladder.
// World units are metres on a sheet drawn left (hack) to right (house).
// The width is widened a little over a real sheet so stones stay readable
// from above at screenshot size; lengths and house rings keep their ratios.

export const SHEET = {
  length: 36,          // x: 0 (back board) .. 36 (far board)
  halfWidth: 3.8,      // y: -3.8 .. 3.8 across the sheet
  hackX: 2.2,          // where every stone is released
  hogLineX: 8.4,       // near hog line: stone must cross it to stay
  farHogLineX: 25.4,   // far hog line: guards live between here and the house
  houseX: 30.6,        // tee / button centre
  teeLineX: 30.6,
  backLineX: 33.15,    // stones fully past this are removed
  houseRings: [2.55, 1.72, 0.92, 0.3], // 12ft, 8ft, 4ft, button (scaled)
  stoneRadius: 0.34,
  guardZoneX: 25.4,    // free-guard zone starts at the far hog line
};

export const TEAMS = [
  {
    id: 'teal',
    name: 'Teal Terns',
    short: 'TERN',
    skip: 'Mara Voss',
    stone: '#12b5a5',
    stoneDark: '#0a6e63',
    stoneLight: '#7fe8da',
    cloth: '#0e7c86',
    human: true,
  },
  {
    id: 'crimson',
    name: 'Crimson Otters',
    short: 'OTTR',
    skip: 'Bram Kessler',
    stone: '#e63b4e',
    stoneDark: '#8f1d2c',
    stoneLight: '#ffb3ba',
    cloth: '#a82338',
    human: false,
  },
];

// The three shot calls a skip can make. Each carries the weight (release
// speed) a stone needs on fresh ice; the weight meter is marked with them.
export const SHOT_CALLS = [
  { id: 'guard', label: 'Guard', key: '1', weight: 8.8, blurb: 'Stop short, in front of the house' },
  { id: 'draw', label: 'Draw', key: '2', weight: 9.35, blurb: 'Slide into the house and sit' },
  { id: 'takeout', label: 'Take-out', key: '3', weight: 12.6, blurb: 'Hit a stone and remove it' },
];

export const MATCH = {
  ends: 8,
  stonesPerEnd: 8, // per team, alternating, hammer team throws last
  practiceEnds: 4,
};

// Season ladder: three skips of rising strength. Beating one unlocks the
// next; the panel on the title screen shows the whole ladder at a glance.
export const LADDER = [
  { name: 'Pippa Lind', team: 'Crimson Otters', skill: 0.55, style: 'Draws first, asks questions later' },
  { name: 'Bram Kessler', team: 'Crimson Otters', skill: 0.78, style: 'Peels guards, loves the hit-and-roll' },
  { name: 'Ingrid Sauer', team: 'Crimson Otters', skill: 0.94, style: 'Freezes to shot stone, never wastes hammer' },
];

// Practice drills: one shot each, scored by where the stone finishes.
export const DRILLS = [
  { id: 'button', label: 'Button Draw', goal: 'Finish closest to the button', target: { x: SHEET.houseX, y: 0 } },
  { id: 'guard', label: 'Corner Guard', goal: 'Stop in the guard zone, off centre', target: { x: 27.4, y: 1.35 } },
  { id: 'takeout', label: 'Open Take-out', goal: 'Remove the red stone, stay in the house', target: { x: SHEET.houseX - 0.4, y: -0.5 } },
];

export const PALETTE = {
  ice: '#dceef5',
  iceDeep: '#b9d9e8',
  iceLine: '#5b93b8',
  board: '#17384f',
  boardTrim: '#f2b544',
  ink: '#10222e',
  paper: '#f7f3e8',
  amber: '#f2b544',
  panel: 'rgba(13, 34, 47, 0.92)',
  panelEdge: 'rgba(127, 232, 218, 0.35)',
  good: '#2fd08c',
  warn: '#ffb03a',
};

export function teamOf(index) {
  return TEAMS[index % 2];
}

export function otherTeam(index) {
  return 1 - index;
}
