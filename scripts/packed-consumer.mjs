import assert from 'node:assert/strict'
import * as ds from '@playalink/untitled-ds'

const entry = import.meta.resolve('@playalink/untitled-ds')
console.error('ESM entry:', entry)
assert.equal(entry, new URL('./node_modules/@playalink/untitled-ds/dist/index.es.js', import.meta.url).href)
assert.equal(typeof ds.DataTable, 'function')
assert.equal(ds.createColumn({ id: 'id', header: 'ID', accessor: 'id' }).id, 'id')
console.log(JSON.stringify(Object.keys(ds).sort()))
