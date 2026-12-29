// يوازن مواضع الإجابات الصحيحة: لا خانة تتجاوز 35% من أسئلة القسم (إعادة ترتيب الخيارات فقط)
import { readJson, writeJson, sections } from './lib_data.mjs';
const MAXPCT = 35, report = [];
for (const s of sections()) {
  const p = 'data/' + s.id + '.json', doc = readJson(p);
  const qs = []; doc.diseases.forEach(d => (d.mcq || []).forEach(m => qs.push(m)));
  const n = qs.length; if (!n) continue;
  const count = [0, 0, 0, 0]; qs.forEach(m => count[m.answer]++);
  const beforeStr = count.map(c => (c / n * 100).toFixed(1) + '%').join(' / ');
  const cap = Math.floor(n * MAXPCT / 100);
  if (count.every(c => c <= cap)) { report.push(s.id + ': balanced (' + beforeStr + ')'); continue; }
  let guard = 0;
  while (count.some(c => c > cap) && guard++ < 5000) {
    const over = count.map((c, i) => i).filter(i => count[i] > cap).sort((a, b) => count[b] - count[a])[0];
    const under = count.map((c, i) => i).sort((a, b) => count[a] - count[b])[0];
    const x = qs.find(m => m.answer === over && m.options.length === 4);
    if (x === undefined) break;
    const opts = x.options.slice(); const tmp = opts[over]; opts[over] = opts[under]; opts[under] = tmp;
    x.options = opts; x.answer = under; count[over]--; count[under]++;
  }
  writeJson(p, doc);
  report.push(s.id + ': ' + beforeStr + ' -> ' + count.map(c => (c / n * 100).toFixed(1) + '%').join(' / '));
}
console.log(report.join('\n'));
