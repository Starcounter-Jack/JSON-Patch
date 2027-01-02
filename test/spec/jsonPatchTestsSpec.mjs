import * as jsonpatch from '../../index.mjs';

import tests_json from './json-patch-tests/tests.json.mjs';
import spec_tests_json from './json-patch-tests/spec_tests.json.mjs';

const JSONtests = [
  {
    name: 'tests.json',
    tests: tests_json
  },
  {
    name: 'spec_tests.json',
    tests: spec_tests_json
  }
];

describe('json-patch-tests', function() {
  JSONtests.forEach(function(jsonTest) {
    describe(jsonTest.name, function() {
      jsonTest.tests.forEach(function(test) {
        if (test.disabled) {
          return;
        }
        // Some tests share a comment, or a patch and differ only in `doc`, and Jasmine rejects duplicate names
        const testName = [test.comment || test.error || 'no comment', JSON.stringify(test.patch), JSON.stringify(test.doc)].join(' | ');
        if (test.expected) {
          it('should succeed: ' + testName, function() {
            const results = jsonpatch.applyPatch(test.doc, test.patch, true);
            test.doc = results.newDocument;
            expect(test.doc).toEqual(test.expected);
          });
        } else if (test.error || test.patch[0].op === 'test') {
          it('should throw an error: ' + testName, function() {
            let errors = 0;
            try {
              const res = jsonpatch.applyPatch(test.doc, test.patch, true);
              if (res.test === false) {
                throw new Error('Test failed');
              }
            } catch (e) {
              errors++;
            }
            if (test.error) {
              expect(errors).toBe(1);
            } else {
              expect(errors).toBe(0);
            }
          });
        } else {
          throw new Error('invalid test case');
        }
      });
    });
  });
});