// One-off: stage timeline in batinah3d/viewer.html was clipped (443px inside 352px at 1440; 618px inside 358px at 390).
// Makes the row wrap inside the panel instead of scrolling/clipping, so every stage name is readable on desktop and phone.
import fs from 'node:fs';
const f = 'batinah3d/viewer.html';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('fix111-timeline')) { console.log('viewer timeline already fixed'); process.exit(0); }
const css = `<style id="fix111-timeline">/*fix111-timeline*/\n#timeline,.timeline{flex-wrap:wrap;overflow-x:visible;max-width:100%;height:auto}\n#timeline>*,.timeline>*{flex:1 1 68px;min-width:0;white-space:normal}\n</style>\n`;
if (!s.includes('</head>')) throw new Error('no </head> in ' + f);
s = s.replace('</head>', css + '</head>');
fs.writeFileSync(f, s);
console.log('viewer.html: timeline wrap CSS added');
