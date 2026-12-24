// One `exports.name = …` line per export, so Node's ES module loader can
// detect the names for `import { applyPatch } from 'fast-json-patch'` and
// `import * as jsonpatch`. A new export of `core` or `duplex` needs its own
// line here too; `helpers` is internal apart from the four names below.
var core = require("./commonjs/core.js");
var duplex = require("./commonjs/duplex.js");
var helpers = require("./commonjs/helpers.js");

exports.JsonPatchError = helpers.PatchError;
exports.deepClone = helpers._deepClone;
exports.getValueByPointer = core.getValueByPointer;
exports.applyOperation = core.applyOperation;
exports.applyPatch = core.applyPatch;
exports.applyReducer = core.applyReducer;
exports.validator = core.validator;
exports.validate = core.validate;
exports._areEquals = core._areEquals;
exports.unobserve = duplex.unobserve;
exports.observe = duplex.observe;
exports.generate = duplex.generate;
exports.compare = duplex.compare;
exports.escapePathComponent = helpers.escapePathComponent;
exports.unescapePathComponent = helpers.unescapePathComponent;
