const fs = require('fs');
const content = fs.readFileSync('src/data/quotes.ts', 'utf8');
function countArr(name) {
  const re = new RegExp('const ' + name + ': string\\[\\] = \\[([\\s\\S]*?)\\];');
  const m = content.match(re);
  if (!m) return 0;
  return (m[1].match(/\u300c/g) || []).length; // count 「
}
const seed = countArr('SEED'), focus = countArr('FOCUS'), bloom = countArr('BLOOM'),
      persist = countArr('PERSIST'), carve = countArr('CARVE'), rest = countArr('REST');
console.log('SEED(种子):', seed, '(target 73)');
console.log('FOCUS(专注):', focus, '(target 91)');
console.log('BLOOM(花开):', bloom, '(target 73)');
console.log('PERSIST(坚持):', persist, '(target 73)');
console.log('CARVE(雕刻):', carve, '(target 37)');
console.log('REST(休息):', rest, '(target 18)');
console.log('TOTAL:', seed+focus+bloom+persist+carve+rest, '(target 365)');
