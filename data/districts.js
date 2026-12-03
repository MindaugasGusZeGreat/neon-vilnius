// The city map (STORY.md): the hub district, the five guardian towers and
// Gediminas Hill. x, y are positions on the map from 0 to 1 (the art
// director may move them to fit the drawing). state:
//   'hub'    where you live (Užupis); its missions are open
//   'open'   missions here can be played
//   'locked' not reachable yet (towers come in milestone 4)
//   'fallen' its tower is destroyed (its Howl line goes dark)
export const DISTRICTS = [
  { id: 'uzupis', name: 'Užupis', role: 'Your safehouse', theme: 'uzupis', x: 0.70, y: 0.62, state: 'hub', missions: ['backstreets', 'warehouse'] },
  { id: 'pilaite', name: 'Pilaitė', role: 'Tower 1: The Bastion', theme: 'bastion', x: 0.10, y: 0.50, state: 'locked', missions: [] },
  { id: 'seskine', name: 'Šeškinė', role: 'Tower 2: The Stacks', theme: 'stacks', x: 0.32, y: 0.22, state: 'locked', missions: [] },
  { id: 'karoliniskes', name: 'Karoliniškės', role: 'Tower 3: The TV Tower', theme: 'tvtower', x: 0.24, y: 0.64, state: 'locked', missions: [] },
  { id: 'antakalnis', name: 'Antakalnis', role: 'Tower 4: The Pine Lab', theme: 'pinelab', x: 0.80, y: 0.30, state: 'locked', missions: [] },
  { id: 'snipiskes', name: 'Šnipiškės', role: 'Tower 5: The Spire', theme: 'spire', x: 0.52, y: 0.18, state: 'locked', missions: [] },
  { id: 'gediminas', name: 'Gediminas Hill', role: 'The Iron Wolf', theme: 'hill', x: 0.55, y: 0.48, state: 'locked', missions: [] },
];
