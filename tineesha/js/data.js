// Everything about the works and tools. Edit here; the page follows.
const work = (id, tab, kind, name, text, square) => ({ id, tab, kind, name, text, w: square ? 900 : 720, h: 900, image: `img/work/${id}.webp`, thumb: `img/thumb/${id}.webp` });
export const PROJECTS = [
  work('ramesses-reezy', 'Ramesses Reezy', 'Tour poster', 'Ramesses Reezy, Iconography', 'Several stage moments, one violet light.'),
  work('kevin-smokio', 'Kevin Smokio', 'Cover art', 'Kevin Smokio', 'Black, red and worn paper.'),
  work('channuka', 'Channuka', 'Single cover art', 'Channuka', 'Warm sky, daisies and a soft Sinhala title.'),
  work('yevan-david', 'Yevan David', 'Athlete poster', 'Yevan David, AIX Racing', 'Racing green and the national flag.'),
  work('food-beverage-show', 'Food & Beverage Show', 'Event poster', 'Food & Beverage Show, Highrise', 'An event poster for a show in Hulhumalé, Maldives.'),
  work('one-shot', 'One Shot', 'Cover art', 'One Shot, Ranjan Ramanayaka', 'Torn black paper and one sharp red title.'),
  work('cozzy', 'Cozzy', 'Single cover art', 'Cozzy', 'A small figure under a very big sky.'),
  work('manasick', 'Manasick', 'Artist poster', 'Manasick', 'Yellow capitals on red.'),
  work('koombiyo', 'Koombiyo', 'Film poster', 'Koombiyo', 'A face pieced together from pinned photographs.'),
  work('inspire-11', 'Learn without Limits', 'Social ad', 'Learn without Limits, Inspire College', 'From foundation to master’s, step by step.'),
  work('inspire-12', 'After O/Ls', 'Social ad', 'After O/Ls, Inspire College', 'From school leaver to graduate in one post.', true),
  work('inspire-13', 'Eid Al-Adha', 'Festive post', 'Eid Al-Adha, Inspire College', 'One lit archway in a dark room.', true),
  work('hnb-assurance', 'HNB Assurance', 'Social ad', 'HNB Assurance', 'One offer, four benefits.', true),
];
// logo: file in img/tools, face: colour of the block around it
export const SKILLS = [
  { name: 'Photoshop', logo: 'photoshop', about: 'Posters and cover art', face: '#001e36' },
  { name: 'Illustrator', logo: 'illustrator', about: 'Logos and lettering', face: '#330000' },
  { name: 'Premiere Pro', logo: 'premiere', about: 'Video editing', face: '#00005b' },
  { name: 'After Effects', logo: 'aftereffects', about: 'Motion graphics', face: '#00005b' },
  { name: 'CapCut', logo: 'capcut', about: 'Social videos', face: '#ffffff' },
  { name: 'Affinity', logo: 'affinity', about: 'Layout', face: '#a7f175' },
  { name: 'Canva', logo: 'canva', about: 'Client templates', face: '#2f86e0' },
  { name: 'Lightroom', logo: 'lightroom', about: 'Photo colour', face: '#001e36' },
];
