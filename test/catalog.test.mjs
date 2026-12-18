import test from 'node:test'
import assert from 'node:assert/strict'
import { categories, materials } from '../src/catalog-data.js'
import { optionNotes } from '../src/option-notes.js'

test('Every option has a localized title, note and valid classification', () => {
  assert.deepEqual(categories.map(c=>[c.id,c.types.length]), [['ball',18],['gate',18],['check',17],['butterfly',16]])
  for (const c of categories) {
    assert.equal(optionNotes[c.id].length,c.types.length)
    for (const [i, option] of c.types.entries()) {
      assert.ok(['construction','drive','application','connection','seal'].includes(option.group))
      assert.equal(!!option.drive, option.group === 'drive')
      for (const locale of ['kk','ru']) {
        assert.ok(option[locale].trim())
        assert.ok(optionNotes[c.id][i][locale].trim())
      }
    }
  }
})

test('Material groups have stable IDs and bilingual names', () => {
  assert.equal(new Set(materials.map(m=>m.id)).size,7)
  assert.equal(materials.flatMap(m=>m.items).length,54)
  for (const group of materials) {
    for (const label of [group.name,...group.items]) assert.ok(label.ru && label.kk)
  }
})
