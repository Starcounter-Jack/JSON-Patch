// `index.js` loaded by Node's native ESM loader, as a consumer's
// `import … from 'fast-json-patch'` loads it: every name `require()` gives
// must also be a named export.
import * as jsonpatch from '../../../index.js';
import { applyPatch, compare, JsonPatchError } from '../../../index.js';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const api = require('../../../index.js');

describe('Node ESM import of index.js', function () {
    it('should have every export of require() as a named export', function () {
        // Node also gives `default` and, in newer versions, `module.exports`.
        const named = Object.keys(jsonpatch).filter(k => k !== 'default' && k !== 'module.exports').sort();
        expect(named).toEqual(Object.keys(api).sort());
    });

    it('should give the same functions and class as require()', function () {
        expect(applyPatch).toBe(api.applyPatch);
        expect(compare).toBe(api.compare);
        expect(JsonPatchError).toBe(api.JsonPatchError);
    });

    it('should give the require() object as the default import', function () {
        expect(jsonpatch.default).toBe(api);
    });
});
