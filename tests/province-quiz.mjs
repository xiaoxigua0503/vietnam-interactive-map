import assert from 'node:assert/strict';
import { PROVINCE_QUIZ } from '../data/province-quiz.js';
import { PROVINCE_SHAPES } from '../province-shapes.js';
assert.equal(PROVINCE_QUIZ.length,39);
assert.equal(new Set(PROVINCE_QUIZ.map(q=>q.id)).size,39);
assert.deepEqual([...new Set(PROVINCE_QUIZ.map(q=>q.provinceId))].sort(),PROVINCE_SHAPES.map(p=>p.name).sort());
for(const q of PROVINCE_QUIZ){
 assert.ok(q.id && q.source.document.startsWith('https://docs.google.com/document/d/'));
 assert.ok(q.question.vi && q.question.zh);
 assert.deepEqual(Object.keys(q.options),['A','B','C','D']);
 assert.ok(q.options[q.correctAnswer]);
 for(const lang of ['vi','zh']){
  assert.equal(new Set(Object.values(q.options).map(o=>o[lang])).size,4);
  assert.ok(Object.values(q.options).every(o=>o[lang]));
  assert.ok(!/Câu hỏi của tỉnh|Đáp án [A-D]/.test(q.question[lang]));
 }
}
assert.ok(['A','B','C','D'].every(letter=>PROVINCE_QUIZ.some(q=>q.correctAnswer===letter)));
assert.equal(PROVINCE_QUIZ.filter(q=>q.source.adaptation==='created-from-cuisine').length,1);
console.log('PASS: 39 source-backed bilingual ABCD questions; 34 provinces; independent IDs; four distinct options; valid, varied answer keys.');
