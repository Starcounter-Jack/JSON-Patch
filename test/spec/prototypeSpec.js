if (typeof jsonpatch == 'undefined') {
  var jsonpatch = require('../../lib/duplex');
}

describe('prototype members - JS to JSON projection', function () {
    // JSON has no prototypes: an inherited property is never part of a JSON document.

    // A harmless marker instead of e.g. `Object.assign`, so a failing spec doesn't break
    // the rest of the run; `afterEach` removes it from everything the specs try to reach.
    const PROBE = '__fjpPollutionProbe';
    const SHARED_OBJECTS = [
        Object, Array, Function, Number, String,
        Object.prototype, Object.prototype.toString, Object.prototype.hasOwnProperty,
        Array.prototype.push, Number.prototype.toFixed, String.prototype.toString
    ];
    const VALIDATE_MODES = [false, true];

    afterEach(function () {
        SHARED_OBJECTS.forEach(shared => { delete shared[PROBE]; });
    });

    describe('with banPrototypeModifications: true (the default)', function () {

        describe('an inherited property is missing', function () {
            // RFC 6901, section 4: a path resolves to an object's members, and an inherited
            // property isn't one. So a patch on an inherited name must have the same outcome
            // as the same patch on a name the document doesn't have. One exception: without
            // validation, walking through an inherited name throws a TypeError that names it,
            // where a missing path fails with whatever reading `undefined` throws.
            const MISSING = 'nothere';
            const THROUGH = true;
            function throughError(name) {
                return `TypeError: JSON-Patch: the path goes through "${name}", which is inherited, not part of the document. To read or patch through it on purpose, set \`banPrototypeModifications\` or \`banPrototypeAccess\` to false. More info in fast-json-patch README`;
            }
            // `x` in the titles is `PROBE`: on a vulnerable build these patches do reach
            // shared objects, and `afterEach` cleans up
            const PATCHES = [
                ['add /<name>', (name) => [{ op: 'add', path: `/${name}`, value: 2 }]],
                ['remove /<name>', (name) => [{ op: 'remove', path: `/${name}` }]],
                ['replace /<name>', (name) => [{ op: 'replace', path: `/${name}`, value: 2 }]],
                ['test /<name>', (name) => [{ op: 'test', path: `/${name}`, value: 2 }]],
                ['move from /<name>', (name) => [{ op: 'move', from: `/${name}`, path: '/y' }]],
                ['copy from /<name>', (name) => [{ op: 'copy', from: `/${name}`, path: '/y' }]],
                ['move to /<name>', (name, first) => [{ op: 'move', from: first, path: `/${name}` }]],
                ['copy to /<name>', (name, first) => [{ op: 'copy', from: first, path: `/${name}` }]],
                ['add /<name>/x', (name) => [{ op: 'add', path: `/${name}/${PROBE}`, value: 2 }], THROUGH],
                ['replace /<name>/x', (name) => [{ op: 'replace', path: `/${name}/${PROBE}`, value: 2 }], THROUGH],
                ['remove /<name>/x', (name) => [{ op: 'remove', path: `/${name}/${PROBE}` }], THROUGH],
                ['test /<name>/x', (name) => [{ op: 'test', path: `/${name}/${PROBE}`, value: 2 }], THROUGH],
                ['move to /<name>/x', (name, first) => [{ op: 'move', from: first, path: `/${name}/${PROBE}` }], THROUGH],
                ['copy to /<name>/x', (name, first) => [{ op: 'copy', from: first, path: `/${name}/${PROBE}` }], THROUGH]
            ];
            const POINTERS = [
                ['getValueByPointer /<name>', (name) => `/${name}`],
                ['getValueByPointer /<name>/x', (name) => `/${name}/${PROBE}`, THROUGH]
            ];

            // The result, with functions and `undefined` kept visible, or the error: a
            // JsonPatchError's name (its message repeats the operation and the document), or
            // any other error's name and message, e.g. a `TypeError` from a missing path
            function outcome(apply) {
                try {
                    return 'ok ' + JSON.stringify(apply(), (key, value) =>
                        typeof value === 'function' ? '<function>' : value === undefined ? '<undefined>' : value);
                } catch (e) {
                    return e instanceof jsonpatch.JsonPatchError ? e.name : `${e.name}: ${e.message}`;
                }
            }

            function patchOutcome(makeDoc, patch, validateOperation) {
                return outcome(() => {
                    const results = jsonpatch.applyPatch(makeDoc(), patch, validateOperation);
                    return {
                        newDocument: results.newDocument,
                        // `JSON.stringify` drops an array's non-index properties, e.g. a written `push`
                        keys: Object.keys(results.newDocument),
                        removed: results.map(result => result.removed)
                    };
                });
            }

            function expectPatchLikeMissing(makeDoc, names, makePatch, through) {
                names.forEach(name => VALIDATE_MODES.forEach(validateOperation => {
                    const missing = patchOutcome(makeDoc, makePatch(MISSING), validateOperation);
                    expect(patchOutcome(makeDoc, makePatch(name), validateOperation))
                        .withContext(`${JSON.stringify(makePatch(name))}, validateOperation: ${validateOperation}`)
                        .toEqual(through && !validateOperation ? throughError(name) : missing.split(MISSING).join(name));
                }));
            }

            function expectPointerLikeMissing(makeDoc, names, makePointer, through) {
                names.forEach(name => {
                    const missing = outcome(() => jsonpatch.getValueByPointer(makeDoc(), makePointer(MISSING)));
                    expect(outcome(() => jsonpatch.getValueByPointer(makeDoc(), makePointer(name))))
                        .withContext(makePointer(name))
                        .toEqual(through ? throughError(name) : missing.split(MISSING).join(name));
                });
            }

            [
                ['on an object, for `constructor`, `toString`, `hasOwnProperty`', () => ({ a: 1 }), '/a', ['constructor', 'toString', 'hasOwnProperty']],
                ['on an array, for `constructor`, `push`', () => [1, 2], '/0', ['constructor', 'push']]
            ].forEach(([title, makeDoc, first, names]) => {
                describe(title, function () {
                    PATCHES.forEach(([patchTitle, makePatch, through]) => {
                        it(patchTitle, function () {
                            expectPatchLikeMissing(makeDoc, names, name => makePatch(name, first), through);
                        });
                    });
                    POINTERS.forEach(([pointerTitle, makePointer, through]) => {
                        it(pointerTitle, function () {
                            expectPointerLikeMissing(makeDoc, names, makePointer, through);
                        });
                    });
                });
            });

            describe('on a primitive value', function () {
                it('add /n/<name>/x on {"n": 1}, for `toFixed`, `constructor`', function () {
                    expectPatchLikeMissing(() => ({ n: 1 }), ['toFixed', 'constructor'],
                        name => [{ op: 'add', path: `/n/${name}/${PROBE}`, value: 2 }], THROUGH);
                });

                it('add /s/<name>/x on {"s": "a"}, for `toString`, `constructor`', function () {
                    expectPatchLikeMissing(() => ({ s: 'a' }), ['toString', 'constructor'],
                        name => [{ op: 'add', path: `/s/${name}/${PROBE}`, value: 2 }], THROUGH);
                });
            });
        });

        describe('nothing shared changes', function () {
            // Assert on the shared objects themselves. How each
            // patch fails is up to 'an inherited property is missing' above.
            function applyIgnoringErrors(makeDoc, patch) {
                VALIDATE_MODES.forEach(validateOperation => {
                    try {
                        jsonpatch.applyPatch(makeDoc(), patch, validateOperation);
                    } catch (e) {
                        // a path through a missing property fails
                    }
                });
            }

            function expectNotAdded(shared) {
                expect(Object.prototype.hasOwnProperty.call(shared, PROBE)).toBe(false);
            }

            describe('through `/constructor`', function () {
                [['Object', Object, 'an object', () => ({})], ['Array', Array, 'an array', () => []]].forEach(([sharedName, shared, docName, makeDoc]) => {
                    it(`should not add a property to \`${sharedName}\`, from ${docName}`, function () {
                        applyIgnoringErrors(makeDoc, [{ op: 'add', path: `/constructor/${PROBE}`, value: 'polluted' }]);
                        expectNotAdded(shared);
                    });

                    it(`should not replace a property of \`${sharedName}\`, from ${docName}`, function () {
                        shared[PROBE] = 'original';
                        applyIgnoringErrors(makeDoc, [{ op: 'replace', path: `/constructor/${PROBE}`, value: 'polluted' }]);
                        expect(shared[PROBE]).toEqual('original');
                    });

                    it(`should not remove a property of \`${sharedName}\`, from ${docName}`, function () {
                        shared[PROBE] = 'original';
                        applyIgnoringErrors(makeDoc, [{ op: 'remove', path: `/constructor/${PROBE}` }]);
                        expect(shared[PROBE]).toEqual('original');
                    });
                });

                it('should not add a property to `Object`, from a nested object', function () {
                    applyIgnoringErrors(() => ({ a: {} }), [{ op: 'add', path: `/a/constructor/${PROBE}`, value: 'polluted' }]);
                    expectNotAdded(Object);
                });

                it('should not add a property to `Function`, through `/constructor/constructor`', function () {
                    applyIgnoringErrors(() => ({}), [{ op: 'add', path: `/constructor/constructor/${PROBE}`, value: 'polluted' }]);
                    expectNotAdded(Function);
                });

                it('should not return `Function` from getValueByPointer, through `/constructor/constructor`', function () {
                    let value;
                    try {
                        value = jsonpatch.getValueByPointer({}, '/constructor/constructor');
                    } catch (e) {
                        // a path through a missing property fails
                    }
                    expect(value).not.toBe(Function);
                });
            });

            describe('through other inherited properties', function () {
                it('should not add a property to `Object.prototype.hasOwnProperty`', function () {
                    // e.g. `/hasOwnProperty/call` would break `Object.prototype.hasOwnProperty.call(...)`
                    applyIgnoringErrors(() => ({}), [{ op: 'add', path: `/hasOwnProperty/${PROBE}`, value: 'polluted' }]);
                    expectNotAdded(Object.prototype.hasOwnProperty);
                });

                it('should not add a property to `Array.prototype.push`', function () {
                    applyIgnoringErrors(() => [], [{ op: 'add', path: `/push/${PROBE}`, value: 'polluted' }]);
                    expectNotAdded(Array.prototype.push);
                });

                it('should not add a property to `Number.prototype.toFixed`', function () {
                    applyIgnoringErrors(() => ({ n: 1 }), [{ op: 'add', path: `/n/toFixed/${PROBE}`, value: 'polluted' }]);
                    expectNotAdded(Number.prototype.toFixed);
                });

                it('should not add a property to `String.prototype.toString`', function () {
                    applyIgnoringErrors(() => ({ s: 'a' }), [{ op: 'add', path: `/s/toString/${PROBE}`, value: 'polluted' }]);
                    expectNotAdded(String.prototype.toString);
                });
            });

            describe('through a value copied or moved into the document', function () {
                it('should not reach `Object` by a copy from `/constructor`, then an add through it', function () {
                    applyIgnoringErrors(() => ({}), [
                        { op: 'copy', from: '/constructor', path: '/x' },
                        { op: 'add', path: `/x/${PROBE}`, value: 'polluted' }
                    ]);
                    expectNotAdded(Object);
                });

                it('should not reach `Object` by a move from `/constructor`, then an add through it', function () {
                    applyIgnoringErrors(() => ({}), [
                        { op: 'move', from: '/constructor', path: '/x' },
                        { op: 'add', path: `/x/${PROBE}`, value: 'polluted' }
                    ]);
                    expectNotAdded(Object);
                });
            });
        });

        describe('own properties with inherited names', function () {
            // document data, not prototype members

            it('should patch through an own `constructor` member', function () {
                VALIDATE_MODES.forEach(validateOperation => {
                    const doc = { a: { constructor: { x: 1 } } };
                    jsonpatch.applyPatch(doc, [{ op: 'replace', path: '/a/constructor/x', value: 2 }], validateOperation);
                    expect(doc.a.constructor.x).withContext(`validateOperation: ${validateOperation}`).toEqual(2);
                });
            });

            it('should read the own `length` of an array and a string', function () {
                expect(jsonpatch.getValueByPointer({ a: [1, 2] }, '/a/length')).toEqual(2);
                expect(jsonpatch.getValueByPointer({ s: 'abc' }, '/s/length')).toEqual(3);
            });
        });

        describe('array indices that 3.1.2 accepted without validation', function () {
            // Not RFC 6901 (leading zeros, an empty token), but read as an index before
            // this fix, so they still are: their element is an own property

            it('should test `/a/01` as `/a/1`', function () {
                expect(() => jsonpatch.applyPatch({ a: [1, 2] }, [{ op: 'test', path: '/a/01', value: 2 }])).not.toThrow();
            });

            it('should return what `replace /a/01` removed', function () {
                const results = jsonpatch.applyPatch({ a: [1, 2] }, [{ op: 'replace', path: '/a/01', value: 9 }]);
                expect(results.newDocument).toEqual({ a: [1, 9] });
                expect(results[0].removed).toEqual(2);
            });

            it('should patch through `/a/01`', function () {
                const doc = jsonpatch.applyPatch({ a: [{ b: 1 }, { b: 2 }] }, [{ op: 'replace', path: '/a/01/b', value: 9 }]).newDocument;
                expect(doc).toEqual({ a: [{ b: 1 }, { b: 9 }] });
            });

            it('should test `/a/` as `/a/0`', function () {
                expect(() => jsonpatch.applyPatch({ a: [1, 2] }, [{ op: 'test', path: '/a/', value: 1 }])).not.toThrow();
            });
        });

        describe('inherited getters', function () {
            // Not part of the document, so never read: not even to find out they're inherited.
            // A getter that returns `undefined` first and an object later would otherwise pass
            // a check and then be walked into.
            [
                [{ op: 'add', path: '/lazy/x', value: 1 }],
                [{ op: 'remove', path: '/lazy' }],
                [{ op: 'replace', path: '/lazy', value: 1 }],
                [{ op: 'test', path: '/lazy', value: 1 }],
                [{ op: 'copy', from: '/lazy', path: '/y' }],
                [{ op: 'move', from: '/lazy', path: '/y' }]
            ].forEach(patch => VALIDATE_MODES.forEach(validateOperation => {
                it(`should not be called by ${JSON.stringify(patch)}, validateOperation: ${validateOperation}`, function () {
                    let calls = 0;
                    class Model {
                        get lazy() {
                            calls++;
                            return calls === 1 ? undefined : {};
                        }
                    }
                    try {
                        jsonpatch.applyPatch(new Model(), patch, validateOperation);
                    } catch (e) {
                        // as for a missing property, some of these fail
                    }
                    expect(calls).toEqual(0);
                });
            }));

            ['/lazy', '/lazy/x'].forEach(pointer => {
                it(`should not be called by getValueByPointer, '${pointer}'`, function () {
                    let calls = 0;
                    class Model {
                        get lazy() {
                            calls++;
                            return calls === 1 ? undefined : {};
                        }
                    }
                    try {
                        jsonpatch.getValueByPointer(new Model(), pointer);
                    } catch (e) {
                        // a path through a missing property fails
                    }
                    expect(calls).toEqual(0);
                });
            });
        });
    });

    describe('with banPrototypeModifications: false', function () {
        it('should reach an inherited property', function () {
            // the documented opt-out
            jsonpatch.applyPatch({}, [{ op: 'add', path: `/constructor/${PROBE}`, value: 'polluted' }], false, true, false);
            expect(Object[PROBE]).toEqual('polluted');
        });

        describe('`copy` and `move` from an inherited property', function () {
            class Person {
                constructor() { this._name = { first: 'Ada' }; }
                get name() { return this._name; }
            }

            it('should copy it', function () {
                const doc = new Person();
                jsonpatch.applyPatch(doc, [{ op: 'copy', from: '/name', path: '/copied' }], false, true, false);
                expect(doc.copied).toEqual({ first: 'Ada' });
            });

            it('should copy from a path through it', function () {
                const doc = new Person();
                jsonpatch.applyPatch(doc, [{ op: 'copy', from: '/name/first', path: '/copied' }], false, true, false);
                expect(doc.copied).toEqual('Ada');
            });

            it('should move it', function () {
                const doc = new Person();
                jsonpatch.applyPatch(doc, [{ op: 'move', from: '/name', path: '/moved' }], false, true, false);
                expect(doc.moved).toEqual({ first: 'Ada' });
            });
        });
    });

    describe('getValueByPointer with banPrototypeAccess', function () {
        it('should not read through an inherited getter by default', function () {
            class Person {
                get name() { return { first: 'Ada' }; }
            }
            expect(() => jsonpatch.getValueByPointer(new Person(), '/name/first')).toThrowError(TypeError, /"name", which is inherited/);
            expect(() => jsonpatch.getValueByPointer(new Person(), '/name/first', true)).toThrowError(TypeError, /"name", which is inherited/);
        });

        it('should read through an inherited getter when set to false', function () {
            class Person {
                get name() { return { first: 'Ada' }; }
            }
            expect(jsonpatch.getValueByPointer(new Person(), '/name/first', false)).toEqual('Ada');
        });
    });
});
