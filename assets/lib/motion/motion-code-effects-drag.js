(function(global, factory) {
	typeof exports === "object" && typeof module !== "undefined" ? factory(exports) : typeof define === "function" && define.amd ? define(["exports"], factory) : (global = typeof globalThis !== "undefined" ? globalThis : global || self, factory(global.Motion = {}));
})(this, function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	//#region node_modules/motion/node_modules/motion-utils/dist/es/array.mjs
	function addUniqueItem(arr, item) {
		if (arr.indexOf(item) === -1) arr.push(item);
	}
	function removeItem(arr, item) {
		const index = arr.indexOf(item);
		if (index > -1) arr.splice(index, 1);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/clamp.mjs
	var clamp = (min, max, v) => {
		if (v > max) return max;
		if (v < min) return min;
		return v;
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/format-error-message.mjs
	function formatErrorMessage(message, errorCode) {
		return errorCode ? `${message}. For more information and steps for solving, visit https://motion.dev/troubleshooting/${errorCode}` : message;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/errors.mjs
	var warning = () => {};
	var invariant = () => {};
	if (typeof process !== "undefined" && process.env.NODE_ENV !== "production") {
		warning = (check, message, errorCode) => {
			if (!check && typeof console !== "undefined") console.warn(formatErrorMessage(message, errorCode));
		};
		invariant = (check, message, errorCode) => {
			if (!check) throw new Error(formatErrorMessage(message, errorCode));
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/global-config.mjs
	var MotionGlobalConfig = {};
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/is-numerical-string.mjs
	/**
	* Check if value is a numerical string, ie a string that is purely a number eg "100" or "-100.1"
	*/
	var isNumericalString = (v) => /^-?(?:\d+(?:\.\d+)?|\.\d+)$/u.test(v);
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/is-object.mjs
	var isObject = (value) => typeof value === "object" && value !== null;
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/is-zero-value-string.mjs
	/**
	* Check if the value is a zero value string like "0px" or "0%"
	*/
	var isZeroValueString = (v) => /^0[^.\s]+$/u.test(v);
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/memo.mjs
	/*#__NO_SIDE_EFFECTS__*/
	function memo(callback) {
		let result;
		return () => {
			if (result === void 0) result = callback();
			return result;
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/noop.mjs
	var noop = /* @__NO_SIDE_EFFECTS__ */ (any) => any;
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/pipe.mjs
	/**
	* Pipe
	* Compose other transformers to run linearily
	* pipe(min(20), max(40))
	* @param  {...functions} transformers
	* @return {function}
	*/
	var pipe = (...transformers) => transformers.reduce((a, b) => (v) => b(a(v)));
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/progress.mjs
	var progress = /* @__NO_SIDE_EFFECTS__ */ (from, to, value) => {
		const range = to - from;
		return range ? (value - from) / range : 1;
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/subscription-manager.mjs
	var SubscriptionManager = class {
		constructor() {
			this.subscriptions = [];
		}
		add(handler) {
			addUniqueItem(this.subscriptions, handler);
			return () => this.remove(handler);
		}
		remove(handler) {
			removeItem(this.subscriptions, handler);
		}
		notify(a, b, c) {
			const numSubscriptions = this.subscriptions.length;
			if (!numSubscriptions) return;
			if (numSubscriptions === 1)
 /**
			* If there's only a single handler we can just call it without invoking a loop.
			*/
			this.subscriptions[0](a, b, c);
			else for (let i = 0; i < numSubscriptions; i++) {
				/**
				* Check whether the handler exists before firing as it's possible
				* the subscriptions were modified during this loop running.
				*/
				const handler = this.subscriptions[i];
				handler && handler(a, b, c);
			}
		}
		getSize() {
			return this.subscriptions.length;
		}
		clear() {
			this.subscriptions.length = 0;
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/time-conversion.mjs
	/**
	* Converts seconds to milliseconds
	*
	* @param seconds - Time in seconds.
	* @return milliseconds - Converted time in milliseconds.
	*/
	var secondsToMilliseconds = /* @__NO_SIDE_EFFECTS__ */ (seconds) => seconds * 1e3;
	var millisecondsToSeconds = /* @__NO_SIDE_EFFECTS__ */ (milliseconds) => milliseconds / 1e3;
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/velocity-per-second.mjs
	var velocityPerSecond = /* @__NO_SIDE_EFFECTS__ */ (velocity, frameDuration) => frameDuration ? velocity * (1e3 / frameDuration) : 0;
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/warn-once.mjs
	var warned = /* @__PURE__ */ new Set();
	function warnOnce(condition, message, errorCode) {
		if (condition || warned.has(message)) return;
		console.warn(formatErrorMessage(message, errorCode));
		warned.add(message);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/wrap.mjs
	var wrap = (min, max, v) => {
		const rangeSize = max - min;
		return ((v - min) % rangeSize + rangeSize) % rangeSize + min;
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/easing/cubic-bezier.mjs
	var calcBezier = (t, a1, a2) => t * (3 * (1 - t) * ((1 - t) * a1 + t * a2) + t * t);
	/*#__NO_SIDE_EFFECTS__*/
	function cubicBezier(mX1, mY1, mX2, mY2) {
		if (mX1 === mY1 && mX2 === mY2) return noop;
		return (x) => {
			let lowerBound = 0;
			let upperBound = 1;
			let t = x;
			for (let i = 0;; i++) {
				if (!(t >= lowerBound && t <= upperBound)) t = (lowerBound + upperBound) / 2;
				const currentX = calcBezier(t, mX1, mX2) - x;
				if (currentX * currentX < 1e-28 || i === 40) break;
				currentX > 0 ? upperBound = t : lowerBound = t;
				t -= currentX * 1e-7 / (calcBezier(t + 1e-7, mX1, mX2) - x - currentX);
			}
			return calcBezier(t, mY1, mY2);
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/easing/modifiers/mirror.mjs
	var mirrorEasing = /* @__NO_SIDE_EFFECTS__ */ (easing) => (p) => p <= .5 ? easing(2 * p) / 2 : (2 - easing(2 * (1 - p))) / 2;
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/easing/modifiers/reverse.mjs
	var reverseEasing = /* @__NO_SIDE_EFFECTS__ */ (easing) => (p) => 1 - easing(1 - p);
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/easing/back.mjs
	var backOut = /*@__PURE__*/ cubicBezier(.33, 1.53, .69, .99);
	var backIn = /*@__PURE__*/ reverseEasing(backOut);
	var backInOut = /*@__PURE__*/ mirrorEasing(backIn);
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/easing/anticipate.mjs
	var anticipate = (p) => p >= 1 ? 1 : (p *= 2) < 1 ? .5 * backIn(p) : .5 * (2 - Math.pow(2, -10 * (p - 1)));
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/easing/circ.mjs
	var circIn = (p) => 1 - Math.sin(Math.acos(p));
	var circOut = /* @__PURE__ */ reverseEasing(circIn);
	var circInOut = /* @__PURE__ */ mirrorEasing(circIn);
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/easing/ease.mjs
	var easeIn = /*@__PURE__*/ cubicBezier(.42, 0, 1, 1);
	var easeOut = /*@__PURE__*/ cubicBezier(0, 0, .58, 1);
	var easeInOut = /*@__PURE__*/ cubicBezier(.42, 0, .58, 1);
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/easing/steps.mjs
	/*#__NO_SIDE_EFFECTS__*/
	function steps(numSteps, direction = "end") {
		return (progress) => {
			progress = direction === "end" ? Math.min(progress, .999) : Math.max(progress, .001);
			const expanded = progress * numSteps;
			return clamp(0, 1, (direction === "end" ? Math.floor(expanded) : Math.ceil(expanded)) / numSteps);
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/easing/utils/is-easing-array.mjs
	var isEasingArray = /* @__NO_SIDE_EFFECTS__ */ (ease) => {
		return Array.isArray(ease) && typeof ease[0] !== "number";
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/easing/utils/get-easing-for-segment.mjs
	/*#__NO_SIDE_EFFECTS__*/
	function getEasingForSegment(easing, i) {
		return /* @__PURE__ */ isEasingArray(easing) ? easing[wrap(0, easing.length, i)] : easing;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/easing/utils/is-bezier-definition.mjs
	var isBezierDefinition = /* @__NO_SIDE_EFFECTS__ */ (easing) => Array.isArray(easing) && typeof easing[0] === "number";
	//#endregion
	//#region node_modules/motion/node_modules/motion-utils/dist/es/easing/utils/map.mjs
	var easingLookup = {
		linear: noop,
		easeIn,
		easeInOut,
		easeOut,
		circIn,
		circInOut,
		circOut,
		backIn,
		backInOut,
		backOut,
		anticipate
	};
	var isValidEasing = (easing) => {
		return typeof easing === "string";
	};
	var easingDefinitionToFunction = (definition) => {
		if (/* @__PURE__ */ isBezierDefinition(definition)) {
			typeof process !== "undefined" && process.env.NODE_ENV !== "production" && invariant(definition.length === 4, `Cubic bezier arrays must contain four numerical values.`, "cubic-bezier-length");
			const [x1, y1, x2, y2] = definition;
			return /* @__PURE__ */ cubicBezier(x1, y1, x2, y2);
		} else if (isValidEasing(definition)) {
			typeof process !== "undefined" && process.env.NODE_ENV !== "production" && invariant(easingLookup[definition] !== void 0, `Invalid easing type '${definition}'`, "invalid-easing-type");
			return easingLookup[definition];
		}
		return definition;
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/frameloop/frame-data.mjs
	/**
	* The frameloop's state, kept apart from the frameloop itself so that
	* reading it doesn't bundle the scheduler.
	*/
	var frameData = {
		delta: 0,
		timestamp: 0,
		isProcessing: false
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/frameloop/sync-time.mjs
	var now;
	function clearTime() {
		now = void 0;
	}
	/**
	* An eventloop-synchronous alternative to performance.now().
	*
	* Ensures that time measurements remain consistent within a synchronous context.
	* Usually calling performance.now() twice within the same synchronous context
	* will return different values which isn't useful for animations when we're usually
	* trying to sync animations to the same frame.
	*/
	var time = {
		now: () => {
			if (now === void 0) time.set(frameData.isProcessing || MotionGlobalConfig.useManualTiming ? frameData.timestamp : performance.now());
			return now;
		},
		set: (newTime) => {
			now = newTime;
			queueMicrotask(clearTime);
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/utils/sanitize.mjs
	var sanitize = (v) => Math.round(v * 1e5) / 1e5;
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/utils/is-css-variable.mjs
	var checkStringStartsWith = (token) => (key) => typeof key === "string" && key.startsWith(token);
	var isCSSVariableName = /*@__PURE__*/ checkStringStartsWith("--");
	var startsAsVariableToken = /*@__PURE__*/ checkStringStartsWith("var(--");
	var isCSSVariableToken = (value) => {
		if (!startsAsVariableToken(value)) return false;
		return singleCssVariableRegex.test(value.split("/*")[0].trim());
	};
	var singleCssVariableRegex = /var\(--(?:[\w-]+\s*|[\w-]+\s*,(?:\s*[^)(\s]|\s*\((?:[^)(]|\([^)(]*\))*\))+\s*)\)$/iu;
	/**
	* Check if a value contains a CSS variable anywhere (e.g. inside calc()).
	* Unlike isCSSVariableToken which checks if the value IS a var() token,
	* this checks if the value CONTAINS var() somewhere in the string.
	*/
	function containsCSSVariable(value) {
		if (typeof value !== "string") return false;
		return value.split("/*")[0].includes("var(--");
	}
	//#endregion
	//#region \0@oxc-project+runtime@0.140.0/helpers/esm/typeof.js
	function _typeof(o) {
		"@babel/helpers - typeof";
		return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function(o) {
			return typeof o;
		} : function(o) {
			return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o;
		}, _typeof(o);
	}
	//#endregion
	//#region \0@oxc-project+runtime@0.140.0/helpers/esm/toPrimitive.js
	function toPrimitive(t, r) {
		if ("object" != _typeof(t) || !t) return t;
		var e = t[Symbol.toPrimitive];
		if (void 0 !== e) {
			var i = e.call(t, r || "default");
			if ("object" != _typeof(i)) return i;
			throw new TypeError("@@toPrimitive must return a primitive value.");
		}
		return ("string" === r ? String : Number)(t);
	}
	//#endregion
	//#region \0@oxc-project+runtime@0.140.0/helpers/esm/toPropertyKey.js
	function toPropertyKey(t) {
		var i = toPrimitive(t, "string");
		return "symbol" == _typeof(i) ? i : i + "";
	}
	//#endregion
	//#region \0@oxc-project+runtime@0.140.0/helpers/esm/defineProperty.js
	function _defineProperty(e, r, t) {
		return (r = toPropertyKey(r)) in e ? Object.defineProperty(e, r, {
			value: t,
			enumerable: !0,
			configurable: !0,
			writable: !0
		}) : e[r] = t, e;
	}
	//#endregion
	//#region \0@oxc-project+runtime@0.140.0/helpers/esm/objectSpread2.js
	function ownKeys(e, r) {
		var t = Object.keys(e);
		if (Object.getOwnPropertySymbols) {
			var o = Object.getOwnPropertySymbols(e);
			r && (o = o.filter(function(r) {
				return Object.getOwnPropertyDescriptor(e, r).enumerable;
			})), t.push.apply(t, o);
		}
		return t;
	}
	function _objectSpread2(e) {
		for (var r = 1; r < arguments.length; r++) {
			var t = null != arguments[r] ? arguments[r] : {};
			r % 2 ? ownKeys(Object(t), !0).forEach(function(r) {
				_defineProperty(e, r, t[r]);
			}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(t)) : ownKeys(Object(t)).forEach(function(r) {
				Object.defineProperty(e, r, Object.getOwnPropertyDescriptor(t, r));
			});
		}
		return e;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/numbers/index.mjs
	var number = {
		test: (v) => typeof v === "number",
		parse: parseFloat,
		transform: (v) => v
	};
	var alpha = _objectSpread2(_objectSpread2({}, number), {}, { transform: (v) => clamp(0, 1, v) });
	var scale = _objectSpread2(_objectSpread2({}, number), {}, { default: 1 });
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/utils/float-regex.mjs
	var floatRegex = /-?(?:\d+(?:\.\d+)?|\.\d+)/gu;
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/utils/is-nullish.mjs
	function isNullish(v) {
		return v == null;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/utils/single-color-regex.mjs
	var singleColorRegex = /^(?:#[\da-f]{3,8}|(?:rgb|hsl)a?\((?:-?[\d.]+%?[,\s]+){2}-?[\d.]+%?\s*(?:[,/]\s*)?(?:\b\d+(?:\.\d+)?|\.\d+)?%?\))$/iu;
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/color/utils.mjs
	/**
	* Returns true if the provided string is a color, ie rgba(0,0,0,0) or #000,
	* but false if a number or multiple colors
	*/
	var isColorString = (type, testProp) => (v) => {
		return Boolean(typeof v === "string" && singleColorRegex.test(v) && v.startsWith(type) || testProp && !isNullish(v) && Object.prototype.hasOwnProperty.call(v, testProp));
	};
	var splitColor = (aName, bName, cName) => (v) => {
		if (typeof v !== "string") return v;
		const [a, b, c, alpha] = v.match(floatRegex);
		return {
			[aName]: parseFloat(a),
			[bName]: parseFloat(b),
			[cName]: parseFloat(c),
			alpha: alpha !== void 0 ? parseFloat(alpha) : 1
		};
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/color/rgba.mjs
	var clampRgbUnit = (v) => clamp(0, 255, v);
	var rgbUnit = _objectSpread2(_objectSpread2({}, number), {}, { transform: (v) => Math.round(clampRgbUnit(v)) });
	var rgba = {
		test: /*@__PURE__*/ isColorString("rgb", "red"),
		parse: /*@__PURE__*/ splitColor("red", "green", "blue"),
		transform: ({ red, green, blue, alpha: alpha$1 = 1 }) => "rgba(" + rgbUnit.transform(red) + ", " + rgbUnit.transform(green) + ", " + rgbUnit.transform(blue) + ", " + sanitize(alpha.transform(alpha$1)) + ")"
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/color/hex.mjs
	/**
	* #FF0000 has two characters per channel, #F00 one, which is doubled.
	*/
	var channel = (v, i, size) => {
		const c = v.substring(1 + i * size, 1 + (i + 1) * size);
		return size > 1 ? c : c + c;
	};
	function parseHex(v) {
		const size = v.length > 5 ? 2 : 1;
		const alpha = channel(v, 3, size);
		return {
			red: parseInt(channel(v, 0, size), 16),
			green: parseInt(channel(v, 1, size), 16),
			blue: parseInt(channel(v, 2, size), 16),
			alpha: alpha ? parseInt(alpha, 16) / 255 : 1
		};
	}
	var hex = {
		test: /*@__PURE__*/ isColorString("#"),
		parse: parseHex,
		transform: rgba.transform
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/numbers/units.mjs
	var createUnitType = /* @__NO_SIDE_EFFECTS__ */ (unit) => ({
		test: (v) => typeof v === "string" && v.endsWith(unit) && v.split(" ").length === 1,
		parse: parseFloat,
		transform: (v) => `${v}${unit}`
	});
	var degrees = /*@__PURE__*/ createUnitType("deg");
	var percent = /*@__PURE__*/ createUnitType("%");
	var px = /*@__PURE__*/ createUnitType("px");
	var vh = /*@__PURE__*/ createUnitType("vh");
	var vw = /*@__PURE__*/ createUnitType("vw");
	var progressPercentage = /*@__PURE__*/ (() => _objectSpread2(_objectSpread2({}, percent), {}, {
		parse: (v) => percent.parse(v) / 100,
		transform: (v) => percent.transform(v * 100)
	}))();
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/color/hsla.mjs
	var hsla = {
		test: /*@__PURE__*/ isColorString("hsl", "hue"),
		parse: /*@__PURE__*/ splitColor("hue", "saturation", "lightness"),
		transform: ({ hue, saturation, lightness, alpha: alpha$1 = 1 }) => {
			return "hsla(" + Math.round(hue) + ", " + percent.transform(sanitize(saturation)) + ", " + percent.transform(sanitize(lightness)) + ", " + sanitize(alpha.transform(alpha$1)) + ")";
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/color/index.mjs
	var color = {
		test: (v) => rgba.test(v) || hex.test(v) || hsla.test(v),
		parse: (v) => {
			if (rgba.test(v)) return rgba.parse(v);
			else if (hsla.test(v)) return hsla.parse(v);
			else return hex.parse(v);
		},
		transform: (v) => {
			return typeof v === "string" ? v : v.hasOwnProperty("red") ? rgba.transform(v) : hsla.transform(v);
		},
		getAnimatableNone: (v) => {
			const parsed = color.parse(v);
			parsed.alpha = 0;
			return color.transform(parsed);
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/utils/color-regex.mjs
	var colorRegex = /(?:#[\da-f]{3,8}|(?:rgb|hsl)a?\((?:-?[\d.]+%?[,\s]+){2}-?[\d.]+%?\s*(?:[,/]\s*)?(?:\b\d+(?:\.\d+)?|\.\d+)?%?\))/giu;
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/complex/index.mjs
	/**
	* Non-global copies of the token regexes so test() can use .test()
	* (no match array, stops at the first token) without lastIndex state.
	*/
	var hasFloat = /*@__PURE__*/ new RegExp(floatRegex.source);
	var hasColor = /*@__PURE__*/ new RegExp(colorRegex.source, "i");
	function test(v) {
		return isNaN(v) && typeof v === "string" && (hasFloat.test(v) || hasColor.test(v));
	}
	var NUMBER_TOKEN = "number";
	var COLOR_TOKEN = "color";
	var VAR_TOKEN = "var";
	var VAR_FUNCTION_TOKEN = "var(";
	var SPLIT_TOKEN = "${}";
	var complexRegex = /var\s*\(\s*--(?:[\w-]+\s*|[\w-]+\s*,(?:\s*[^)(\s]|\s*\((?:[^)(]|\([^)(]*\))*\))+\s*)\)|#[\da-f]{3,8}|(?:rgb|hsl)a?\((?:-?[\d.]+%?[,\s]+){2}-?[\d.]+%?\s*(?:[,/]\s*)?(?:\b\d+(?:\.\d+)?|\.\d+)?%?\)|-?(?:\d+(?:\.\d+)?|\.\d+)(?![a-z]*\()/giu;
	/**
	* Whether analyseComplexValue(value) would find any values, without
	* tokenising the string. CSS variables are resolved before this is
	* used, so it's enough to look for a number or a color.
	*/
	function hasComplexValues(value) {
		const asString = value.toString();
		return hasFloat.test(asString) || hasColor.test(asString);
	}
	function analyseComplexValue(value) {
		const originalValue = value.toString();
		const values = [];
		const indexes = {
			color: [],
			number: [],
			var: []
		};
		const types = [];
		let i = 0;
		return {
			values,
			split: originalValue.replace(complexRegex, (parsedValue) => {
				if (color.test(parsedValue)) {
					indexes.color.push(i);
					types.push(COLOR_TOKEN);
					values.push(color.parse(parsedValue));
				} else if (parsedValue.startsWith(VAR_FUNCTION_TOKEN)) {
					indexes.var.push(i);
					types.push(VAR_TOKEN);
					values.push(parsedValue);
				} else {
					indexes.number.push(i);
					types.push(NUMBER_TOKEN);
					values.push(parseFloat(parsedValue));
				}
				++i;
				return SPLIT_TOKEN;
			}).split(SPLIT_TOKEN),
			indexes,
			types
		};
	}
	function parseComplexValue(v) {
		return analyseComplexValue(v).values;
	}
	function buildTransformer({ split, types }) {
		const numSections = split.length;
		return (v) => {
			let output = "";
			for (let i = 0; i < numSections; i++) {
				output += split[i];
				if (v[i] !== void 0) {
					const type = types[i];
					if (type === NUMBER_TOKEN) output += sanitize(v[i]);
					else if (type === COLOR_TOKEN) output += color.transform(v[i]);
					else output += v[i];
				}
			}
			return output;
		};
	}
	function createTransformer(source) {
		return buildTransformer(analyseComplexValue(source));
	}
	var convertNumbersToZero = (v) => typeof v === "number" ? 0 : color.test(v) ? color.getAnimatableNone(v) : v;
	/**
	* Convert a parsed value to its zero equivalent, but preserve numbers
	* that act as divisors in CSS calc() expressions.
	*
	* analyseComplexValue extracts numbers from CSS strings and puts the
	* surrounding text into a `split` template array. For example:
	*   "calc(var(--gap) / 5)"  →  values: [var(--gap), 5]
	*                               split:  ["calc(", " / ", ")"]
	*
	* When building a zero-equivalent for animation, naively zeroing all
	* numbers turns the divisor into 0 → "calc(var(--gap) / 0)" → NaN.
	* We detect this by checking whether the text preceding a number
	* (split[i]) ends with "/" — the CSS calc division operator.
	*/
	var convertToZero = (value, splitBefore) => {
		if (typeof value === "number") return (splitBefore === null || splitBefore === void 0 ? void 0 : splitBefore.trim().endsWith("/")) ? value : 0;
		return convertNumbersToZero(value);
	};
	function getAnimatableNone$1(v) {
		const info = analyseComplexValue(v);
		return buildTransformer(info)(info.values.map((value, i) => convertToZero(value, info.split[i])));
	}
	var complex = {
		test,
		parse: parseComplexValue,
		createTransformer,
		getAnimatableNone: getAnimatableNone$1
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/color/hsla-to-rgba.mjs
	function hueToRgb(p, q, t) {
		if (t < 0) t += 1;
		if (t > 1) t -= 1;
		if (t < 1 / 6) return p + (q - p) * 6 * t;
		if (t < 1 / 2) return q;
		if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
		return p;
	}
	function hslaToRgba({ hue, saturation, lightness, alpha }) {
		hue /= 360;
		saturation /= 100;
		lightness /= 100;
		let red = 0;
		let green = 0;
		let blue = 0;
		if (!saturation) red = green = blue = lightness;
		else {
			const q = lightness < .5 ? lightness * (1 + saturation) : lightness + saturation - lightness * saturation;
			const p = 2 * lightness - q;
			red = hueToRgb(p, q, hue + 1 / 3);
			green = hueToRgb(p, q, hue);
			blue = hueToRgb(p, q, hue - 1 / 3);
		}
		return {
			red: Math.round(red * 255),
			green: Math.round(green * 255),
			blue: Math.round(blue * 255),
			alpha
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/mix/immediate.mjs
	function mixImmediate(a, b) {
		return (p) => p > 0 ? b : a;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/mix/number.mjs
	var mixNumber$1 = (from, to, progress) => {
		return from + (to - from) * progress;
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/mix/color.mjs
	var mixLinearColor = (from, to, v) => {
		const fromExpo = from * from;
		const expo = v * (to * to - fromExpo) + fromExpo;
		return expo < 0 ? 0 : Math.sqrt(expo);
	};
	var colorTypes = [
		hex,
		rgba,
		hsla
	];
	var getColorType = (v) => colorTypes.find((type) => type.test(v));
	function asRGBA(color) {
		const type = getColorType(color);
		if (!type) {
			process.env.NODE_ENV !== "production" && warning(false, `'${color}' is not an animatable color. Use the equivalent color code instead.`, "color-not-animatable");
			return false;
		}
		let model = type.parse(color);
		if (type === hsla) model = hslaToRgba(model);
		return model;
	}
	var mixColor = (from, to) => {
		const fromRGBA = asRGBA(from);
		const toRGBA = asRGBA(to);
		if (!fromRGBA || !toRGBA) return mixImmediate(from, to);
		const blended = _objectSpread2({}, fromRGBA);
		return (v) => {
			blended.red = mixLinearColor(fromRGBA.red, toRGBA.red, v);
			blended.green = mixLinearColor(fromRGBA.green, toRGBA.green, v);
			blended.blue = mixLinearColor(fromRGBA.blue, toRGBA.blue, v);
			blended.alpha = mixNumber$1(fromRGBA.alpha, toRGBA.alpha, v);
			return rgba.transform(blended);
		};
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/mix/visibility.mjs
	var invisibleValues = /* @__PURE__ */ new Set(["none", "hidden"]);
	/**
	* Returns a function that, when provided a progress value between 0 and 1,
	* will return the "none" or "hidden" string only when the progress is that of
	* the origin or target.
	*/
	function mixVisibility(origin, target) {
		if (invisibleValues.has(origin)) return (p) => p <= 0 ? origin : target;
		else return (p) => p >= 1 ? target : origin;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/mix/complex.mjs
	function mixNumber(a, b) {
		return (p) => mixNumber$1(a, b, p);
	}
	function getMixer(a) {
		if (typeof a === "number") return mixNumber;
		else if (typeof a === "string") return isCSSVariableToken(a) ? mixImmediate : color.test(a) ? mixColor : mixComplex;
		else if (Array.isArray(a)) return mixArray;
		else if (typeof a === "object") return color.test(a) ? mixColor : mixObject;
		return mixImmediate;
	}
	function mixArray(a, b) {
		const output = [...a];
		const numValues = output.length;
		const blendValue = a.map((v, i) => getMixer(v)(v, b[i]));
		return (p) => {
			for (let i = 0; i < numValues; i++) output[i] = blendValue[i](p);
			return output;
		};
	}
	function mixObject(a, b) {
		const output = _objectSpread2(_objectSpread2({}, a), b);
		const blendValue = {};
		for (const key in output) if (a[key] !== void 0 && b[key] !== void 0) blendValue[key] = getMixer(a[key])(a[key], b[key]);
		return (v) => {
			for (const key in blendValue) output[key] = blendValue[key](v);
			return output;
		};
	}
	function matchOrder(origin, target) {
		const orderedOrigin = [];
		const pointers = {
			color: 0,
			var: 0,
			number: 0
		};
		for (let i = 0; i < target.values.length; i++) {
			var _origin$values$origin;
			const type = target.types[i];
			const originIndex = origin.indexes[type][pointers[type]];
			orderedOrigin[i] = (_origin$values$origin = origin.values[originIndex]) !== null && _origin$values$origin !== void 0 ? _origin$values$origin : 0;
			pointers[type]++;
		}
		return orderedOrigin;
	}
	var mixComplex = (origin, target) => {
		const originStats = analyseComplexValue(origin);
		const targetStats = analyseComplexValue(target);
		if (originStats.indexes.var.length === targetStats.indexes.var.length && originStats.indexes.color.length === targetStats.indexes.color.length && originStats.indexes.number.length >= targetStats.indexes.number.length) {
			if (invisibleValues.has(origin) && !targetStats.values.length || invisibleValues.has(target) && !originStats.values.length) return mixVisibility(origin, target);
			return pipe(mixArray(matchOrder(originStats, targetStats), targetStats.values), buildTransformer(targetStats));
		} else {
			process.env.NODE_ENV !== "production" && warning(true, `Complex values '${origin}' and '${target}' too different to mix. Ensure all colors are of the same type, and that each contains the same quantity of number and color values. Falling back to instant transition.`, "complex-values-different");
			return mixImmediate(origin, target);
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/mix/index.mjs
	/**
	* A single number with an optional unit, e.g. "50%", "-10px", ".5em".
	* Exponents don't match, so they fall through to the complex mixer.
	*/
	var unitValue = /^(-?(?:\d+(?:\.\d*)?|\.\d+))([a-z%]*)$/iu;
	/**
	* Most CSS values Motion mixes are a single number with a unit. Mixing
	* these directly produces the same output as the complex mixer
	* ("25%", "0.33333px") without tokenising both strings.
	*/
	function mixUnit(from, to) {
		const a = unitValue.exec(from);
		if (!a) return;
		const b = unitValue.exec(to);
		if (!b || a[2] !== b[2]) return;
		const unit = a[2];
		const origin = parseFloat(a[1]);
		const target = parseFloat(b[1]);
		return (p) => sanitize(mixNumber$1(origin, target, p)) + unit;
	}
	function mix(from, to, p) {
		if (typeof from === "number" && typeof to === "number" && typeof p === "number") return mixNumber$1(from, to, p);
		if (typeof from === "string" && typeof to === "string") {
			const mixer = mixUnit(from, to);
			if (mixer) return mixer;
		}
		return getMixer(from)(from, to);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/frameloop/order.mjs
	var stepsOrder = [
		"setup",
		"read",
		"resolveKeyframes",
		"preUpdate",
		"update",
		"preRender",
		"render",
		"postRender"
	];
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/frameloop/render-step.mjs
	function createRenderStep(runNextFrame) {
		/**
		* We create and reuse two queues, one to queue jobs for the current frame
		* and one for the next. We reuse to avoid triggering GC after x frames.
		*/
		let thisFrame = /* @__PURE__ */ new Set();
		let nextFrame = /* @__PURE__ */ new Set();
		/**
		* Track whether we're currently processing jobs in this step. This way
		* we can decide whether to schedule new jobs for this frame or next.
		*/
		let isProcessing = false;
		let flushNextFrame = false;
		/**
		* The callback currently running. If it schedules itself with `immediate`
		* it's left in place, so as before it doesn't run again this step.
		*/
		let running;
		/**
		* A set of processes which were marked keepAlive when scheduled.
		* A keepAlive process is always also held by a frame queue until
		* it's cancelled, so a Set has the same lifetime semantics as a
		* WeakSet here while being considerably faster to query every frame.
		*/
		const toKeepAlive = /* @__PURE__ */ new Set();
		let latestFrameData = {
			delta: 0,
			timestamp: 0,
			isProcessing: false
		};
		function triggerCallback(callback) {
			if (toKeepAlive.has(callback)) {
				nextFrame.add(callback);
				runNextFrame();
			}
			(running = callback)(latestFrameData);
		}
		const step = {
			/**
			* Schedule a process to run on the next frame.
			*/
			schedule: (callback, keepAlive = false, immediate = false) => {
				const addToCurrentFrame = immediate && isProcessing;
				const queue = addToCurrentFrame ? thisFrame : nextFrame;
				if (keepAlive) toKeepAlive.add(callback);
				/**
				* A callback scheduled with `immediate` during processing may
				* already have run this step (for instance, a value it reads was
				* changed by a later callback). Re-adding moves it to the end of
				* the queue, so it runs again. The running callback is excluded,
				* so one that re-schedules itself can't loop forever.
				*/
				addToCurrentFrame && callback !== running && queue.delete(callback);
				queue.add(callback);
				return callback;
			},
			/**
			* Cancel the provided callback from running on the next frame.
			*/
			cancel: (callback) => {
				nextFrame.delete(callback);
				toKeepAlive.delete(callback);
			},
			/**
			* Execute all schedule callbacks.
			*/
			process: (frameData) => {
				latestFrameData = frameData;
				/**
				* If we're already processing we've probably been triggered by a flushSync
				* inside an existing process. Instead of executing, mark flushNextFrame
				* as true and ensure we flush the following frame at the end of this one.
				*/
				if (isProcessing) {
					flushNextFrame = true;
					return;
				}
				isProcessing = true;
				const prevFrame = thisFrame;
				thisFrame = nextFrame;
				nextFrame = prevFrame;
				thisFrame.forEach(triggerCallback);
				thisFrame.clear();
				running = void 0;
				isProcessing = false;
				if (flushNextFrame) {
					flushNextFrame = false;
					step.process(frameData);
				}
			}
		};
		return step;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/frameloop/batcher.mjs
	var maxElapsed$1 = 40;
	function createRenderBatcher(scheduleNextBatch, allowKeepAlive, state = {
		delta: 0,
		timestamp: 0,
		isProcessing: false
	}) {
		let runNextFrame = false;
		let useDefaultElapsed = true;
		const flagRunNextFrame = () => runNextFrame = true;
		const steps = stepsOrder.reduce((acc, key) => {
			acc[key] = createRenderStep(flagRunNextFrame);
			return acc;
		}, {});
		const { setup, read, resolveKeyframes, preUpdate, update, preRender, render, postRender } = steps;
		const processBatch = () => {
			const useManualTiming = MotionGlobalConfig.useManualTiming;
			const timestamp = useManualTiming ? state.timestamp : performance.now();
			runNextFrame = false;
			if (!useManualTiming) state.delta = useDefaultElapsed ? 1e3 / 60 : Math.max(Math.min(timestamp - state.timestamp, maxElapsed$1), 1);
			state.timestamp = timestamp;
			state.isProcessing = true;
			setup.process(state);
			read.process(state);
			resolveKeyframes.process(state);
			preUpdate.process(state);
			update.process(state);
			preRender.process(state);
			render.process(state);
			postRender.process(state);
			state.isProcessing = false;
			if (runNextFrame && allowKeepAlive) {
				useDefaultElapsed = false;
				scheduleNextBatch(processBatch);
			}
		};
		const wake = () => {
			runNextFrame = true;
			useDefaultElapsed = true;
			if (!state.isProcessing) scheduleNextBatch(processBatch);
		};
		const schedule = stepsOrder.reduce((acc, key) => {
			const step = steps[key];
			acc[key] = (process, keepAlive = false, immediate = false) => {
				if (!runNextFrame) wake();
				return step.schedule(process, keepAlive, immediate);
			};
			return acc;
		}, {});
		const cancel = (process) => {
			for (let i = 0; i < stepsOrder.length; i++) steps[stepsOrder[i]].cancel(process);
		};
		return {
			schedule,
			cancel,
			state,
			steps
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/frameloop/frame.mjs
	var { schedule: frame, cancel: cancelFrame, steps: frameSteps } = /* @__PURE__ */ createRenderBatcher(typeof requestAnimationFrame !== "undefined" ? requestAnimationFrame : noop, true, frameData);
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/drivers/frame.mjs
	var frameloopDriver = (update) => {
		const passTimestamp = ({ timestamp }) => update(timestamp);
		return {
			start: (keepAlive = true) => frame.update(passTimestamp, keepAlive),
			stop: () => cancelFrame(passTimestamp),
			/**
			* If we're processing this frame we can use the
			* framelocked timestamp to keep things in sync.
			*/
			now: () => frameData.isProcessing ? frameData.timestamp : time.now()
		};
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/waapi/utils/linear.mjs
	var generateLinearEasing = (easing, duration, resolution = 10) => {
		let points = "";
		const numPoints = Math.max(Math.round(duration / resolution), 2);
		for (let i = 0; i < numPoints; i++) points += Math.round(easing(i / (numPoints - 1)) * 1e4) / 1e4 + ", ";
		return `linear(${points.substring(0, points.length - 2)})`;
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/generators/utils/calc-duration.mjs
	/**
	* Implement a practical max duration for keyframe generation
	* to prevent infinite loops
	*/
	var maxGeneratorDuration = 2e4;
	function calcGeneratorDuration(generator, timeStep = 50, maxDuration = maxGeneratorDuration, keyframes) {
		let duration = 0;
		let state = generator.next(duration);
		keyframes === null || keyframes === void 0 || keyframes.push(state.value);
		while (!state.done && duration < maxDuration) {
			duration += timeStep;
			state = generator.next(duration);
			keyframes === null || keyframes === void 0 || keyframes.push(state.value);
		}
		return duration >= maxDuration ? Infinity : duration;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/generators/utils/create-generator-easing.mjs
	/**
	* Create a progress => progress easing function from a generator.
	*/
	function createGeneratorEasing(options, scale = 100, createGenerator) {
		/**
		* The easing is generated over 0 - scale, but velocity is in the
		* value's own units, so scale it to match. Otherwise an interrupted
		* spring hands off the wrong speed, or direction. Keyframes with
		* units (colours, filters, mixed units) give NaN, which is falsy,
		* so their velocity passes through unscaled.
		*/
		const { keyframes: k, velocity: v } = options;
		const delta = k && k[k.length - 1] - k[0];
		const generator = createGenerator(_objectSpread2(_objectSpread2({}, options), {}, {
			velocity: v && delta ? v * scale / delta : v,
			keyframes: [0, scale]
		}));
		const duration = Math.min(calcGeneratorDuration(generator), maxGeneratorDuration);
		return {
			type: "keyframes",
			ease: (progress) => {
				return generator.next(duration * progress).value / scale;
			},
			duration: /* @__PURE__ */ millisecondsToSeconds(duration)
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/generators/spring.mjs
	var defaultStiffness = 100;
	var defaultDamping = 10;
	var defaultMass = 1;
	var defaultDuration = 800;
	var defaultBounce = .3;
	var defaultVisualDuration = .3;
	var restSpeedGranular = .01;
	var restSpeedDefault = 2;
	var restDeltaGranular = .005;
	var restDeltaDefault = .5;
	var minDuration = .01;
	var maxDuration = 10;
	var minDamping = .05;
	/**
	* Maps bounce to a damping ratio as SwiftUI does: 0 is critically damped, and
	* it approaches undamped towards 1 and infinitely overdamped towards -1. Both
	* ends are limited so the spring still moves and settles.
	*/
	var bounceToDampingRatio = (bounce) => bounce < 0 ? 1 / Math.max(1 + bounce, minDamping) : Math.max(1 - bounce, minDamping);
	/**
	* Scales an overdamped spring's undamped frequency so that, at its defining
	* time, it has as far left to go as the critically damped spring that's
	* criticalFreqTime radians in by then. A negative bounce then changes the
	* shape of the curve, not when it arrives. 1 at a damping ratio of 1, so
	* there's no jump at a bounce of 0.
	*
	* Solved by Newton on the remaining distance (times fast - slow), which is
	* convex from criticalFreqTime onwards. criticalFreqTime is always below the
	* answer, so it converges from below without overshooting.
	*/
	function overdampedFreqScale(dampingRatio, criticalFreqTime) {
		if (!(dampingRatio > 1)) return 1;
		const root = Math.sqrt(dampingRatio * dampingRatio - 1);
		const slow = dampingRatio - root;
		const fast = dampingRatio + root;
		const target = 2 * root * Math.exp(-criticalFreqTime) * (1 + criticalFreqTime);
		return approximateRoot((freqTime) => fast * Math.exp(-slow * freqTime) - slow * Math.exp(-fast * freqTime) - target, (freqTime) => Math.exp(-fast * freqTime) - Math.exp(-slow * freqTime), criticalFreqTime) / criticalFreqTime;
	}
	function calcAngularFreq(undampedFreq, dampingRatio) {
		return undampedFreq * Math.sqrt(1 - dampingRatio * dampingRatio);
	}
	var rootIterations = 12;
	function approximateRoot(envelope, derivative, initialGuess) {
		let result = initialGuess;
		for (let i = 1; i < rootIterations; i++) result = result - envelope(result) / derivative(result);
		return result;
	}
	/**
	* This is ported from the Framer implementation of duration-based spring resolution.
	*/
	var safeMin = .001;
	/**
	* Assumes zero initial velocity and the default mass: time-defined springs
	* ignore inherited velocity and only resolve without valid physics. Returns
	* NaN physics when the root search doesn't converge.
	*/
	function findSpring({ duration = defaultDuration, bounce = defaultBounce }) {
		let envelope;
		let derivative;
		process.env.NODE_ENV !== "production" && warning(duration <= /* @__PURE__ */ secondsToMilliseconds(maxDuration), "Spring duration must be 10 seconds or less", "spring-duration-limit");
		const dampingRatio = bounceToDampingRatio(bounce);
		duration = clamp(minDuration, maxDuration, /* @__PURE__ */ millisecondsToSeconds(duration));
		if (dampingRatio < 1) {
			/**
			* Underdamped spring
			*/
			envelope = (undampedFreq) => {
				const exponentialDecay = undampedFreq * dampingRatio;
				const delta = exponentialDecay * duration;
				const b = calcAngularFreq(undampedFreq, dampingRatio);
				const c = Math.exp(-delta);
				return safeMin - exponentialDecay / b * c;
			};
			derivative = (undampedFreq) => {
				const delta = undampedFreq * dampingRatio * duration;
				const e = dampingRatio * dampingRatio * undampedFreq * undampedFreq * duration;
				const f = Math.exp(-delta);
				const g = calcAngularFreq(undampedFreq * undampedFreq, dampingRatio);
				return (-envelope(undampedFreq) + safeMin > 0 ? -1 : 1) * -e * f / g;
			};
		} else {
			/**
			* Critically-damped spring. Overdamped springs reuse this root,
			* scaled below.
			*/
			envelope = (undampedFreq) => {
				return -.001 + Math.exp(-undampedFreq * duration) * (undampedFreq * duration + 1);
			};
			derivative = (undampedFreq) => {
				return Math.exp(-undampedFreq * duration) * (-undampedFreq * (duration * duration));
			};
		}
		const initialGuess = 5 / duration;
		const criticalFreq = approximateRoot(envelope, derivative, initialGuess);
		const undampedFreq = criticalFreq * overdampedFreqScale(dampingRatio, criticalFreq * duration);
		const stiffness = undampedFreq * undampedFreq;
		return {
			stiffness,
			damping: dampingRatio * 2 * Math.sqrt(stiffness),
			duration: /* @__PURE__ */ secondsToMilliseconds(duration)
		};
	}
	/**
	* Spring physics must be finite. stiffness and mass are also divisors so must
	* be positive, whereas a damping of 0 is a valid, perpetually oscillating
	* spring. Relational rather than Number.isFinite so numeric strings still
	* coerce.
	*/
	var isValidPhysics = (value, canBeZero) => (canBeZero ? value >= 0 : value > 0) && value < Infinity;
	/**
	* Returns value if it's usable spring physics, otherwise undefined so callers
	* fall back to the default. An explicit `undefined`, e.g. from a forwarded
	* optional prop, must fall back too. Invalid physics would otherwise resolve
	* to NaN spring values that never report done.
	*/
	function resolvePhysics(value, canBeZero) {
		if (isValidPhysics(value, canBeZero)) return value;
		if (process.env.NODE_ENV !== "production") warning(value === void 0, "Spring stiffness and mass must be positive, damping 0 or greater", "spring-invalid-physics");
	}
	function getSpringOptions(options) {
		var _ref;
		/**
		* Resolve physics before choosing between physics- and duration-based
		* resolution, so an invalid stiffness doesn't also silently discard a
		* valid duration/bounce.
		*/
		const validStiffness = resolvePhysics(options.stiffness);
		const validDamping = resolvePhysics(options.damping, true);
		const validMass = resolvePhysics(options.mass);
		const springOptions = _objectSpread2(_objectSpread2({}, options), {}, {
			stiffness: validStiffness !== null && validStiffness !== void 0 ? validStiffness : defaultStiffness,
			damping: validDamping !== null && validDamping !== void 0 ? validDamping : defaultDamping,
			mass: validMass !== null && validMass !== void 0 ? validMass : defaultMass,
			isResolvedFromDuration: false,
			isTimeDefined: ((_ref = validStiffness !== null && validStiffness !== void 0 ? validStiffness : validDamping) !== null && _ref !== void 0 ? _ref : validMass) === void 0 && (options.duration !== void 0 || options.bounce !== void 0)
		});
		if (springOptions.isTimeDefined) {
			if (options.visualDuration) {
				const dampingRatio = bounceToDampingRatio(options.bounce || 0);
				const root = 2 * Math.PI / (options.visualDuration * 1.2) * overdampedFreqScale(dampingRatio, 2 * Math.PI / 1.2);
				springOptions.stiffness = root * root;
				springOptions.damping = 2 * dampingRatio * Math.sqrt(springOptions.stiffness);
			} else {
				Object.assign(springOptions, findSpring(springOptions));
				springOptions.isResolvedFromDuration = true;
			}
			/**
			* Time options can degenerate: a NaN bounce gives a NaN damping, an
			* infinite visualDuration a 0 stiffness, and findSpring NaN for both
			* when it doesn't converge. Replace the two together, so the
			* relationship duration resolution establishes between them is never
			* left half-overwritten.
			*/
			if (!isValidPhysics(springOptions.stiffness) || !isValidPhysics(springOptions.damping, true)) {
				springOptions.stiffness = defaultStiffness;
				springOptions.damping = defaultDamping;
			}
		}
		return springOptions;
	}
	function springGenerator(optionsOrVisualDuration = defaultVisualDuration, bounce = defaultBounce) {
		const options = typeof optionsOrVisualDuration !== "object" ? {
			visualDuration: optionsOrVisualDuration,
			keyframes: [0, 1],
			bounce
		} : optionsOrVisualDuration;
		const origin = options.keyframes[0];
		const target = options.keyframes[options.keyframes.length - 1];
		/**
		* This is the Iterator-spec return value. We ensure it's mutable rather than using a generator
		* to reduce GC during animation.
		*/
		const state = {
			done: false,
			value: origin
		};
		const { stiffness, damping, mass, duration, isResolvedFromDuration, isTimeDefined } = getSpringOptions(_objectSpread2({}, options));
		/**
		* Time-defined springs ignore inherited velocity. Velocity from
		* interrupted animations causes massive oscillation on small-range
		* animations.
		*/
		const inheritVelocity = (velocity) => isTimeDefined ? 0 : -/* @__PURE__ */ millisecondsToSeconds(velocity);
		const dampingRatio = damping / (2 * Math.sqrt(stiffness * mass));
		const undampedAngularFreq = /* @__PURE__ */ millisecondsToSeconds(Math.sqrt(stiffness / mass));
		const decay = dampingRatio * undampedAngularFreq;
		/**
		* Everything that changes when the spring is retargeted: written by
		* retarget() and update(), read by the resolvers. Grouped on one object,
		* like the coefficients (c) below. Writing doubles to object fields
		* measured marginally faster than to captured let variables in optimised
		* code; neither allocates, so this is a grouping choice, not a GC one.
		*/
		const s = {
			target,
			delta: target - origin,
			velocity: inheritVelocity(options.velocity || 0) || 0,
			restSpeed: 0,
			restDelta: 0
		};
		/**
		* If we're working on a granular scale, use smaller defaults for determining
		* when the spring is finished.
		*
		* These defaults have been selected empirically based on what strikes a good
		* ratio between feeling good and finishing as soon as changes are imperceptible.
		*/
		const setRestThresholds = () => {
			const isGranularScale = Math.abs(s.delta) < 5;
			s.restSpeed = options.restSpeed || (isGranularScale ? restSpeedGranular : restSpeedDefault);
			s.restDelta = options.restDelta || (isGranularScale ? restDeltaGranular : restDeltaDefault);
		};
		setRestThresholds();
		let resolveSpring;
		let resolveVelocity;
		/**
		* Derives the coefficients that depend on origin, target and initial
		* velocity. Called once now and again whenever the spring is retargeted.
		*/
		let update;
		if (dampingRatio < 1) {
			const angularFreq = calcAngularFreq(undampedAngularFreq, dampingRatio);
			/**
			* A is the position coefficient, sinC/cosC the coefficients of the
			* analytical derivative (px/ms). The exp/sin/cos terms depend only
			* on t, so they're memoized by t independently of the target: a
			* spring retargeted every frame samples the same t each frame and
			* skips the transcendentals entirely.
			*/
			const c = {
				A: 0,
				sinC: 0,
				cosC: 0,
				t: -1,
				env: 0,
				sin: 0,
				cos: 0
			};
			update = () => {
				c.A = (s.velocity + decay * s.delta) / angularFreq;
				c.sinC = decay * c.A + s.delta * angularFreq;
				c.cosC = decay * s.delta - c.A * angularFreq;
			};
			const sample = (t) => {
				if (t !== c.t) {
					c.t = t;
					c.env = Math.exp(-decay * t);
					c.sin = Math.sin(angularFreq * t);
					c.cos = Math.cos(angularFreq * t);
				}
			};
			resolveSpring = (t) => {
				sample(t);
				return s.target - c.env * (c.A * c.sin + s.delta * c.cos);
			};
			resolveVelocity = (t) => {
				sample(t);
				return c.env * (c.sinC * c.sin + c.cosC * c.cos);
			};
		} else if (dampingRatio === 1) {
			resolveSpring = (t) => s.target - Math.exp(-undampedAngularFreq * t) * (s.delta + (s.velocity + undampedAngularFreq * s.delta) * t);
			const c = { C: 0 };
			update = () => {
				c.C = s.velocity + undampedAngularFreq * s.delta;
			};
			resolveVelocity = (t) => Math.exp(-undampedAngularFreq * t) * (undampedAngularFreq * c.C * t - s.velocity);
		} else {
			/**
			* Overdamped spring: the sum of a slow and a fast decaying
			* exponential, so no term can overflow however heavily it's damped.
			*/
			const dampedAngularFreq = undampedAngularFreq * Math.sqrt(dampingRatio * dampingRatio - 1);
			const slow = decay - dampedAngularFreq;
			const fast = decay + dampedAngularFreq;
			/**
			* Physics-defined springs keep a non-physical limit: once
			* dampedAngularFreq * t passes 300, both terms decay at the damping
			* rate. Heavily overdamped drag springs (dragElastic: 0,
			* dragTransition) rely on this to settle almost at once rather than
			* creep at stiffness / damping. It only applies when reached within
			* 300ms (a dampedAngularFreq of 1 rad/ms), so it reads as a stiff
			* spring snapping into place: any later and it cuts off a slow spring
			* that's visibly still moving (#1207). Negative bounce needs the
			* exact curve, so time-defined springs are exempt.
			*/
			const limit = dampedAngularFreq < 1 || isTimeDefined ? Infinity : 300 / dampedAngularFreq;
			const decayAt = (rate, t) => Math.exp(t > limit ? (decay - rate) * limit - decay * t : -rate * t);
			const c = {
				S: 0,
				F: 0
			};
			update = () => {
				const P = (s.velocity + decay * s.delta) / dampedAngularFreq;
				c.S = (s.delta + P) / 2;
				c.F = (s.delta - P) / 2;
			};
			resolveSpring = (t) => s.target - c.S * decayAt(slow, t) - c.F * decayAt(fast, t);
			resolveVelocity = (t) => slow * c.S * decayAt(slow, t) + fast * c.F * decayAt(fast, t);
		}
		update();
		const calculatedDuration = isResolvedFromDuration ? duration || null : null;
		const generator = {
			calculatedDuration,
			/**
			* Aim the spring at a new target from its current position and
			* velocity, reusing the resolved physics and closures.
			*/
			retarget: (keyframes, newVelocity) => {
				s.target = keyframes[keyframes.length - 1];
				s.delta = s.target - keyframes[0];
				s.velocity = inheritVelocity(newVelocity);
				if (!(options.restSpeed && options.restDelta)) setRestThresholds();
				generator.calculatedDuration = calculatedDuration;
				state.done = false;
				update();
			},
			velocity: (t) => /* @__PURE__ */ secondsToMilliseconds(resolveVelocity(t)),
			next: (t) => {
				const current = resolveSpring(t);
				if (!isResolvedFromDuration) {
					const currentVelocity = /* @__PURE__ */ secondsToMilliseconds(resolveVelocity(t));
					state.done = Math.abs(currentVelocity) <= s.restSpeed && Math.abs(s.target - current) <= s.restDelta;
				} else state.done = t >= duration;
				state.value = state.done ? s.target : current;
				return state;
			},
			toString: () => {
				const easingDuration = Math.min(calcGeneratorDuration(generator), maxGeneratorDuration);
				const easing = generateLinearEasing((progress) => generator.next(easingDuration * progress).value, easingDuration, 30);
				return easingDuration + "ms " + easing;
			},
			toTransition: () => {}
		};
		return generator;
	}
	var spring = /* @__PURE__ */ Object.assign(springGenerator, { applyToOptions: (options) => {
		const generatorOptions = createGeneratorEasing(options, 100, springGenerator);
		options.ease = generatorOptions.ease;
		options.duration = /* @__PURE__ */ secondsToMilliseconds(generatorOptions.duration);
		options.type = "keyframes";
		return options;
	} });
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/generators/inertia.mjs
	function inertia({ keyframes, velocity = 0, power = .8, timeConstant = 325, bounceDamping = 10, bounceStiffness = 500, modifyTarget, min, max, restDelta = .5, restSpeed }) {
		const origin = keyframes[0];
		const state = {
			done: false,
			value: origin
		};
		const isOutOfBounds = (v) => v < min || v > max;
		const nearestBoundary = (v) => {
			if (min === void 0) return max;
			if (max === void 0) return min;
			return Math.abs(min - v) < Math.abs(max - v) ? min : max;
		};
		let amplitude = power * velocity;
		const ideal = origin + amplitude;
		const target = modifyTarget ? modifyTarget(ideal) : ideal;
		/**
		* If the target has changed we need to re-calculate the amplitude, otherwise
		* the animation will start from the wrong position.
		*/
		if (target !== ideal) amplitude = target - origin;
		const calcDelta = (t) => -amplitude * Math.exp(-t / timeConstant);
		const applyFriction = (t) => {
			const delta = calcDelta(t);
			state.done = Math.abs(delta) <= restDelta;
			state.value = state.done ? target : t ? target + delta : origin;
		};
		/**
		* Ideally this would resolve for t in a stateless way, we could
		* do that by always precalculating the animation but as we know
		* this will be done anyway we can assume that spring will
		* be discovered during that.
		*/
		let timeReachedBoundary;
		let spring$1;
		const checkCatchBoundary = (t) => {
			if (!isOutOfBounds(state.value)) return;
			timeReachedBoundary = t;
			spring$1 = spring({
				keyframes: [state.value, nearestBoundary(state.value)],
				/**
				* The friction curve is target + calcDelta(t), so its exact
				* derivative is -calcDelta(t) / timeConstant in units/ms,
				* converted here to the units/second expected by spring.
				*/
				velocity: -calcDelta(t) / timeConstant * 1e3,
				damping: bounceDamping,
				stiffness: bounceStiffness,
				restDelta,
				restSpeed
			});
		};
		checkCatchBoundary(0);
		return {
			calculatedDuration: null,
			next: (t) => {
				/**
				* We need to resolve the friction to figure out if we need a
				* spring but we don't want to do this twice per frame. So here
				* we flag if we updated for this frame and later if we did
				* we can skip doing it again.
				*/
				let hasUpdatedFrame = false;
				if (!spring$1 && timeReachedBoundary === void 0) {
					hasUpdatedFrame = true;
					applyFriction(t);
					checkCatchBoundary(t);
				}
				/**
				* If we have a spring and the provided t is beyond the moment the friction
				* animation crossed the min/max boundary, use the spring.
				*/
				if (timeReachedBoundary !== void 0 && t >= timeReachedBoundary) return spring$1.next(t - timeReachedBoundary);
				else {
					!hasUpdatedFrame && applyFriction(t);
					return state;
				}
			}
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/interpolate.mjs
	function createMixers(output, ease, customMixer) {
		const mixers = [];
		const mixerFactory = MotionGlobalConfig.mix || mix;
		const numMixers = output.length - 1;
		for (let i = 0; i < numMixers; i++) {
			let mixer = (customMixer === null || customMixer === void 0 ? void 0 : customMixer(output[i], output[i + 1])) || mixerFactory(output[i], output[i + 1]);
			if (ease) mixer = pipe(Array.isArray(ease) ? ease[i] || noop : ease, mixer);
			mixers.push(mixer);
		}
		return mixers;
	}
	/**
	* Create a function that maps from a numerical input array to a generic output array.
	*
	* Accepts:
	*   - Numbers
	*   - Colors (hex, hsl, hsla, rgb, rgba)
	*   - Complex (combinations of one or more numbers or strings)
	*
	* ```jsx
	* const mixColor = interpolate([0, 1], ['#fff', '#000'])
	*
	* mixColor(0.5) // 'rgba(128, 128, 128, 1)'
	* ```
	*
	* TODO Revisit this approach once we've moved to data models for values,
	* probably not needed to pregenerate mixer functions.
	*
	* @public
	*/
	function interpolate(input, output, { clamp: isClamp = true, ease, mixer } = {}) {
		const inputLength = input.length;
		process.env.NODE_ENV !== "production" && invariant(inputLength === output.length, "Both input and output ranges must be the same length", "range-length");
		/**
		* If we're only provided a single input, we can just make a function
		* that returns the output.
		*/
		if (inputLength === 1) return () => output[0];
		if (inputLength === 2 && output[0] === output[1]) return () => output[1];
		const isZeroDeltaRange = input[0] === input[1];
		if (input[0] > input[inputLength - 1]) {
			input = [...input].reverse();
			output = [...output].reverse();
		}
		const mixers = createMixers(output, ease, mixer);
		const numMixers = mixers.length;
		const interpolator = (v) => {
			if (isZeroDeltaRange && v < input[0]) return output[0];
			let i = 0;
			if (numMixers > 1) {
				for (; i < input.length - 2; i++) if (v < input[i + 1]) break;
			}
			const progressInRange = /* @__PURE__ */ progress(input[i], input[i + 1], v);
			return mixers[i](progressInRange);
		};
		return isClamp ? (v) => interpolator(clamp(input[0], input[inputLength - 1], v)) : interpolator;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/keyframes/offsets/fill.mjs
	function fillOffset(offset, remaining) {
		const min = offset[offset.length - 1];
		for (let i = 1; i <= remaining; i++) {
			const offsetProgress = /* @__PURE__ */ progress(0, remaining, i);
			offset.push(mixNumber$1(min, 1, offsetProgress));
		}
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/keyframes/offsets/default.mjs
	function defaultOffset$1(arr) {
		const offset = [0];
		fillOffset(offset, arr.length - 1);
		return offset;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/keyframes/offsets/time.mjs
	function convertOffsetToTimes(offset, duration) {
		return offset.map((o) => o * duration);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/generators/keyframes.mjs
	function defaultEasing(values, easing) {
		return values.map(() => easing || easeInOut).splice(0, values.length - 1);
	}
	function keyframes({ duration = 300, keyframes: keyframeValues, times, ease = "easeInOut", mixer: transitionMixer }) {
		/**
		* A mixer only blends values that aren't numbers. Numbers blend as
		* usual, as they do in springs, and so do the progress animations
		* behind layout and path animations, which take the same transition.
		*/
		const customMixer = typeof keyframeValues[0] === "number" ? void 0 : transitionMixer;
		/**
		* Easing functions can be externally defined as strings. Here we convert them
		* into actual functions.
		*/
		const easingFunctions = /* @__PURE__ */ isEasingArray(ease) ? ease.map(easingDefinitionToFunction) : easingDefinitionToFunction(ease) || easeInOut;
		/**
		* This is the Iterator-spec return value. We ensure it's mutable rather than using a generator
		* to reduce GC during animation.
		*/
		const state = {
			done: false,
			value: keyframeValues[0]
		};
		/**
		* Two keyframes, or keyframes that hold, move once, then hold, as each
		* value of a sequence does, ease and mix only the pair that moves.
		*/
		let span = -1;
		if (!customMixer) {
			for (let i = 1; i < keyframeValues.length; i++) if (keyframeValues[i] !== keyframeValues[i - 1]) {
				if (span >= 0) {
					span = -2;
					break;
				}
				span = i - 1;
			}
		}
		if (span >= 0) {
			const offsets = times && times.length === keyframeValues.length ? times : defaultOffset$1(keyframeValues);
			const from = offsets[span] * duration;
			const to = offsets[span + 1] * duration;
			const origin = keyframeValues[span];
			const target = keyframeValues[span + 1];
			const ease = Array.isArray(easingFunctions) ? easingFunctions[span] : easingFunctions;
			const mixer = (MotionGlobalConfig.mix || mix)(origin, target);
			const last = keyframeValues.length - 2;
			return {
				calculatedDuration: duration,
				next: (t) => {
					/**
					* Held keyframes either side of the move are mixed as
					* interpolate() mixes them, so colours keep its format.
					*/
					state.value = span && t < from ? mixer(0) : span < last && (t >= to || !duration) ? typeof target === "number" ? target : mixer(1) : mixer(ease(t >= to || !duration ? 1 : t <= from ? 0 : (t - from) / (to - from)));
					state.done = t >= duration;
					return state;
				}
			};
		}
		const mapTimeToKeyframe = interpolate(convertOffsetToTimes(times && times.length === keyframeValues.length ? times : defaultOffset$1(keyframeValues), duration), keyframeValues, {
			ease: Array.isArray(easingFunctions) ? easingFunctions : defaultEasing(keyframeValues, easingFunctions),
			mixer: customMixer
		});
		return {
			calculatedDuration: duration,
			next: (t) => {
				state.value = mapTimeToKeyframe(t);
				state.done = t >= duration;
				return state;
			}
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/generators/utils/velocity.mjs
	var velocitySampleDuration = 5;
	function getGeneratorVelocity(resolveValue, t, current) {
		const prevT = Math.max(t - velocitySampleDuration, 0);
		return /* @__PURE__ */ velocityPerSecond(current - resolveValue(prevT), t - prevT);
	}
	/**
	* A generator's velocity at time t in units/second: analytical where the
	* generator provides it (springs), otherwise by finite difference. Before
	* the animation has started this is its initial velocity.
	*/
	function calcGeneratorVelocity(generator, t, initialVelocity = 0) {
		if (t <= 0) return initialVelocity;
		return generator.velocity ? generator.velocity(t) : getGeneratorVelocity((s) => generator.next(s).value, t, generator.next(t).value);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/keyframes/get-final.mjs
	function getFinalKeyframe(keyframes, { repeat, repeatType = "loop" }, finalKeyframe, speed = 1) {
		/**
		* The first and last keyframes that aren't null, and how many there
		* are. Found in one pass rather than filtering into a new array, as
		* this runs for every value of every animation.
		*/
		let first;
		let last;
		let numResolved = 0;
		for (let i = 0; i < keyframes.length; i++) {
			const keyframe = keyframes[i];
			if (keyframe !== null) {
				if (!numResolved++) first = keyframe;
				last = keyframe;
			}
		}
		const index = speed < 0 || repeat && repeatType !== "loop" && repeat % 2 === 1 ? 0 : numResolved - 1;
		return !index || finalKeyframe === void 0 ? index ? last : first : finalKeyframe;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/utils/replace-transition-type.mjs
	var transitionTypeMap = {
		decay: inertia,
		inertia,
		tween: keyframes,
		keyframes,
		spring
	};
	function replaceTransitionType(transition) {
		if (typeof transition.type === "string") transition.type = transitionTypeMap[transition.type];
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/utils/resolve-start-time.mjs
	/**
	* If an animation's keyframes resolve, or its first frame renders, more than
	* this long after its start time, it starts from then instead. While we prefer
	* to "start" an animation as soon as it's triggered, this avoids a visual jump
	* into it after main thread work.
	*
	* Manual timing steps frames by however long it likes, so never lags.
	*/
	var MAX_START_DELAY = 40;
	var resolveStartTime = (startTime, now) => now - startTime > MAX_START_DELAY && !MotionGlobalConfig.useManualTiming ? now : startTime;
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/utils/notify-inspector.mjs
	function baseRecord(kind, animation) {
		return {
			kind,
			animation,
			timestamp: time.now(),
			frameTimestamp: frameData.timestamp,
			frameIsProcessing: frameData.isProcessing
		};
	}
	/**
	* Notify an optional inspector without adding a public Motion API.
	*
	* The record is a raw firehose: the live animation handle, the concrete
	* animation's internal options object untouched (timing fields in
	* internal milliseconds, name/keyframes/element/motionValue still
	* attached), a timestamp and the raw frameloop state at notify time.
	* All interpretation belongs to the consumer behind
	* globalThis.__MOTION_INSPECT__.
	*/
	function notifyAnimationStart(animation, options, transition) {
		const notify = globalThis.__MOTION_INSPECT__;
		if (!notify) return;
		try {
			notify(_objectSpread2(_objectSpread2({}, baseRecord("animation-start", animation)), {}, { options: transition ? _objectSpread2(_objectSpread2({}, options), transition) : options }));
		} catch (_unused) {}
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/utils/WithPromise.mjs
	var WithPromise = class {
		constructor() {
			this.isResolved = false;
		}
		get finished() {
			if (!this._finished) this._finished = this.isResolved ? Promise.resolve() : new Promise((resolve) => {
				this._resolve = resolve;
			});
			return this._finished;
		}
		updateFinished() {
			this._finished = this._resolve = void 0;
			this.isResolved = false;
		}
		notifyFinished() {
			var _this$_resolve;
			this.isResolved = true;
			(_this$_resolve = this._resolve) === null || _this$_resolve === void 0 || _this$_resolve.call(this);
		}
		/**
		* Allows the animation to be awaited.
		*
		* @deprecated Use `finished` instead.
		*/
		then(onResolve, onReject) {
			return this.finished.then(onResolve, onReject);
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/JSAnimation.mjs
	var percentToProgress = (percent) => percent / 100;
	var round = (value) => Math.round(value * 1e4) / 1e4;
	var JSAnimation = class extends WithPromise {
		constructor(options) {
			super();
			this.state = "idle";
			this.startTime = null;
			this.isStopped = false;
			/**
			* The current time of the animation.
			*/
			this.currentTime = 0;
			/**
			* The time at which the animation was paused.
			*/
			this.holdTime = null;
			/**
			* Playback speed as a factor. 0 would be stopped, -1 reverse and 2 double speed.
			*/
			this.playbackSpeed = 1;
			/**
			* Reusable state object for the delay phase to avoid
			* allocating a new object every frame.
			*/
			this.delayState = {
				done: false,
				value: void 0
			};
			/**
			* This method is bound to the instance to fix a pattern where
			* animation.stop is returned as a reference from a useEffect.
			*/
			this.stop = () => {
				var _this$options$onStop, _this$options;
				const { motionValue } = this.options;
				if (motionValue && motionValue.updatedAt !== time.now()) this.tick(time.now());
				this.isStopped = true;
				if (this.state === "idle") return;
				this.teardown();
				(_this$options$onStop = (_this$options = this.options).onStop) === null || _this$options$onStop === void 0 || _this$options$onStop.call(_this$options);
			};
			this.options = options;
			this.initAnimation();
			this.play();
			if (options.autoplay === false) this.pause();
			notifyAnimationStart(this, this.options);
		}
		initAnimation() {
			const { options } = this;
			replaceTransitionType(options);
			const { type = keyframes, repeat = 0, repeatDelay = 0, repeatType, velocity = 0 } = options;
			let { keyframes: keyframes$1 } = options;
			const generatorFactory = type || keyframes;
			if (process.env.NODE_ENV !== "production" && generatorFactory !== keyframes) invariant(keyframes$1.length <= 2, `Only two keyframes currently supported with spring and inertia animations. Trying to animate ${keyframes$1}`, "spring-two-frames");
			/**
			* This runs again when a spring is flattened to attach it to a
			* timeline, and the keyframes generator blends values itself.
			*/
			this.mixKeyframes = void 0;
			if (generatorFactory !== keyframes && typeof keyframes$1[0] !== "number") {
				var _options$mixer;
				this.mixKeyframes = pipe(percentToProgress, ((_options$mixer = options.mixer) === null || _options$mixer === void 0 ? void 0 : _options$mixer.call(options, keyframes$1[0], keyframes$1[1])) || mix(keyframes$1[0], keyframes$1[1]));
				keyframes$1 = [0, 100];
			}
			const generator = generatorFactory(keyframes$1 === options.keyframes ? options : _objectSpread2(_objectSpread2({}, options), {}, { keyframes: keyframes$1 }));
			/**
			* If we have a mirror repeat type we need to create a second generator that outputs the
			* mirrored (not reversed) animation and later ping pong between the two generators.
			*/
			if (repeatType === "mirror") this.mirroredGenerator = generatorFactory(_objectSpread2(_objectSpread2({}, options), {}, {
				keyframes: [...keyframes$1].reverse(),
				velocity: -velocity
			}));
			/**
			* If duration is undefined and we have repeat options,
			* we need to calculate a duration from the generator.
			*
			* We set it to the generator itself to cache the duration.
			* Any timeline resolver will need to have already precalculated
			* the duration by this step.
			*/
			if (generator.calculatedDuration === null) generator.calculatedDuration = calcGeneratorDuration(generator);
			const { calculatedDuration } = generator;
			this.calculatedDuration = calculatedDuration;
			this.resolvedDuration = calculatedDuration + repeatDelay;
			this.totalDuration = this.resolvedDuration * (repeat + 1) - repeatDelay;
			this.generator = generator;
		}
		updateTime(timestamp) {
			var _this$holdTime;
			this.currentTime = (_this$holdTime = this.holdTime) !== null && _this$holdTime !== void 0 ? _this$holdTime : Math.round(timestamp - this.startTime) * this.playbackSpeed;
		}
		tick(timestamp, sample = false) {
			const { generator, totalDuration, calculatedDuration } = this;
			if (this.startTime === null) return generator.next(0);
			const { delay = 0, keyframes, type, onUpdate, finalKeyframe } = this.options;
			if (this.startTime === this.pendingStartTime) this.startTime = resolveStartTime(this.startTime, timestamp);
			this.pendingStartTime = void 0;
			/**
			* requestAnimationFrame timestamps can come through as lower than
			* the startTime as set by performance.now(). Here we prevent this,
			* though in the future it could be possible to make setting startTime
			* a pending operation that gets resolved here.
			*/
			if (this.speed > 0) this.startTime = Math.min(this.startTime, timestamp);
			else if (this.speed < 0) this.startTime = Math.min(timestamp - totalDuration / this.speed, this.startTime);
			if (sample) this.currentTime = timestamp;
			else this.updateTime(timestamp);
			const timeWithoutDelay = this.currentTime - delay * (this.playbackSpeed >= 0 ? 1 : -1);
			const isInDelayPhase = this.playbackSpeed >= 0 ? timeWithoutDelay < 0 : timeWithoutDelay > totalDuration;
			this.currentTime = Math.max(timeWithoutDelay, 0);
			if (this.state === "finished" && this.holdTime === null) this.currentTime = totalDuration;
			const state = this.generate(this.currentTime, isInDelayPhase);
			let { done } = state;
			/**
			* A generator that takes longer than maxGeneratorDuration to finish
			* has an Infinity duration, so played forwards it finishes when it
			* says it's done.
			*/
			if (!isInDelayPhase) done = this.playbackSpeed >= 0 ? calculatedDuration < Infinity ? this.currentTime >= totalDuration : done : this.currentTime <= 0;
			const isAnimationFinished = this.holdTime === null && (this.state === "finished" || this.state === "running" && done);
			if (isAnimationFinished && type !== inertia) state.value = getFinalKeyframe(keyframes, this.options, finalKeyframe, this.speed);
			if (onUpdate) onUpdate(state.value);
			if (isAnimationFinished) this.finish();
			return state;
		}
		/**
		* This animation's time, including delay, at a timestamp.
		*/
		at(timestamp) {
			var _this$holdTime2;
			return (_this$holdTime2 = this.holdTime) !== null && _this$holdTime2 !== void 0 ? _this$holdTime2 : round((timestamp - this.startTime) * this.playbackSpeed);
		}
		/**
		* The value at a timestamp, without changing this animation's state.
		* If resolved, it ends at the last resolved keyframe, which is in the
		* same unit as the others, rather than at finalKeyframe.
		*/
		sampleAt(timestamp, resolved) {
			const { options, totalDuration } = this;
			const t = this.at(timestamp) - (options.delay || 0);
			return t >= totalDuration && options.type !== inertia ? getFinalKeyframe(options.keyframes, options, resolved ? void 0 : options.finalKeyframe) : this.generate(Math.max(t, 0), t < 0).value;
		}
		/**
		* The generator's state `currentTime` ms after the delay, without
		* changing the animation's own state.
		*/
		generate(currentTime, isInDelayPhase) {
			const { generator, totalDuration, mixKeyframes, mirroredGenerator, resolvedDuration } = this;
			const { keyframes, repeat, repeatType, repeatDelay } = this.options;
			let elapsed = currentTime;
			let frameGenerator = generator;
			if (repeat) {
				/**
				* Get the current progress (0-1) of the animation. If t is >
				* than duration we'll get values like 2.5 (midway through the
				* third iteration)
				*/
				const progress = Math.min(currentTime, totalDuration) / resolvedDuration;
				/**
				* Get the current iteration (0 indexed). For instance the floor of
				* 2.5 is 2.
				*/
				let currentIteration = Math.floor(progress);
				/**
				* Get the current progress of the iteration by taking the remainder
				* so 2.5 is 0.5 through iteration 2
				*/
				let iterationProgress = progress % 1;
				/**
				* If iteration progress is 1 we count that as the end
				* of the previous iteration.
				*/
				if (!iterationProgress && progress >= 1) iterationProgress = 1;
				iterationProgress === 1 && currentIteration--;
				currentIteration = Math.min(currentIteration, repeat + 1);
				if (Boolean(currentIteration % 2)) {
					if (repeatType === "reverse") {
						iterationProgress = 1 - iterationProgress;
						if (repeatDelay) iterationProgress -= repeatDelay / resolvedDuration;
					} else if (repeatType === "mirror") frameGenerator = mirroredGenerator;
				}
				elapsed = clamp(0, 1, iterationProgress) * resolvedDuration;
			}
			/**
			* If we're in negative time, set state as the initial keyframe.
			* This prevents delay: x, duration: 0 animations from finishing
			* instantly.
			*/
			let state;
			if (isInDelayPhase) {
				this.delayState.value = keyframes[0];
				state = this.delayState;
			} else state = frameGenerator.next(elapsed);
			if (mixKeyframes && !isInDelayPhase) state.value = mixKeyframes(state.value);
			return state;
		}
		get duration() {
			return /* @__PURE__ */ millisecondsToSeconds(this.calculatedDuration);
		}
		get iterationDuration() {
			var _this$options$delay;
			return this.duration + /* @__PURE__ */ millisecondsToSeconds((_this$options$delay = this.options.delay) !== null && _this$options$delay !== void 0 ? _this$options$delay : 0);
		}
		get time() {
			return /* @__PURE__ */ millisecondsToSeconds(this.currentTime);
		}
		set time(newTime) {
			/**
			* Seeking out of "finished" leaves the animation paused, so play()
			* won't renew finished. Renew it here.
			*/
			if (this.state === "finished") this.updateFinished();
			newTime = /* @__PURE__ */ secondsToMilliseconds(newTime);
			this.currentTime = newTime;
			if (this.startTime === null || this.holdTime !== null || this.playbackSpeed === 0) this.holdTime = newTime;
			else if (this.driver) this.startTime = this.driver.now() - newTime / this.playbackSpeed;
			if (this.driver) this.driver.start(false);
			else {
				this.startTime = 0;
				this.state = "paused";
				this.holdTime = newTime;
				this.tick(newTime);
			}
		}
		/**
		* Returns the generator's velocity at the current time in units/second.
		* Uses the analytical derivative when available (springs), avoiding
		* the MotionValue's frame-dependent velocity estimation.
		*/
		getGeneratorVelocity() {
			return calcGeneratorVelocity(this.generator, this.currentTime, this.options.velocity);
		}
		get speed() {
			return this.playbackSpeed;
		}
		set speed(newSpeed) {
			const hasChanged = this.playbackSpeed !== newSpeed;
			if (hasChanged && this.driver) this.updateTime(time.now());
			this.playbackSpeed = newSpeed;
			if (hasChanged && this.driver) this.time = /* @__PURE__ */ millisecondsToSeconds(this.currentTime);
		}
		play() {
			var _this$options$onPlay, _this$options2;
			if (this.isStopped) return;
			const { driver = frameloopDriver, startTime } = this.options;
			if (!this.driver) this.driver = driver((timestamp) => this.tick(timestamp));
			(_this$options$onPlay = (_this$options2 = this.options).onPlay) === null || _this$options$onPlay === void 0 || _this$options$onPlay.call(_this$options2);
			const now = this.driver.now();
			if (this.state === "finished") {
				this.updateFinished();
				this.startTime = now;
			} else if (this.holdTime !== null) this.startTime = now - this.holdTime / (this.playbackSpeed || 1);
			else if (!this.startTime) this.startTime = startTime !== null && startTime !== void 0 ? startTime : this.pendingStartTime = now;
			if (this.state === "finished" && this.speed < 0) this.startTime += this.calculatedDuration;
			this.holdTime = null;
			/**
			* Set playState to running only after we've used it in
			* the previous logic.
			*/
			this.state = "running";
			this.driver.start();
		}
		pause() {
			this.state = "paused";
			this.updateTime(time.now());
			this.holdTime = this.currentTime;
		}
		complete() {
			if (this.state !== "running") this.play();
			this.state = "finished";
			this.holdTime = null;
		}
		finish() {
			var _this$options$onCompl, _this$options3;
			this.notifyFinished();
			this.teardown();
			this.state = "finished";
			(_this$options$onCompl = (_this$options3 = this.options).onComplete) === null || _this$options$onCompl === void 0 || _this$options$onCompl.call(_this$options3);
		}
		cancel() {
			var _this$options$onCance, _this$options4;
			this.holdTime = null;
			this.startTime = 0;
			this.tick(0);
			this.teardown();
			(_this$options$onCance = (_this$options4 = this.options).onCancel) === null || _this$options$onCance === void 0 || _this$options$onCance.call(_this$options4);
		}
		teardown() {
			var _this$driver;
			this.state = "idle";
			(_this$driver = this.driver) === null || _this$driver === void 0 || _this$driver.stop();
			this.driver = void 0;
			this.startTime = this.holdTime = null;
		}
		sample(sampleTime) {
			this.startTime = 0;
			return this.tick(sampleTime, true);
		}
		attachTimeline(timeline) {
			var _this$driver2;
			if (this.options.allowFlatten) {
				this.options.type = "keyframes";
				this.options.ease = "linear";
				this.initAnimation();
			}
			(_this$driver2 = this.driver) === null || _this$driver2 === void 0 || _this$driver2.stop();
			return timeline.observe(this);
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/complex/filter.mjs
	/**
	* Properties that should default to 1 or 100%
	*/
	var maxDefaults = /* @__PURE__ */ new Set([
		"brightness",
		"contrast",
		"saturate",
		"opacity"
	]);
	function applyDefaultFilter(v) {
		const [name, value] = v.slice(0, -1).split("(");
		if (name === "drop-shadow") return v;
		const [number] = value.match(floatRegex) || [];
		if (!number) return v;
		const unit = value.replace(number, "");
		let defaultValue = maxDefaults.has(name) ? 1 : 0;
		if (number !== value) defaultValue *= 100;
		return name + "(" + defaultValue + unit + ")";
	}
	var functionRegex = /\b([a-z-]*)\(.*?\)/gu;
	var filter = _objectSpread2(_objectSpread2({}, complex), {}, { getAnimatableNone: (v) => {
		const functions = v.match(functionRegex);
		return functions ? functions.map(applyDefaultFilter).join(" ") : v;
	} });
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/complex/mask.mjs
	var mask = _objectSpread2(_objectSpread2({}, complex), {}, { getAnimatableNone: (v) => {
		const parsed = complex.parse(v);
		return complex.createTransformer(v)(parsed.map((v) => typeof v === "number" ? 0 : typeof v === "object" ? _objectSpread2(_objectSpread2({}, v), {}, { alpha: 1 }) : v));
	} });
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/int.mjs
	var int = _objectSpread2(_objectSpread2({}, number), {}, { transform: Math.round });
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/maps/transform.mjs
	var transformValueTypes = {
		rotate: degrees,
		/**
		* Internal channel for `transition.path` orientToPath. Composed onto
		* `rotate` at the transform-build sites so the user's `rotate` is
		* never read or overwritten. Not part of `transformPropOrder`.
		*/
		pathRotation: degrees,
		rotateX: degrees,
		rotateY: degrees,
		rotateZ: degrees,
		scale,
		scaleX: scale,
		scaleY: scale,
		scaleZ: scale,
		skew: degrees,
		skewX: degrees,
		skewY: degrees,
		distance: px,
		translateX: px,
		translateY: px,
		translateZ: px,
		x: px,
		y: px,
		z: px,
		perspective: px,
		transformPerspective: px,
		opacity: alpha,
		originX: progressPercentage,
		originY: progressPercentage,
		originZ: px
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/maps/number.mjs
	var numberValueTypes = _objectSpread2(_objectSpread2({
		borderWidth: px,
		borderTopWidth: px,
		borderRightWidth: px,
		borderBottomWidth: px,
		borderLeftWidth: px,
		borderRadius: px,
		borderTopLeftRadius: px,
		borderTopRightRadius: px,
		borderBottomRightRadius: px,
		borderBottomLeftRadius: px,
		width: px,
		maxWidth: px,
		height: px,
		maxHeight: px,
		top: px,
		right: px,
		bottom: px,
		left: px,
		inset: px,
		insetBlock: px,
		insetBlockStart: px,
		insetBlockEnd: px,
		insetInline: px,
		insetInlineStart: px,
		insetInlineEnd: px,
		padding: px,
		paddingTop: px,
		paddingRight: px,
		paddingBottom: px,
		paddingLeft: px,
		paddingBlock: px,
		paddingBlockStart: px,
		paddingBlockEnd: px,
		paddingInline: px,
		paddingInlineStart: px,
		paddingInlineEnd: px,
		margin: px,
		marginTop: px,
		marginRight: px,
		marginBottom: px,
		marginLeft: px,
		marginBlock: px,
		marginBlockStart: px,
		marginBlockEnd: px,
		marginInline: px,
		marginInlineStart: px,
		marginInlineEnd: px,
		fontSize: px,
		backgroundPositionX: px,
		backgroundPositionY: px
	}, transformValueTypes), {}, {
		zIndex: int,
		fillOpacity: alpha,
		strokeOpacity: alpha,
		numOctaves: int
	});
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/maps/defaults.mjs
	/**
	* A map of default value types for common values
	*/
	var defaultValueTypes = _objectSpread2(_objectSpread2({}, numberValueTypes), {}, {
		color,
		backgroundColor: color,
		outlineColor: color,
		fill: color,
		stroke: color,
		borderColor: color,
		borderTopColor: color,
		borderRightColor: color,
		borderBottomColor: color,
		borderLeftColor: color,
		filter,
		WebkitFilter: filter,
		mask,
		WebkitMask: mask
	});
	/**
	* Gets the default ValueType for the provided value key
	*/
	var getDefaultValueType = (key) => defaultValueTypes[key];
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/utils/animatable-none.mjs
	var customTypes = /*@__PURE__*/ new Set([filter, mask]);
	/**
	* The last call and its result. animate() on many elements asks for the
	* same none for each one, and parsing the value is the slow part.
	*/
	var lastKey;
	var lastValue;
	var lastNone;
	function getAnimatableNone(key, value) {
		if (key === lastKey && value === lastValue) return lastNone;
		let defaultValueType = getDefaultValueType(key);
		if (!customTypes.has(defaultValueType)) defaultValueType = complex;
		lastNone = defaultValueType.getAnimatableNone ? defaultValueType.getAnimatableNone(value) : void 0;
		lastKey = key;
		lastValue = value;
		return lastNone;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/keyframes/utils/fill-wildcards.mjs
	function fillWildcards(keyframes) {
		for (let i = 1; i < keyframes.length; i++) {
			var _keyframes$i;
			(_keyframes$i = keyframes[i]) !== null && _keyframes$i !== void 0 || (keyframes[i] = keyframes[i - 1]);
		}
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/dom/parse-transform.mjs
	var radToDeg = (rad) => rad * 180 / Math.PI;
	var rotate = (v) => {
		return rebaseAngle(radToDeg(Math.atan2(v[1], v[0])));
	};
	var matrix2dParsers = {
		x: 4,
		y: 5,
		translateX: 4,
		translateY: 5,
		scaleX: 0,
		scaleY: 3,
		scaleZ: () => 1,
		scale: (v) => (Math.abs(v[0]) + Math.abs(v[3])) / 2,
		rotate,
		rotateZ: rotate,
		skewX: (v) => radToDeg(Math.atan(v[1])),
		skewY: (v) => radToDeg(Math.atan(v[2])),
		skew: (v) => (Math.abs(v[1]) + Math.abs(v[2])) / 2
	};
	var rebaseAngle = (angle) => {
		angle = angle % 360;
		if (angle < 0) angle += 360;
		return angle;
	};
	var rotateZ = rotate;
	var scaleX = (v) => Math.hypot(v[0], v[1]);
	var scaleY = (v) => Math.hypot(v[4], v[5]);
	var matrix3dParsers = {
		x: 12,
		y: 13,
		z: 14,
		translateX: 12,
		translateY: 13,
		translateZ: 14,
		scaleX,
		scaleY,
		scaleZ: (v) => Math.hypot(v[8], v[9], v[10]),
		scale: (v) => (scaleX(v) + scaleY(v)) / 2,
		rotateX: (v) => rebaseAngle(radToDeg(Math.atan2(v[6], v[5]))),
		rotateY: (v) => rebaseAngle(radToDeg(Math.atan2(-v[2], v[0]))),
		rotateZ,
		rotate: rotateZ,
		skewX: (v) => radToDeg(Math.atan(v[4])),
		skewY: (v) => radToDeg(Math.atan(v[1])),
		skew: (v) => (Math.abs(v[1]) + Math.abs(v[4])) / 2
	};
	function defaultTransformValue(name) {
		return name.includes("scale") ? 1 : 0;
	}
	function parseValueFromTransform(transform, name) {
		if (!transform || transform === "none") return defaultTransformValue(name);
		const match = transform.match(/^matrix(3d)?\(([-\d.e\s,]+)\)$/u);
		if (!match) return defaultTransformValue(name);
		const valueParser = (match[1] ? matrix3dParsers : matrix2dParsers)[name];
		/**
		* parseFloat skips leading whitespace and stops at trailing whitespace.
		*/
		const values = match[2].split(",").map((v) => parseFloat(v));
		return typeof valueParser === "function" ? valueParser(values) : values[valueParser];
	}
	var readTransformValue = (instance, name) => {
		const { transform = "none" } = getComputedStyle(instance);
		return parseValueFromTransform(transform, name);
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/utils/keys-transform.mjs
	/**
	* Generate a list of every possible transform key.
	*/
	var transformPropOrder = [
		"transformPerspective",
		"x",
		"y",
		"z",
		"translateX",
		"translateY",
		"translateZ",
		"scale",
		"scaleX",
		"scaleY",
		"scaleZ",
		"rotate",
		"rotateX",
		"rotateY",
		"rotateZ",
		"skew",
		"skewX",
		"skewY"
	];
	/**
	* A quick lookup for transform props.
	*
	* `pathRotation` is a transform for routing purposes (skipped from raw
	* style application, wired to the transform composite, flags transform
	* dirty) but is intentionally NOT in `transformPropOrder` — it is
	* composed onto `rotate` at the build sites, not serialized in its own
	* slot, and must stay out of the order-array consumers (parse-transform,
	* unit-conversion, keys-position).
	*/
	var transformProps = /*@__PURE__*/ (() => /* @__PURE__ */ new Set([...transformPropOrder, "pathRotation"]))();
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/keyframes/utils/unit-conversion.mjs
	var isNumOrPxType = (v) => v === number || v === px;
	var transformKeys = /* @__PURE__ */ new Set([
		"x",
		"y",
		"z"
	]);
	var nonTranslationalTransformKeys = /* @__PURE__ */ transformPropOrder.filter((key) => !transformKeys.has(key));
	/**
	* Reset any bounding box-changing transforms so the element can be
	* measured. Returns the values to restore. Values already at their
	* default don't change the box, so they're left alone: an element with
	* only `rotate: 0` doesn't need to be re-rendered before measuring.
	*/
	function removeNonTranslationalTransform(visualElement) {
		const removedTransforms = [];
		nonTranslationalTransformKeys.forEach((key) => {
			const value = visualElement.getValue(key);
			if (value !== void 0) {
				const current = value.get();
				const reset = key.startsWith("scale") ? 1 : 0;
				if (current === reset) return;
				removedTransforms.push([key, current]);
				value.set(reset);
			}
		});
		return removedTransforms;
	}
	/**
	* Values that can only be measured from the bounding box. Elements with
	* these values need bounding box-changing transforms removed first.
	*/
	var boxDependentValues = /* @__PURE__ */ new Set(["bottom", "right"]);
	/**
	* Computed width/height is already in pixels and unaffected by
	* transforms. It's "auto" for elements without a layout box (e.g. inline),
	* in which case we fall back to measuring the bounding box.
	*/
	function measureDimension(computed, measureBox, axis, paddingStart, paddingEnd, boxSizing) {
		const px = parseFloat(computed);
		if (!isNaN(px)) return px;
		const { min, max } = measureBox()[axis];
		const size = max - min;
		return boxSizing === "border-box" ? size : size - parseFloat(paddingStart) - parseFloat(paddingEnd);
	}
	var transformX = ({ transform }) => parseValueFromTransform(transform, "x");
	var transformY = ({ transform }) => parseValueFromTransform(transform, "y");
	var positionalValues = {
		width: ({ width, paddingLeft = "0", paddingRight = "0", boxSizing }, measureBox) => measureDimension(width, measureBox, "x", paddingLeft, paddingRight, boxSizing),
		height: ({ height, paddingTop = "0", paddingBottom = "0", boxSizing }, measureBox) => measureDimension(height, measureBox, "y", paddingTop, paddingBottom, boxSizing),
		top: ({ top }) => parseFloat(top),
		left: ({ left }) => parseFloat(left),
		bottom: ({ top }, measureBox) => {
			const { y } = measureBox();
			return parseFloat(top) + (y.max - y.min);
		},
		right: ({ left }, measureBox) => {
			const { x } = measureBox();
			return parseFloat(left) + (x.max - x.min);
		},
		x: transformX,
		y: transformY,
		translateX: transformX,
		translateY: transformY
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/keyframes/KeyframesResolver.mjs
	var toResolve = /* @__PURE__ */ new Set();
	var isScheduled = false;
	var anyNeedsMeasurement = false;
	var isForced = false;
	function measureAllKeyframes() {
		if (anyNeedsMeasurement) {
			const resolversToMeasure = [];
			const elementsToMeasure = /* @__PURE__ */ new Set();
			const elementsToUntransform = /* @__PURE__ */ new Set();
			toResolve.forEach((resolver) => {
				if (!resolver.needsMeasurement) return;
				resolversToMeasure.push(resolver);
				elementsToMeasure.add(resolver.element);
				if (boxDependentValues.has(resolver.name)) elementsToUntransform.add(resolver.element);
			});
			const transformsToRestore = /* @__PURE__ */ new Map();
			/**
			* Write pass
			* Values measured from the bounding box need bounding box-changing
			* transforms removed first. Values read from computed style don't.
			*/
			elementsToUntransform.forEach((element) => {
				const removedTransforms = removeNonTranslationalTransform(element);
				if (!removedTransforms.length) return;
				transformsToRestore.set(element, removedTransforms);
				element.render();
			});
			resolversToMeasure.forEach((resolver) => resolver.measureInitialState());
			elementsToMeasure.forEach((element) => {
				element.render();
				const restore = transformsToRestore.get(element);
				if (restore) restore.forEach(([key, value]) => {
					var _element$getValue;
					(_element$getValue = element.getValue(key)) === null || _element$getValue === void 0 || _element$getValue.set(value);
				});
			});
			resolversToMeasure.forEach((resolver) => resolver.measureEndState());
			resolversToMeasure.forEach((resolver) => {
				if (resolver.suspendedScrollY !== void 0) window.scrollTo(0, resolver.suspendedScrollY);
			});
		}
		anyNeedsMeasurement = false;
		isScheduled = false;
		toResolve.forEach((resolver) => resolver.complete(isForced));
		toResolve.clear();
	}
	function readAllKeyframes() {
		toResolve.forEach((resolver) => {
			resolver.readKeyframes();
			if (resolver.needsMeasurement) anyNeedsMeasurement = true;
		});
	}
	function flushKeyframeResolvers() {
		isForced = true;
		readAllKeyframes();
		measureAllKeyframes();
		isForced = false;
	}
	/**
	* Normalise a value read from the subject into an animation origin: a
	* number read as a string ("0", "200") becomes a number, and a value
	* that isn't animatable (e.g. "none") but whose target is becomes an
	* animatable zero in the shape of the target.
	*/
	function readOrigin(value, name, target) {
		if (typeof value === "string") {
			if (isNumericalString(value) || isZeroValueString(value)) return parseFloat(value);
			else if (!complex.test(value) && complex.test(target)) return getAnimatableNone(name, target);
		}
		return value !== null && value !== void 0 ? value : void 0;
	}
	var KeyframeResolver = class {
		constructor(unresolvedKeyframes, onComplete, name, motionValue, element, isAsync = false) {
			this.state = "pending";
			/**
			* Track whether this resolver is async. If it is, it'll be added to the
			* resolver queue and flushed in the next frame. Resolvers that aren't going
			* to trigger read/write thrashing don't need to be async.
			*/
			this.isAsync = false;
			/**
			* Track whether this resolver needs to perform a measurement
			* to resolve its keyframes.
			*/
			this.needsMeasurement = false;
			this.unresolvedKeyframes = [...unresolvedKeyframes];
			this.onComplete = onComplete;
			this.name = name;
			this.motionValue = motionValue;
			this.element = element;
			this.isAsync = isAsync;
		}
		scheduleResolve() {
			this.state = "scheduled";
			if (this.isAsync) {
				toResolve.add(this);
				if (!isScheduled) {
					isScheduled = true;
					frame.read(readAllKeyframes);
					frame.resolveKeyframes(measureAllKeyframes);
				}
			} else {
				this.readKeyframes();
				this.complete();
			}
		}
		readKeyframes() {
			const { unresolvedKeyframes, name, element, motionValue } = this;
			if (unresolvedKeyframes[0] === null) {
				const currentValue = motionValue === null || motionValue === void 0 ? void 0 : motionValue.get();
				const finalKeyframe = unresolvedKeyframes[unresolvedKeyframes.length - 1];
				if (currentValue !== void 0) unresolvedKeyframes[0] = currentValue;
				else if (element && name) {
					const valueAsRead = readOrigin(element.readValue(name, finalKeyframe), name, finalKeyframe);
					if (valueAsRead !== void 0) unresolvedKeyframes[0] = valueAsRead;
				}
				if (unresolvedKeyframes[0] === void 0) unresolvedKeyframes[0] = finalKeyframe;
				if (motionValue && currentValue === void 0) motionValue.set(unresolvedKeyframes[0]);
			}
			fillWildcards(unresolvedKeyframes);
		}
		setFinalKeyframe() {}
		measureInitialState() {}
		renderEndStyles() {}
		measureEndState() {}
		complete(isForcedComplete = false) {
			this.state = "complete";
			this.onComplete(this.unresolvedKeyframes, this.finalKeyframe, isForcedComplete);
			toResolve.delete(this);
		}
		cancel() {
			if (this.state === "scheduled") {
				toResolve.delete(this);
				this.state = "pending";
			}
		}
		resume() {
			if (this.state === "pending") this.scheduleResolve();
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/dom/is-css-var.mjs
	var isCSSVar = (name) => name.startsWith("--");
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/dom/style-set.mjs
	function setStyle(element, name, value) {
		isCSSVar(name) ? element.style.setProperty(name, value) : element.style[name] = value;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/supports/flags.mjs
	/**
	* Add the ability for test suites to manually set support flags
	* to better test more environments.
	*/
	var supportsFlags = {};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/supports/memo.mjs
	function memoSupports(callback, supportsFlag) {
		const memoized = /* @__PURE__ */ memo(callback);
		return () => {
			var _supportsFlags$suppor;
			return (_supportsFlags$suppor = supportsFlags[supportsFlag]) !== null && _supportsFlags$suppor !== void 0 ? _supportsFlags$suppor : memoized();
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/supports/scroll-timeline.mjs
	var supportsScrollTimeline = /* @__PURE__ */ memoSupports(() => window.ScrollTimeline !== void 0, "scrollTimeline");
	var supportsViewTimeline = /* @__PURE__ */ memoSupports(() => window.ViewTimeline !== void 0, "viewTimeline");
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/supports/linear-easing.mjs
	var supportsLinearEasing = /*@__PURE__*/ memoSupports(() => {
		try {
			document.createElement("div").animate({ opacity: 0 }, { easing: "linear(0, 1)" });
		} catch (e) {
			return false;
		}
		return true;
	}, "linearEasing");
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/waapi/easing/cubic-bezier.mjs
	var cubicBezierAsString = ([a, b, c, d]) => `cubic-bezier(${a}, ${b}, ${c}, ${d})`;
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/waapi/easing/supported.mjs
	var supportedWaapiEasing = {
		linear: "linear",
		ease: "ease",
		easeIn: "ease-in",
		easeOut: "ease-out",
		easeInOut: "ease-in-out",
		circIn: /*@__PURE__*/ cubicBezierAsString([
			0,
			.65,
			.55,
			1
		]),
		circOut: /*@__PURE__*/ cubicBezierAsString([
			.55,
			0,
			1,
			.45
		]),
		backIn: /*@__PURE__*/ cubicBezierAsString([
			.31,
			.01,
			.66,
			-.59
		]),
		backOut: /*@__PURE__*/ cubicBezierAsString([
			.33,
			1.53,
			.69,
			.99
		])
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/waapi/easing/map-easing.mjs
	function mapEasingToNativeEasing(easing, duration) {
		if (!easing) return;
		else if (typeof easing === "function") return supportsLinearEasing() ? generateLinearEasing(easing, duration) : "ease-out";
		else if (/* @__PURE__ */ isBezierDefinition(easing)) return cubicBezierAsString(easing);
		else if (Array.isArray(easing)) return easing.map((segmentEasing) => mapEasingToNativeEasing(segmentEasing, duration) || supportedWaapiEasing.easeOut);
		else return supportedWaapiEasing[easing];
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/waapi/start-waapi-animation.mjs
	function startWaapiAnimation(element, valueName, keyframes, { delay = 0, duration = 300, repeat = 0, repeatType = "loop", ease = "easeOut", times } = {}, pseudoElement = void 0) {
		const keyframeOptions = { [valueName]: keyframes };
		if (times) keyframeOptions.offset = times;
		const easing = mapEasingToNativeEasing(ease, duration);
		/**
		* If this is an easing array, apply to keyframes, not animation as a whole
		*/
		if (Array.isArray(easing)) keyframeOptions.easing = easing;
		const options = {
			delay,
			duration,
			easing: !Array.isArray(easing) ? easing : "linear",
			fill: "both",
			iterations: repeat + 1,
			direction: repeatType === "reverse" ? "alternate" : "normal"
		};
		if (pseudoElement) options.pseudoElement = pseudoElement;
		return element.animate(keyframeOptions, options);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/generators/utils/is-generator.mjs
	function isGenerator(type) {
		return typeof type === "function" && "applyToOptions" in type;
	}
	//#endregion
	//#region \0@oxc-project+runtime@0.140.0/helpers/esm/objectWithoutPropertiesLoose.js
	function _objectWithoutPropertiesLoose(r, e) {
		if (null == r) return {};
		var t = {};
		for (var n in r) if ({}.hasOwnProperty.call(r, n)) {
			if (e.includes(n)) continue;
			t[n] = r[n];
		}
		return t;
	}
	//#endregion
	//#region \0@oxc-project+runtime@0.140.0/helpers/esm/objectWithoutProperties.js
	function _objectWithoutProperties(e, t) {
		if (null == e) return {};
		var o, r, i = _objectWithoutPropertiesLoose(e, t);
		if (Object.getOwnPropertySymbols) {
			var s = Object.getOwnPropertySymbols(e);
			for (r = 0; r < s.length; r++) o = s[r], t.includes(o) || {}.propertyIsEnumerable.call(e, o) && (i[o] = e[o]);
		}
		return i;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/waapi/utils/apply-generator.mjs
	var _excluded$9 = ["type"];
	function applyGeneratorOptions(_ref) {
		let { type } = _ref, options = _objectWithoutProperties(_ref, _excluded$9);
		if (isGenerator(type) && supportsLinearEasing()) return type.applyToOptions(options);
		else {
			var _options$duration, _options$ease;
			(_options$duration = options.duration) !== null && _options$duration !== void 0 || (options.duration = 300);
			(_options$ease = options.ease) !== null && _options$ease !== void 0 || (options.ease = "easeOut");
		}
		return options;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/NativeAnimation.mjs
	/**
	* NativeAnimation implements AnimationPlaybackControls for the browser's Web Animations API.
	*/
	var NativeAnimation = class extends WithPromise {
		constructor(options) {
			super();
			this.finishedTime = null;
			this.isStopped = false;
			/**
			* Tracks a manually-set start time that takes precedence over WAAPI's
			* dynamic startTime. This is cleared when play() or time setter is called,
			* allowing WAAPI to take over timing.
			*/
			this.manualStartTime = null;
			if (!options) return;
			const { element, name, keyframes, pseudoElement, allowFlatten = false, finalKeyframe, onComplete } = options;
			this.isPseudoElement = Boolean(pseudoElement);
			this.allowFlatten = allowFlatten;
			this.options = options;
			typeof process !== "undefined" && process.env.NODE_ENV !== "production" && invariant(typeof options.type !== "string", `Mini animate() doesn't support "type" as a string.`, "mini-spring");
			const transition = applyGeneratorOptions(options);
			this.animation = startWaapiAnimation(element, name, keyframes, transition, pseudoElement);
			if (transition.autoplay === false) this.animation.pause();
			this.animation.onfinish = this.onFinish = () => {
				this.animation.onfinish = null;
				this.finishedTime = this.time;
				if (!pseudoElement) {
					var _this$updateMotionVal;
					const keyframe = getFinalKeyframe(keyframes, this.options, finalKeyframe, this.speed);
					(_this$updateMotionVal = this.updateMotionValue) === null || _this$updateMotionVal === void 0 || _this$updateMotionVal.call(this, keyframe);
					/**
					* If we can, we want to commit the final style as set by the user,
					* rather than the computed keyframe value supplied by the animation.
					* We always do this, even when a motion value is present, to prevent
					* a visual flash in Firefox where the WAAPI animation's fill is removed
					* during cancel() before the scheduled render can apply the correct value.
					*/
					setStyle(element, name, keyframe);
					this.animation.cancel();
				}
				onComplete === null || onComplete === void 0 || onComplete();
				this.notifyFinished();
			};
			notifyAnimationStart(this, options, transition);
		}
		play() {
			if (this.isStopped) return;
			this.manualStartTime = null;
			this.animation.onfinish = this.onFinish;
			this.animation.play();
			if (this.state === "finished") this.updateFinished();
		}
		pause() {
			this.animation.pause();
		}
		complete() {
			var _this$animation$finis, _this$animation;
			if (!this.isStopped) this.animation.onfinish = this.onFinish;
			(_this$animation$finis = (_this$animation = this.animation).finish) === null || _this$animation$finis === void 0 || _this$animation$finis.call(_this$animation);
		}
		cancel() {
			this.animation.onfinish = null;
			try {
				this.animation.cancel();
			} catch (e) {}
		}
		stop() {
			if (this.isStopped) return;
			this.isStopped = true;
			/**
			* Before its finish event, a finished animation (an instant one is
			* as soon as it starts) is still showing its end, so it's stopped
			* like a running one. Otherwise that event would apply its end
			* over whatever animates the value next.
			*/
			if (this.state === "idle" || this.finishedTime !== null) return;
			if (this.updateMotionValue) this.updateMotionValue();
			else this.commitStyles();
			if (!this.isPseudoElement) this.cancel();
		}
		/**
		* WAAPI doesn't natively have any interruption capabilities.
		*
		* In this method, we commit styles back to the DOM before cancelling
		* the animation.
		*
		* This is designed to be overridden by NativeAnimationExtended, which
		* will create a renderless JS animation and sample it twice to calculate
		* its current value, "previous" value, and therefore allow
		* Motion to also correctly calculate velocity for any subsequent animation
		* while deferring the commit until the next animation frame.
		*/
		commitStyles() {
			var _this$options;
			const element = (_this$options = this.options) === null || _this$options === void 0 ? void 0 : _this$options.element;
			if (!this.isPseudoElement && (element === null || element === void 0 ? void 0 : element.isConnected)) {
				var _this$animation$commi, _this$animation2;
				(_this$animation$commi = (_this$animation2 = this.animation).commitStyles) === null || _this$animation$commi === void 0 || _this$animation$commi.call(_this$animation2);
			}
		}
		get duration() {
			var _this$animation$effec, _this$animation$effec2;
			const duration = ((_this$animation$effec = this.animation.effect) === null || _this$animation$effec === void 0 || (_this$animation$effec2 = _this$animation$effec.getComputedTiming) === null || _this$animation$effec2 === void 0 ? void 0 : _this$animation$effec2.call(_this$animation$effec).duration) || 0;
			return /* @__PURE__ */ millisecondsToSeconds(Number(duration));
		}
		get iterationDuration() {
			const { delay = 0 } = this.options || {};
			return this.duration + /* @__PURE__ */ millisecondsToSeconds(delay);
		}
		get time() {
			return /* @__PURE__ */ millisecondsToSeconds(Number(this.animation.currentTime) || 0);
		}
		set time(newTime) {
			const wasFinished = this.finishedTime !== null;
			this.manualStartTime = null;
			this.finishedTime = null;
			this.animation.currentTime = /* @__PURE__ */ secondsToMilliseconds(newTime);
			/**
			* Seeking out of "finished" leaves the animation paused, so play()
			* won't renew finished. Renew it here.
			*/
			if (wasFinished) {
				this.animation.pause();
				this.updateFinished();
			}
		}
		/**
		* The playback speed of the animation.
		* 1 = normal speed, 2 = double speed, 0.5 = half speed.
		*/
		get speed() {
			return this.animation.playbackRate;
		}
		set speed(newSpeed) {
			if (newSpeed < 0) this.finishedTime = null;
			this.animation.playbackRate = newSpeed;
		}
		get state() {
			return this.finishedTime !== null ? "finished" : this.animation.playState;
		}
		get startTime() {
			var _this$manualStartTime;
			return (_this$manualStartTime = this.manualStartTime) !== null && _this$manualStartTime !== void 0 ? _this$manualStartTime : Number(this.animation.startTime);
		}
		set startTime(newStartTime) {
			this.manualStartTime = this.animation.startTime = newStartTime;
		}
		/**
		* Attaches a timeline to the animation, for instance the `ScrollTimeline`.
		*/
		attachTimeline({ timeline, onAttach, observe }) {
			if (this.allowFlatten) {
				var _this$animation$effec3;
				(_this$animation$effec3 = this.animation.effect) === null || _this$animation$effec3 === void 0 || _this$animation$effec3.updateTiming({ easing: "linear" });
			}
			this.animation.onfinish = this.onFinish = null;
			if (timeline && supportsScrollTimeline()) {
				this.animation.timeline = timeline;
				onAttach === null || onAttach === void 0 || onAttach(this.animation);
				return noop;
			} else return observe(this);
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/waapi/utils/unsupported-easing.mjs
	var unsupportedEasingFunctions = {
		anticipate,
		backInOut,
		circInOut
	};
	function isUnsupportedEase(key) {
		return key in unsupportedEasingFunctions;
	}
	function replaceStringEasing(transition) {
		if (typeof transition.ease === "string" && isUnsupportedEase(transition.ease)) transition.ease = unsupportedEasingFunctions[transition.ease];
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/NativeAnimationExtended.mjs
	var _excluded$8 = [
		"motionValue",
		"onUpdate",
		"onComplete",
		"onPlay",
		"onStop",
		"element"
	];
	var NativeAnimationExtended = class extends NativeAnimation {
		constructor(options) {
			/**
			* The base NativeAnimation function only supports a subset
			* of Motion easings, and WAAPI also only supports some
			* easing functions via string/cubic-bezier definitions.
			*
			* This function replaces those unsupported easing functions
			* with a JS easing function. This will later get compiled
			* to a linear() easing function.
			*/
			replaceStringEasing(options);
			/**
			* Ensure we replace the transition type with a generator function
			* before passing to WAAPI.
			*
			* TODO: Does this have a better home? It could be shared with
			* JSAnimation.
			*/
			replaceTransitionType(options);
			super(options);
			/**
			* Only set startTime when the animation should autoplay.
			* Setting startTime on a paused WAAPI animation unpauses it
			* (per the WAAPI spec), which breaks autoplay: false.
			*/
			if (options.startTime !== void 0 && options.autoplay !== false) this.startTime = options.startTime;
			this.options = options;
		}
		/**
		* The animation's time now, in ms. Wall-clock rather than WAAPI's
		* currentTime while running, as under CPU load currentTime may not
		* reflect the actual elapsed time, causing incorrect sampling and
		* visual jumps.
		*/
		elapsed() {
			return this.state === "running" ? (time.now() - this.startTime) * this.speed : this.time * 1e3;
		}
		/**
		* The value at a time, from a renderless JS animation.
		*/
		sample(sampleTime) {
			if (!this.sampler) {
				const _this$options = this.options, { motionValue, onUpdate, onComplete, onPlay, onStop, element } = _this$options, options = _objectWithoutProperties(_this$options, _excluded$8);
				/**
				* Stop it straight away so its driver doesn't run every frame.
				* It can still be sampled.
				*/
				this.sampler = new JSAnimation(_objectSpread2(_objectSpread2({}, options), {}, { autoplay: false }));
				this.sampler.stop();
			}
			return this.sampler.sample(Math.max(0, sampleTime)).value;
		}
		/**
		* The value now, as WAAPI doesn't set the motion value while it runs.
		*/
		liveValue() {
			const { state } = this;
			if (state === "running" || state === "paused") return this.sample(this.elapsed());
		}
		/**
		* WAAPI doesn't natively have any interruption capabilities.
		*
		* Rather than read committed styles back out of the DOM, we can
		* sample a renderless JS animation twice to calculate its current
		* value, "previous" value, and therefore allow Motion to calculate
		* velocity for any subsequent animation.
		*/
		updateMotionValue(value) {
			const { motionValue, element, name } = this.options;
			if (!motionValue) return;
			if (value !== void 0) {
				motionValue.set(value);
				return;
			}
			const { speed } = this;
			const sampleTime = this.elapsed();
			const delta = this.state === "running" && speed ? clamp(0, 10, sampleTime) : 0;
			const current = this.sample(sampleTime);
			/**
			* Write the estimated value to inline style so it persists
			* after cancel(), covering the async gap before the next
			* animation starts.
			*/
			if (element && name) setStyle(element, name, current);
			motionValue.setWithVelocity(this.sample(sampleTime - delta * Math.sign(speed)), current, delta / Math.abs(speed || 1));
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/utils/is-animatable.mjs
	/**
	* Check if a value is animatable. Examples:
	*
	* ✅: 100, "100px", "#fff"
	* ❌: "block", "url(2.jpg)"
	* @param value
	*
	* @internal
	*/
	var isAnimatable = (value, name) => {
		if (name === "zIndex") return false;
		if (typeof value === "number" || Array.isArray(value)) return true;
		if (typeof value === "string" && (complex.test(value) || value === "0") && !value.startsWith("url(")) return true;
		return false;
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/utils/can-animate.mjs
	function hasKeyframesChanged(keyframes) {
		const current = keyframes[0];
		if (keyframes.length === 1) return true;
		for (let i = 0; i < keyframes.length; i++) if (keyframes[i] !== current) return true;
	}
	function canAnimate(keyframes, name, type, velocity) {
		/**
		* Check if we're able to animate between the start and end keyframes,
		* and throw a warning if we're attempting to animate between one that's
		* animatable and another that isn't.
		*/
		const originKeyframe = keyframes[0];
		if (originKeyframe === null) return false;
		/**
		* These aren't traditionally animatable but we do support them.
		* In future we could look into making this more generic or replacing
		* this function with mix() === mixImmediate
		*/
		if (name === "display" || name === "visibility") return true;
		const targetKeyframe = keyframes[keyframes.length - 1];
		const isOriginAnimatable = isAnimatable(originKeyframe, name);
		const isTargetAnimatable = isAnimatable(targetKeyframe, name);
		if (!isOriginAnimatable || !isTargetAnimatable) {
			isOriginAnimatable !== isTargetAnimatable && process.env.NODE_ENV !== "production" && warning(false, `You are trying to animate ${name} from "${originKeyframe}" to "${targetKeyframe}". "${isOriginAnimatable ? targetKeyframe : originKeyframe}" is not an animatable value.`, "value-not-animatable");
			return false;
		}
		return hasKeyframesChanged(keyframes) || (type === "spring" || isGenerator(type)) && velocity;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/utils/make-animation-instant.mjs
	function makeAnimationInstant(options) {
		options.duration = 0;
		options.type = "keyframes";
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/waapi/utils/accelerated-values.mjs
	/**
	* A list of values that can be hardware-accelerated.
	*
	* Colors aren't included: WAAPI mixes them in sRGB, but JS animations
	* (and the sampler that estimates a WAAPI value on interrupt) mix them
	* in linear color space, so interrupting one would visibly jump.
	*/
	var acceleratedValues = /* @__PURE__ */ new Set([
		"opacity",
		"clipPath",
		"filter",
		"transform"
	]);
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/waapi/utils/is-browser-color.mjs
	var browserColorFunctions = /^(?:oklch|oklab|lab|lch|color|color-mix|light-dark)\(/;
	function hasBrowserOnlyColors(keyframes) {
		for (let i = 0; i < keyframes.length; i++) if (typeof keyframes[i] === "string" && browserColorFunctions.test(keyframes[i])) return true;
		return false;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/waapi/utils/needs-mixer.mjs
	/**
	* Whether an animation needs its mixer, which WAAPI can't call. Numbers
	* blend as usual, and an animation whose mixer declines every pair runs
	* as it would without one.
	*/
	var needsMixer = ({ mixer, keyframes }) => mixer && typeof keyframes[0] !== "number" && keyframes.some((keyframe, i) => i && mixer(keyframes[i - 1], keyframe));
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/waapi/supports/waapi.mjs
	var colorProperties = /* @__PURE__ */ new Set([
		"color",
		"backgroundColor",
		"outlineColor",
		"fill",
		"stroke",
		"borderColor",
		"borderTopColor",
		"borderRightColor",
		"borderBottomColor",
		"borderLeftColor"
	]);
	/**
	* WAAPI runs on the browser's clock, so on a manual clock every animation
	* runs in JS where processFrame can drive it. Set the flag before starting
	* animations: running WAAPI animations stay on the browser's clock.
	*/
	var supportsWaapi = () => !MotionGlobalConfig.useManualTiming && Object.hasOwnProperty.call(Element.prototype, "animate");
	function supportsBrowserAnimation(options) {
		var _motionValue$owner;
		const { motionValue, name, repeatDelay, repeatType, damping, type, keyframes } = options;
		/**
		* Most values can't be accelerated at all, so check the name before
		* looking at the element or its props.
		*/
		if (!name || !(acceleratedValues.has(name) || colorProperties.has(name))) return false;
		const subject = motionValue === null || motionValue === void 0 || (_motionValue$owner = motionValue.owner) === null || _motionValue$owner === void 0 ? void 0 : _motionValue$owner.current;
		/**
		* We use instanceof checks instead of isHTMLElement()/isSVGElement()
		* because we explicitly **don't** want elements in different timing
		* contexts (i.e. popups) to be accelerated, as it's not possible to sync
		* these animations properly with those driven from the main window
		* frameloop.
		*/
		if (!(subject instanceof HTMLElement) && !(subject instanceof SVGElement)) return false;
		const { onUpdate, transformTemplate } = motionValue.owner.getProps();
		return supportsWaapi() && (acceleratedValues.has(name) || colorProperties.has(name) && hasBrowserOnlyColors(keyframes)) && (name !== "transform" || !transformTemplate) && !onUpdate && !repeatDelay && repeatType !== "mirror" && damping !== 0 && type !== "inertia" && !needsMixer(options);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/utils/get-as-type.mjs
	/**
	* Provided a value and a ValueType, returns the value as that value type.
	*/
	var getValueAsType = (value, type) => {
		return type && typeof value === "number" ? type.transform(value) : value;
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/html/utils/build-transform.mjs
	var translateAlias = {
		x: "translateX",
		y: "translateY",
		z: "translateZ",
		transformPerspective: "perspective"
	};
	var numTransforms = transformPropOrder.length;
	/**
	* Cache of `translateX(`-style openers so each transform function is a few
	* string concatenations rather than a template.
	*/
	var openers = {};
	/**
	* A transform function, e.g. `translateX(10px)` for `x: 10`.
	*/
	var transformFunction = (key, value, valueAsType = getValueAsType(value, transformValueTypes[key])) => (openers[key] || (openers[key] = (translateAlias[key] || key) + "(")) + valueAsType + ")";
	/**
	* Whether a transform value is at its default, so can be left out.
	*/
	var isDefaultTransform = (key, value) => (typeof value === "number" ? value : parseFloat(value)) === (key.startsWith("scale") ? 1 : 0);
	/**
	* Build a CSS transform style from individual x/y/scale etc properties.
	*
	* This outputs with a default order of transforms/scales/rotations, this can be customised by
	* providing a transformTemplate function.
	*/
	function buildTransform$1(latestValues, transform, transformTemplate) {
		let transformString = "";
		/**
		* Loop over all possible transforms in order, adding the ones that
		* are present to the transform string.
		*/
		for (let i = 0; i < numTransforms; i++) {
			const key = transformPropOrder[i];
			const value = latestValues[key];
			if (value === void 0) continue;
			const valueAsType = transformTemplate && (transform[key] = getValueAsType(value, numberValueTypes[key]));
			if (!isDefaultTransform(key, value)) transformString += transformFunction(key, value, valueAsType || void 0) + " ";
		}
		const pathRotation = latestValues.pathRotation;
		if (pathRotation) transformString += transformFunction("rotate", pathRotation);
		transformString = transformString.trim();
		return transformTemplate ? transformTemplate(transform, transformString) : transformString || "none";
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/waapi/transforms/groups.mjs
	var transformGroups = /* @__PURE__ */ new WeakMap();
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/waapi/transforms/TransformAnimation.mjs
	/**
	* Sample at the interruption sampling rate, up to a cap for long
	* animations.
	*/
	var maxSamples = 200;
	/**
	* How far values may stray from the WAAPI animation: as a fraction of
	* each value's change when they share an easing, otherwise in px or deg,
	* or for scale.
	*/
	var easingTolerance = .001;
	var sampleTolerance = .1;
	var scaleTolerance = .001;
	/**
	* If an outside write, or a seek the WAAPI animation can't follow,
	* happens again within this window, the group is being driven every
	* frame (scrubbing, drag), which is cheaper on the main thread than
	* rebuilding the WAAPI animation every frame.
	*/
	var churnWindow = 100;
	/**
	* A WAAPI animation that starts moving later than this, as most segments
	* of a long sequence do, is built this long before it starts, rather than
	* all at once at the start.
	*/
	var buildAhead = 100;
	/**
	* Named easings that are the same cubic-bezier in JS and CSS.
	*/
	var nativeEasings = /* @__PURE__ */ new Set([
		"linear",
		"easeIn",
		"easeOut",
		"easeInOut"
	]);
	var isNativeEasing = (ease) => nativeEasings.has(ease);
	/**
	* The last trace of each easing WAAPI can't run into linear(), with its
	* number of samples, so the elements of a sequence that share an easing
	* and duration trace it once.
	*/
	var traced = /* @__PURE__ */ new WeakMap();
	var trace = (ease, samples) => {
		let last = traced.get(ease);
		if ((last === null || last === void 0 ? void 0 : last[0]) !== samples) {
			last = [samples, "linear(" + defaultOffset$1(Array(samples + 1)).map((p) => round(ease(p)) + " " + round(p * 100) + "%") + ")"];
			traced.set(ease, last);
		}
		return last[1];
	};
	/**
	* How many samples trace an easing between two timestamps.
	*/
	var countSamples = (from, to) => Math.min(maxSamples, Math.max(2, Math.ceil((to - from) / 10)));
	/**
	* Whether two eased progresses match. False if either is NaN.
	*/
	var isNear = (a, b) => Math.abs(a - b) <= easingTolerance;
	var byTime = (a, b) => a - b;
	/**
	* n + 1 evenly spaced timestamps, from one timestamp to another.
	*/
	var spread = (from, to, n) => defaultOffset$1(Array(n + 1)).map((p) => mixNumber$1(from, to, p));
	var getOwner = (options) => options.motionValue.owner;
	var getGroup = (element) => transformGroups.get(element);
	/**
	* Whether an animation has ended, so can leave its group.
	*/
	var hasEnded = ({ state }) => state === "idle" || state === "finished";
	var read = (owner, key) => {
		var _owner$getValue;
		return owner.latestValues ? owner.latestValues[key] : (_owner$getValue = owner.getValue(key)) === null || _owner$getValue === void 0 ? void 0 : _owner$getValue.get();
	};
	/**
	* Whether this animation should join its element's transform group.
	* Animations that can't be accelerated still join, so the group knows
	* to stay on the main thread while they run. Browsers without linear()
	* easing stay on the main thread.
	*/
	var canGroupTransform = ({ name, motionValue }) => {
		var _motionValue$owner;
		return name && transformPropOrder.includes(name) && (motionValue === null || motionValue === void 0 || (_motionValue$owner = motionValue.owner) === null || _motionValue$owner === void 0 ? void 0 : _motionValue$owner.current) instanceof HTMLElement && supportsWaapi() && supportsLinearEasing();
	};
	function canAccelerateTransform(options) {
		var _owner$projection;
		const owner = getOwner(options);
		const { onUpdate, transformTemplate } = owner.getProps();
		return !options.isHandoff && !onUpdate && !options.hasOnUpdate && !transformTemplate && options.type !== "inertia" && (read(owner, "transform") || "none") === "none" && !read(owner, "pathRotation") && !((_owner$projection = owner.projection) === null || _owner$projection === void 0 ? void 0 : _owner$projection.isProjecting()) && !needsMixer(options);
	}
	/**
	* Starting or stopping tells the group to update its WAAPI animation.
	* The frame loop driver is only made once the group is on the main
	* thread, as accelerated animations never tick.
	*/
	var TransformDriver = class {
		constructor(element, update, makeDriver, animation) {
			this.element = element;
			this.update = update;
			this.makeDriver = makeDriver;
			this.animation = animation;
		}
		get js() {
			return this.driver || (this.driver = this.makeDriver(this.update));
		}
		now() {
			return this.driver || this.makeDriver !== frameloopDriver ? this.js.now() : frameData.isProcessing ? frameData.timestamp : time.now();
		}
		/**
		* keepAlive is false when seeking. Seeking the WAAPI animation is
		* free, but if a seek needs a rebuild and keeps happening, the group
		* moves to the main thread.
		*/
		start(keepAlive = true) {
			const group = getGroup(this.element);
			!group || group.isJS ? this.js.start(keepAlive) : group.schedule(false, !keepAlive);
		}
		stopJS() {
			var _this$driver;
			(_this$driver = this.driver) === null || _this$driver === void 0 || _this$driver.stop();
		}
		stop() {
			this.stopJS();
			const group = getGroup(this.element);
			group && !group.isFinishing && group.release(this.animation);
		}
	};
	/**
	* JSAnimation's time setter, looked up on first use rather than at module
	* load, so the module has no top-level side effects and stays
	* tree-shakeable in flattened bundles.
	*/
	var setTime;
	var TransformAnimation = class extends JSAnimation {
		constructor(options) {
			const element = getOwner(options).current;
			const { driver = frameloopDriver } = options;
			let animation;
			/**
			* Before JSAnimation replaces the type with its generator.
			*/
			const canAccelerate = canAccelerateTransform(options);
			/**
			* The driver ticks on the main thread only once the group has
			* moved there, so its frame loop driver is made then.
			*/
			options.driver = (update) => new TransformDriver(element, update, driver, animation);
			super(options);
			animation = this;
			/**
			* The first driver is made in super(), before this was assigned.
			*/
			const firstDriver = this.driver;
			firstDriver && (firstDriver.animation = this);
			this.canAccelerate = canAccelerate;
			/**
			* stop is bound in JSAnimation, so wrap it rather than override.
			* Before stopping, set the motion value to where the WAAPI
			* animation is now, with velocity, for the next animation to
			* start from.
			*/
			const { stop } = this;
			this.stop = () => {
				this.isAccelerated() && this.sync();
				stop();
			};
		}
		/**
		* Each keyframe's offset, made once for the keyframes rather than on
		* every build.
		*/
		offsets() {
			const { keyframes, times } = this.options;
			if (times) return times;
			if (this.offsetsOf !== keyframes) {
				this.offsetsOf = keyframes;
				this.cachedOffsets = defaultOffset$1(keyframes);
			}
			return this.cachedOffsets;
		}
		get group() {
			return getGroup(getOwner(this.options).current);
		}
		get js() {
			var _this$driver2;
			return (_this$driver2 = this.driver) === null || _this$driver2 === void 0 ? void 0 : _this$driver2.js;
		}
		stopJS() {
			var _this$driver3;
			(_this$driver3 = this.driver) === null || _this$driver3 === void 0 || _this$driver3.stopJS();
		}
		get name() {
			return this.options.name;
		}
		/**
		* When this stops moving, or, if it repeats forever, when it starts
		* repeating, and how long each repeat takes. Held (paused, or at
		* speed 0) animations never stop moving.
		*/
		timing() {
			const { startTime, speed, totalDuration } = this;
			const { delay = 0, repeatType } = this.options;
			return this.holdTime !== null ? [Infinity, 0] : totalDuration === Infinity ? [startTime + delay / speed, this.resolvedDuration * (repeatType === "loop" ? 1 : 2) / speed || 1] : [startTime + (delay + totalDuration) / speed, 0];
		}
		/**
		* Whether this is running, or paused, on the compositor.
		*/
		isAccelerated() {
			const { group, state } = this;
			return (group === null || group === void 0 ? void 0 : group.tracks.has(this)) && !group.isJS && this.canAccelerate && (state === "running" || state === "paused");
		}
		/**
		* The value now, while this runs on the compositor and so doesn't
		* set its motion value every frame.
		*/
		liveValue() {
			return this.isAccelerated() ? this.sampleAt(time.now()) : void 0;
		}
		/**
		* If this moves between two keyframes only, holding still either side
		* of them, as each value of a sequence segment does, when it starts
		* and stops moving, and its easing: as a string if WAAPI runs it
		* exactly, otherwise its function, to trace.
		*/
		tween() {
			const { keyframes: keyframes$1, type, repeat, delay = 0 } = this.options;
			let span = -1;
			if (repeat || type !== keyframes || this.holdTime !== null) return;
			for (let i = 1; i < keyframes$1.length; i++) if (keyframes$1[i] !== keyframes$1[i - 1]) {
				if (span >= 0) return;
				span = i - 1;
			}
			let { ease } = this.options;
			if (/* @__PURE__ */ isEasingArray(ease)) ease = ease[span];
			const offsets = this.offsets();
			const at = (i) => this.startTime + (delay + offsets[i] * this.totalDuration) / this.speed;
			if (span >= 0) {
				const easing = /* @__PURE__ */ isBezierDefinition(ease) ? cubicBezierAsString(ease) : isNativeEasing(ease) ? supportedWaapiEasing[ease] : easingDefinitionToFunction(ease);
				/**
				* An easing that doesn't run from 0 to 1 doesn't move between
				* the keyframes, so is traced from the values it gives instead.
				*/
				return [
					at(span),
					at(span + 1),
					typeof easing === "string" || isNear(easing(0), 0) && isNear(easing(1), 1) ? easing : void 0
				];
			}
		}
		/**
		* The timestamps between two timestamps where this reaches a
		* keyframe or starts a repeat, where it can turn or jump.
		*/
		boundaries(from, to) {
			const { startTime, speed, resolvedDuration, options } = this;
			const { delay = 0, repeat = 0, repeatDelay = 0, repeatType, type } = options;
			const offsets = (type || keyframes) === keyframes ? this.offsets() : [0, 1];
			const start = startTime + delay / speed;
			const result = [];
			if (this.holdTime !== null || !(resolvedDuration > 0)) return result;
			for (let i = Math.max(0, Math.floor((from - start) * speed / resolvedDuration)); i <= repeat; i++) {
				const iterationStart = start + i * resolvedDuration / speed;
				if (iterationStart > to) break;
				for (const offset of offsets) {
					const t = iterationStart + (i % 2 && repeatType && repeatType !== "loop" ? 1 - offset : offset) * (resolvedDuration - repeatDelay) / speed;
					t > from && t < to && result.push(t);
				}
			}
			return result;
		}
		/**
		* The value at a timestamp, as a number.
		*/
		numberAt(timestamp) {
			return parseFloat(this.sampleAt(timestamp, true));
		}
		/**
		* Write the current value, and velocity, to the motion value.
		*/
		sync() {
			const now = time.now();
			const value = this.sampleAt(now, true);
			/**
			* A held value doesn't move, so there's no need to sample it
			* twice.
			*/
			this.options.motionValue.setWithVelocity(this.holdTime === null ? this.sampleAt(now - 10, true) : value, value, 10);
		}
		play() {
			/**
			* A stopped animation (one that was interrupted) can't play again,
			* so it mustn't join the group.
			*/
			if (this.isStopped) return;
			(this.group || createGroup(getOwner(this.options))).tracks.add(this);
			super.play();
		}
		pause() {
			super.pause();
			this.isAccelerated() && this.group.schedule(false);
		}
		/**
		* JSAnimation finishes on its next tick, which only happens once the
		* group is on the main thread, so finish now. That includes an
		* animation that can't be accelerated but reached its end before the
		* group could move there.
		*/
		complete() {
			super.complete();
			const { group } = this;
			group && !group.isJS && this.tick(time.now());
		}
		/**
		* Without a tick to rebase it, a held time still includes the delay,
		* so take it off here, as a JS animation does on its next tick.
		*/
		get time() {
			if (this.isAccelerated()) return /* @__PURE__ */ millisecondsToSeconds(clamp(0, this.totalDuration, this.at(time.now()) - (this.options.delay || 0)));
			return super.time;
		}
		/**
		* Calls JSAnimation's setter directly, as `super.time =` is a slow
		* path in V8 and this runs for every animation of a seeked sequence.
		*/
		set time(newTime) {
			var _setTime;
			((_setTime = setTime) !== null && _setTime !== void 0 ? _setTime : setTime = Object.getOwnPropertyDescriptor(JSAnimation.prototype, "time").set).call(this, newTime);
		}
		/**
		* Scroll timelines set time every frame, so run these on the main
		* thread.
		*/
		attachTimeline(timeline) {
			var _this$group;
			this.canAccelerate = false;
			(_this$group = this.group) === null || _this$group === void 0 || _this$group.demote(true);
			return super.attachTimeline(timeline);
		}
	};
	/**
	* Groups that build straight after the current task build in one
	* microtask, rather than one each.
	*/
	var builds;
	var buildSoon = (build) => {
		builds || queueMicrotask(() => {
			const queue = builds;
			builds = void 0;
			queue.forEach((build) => build());
		});
		(builds || (builds = [])).push(build);
	};
	function createGroup(owner) {
		const element = owner.current;
		const tracks = /* @__PURE__ */ new Set();
		const byKey = /* @__PURE__ */ new Map();
		/**
		* Transforms that aren't animating, as built into the WAAPI animation.
		*/
		let statics = {};
		/**
		* The transforms in the WAAPI animation, in order.
		*/
		let keys = [];
		let built = /* @__PURE__ */ new Map();
		let segments = [];
		let needsBuild = false;
		let isScheduled = false;
		let isEnded = false;
		let hasChurned = false;
		let lastChurn = -Infinity;
		let wake;
		let wakeAt = Infinity;
		/**
		* While waiting to build a tween that starts later, how long after
		* the last build to build it.
		*/
		let buildAt;
		const has = (key) => {
			for (const track of tracks) if (track.name === key) return true;
		};
		/**
		* The transform values at a timestamp or, without one, from the
		* motion values. Animations that don't repeat forever are sampled no
		* earlier than settled, so a loop that starts from an earlier cycle
		* boundary holds them at their end.
		*/
		const valuesAt = (timestamp, settled) => {
			const values = {};
			for (const key of timestamp === void 0 ? transformPropOrder : keys) {
				const track = byKey.get(key);
				const value = timestamp === void 0 ? read(owner, key) : track ? track.sampleAt(settled > timestamp && !track.timing()[1] ? settled : timestamp) : statics[key];
				if (value !== void 0) values[key] = value;
			}
			return values;
		};
		/**
		* Build a transform from values in transformPropOrder. For a keyframe,
		* every key is written, even at its default, so each keyframe has the
		* same list of functions and the browser interpolates them one by one.
		* As an inline style, defaults are left out, as buildTransform does.
		*/
		const toTransform = (values, isStyle) => {
			let transform = "";
			for (const key in values) {
				const value = values[key];
				if (!isStyle || !isDefaultTransform(key, value)) transform += transformFunction(key, value) + " ";
			}
			return (isStyle ? transform.trim() : transform) || "none";
		};
		/**
		* Build the transform at a timestamp.
		*/
		const compose = (timestamp, settled) => toTransform(valuesAt(timestamp, settled));
		/**
		* Write the transform as an inline style, as the renderer would.
		*/
		const commit = (values = valuesAt()) => {
			element.style.transform = toTransform(values, true);
		};
		/**
		* Cancel a WAAPI animation and remove its handlers, as WebKit never
		* collects an animation once it has run, nor anything its handlers
		* reference (#4034).
		*/
		const cancel = (animation) => {
			animation.onfinish = animation.oncancel = null;
			animation.cancel();
		};
		/**
		* Cancel the WAAPI animations, by default first committing the
		* transform. The renderer writes its own version on its next render.
		*/
		const stop = (shouldCommit = true) => {
			clearTimeout(wake);
			wakeAt = Infinity;
			buildAt = void 0;
			shouldCommit && commit();
			segments.forEach(({ animation }) => cancel(animation));
			segments = [];
		};
		/**
		* A WAAPI animation that add() starts by setting its startTime. Playing
		* it first, as element.animate() does, would leave WebKit holding that
		* play's ready time once startTime ends the play, and it uses that for
		* the next updatePlaybackRate(), so the animation would jump.
		*/
		const create = (keyframes, options) => new Animation(new KeyframeEffect(element, keyframes, options));
		const add = (animation, offset, end = Infinity) => {
			const segment = {
				animation,
				offset,
				end
			};
			animation.startTime = time.now() + offset;
			/**
			* Animations finish when the WAAPI animation reaches their end.
			* Once a loop has taken over, the finished animation isn't needed.
			*/
			if (end < Infinity) animation.onfinish = () => {
				segment.isDone = true;
				if (segments.some((s) => s.end === Infinity)) {
					cancel(animation);
					segments = segments.filter((s) => s !== segment);
				}
				group.schedule(false);
			};
			/**
			* Something else cancelled it, so carry on on the main thread.
			*/
			animation.oncancel = () => segments.includes(segment) && group.demote();
			segments.push(segment);
		};
		/**
		* Where a value jumps between two timestamps, as when a repeat starts
		* again: the timestamps either side of the jump, or none if it moves
		* there continuously.
		*/
		const jumpAt = (value, a, b) => {
			const change = (x, y) => Math.abs(value(y) - value(x));
			const size = change(a, b);
			while (b - a > .01) {
				const mid = (a + b) / 2;
				change(a, mid) > change(mid, b) ? b = mid : a = mid;
			}
			return change(a, b) > size / 2 ? [a, b] : [];
		};
		/**
		* If every moving animation follows the same eased progress between
		* two timestamps, the easing that describes it.
		*/
		const getEasing = (moving, from, to, bounds) => {
			const samples = countSamples(from, to);
			/**
			* Too many keyframes or repeats to follow with this many samples.
			*/
			if (bounds.length * 4 > samples) return;
			/**
			* First check half way, where values with different easings
			* usually differ, before sampling every value many times.
			*/
			let quick;
			for (const track of moving) {
				const first = track.numberAt(from);
				const p = (track.numberAt((from + to) / 2) - first) / (track.numberAt(to) - first);
				/**
				* NaN if it doesn't move.
				*/
				if (p !== p) continue;
				if (quick === void 0) quick = p;
				else if (!isNear(p, quick)) return;
			}
			const at = spread(from, to, samples).concat(bounds).sort(byTime);
			const position = (t) => /* @__PURE__ */ progress(from, to, t);
			let shared;
			let progressAt;
			for (const track of moving) {
				const first = track.numberAt(from);
				const changes = at.map((t) => track.numberAt(t) - first);
				const end = changes[changes.length - 1];
				/**
				* A value that ends only a tiny way from where it started, as
				* a round trip does if it's built just after it starts, or
				* from a float residue, ends where it started. Dividing by
				* that tiny range would stretch the easing to values the
				* compositor can't render.
				*/
				const range = changes.some((change) => Math.abs(change) * easingTolerance > Math.abs(end)) ? 0 : end;
				const progress = changes.map((change) => range ? change / range : change);
				/**
				* The first value that moves sets the easing, and every other
				* one must follow it. A value that doesn't change, like one
				* still in its delay, fits any easing. One that changes but
				* ends where it started fits none.
				*/
				if (range && !shared) {
					shared = progress;
					progressAt = (t) => (track.numberAt(t) - first) / range;
				} else if (progress.some((p, i) => !isNear(p, range && shared[i]))) return;
			}
			if (!shared || shared.every((p, i) => isNear(p, position(at[i])))) return "linear";
			/**
			* A repeat that starts again jumps back, which takes two points at
			* the same position.
			*/
			const points = [];
			const point = (t, p = progressAt(t)) => points.push(round(p) + " " + round(position(t) * 100) + "%");
			shared.forEach((p, i) => {
				i && Math.abs(p - shared[i - 1]) > .2 && jumpAt(progressAt, at[i - 1], at[i]).forEach((t) => point(t));
				point(at[i], p);
			});
			return "linear(" + points + ")";
		};
		/**
		* Sample timestamps between two timestamps, closer together where the
		* moving animations curve.
		*/
		const sample = (moving, from, to, bounds) => {
			const times = [from];
			/**
			* A linear tween is straight between its keyframes, so only the
			* other values can curve, and a tween only while it moves.
			*/
			const curved = [];
			let curveFrom = to;
			let curveTo = from;
			for (const track of moving) {
				const tween = track.tween();
				if ((tween === null || tween === void 0 ? void 0 : tween[2]) !== "linear") {
					const [trackEnd, cycle] = track.timing();
					const [a, b] = tween || [from, cycle ? to : trackEnd];
					curveFrom = Math.min(curveFrom, a);
					curveTo = Math.max(curveTo, b);
					curved.push(track);
				}
			}
			curveFrom = Math.max(from, curveFrom);
			curveTo = Math.min(to, curveTo);
			/**
			* Values that aren't numbers, like calc(), are left to the
			* browser to interpolate.
			*/
			const isStraight = (a, b) => curved.every((track) => !(Math.abs(track.numberAt((a + b) / 2) - (track.numberAt(a) + track.numberAt(b)) / 2) > (track.name.startsWith("scale") ? scaleTolerance : sampleTolerance)));
			const split = (a, b, depth) => {
				if (b - a < 1 || isStraight(a, b)) times.push(b);
				else if (depth < 4) {
					split(a, (a + b) / 2, depth + 1);
					split((a + b) / 2, b, depth + 1);
				} else {
					/**
					* Keyframes either side of a jump, like a repeat starting
					* again, so it doesn't play as a quick sweep.
					*/
					for (const track of moving) times.push(...jumpAt((t) => track.numberAt(t), a, b));
					times.push(b);
				}
			};
			/**
			* Split at least every 100ms where a value can curve, and at every
			* keyframe and repeat, either side of where a value can jump.
			*/
			const ends = curveTo > curveFrom ? spread(curveFrom, curveTo, Math.ceil((curveTo - curveFrom) / 100)) : [];
			ends.push(to);
			for (const t of bounds) ends.push(t, Math.min(t + .01, to));
			let start = from;
			for (const end of ends.sort(byTime)) {
				end > start && split(start, end, 0);
				start = end;
			}
			return times.sort(byTime);
		};
		/**
		* If every moving animation is the same tween, started together, as
		* happens for the values of one animate() call or transition, when
		* they move and their native easing.
		*/
		const getTween = (moving) => {
			let shared;
			for (const track of moving) {
				const tween = track.tween();
				if (!tween || shared && (Math.abs(tween[0] - shared[0]) > 1 || Math.abs(tween[1] - shared[1]) > 1)) return;
				/**
				* Easings that differ, like the springs a sequence makes for
				* each value, can still be the same curve.
				*/
				shared = [
					tween[0],
					tween[1],
					!shared || tween[2] === shared[2] ? tween[2] : void 0
				];
			}
			return shared;
		};
		/**
		* A WAAPI animation of the composed transform between two timestamps.
		*/
		const run = (moving, from, to, nativeEasing, options = { fill: "both" }, settled) => {
			/**
			* With an easing given, there's nothing to sample, so no need
			* for the boundaries.
			*/
			const bounds = nativeEasing ? [] : moving.flatMap((track) => track.boundaries(from, to));
			const easing = nativeEasing || getEasing(moving, from, to, bounds);
			const times = easing ? [from, to] : sample(moving, from, to, bounds);
			const transform = times.map((t) => compose(t, settled));
			let keyframes = { transform };
			if (!easing) keyframes.offset = times.map((t) => /* @__PURE__ */ progress(from, to, t));
			/**
			* If nothing moves, don't hold a transform, which, even at its
			* default, would make the element a containing block. The empty
			* animation still finishes the animations.
			*/
			if (transform.every((t) => t === transform[0])) {
				commit(valuesAt(from, settled));
				keyframes = null;
			}
			return create(keyframes, _objectSpread2(_objectSpread2({}, options), {}, {
				duration: to - from,
				easing: easing || "linear"
			}));
		};
		/**
		* Check whether it's time to build in this long. A check that's due
		* sooner is kept, and checks again if it's early, so pausing and
		* playing don't each replace a timer. One due later, after a seek or
		* speed change while held, is replaced.
		*/
		const wakeIn = (delay) => {
			const at = time.now() + delay;
			if (at < wakeAt) {
				clearTimeout(wake);
				wakeAt = at;
				wake = setTimeout(() => {
					wakeAt = Infinity;
					group.schedule(false);
				}, delay);
			}
		};
		/**
		* Replace the WAAPI animations with ones built from now. Returns
		* undefined if the animations can't be composed.
		*/
		const animate = (now) => {
			/**
			* The finite part runs until the last finite animation (or the
			* last delay) ends. Infinitely repeating animations then continue
			* as one looping WAAPI animation, which needs them to share a
			* cycle.
			*/
			let end = now;
			let cycle = 0;
			let cycleStart = 0;
			const moving = [];
			const looping = [];
			const ends = /* @__PURE__ */ new Set();
			byKey.clear();
			built = /* @__PURE__ */ new Map();
			for (const track of tracks) {
				byKey.set(track.name, track);
				const [trackEnd, trackCycle] = track.timing();
				const isHeld = trackEnd === Infinity;
				built.set(track, [
					track.at(now),
					track.speed,
					isHeld
				]);
				if (isHeld) continue;
				if (track.speed < 0) return;
				if (trackCycle) {
					if (cycle) {
						const phase = (trackEnd - cycleStart) / trackCycle;
						if (Math.abs(trackCycle - cycle) > 1 || Math.abs(phase - Math.round(phase)) * cycle > 1) return;
					} else {
						cycle = trackCycle;
						cycleStart = trackEnd;
					}
					looping.push(track);
				} else ends.add(trackEnd);
				moving.push(track);
				end = Math.max(end, trackEnd);
			}
			statics = {};
			/**
			* Transforms that aren't animating are left out at their default.
			*/
			keys = transformPropOrder.filter((key) => {
				if (byKey.has(key)) return true;
				const value = statics[key] = read(owner, key);
				return value !== void 0 && !isDefaultTransform(key, value);
			});
			stop(false);
			/**
			* Values that share one tween are one WAAPI animation of it, with
			* two keyframes and its own easing, from when they started.
			*/
			const tween = !cycle && getTween(moving);
			try {
				if (end > now) {
					let easing;
					if (tween && tween[1] > now) {
						const [from, to, ease] = tween;
						/**
						* Until it's built, the motion values hold where it
						* starts, for the renderer to write.
						*/
						if (from - now > buildAhead) {
							moving.forEach((track) => track.sync());
							wakeIn(buildAt = from - now - buildAhead);
							return true;
						}
						easing = typeof ease === "string" ? ease : ease ? trace(ease, countSamples(from, to)) : getEasing(moving, from, to, []);
						/**
						* It holds its last keyframe until the animations end.
						*/
						easing && add(run(moving, from, to, easing, {
							fill: "both",
							endDelay: end - to
						}), from - now, end - from);
					}
					easing || add(run(moving, now, end), 0, end - now);
					/**
					* Animations that end sooner finish on the events of
					* empty animations that end with them.
					*/
					ends.forEach((trackEnd) => trackEnd < end - 1 && add(create(null, { duration: trackEnd - now }), 0, trackEnd - now));
				}
				if (cycle) {
					/**
					* Build one cycle from a cycle boundary, so it repeats
					* seamlessly, and start it part way through.
					*/
					const from = cycleStart + Math.floor((end - cycleStart) / cycle) * cycle;
					add(run(looping, from, from + cycle, void 0, {
						iterations: Infinity,
						iterationStart: (end - from) / cycle,
						/**
						* It must not fill backwards over the finite part
						* that runs before it.
						*/
						fill: "forwards"
					}, end), end - now);
				}
			} catch (_unused) {
				return;
			}
			/**
			* Everything is held, so hold it with an inline style instead.
			*/
			segments.length || stop();
			return true;
		};
		/**
		* If every animation has been paused, played, seeked or sped up
		* together since the WAAPI animation was built, do the same to it.
		* Returns false if it needs rebuilding instead. Seeking to before a
		* tween starts rebuilds, so a running group seeked every frame still
		* moves to the main thread.
		*/
		const retime = (now, isSeek) => {
			let elapsed;
			let rate = 0;
			for (const track of tracks) {
				const state = built.get(track);
				if (!state) return false;
				const [builtTime, builtSpeed, wasHeld] = state;
				const trackTime = track.at(now);
				const isHeld = track.timing()[0] === Infinity;
				/**
				* With nothing on the compositor, a held animation is set
				* where it's held, so it can be seeked as often as needed.
				*/
				if (wasHeld) {
					if (isHeld && (trackTime === builtTime || !segments.length)) continue;
					return false;
				}
				const trackElapsed = (trackTime - builtTime) / builtSpeed;
				const trackRate = isHeld ? 0 : track.speed / builtSpeed;
				if (elapsed === void 0) {
					elapsed = trackElapsed;
					rate = trackRate;
				} else if (Math.abs(trackElapsed - elapsed) > 1 || trackRate !== rate) return false;
			}
			if (elapsed === void 0) return true;
			/**
			* Waiting to build a tween that starts later. Until then the
			* values hold where they start, so only when to build changes.
			* Held, it has nothing on the compositor, so it can be seeked.
			*/
			if (!segments.length) {
				if (buildAt === void 0 || isSeek && rate) return false;
				if (rate) {
					const delay = (buildAt - elapsed) / rate;
					if (delay < 1) return false;
					wakeIn(delay);
				}
				return true;
			}
			/**
			* Only a tween is built to start later, and it holds its first
			* keyframe until then, so it can be paused and played before it
			* starts.
			*/
			for (const { offset, end, isDone } of segments) {
				const local = elapsed - offset;
				if (end < Infinity && (isDone ? local < end - 1 : local < 0 && (isSeek || offset <= 0) || local >= end)) return false;
			}
			for (const { animation, offset, isDone } of segments) {
				if (isDone) continue;
				const local = elapsed - offset;
				if (rate && animation.updatePlaybackRate && animation.playState === "running" && Math.abs(Number(animation.currentTime) - local) < 20)
 /**
				* Only the speed changed. Setting playbackRate and
				* startTime restarts a running compositor animation, which
				* can render the underlying value for a frame.
				*/
				animation.playbackRate !== rate && animation.updatePlaybackRate(rate);
				else if (rate) {
					animation.playbackRate !== rate && (animation.playbackRate = rate);
					animation.startTime = now - local / rate;
				} else {
					/**
					* Hold it without pause(), whose pending pause setting
					* currentTime would end at once, leaving WebKit holding its
					* ready time (see create()).
					*/
					animation.startTime = null;
					animation.currentTime = local;
				}
			}
			return true;
		};
		/**
		* If no animations are left, write where they got to and cancel the
		* WAAPI animations. Returns whether the group ended.
		*/
		const end = () => {
			if (tracks.size) return false;
			isEnded = true;
			/**
			* The element may have a newer group if this one was detached
			* (see handOffElementState).
			*/
			getGroup(element) === group && transformGroups.delete(element);
			group.isJS || stop();
			return true;
		};
		const build = () => {
			const now = time.now();
			/**
			* Finish the animations that have reached their end, which the
			* WAAPI animation has already rendered.
			*/
			if (!group.isJS) {
				group.isFinishing = true;
				tracks.forEach((track) => {
					const [trackEnd, trackCycle] = track.timing();
					if (track.state === "running" && track.speed > 0 && !trackCycle && trackEnd <= now + 1) {
						track.complete();
						/**
						* From now it's checked for outside writes like any
						* other static transform. If the WAAPI animation never
						* rendered it (it was instant), rebuild with its value.
						*/
						statics[track.name] = read(owner, track.name);
						built.has(track) || (needsBuild = true);
					}
				});
				group.isFinishing = false;
			}
			isScheduled = false;
			if (isEnded) return;
			tracks.forEach((track) => hasEnded(track) && tracks.delete(track));
			if (end()) return;
			for (const track of tracks) if (!track.canAccelerate) return group.demote(true);
			/**
			* Everything that kept the group on the main thread has finished,
			* so move the remaining animations back to the compositor.
			*/
			if (group.isJS) {
				group.isJS = false;
				needsBuild = true;
				tracks.forEach((track) => track.stopJS());
			}
			const shouldBuild = needsBuild;
			const churned = hasChurned;
			needsBuild = hasChurned = false;
			if (shouldBuild || !retime(now, churned)) {
				if (churned) {
					if (now - lastChurn < churnWindow) return group.demote();
					lastChurn = now;
				}
				if (!animate(now)) return group.demote();
			} else if (buildAt !== void 0 && !churned)
 /**
			* Still waiting to build, so the values still hold where
			* they start.
			*/
			return;
			/**
			* Held animations don't move, so set their motion values to where
			* they're held, as a JSAnimation would on its next tick. Pausing
			* and seeking schedule this, so it's once however many there are.
			*/
			tracks.forEach((track) => track.timing()[0] === Infinity && track.sync());
		};
		const group = {
			tracks,
			isJS: false,
			isFinishing: false,
			schedule(build_, isChurn) {
				if (isEnded) return;
				needsBuild || (needsBuild = build_);
				hasChurned || (hasChurned = !!isChurn);
				/**
				* Build in this frame's render step, so it's in place before
				* anything reads the DOM in postRender, or straight after the
				* current task outside of a frame.
				*/
				if (!isScheduled) {
					isScheduled = true;
					frameData.isProcessing ? frame.render(build, false, true) : buildSoon(build);
				}
			},
			/**
			* End the group now, rather than when it next builds, so the
			* element's transform is the caller's again as soon as its last
			* animation is stopped.
			*/
			release(track) {
				/**
				* Only drop the stopped animation. Others can be idle because
				* they're part way through play(), and are about to run.
				*/
				hasEnded(track) && tracks.delete(track);
				end() || group.schedule(true);
			},
			/**
			* An outside write. Rebuild once, but if it keeps happening, move
			* to the main thread.
			*/
			check() {
				if (group.isJS) return;
				for (const key in statics) if (read(owner, key) !== statics[key] && !has(key)) return group.schedule(true, true);
			},
			demote(canReturn) {
				if (group.isJS || isEnded) return;
				/**
				* Unless only another animation is holding the group on the
				* main thread, these animations stay there until they end.
				*/
				tracks.forEach((track) => {
					track.isAccelerated() && track.sync();
					canReturn || (track.canAccelerate = false);
				});
				group.isJS = true;
				built = /* @__PURE__ */ new Map();
				stop();
				tracks.forEach((track) => {
					var _track$js;
					return track.state === "running" && ((_track$js = track.js) === null || _track$js === void 0 ? void 0 : _track$js.start());
				});
				return true;
			}
		};
		transformGroups.set(element, group);
		return group;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/AsyncMotionValueAnimation.mjs
	var AsyncMotionValueAnimation = class extends WithPromise {
		constructor(options) {
			var _optionsWithDefaults$, _optionsWithDefaults$2, _optionsWithDefaults$3, _optionsWithDefaults$4, _optionsWithDefaults$5, _optionsWithDefaults$6, _this$keyframeResolve2;
			super();
			/**
			* Bound to support return animation.stop pattern
			*/
			this.stop = () => {
				var _this$keyframeResolve;
				if (this._animation) {
					var _this$stopTimeline;
					this._animation.stop();
					(_this$stopTimeline = this.stopTimeline) === null || _this$stopTimeline === void 0 || _this$stopTimeline.call(this);
				}
				(_this$keyframeResolve = this.keyframeResolver) === null || _this$keyframeResolve === void 0 || _this$keyframeResolve.cancel();
			};
			this.createdAt = time.now();
			const { keyframes, name, motionValue, element } = options;
			/**
			* animateMotionValue builds a fresh options object per value, so
			* it's completed in place as keyframes resolve rather than copied.
			*/
			const optionsWithDefaults = options;
			(_optionsWithDefaults$ = optionsWithDefaults.autoplay) !== null && _optionsWithDefaults$ !== void 0 || (optionsWithDefaults.autoplay = true);
			(_optionsWithDefaults$2 = optionsWithDefaults.delay) !== null && _optionsWithDefaults$2 !== void 0 || (optionsWithDefaults.delay = 0);
			(_optionsWithDefaults$3 = optionsWithDefaults.type) !== null && _optionsWithDefaults$3 !== void 0 || (optionsWithDefaults.type = "keyframes");
			(_optionsWithDefaults$4 = optionsWithDefaults.repeat) !== null && _optionsWithDefaults$4 !== void 0 || (optionsWithDefaults.repeat = 0);
			(_optionsWithDefaults$5 = optionsWithDefaults.repeatDelay) !== null && _optionsWithDefaults$5 !== void 0 || (optionsWithDefaults.repeatDelay = 0);
			(_optionsWithDefaults$6 = optionsWithDefaults.repeatType) !== null && _optionsWithDefaults$6 !== void 0 || (optionsWithDefaults.repeatType = "loop");
			const KeyframeResolver$1 = (element === null || element === void 0 ? void 0 : element.KeyframeResolver) || KeyframeResolver;
			this.keyframeResolver = new KeyframeResolver$1(keyframes, (resolvedKeyframes, finalKeyframe, forced) => this.onKeyframesResolved(resolvedKeyframes, finalKeyframe, optionsWithDefaults, !forced), name, motionValue, element);
			(_this$keyframeResolve2 = this.keyframeResolver) === null || _this$keyframeResolve2 === void 0 || _this$keyframeResolve2.scheduleResolve();
		}
		onKeyframesResolved(keyframes, finalKeyframe, options, sync) {
			this.keyframeResolver = void 0;
			const { name, type, velocity, delay, isHandoff, onUpdate } = options;
			this.resolvedAt = time.now();
			/**
			* If we can't animate this value with the resolved keyframes
			* then we should complete it immediately.
			*/
			const canAnimateValue = canAnimate(keyframes, name, type, velocity);
			if (!canAnimateValue) {
				if (MotionGlobalConfig.instantAnimations || !delay) onUpdate === null || onUpdate === void 0 || onUpdate(getFinalKeyframe(keyframes, options, finalKeyframe));
				keyframes[0] = keyframes[keyframes.length - 1];
				makeAnimationInstant(options);
				options.repeat = 0;
			}
			const { onComplete } = options;
			options.finalKeyframe = finalKeyframe;
			options.keyframes = keyframes;
			/**
			* JSAnimation and NativeAnimation call onComplete exactly when
			* their own `finished` resolves, so this replaces a promise chain
			* per value with a callback.
			*/
			options.onComplete = () => {
				onComplete === null || onComplete === void 0 || onComplete();
				this.notifyFinished();
			};
			/**
			* Animate via WAAPI if possible. If this is a handoff animation, the optimised animation will be running via
			* WAAPI. Therefore, this animation must be JS to ensure it runs "under" the
			* optimised animation.
			*
			* Also skip WAAPI when keyframes aren't animatable, as the resolved
			* values may not be valid CSS and would trigger browser warnings.
			*/
			const useWaapi = canAnimateValue && !isHandoff && supportsBrowserAnimation(options);
			/**
			* Independent transforms (x, scale etc) on an HTML element are
			* composed into one WAAPI transform animation per element.
			*/
			const isGroupedTransform = !useWaapi && canGroupTransform(options);
			/**
			* Resolve startTime for the animation. A startTime passed in options
			* (an optimised appear handoff syncing to its WAAPI animation) takes
			* precedence.
			*
			* *Ideally*, we would use the createdAt time as t=0 as the following
			* frame would then be the first frame of the animation in progress,
			* which would feel snappier. If keyframes resolved on a later frame,
			* and long after creation, we start from then instead.
			*
			* If they resolved immediately, a JSAnimation picks its own start
			* time and resolves it the same way on its first frame, so every
			* animation started in that moment stays in sync. WAAPI has no frame
			* of ours to do that on.
			*/
			if (sync && (useWaapi || isGroupedTransform || this.resolvedAt !== this.createdAt)) {
				var _options$startTime;
				(_options$startTime = options.startTime) !== null && _options$startTime !== void 0 || (options.startTime = resolveStartTime(this.createdAt, this.resolvedAt));
			}
			let animation;
			if (useWaapi) {
				var _options$motionValue;
				/**
				* The resolver needed the VisualElement, WAAPI needs the DOM
				* element. JSAnimation reads neither, so this is safe to
				* leave in place if we fall back to it.
				*/
				options.element = (_options$motionValue = options.motionValue) === null || _options$motionValue === void 0 || (_options$motionValue = _options$motionValue.owner) === null || _options$motionValue === void 0 ? void 0 : _options$motionValue.current;
				try {
					animation = new NativeAnimationExtended(options);
				} catch (_unused) {
					animation = new JSAnimation(options);
				}
			} else if (isGroupedTransform) animation = new TransformAnimation(options);
			else animation = new JSAnimation(options);
			if (this.pendingTimeline) {
				this.stopTimeline = animation.attachTimeline(this.pendingTimeline);
				this.pendingTimeline = void 0;
			}
			this._animation = animation;
		}
		get finished() {
			return this._animation ? this._animation.finished : super.finished;
		}
		then(onResolve, _onReject) {
			return this.finished.finally(onResolve).then(() => {});
		}
		/**
		* The value now, if the animation runs on the compositor.
		*/
		liveValue() {
			var _this$_animation, _this$_animation$live;
			return (_this$_animation = this._animation) === null || _this$_animation === void 0 || (_this$_animation$live = _this$_animation.liveValue) === null || _this$_animation$live === void 0 ? void 0 : _this$_animation$live.call(_this$_animation);
		}
		get animation() {
			if (!this._animation) {
				var _this$keyframeResolve3;
				(_this$keyframeResolve3 = this.keyframeResolver) === null || _this$keyframeResolve3 === void 0 || _this$keyframeResolve3.resume();
				flushKeyframeResolvers();
			}
			return this._animation;
		}
		get duration() {
			return this.animation.duration;
		}
		get iterationDuration() {
			return this.animation.iterationDuration;
		}
		get time() {
			return this.animation.time;
		}
		set time(newTime) {
			this.animation.time = newTime;
		}
		get speed() {
			return this.animation.speed;
		}
		get state() {
			return this.animation.state;
		}
		set speed(newSpeed) {
			this.animation.speed = newSpeed;
		}
		get startTime() {
			return this.animation.startTime;
		}
		attachTimeline(timeline) {
			if (this._animation) this.stopTimeline = this.animation.attachTimeline(timeline);
			else this.pendingTimeline = timeline;
			return () => this.stop();
		}
		play() {
			this.animation.play();
		}
		pause() {
			this.animation.pause();
		}
		complete() {
			this.animation.complete();
		}
		cancel() {
			var _this$_animation2, _this$keyframeResolve4;
			(_this$_animation2 = this._animation) === null || _this$_animation2 === void 0 || _this$_animation2.cancel();
			(_this$keyframeResolve4 = this.keyframeResolver) === null || _this$keyframeResolve4 === void 0 || _this$keyframeResolve4.cancel();
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/GroupAnimation.mjs
	var GroupAnimation = class {
		constructor(animations) {
			this.stop = () => {
				for (const animation of this.animations) animation.stop();
			};
			this.animations = animations.filter(Boolean);
		}
		get finished() {
			return Promise.all(this.animations.map((animation) => animation.finished));
		}
		/**
		* TODO: Filter out cancelled or stopped animations before returning
		*/
		getAll(propName) {
			return this.animations[0][propName];
		}
		attachTimeline(timeline) {
			const subscriptions = this.animations.map((animation) => animation.attachTimeline(timeline));
			return () => {
				subscriptions.forEach((cancel, i) => {
					cancel && cancel();
					this.animations[i].stop();
				});
			};
		}
		get time() {
			return this.getAll("time");
		}
		/**
		* Setters and methods name the property directly, rather than through
		* a shared helper, so each call site stays monomorphic. Sequences
		* call these on every animation, many times a second.
		*/
		set time(time) {
			for (const animation of this.animations) animation.time = time;
		}
		get speed() {
			return this.getAll("speed");
		}
		set speed(speed) {
			for (const animation of this.animations) animation.speed = speed;
		}
		get state() {
			return this.getAll("state");
		}
		get startTime() {
			return this.getAll("startTime");
		}
		get duration() {
			return getMax(this.animations, "duration");
		}
		get iterationDuration() {
			return getMax(this.animations, "iterationDuration");
		}
		play() {
			for (const animation of this.animations) animation.play();
		}
		pause() {
			for (const animation of this.animations) animation.pause();
		}
		cancel() {
			for (const animation of this.animations) animation.cancel();
		}
		complete() {
			for (const animation of this.animations) animation.complete();
		}
	};
	function getMax(animations, propName) {
		let max = 0;
		for (let i = 0; i < animations.length; i++) {
			const value = animations[i][propName];
			if (value !== null && value > max) max = value;
		}
		return max;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/GroupAnimationWithThen.mjs
	var GroupAnimationWithThen = class extends GroupAnimation {
		then(onResolve, _onReject) {
			return this.finished.finally(onResolve).then(() => {});
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/index.mjs
	/**
	* Maximum time between the value of two frames, beyond which we
	* assume the velocity has since been 0.
	*/
	var MAX_VELOCITY_DELTA = 30;
	var isFloat = (value) => {
		return !isNaN(parseFloat(value));
	};
	var collectMotionValues = { current: void 0 };
	/**
	* `MotionValue` is used to track the state and velocity of motion values.
	*
	* @public
	*/
	var MotionValue = class {
		/**
		* @param init - The initiating value
		* @param config - Optional configuration options
		*
		* -  `transformer`: A function to transform incoming values with.
		*/
		constructor(init, options = {}) {
			/**
			* Tracks whether this value can output a velocity. Currently this is only true
			* if the value is numerical, but we might be able to widen the scope here and support
			* other value types.
			*
			* @internal
			*/
			this.canTrackVelocity = null;
			/**
			* An object containing a SubscriptionManager for each active event.
			*/
			this.events = {};
			this.updateAndNotify = (v) => {
				const currentTime = time.now();
				/**
				* If we're updating the value during another frame or eventloop
				* than the previous frame, then the we set the previous frame value
				* to current.
				*/
				if (this.updatedAt !== currentTime) this.setPrevFrameValue();
				this.prev = this.current;
				this.setCurrent(v);
				if (this.current !== this.prev) {
					this.dirty();
					if (this.dependents) for (const dependent of this.dependents) dependent.dirty();
				}
			};
			this.hasAnimated = false;
			this.setCurrent(init);
			this.owner = options.owner;
		}
		setCurrent(current) {
			this.current = current;
			this.updatedAt = time.now();
			if (this.canTrackVelocity === null && current !== void 0) this.canTrackVelocity = isFloat(this.current);
		}
		setPrevFrameValue(prevFrameValue = this.current) {
			this.prevFrameValue = prevFrameValue;
			this.prevUpdatedAt = this.updatedAt;
		}
		/**
		* Adds a function that will be notified when the `MotionValue` is updated.
		*
		* It returns a function that, when called, will cancel the subscription.
		*
		* When calling `onChange` inside a React component, it should be wrapped with the
		* `useEffect` hook. As it returns an unsubscribe function, this should be returned
		* from the `useEffect` function to ensure you don't add duplicate subscribers..
		*
		* ```jsx
		* export const MyComponent = () => {
		*   const x = useMotionValue(0)
		*   const y = useMotionValue(0)
		*   const opacity = useMotionValue(1)
		*
		*   useEffect(() => {
		*     function updateOpacity() {
		*       const maxXY = Math.max(x.get(), y.get())
		*       const newOpacity = transform(maxXY, [0, 100], [1, 0])
		*       opacity.set(newOpacity)
		*     }
		*
		*     const unsubscribeX = x.on("change", updateOpacity)
		*     const unsubscribeY = y.on("change", updateOpacity)
		*
		*     return () => {
		*       unsubscribeX()
		*       unsubscribeY()
		*     }
		*   }, [])
		*
		*   return <motion.div style={{ x }} />
		* }
		* ```
		*
		* @param subscriber - A function that receives the latest value.
		* @returns A function that, when called, will cancel this subscription.
		*
		* @deprecated
		*/
		onChange(subscription) {
			if (process.env.NODE_ENV !== "production") warnOnce(false, `value.onChange(callback) is deprecated. Switch to value.on("change", callback).`);
			return this.on("change", subscription);
		}
		on(eventName, callback) {
			var _a;
			if (eventName === "change") return this.onChangeSubscribe(callback);
			return ((_a = this.events)[eventName] || (_a[eventName] = new SubscriptionManager())).add(callback);
		}
		onChangeSubscribe(callback) {
			const { events } = this;
			if (!events.change && !this.changeSubscriber) this.changeSubscriber = callback;
			else {
				if (!events.change) {
					events.change = new SubscriptionManager();
					events.change.add(this.changeSubscriber);
					this.changeSubscriber = void 0;
				}
				events.change.add(callback);
			}
			return () => {
				if (this.changeSubscriber === callback) this.changeSubscriber = void 0;
				else {
					var _events$change;
					(_events$change = events.change) === null || _events$change === void 0 || _events$change.remove(callback);
				}
				this.stopIfUnobserved();
			};
		}
		/**
		* If we have no more change listeners by the start
		* of the next frame, stop active animations.
		*/
		stopIfUnobserved() {
			frame.read(() => {
				var _this$events$change;
				if (!this.changeSubscriber && !((_this$events$change = this.events.change) === null || _this$events$change === void 0 ? void 0 : _this$events$change.getSize())) this.stop();
			});
		}
		clearListeners() {
			this.changeSubscriber = void 0;
			for (const eventManagers in this.events) this.events[eventManagers].clear();
		}
		/**
		* Attaches a passive effect to the `MotionValue`.
		*/
		attach(passiveEffect, stopPassiveEffect) {
			this.passiveEffect = passiveEffect;
			this.stopPassiveEffect = stopPassiveEffect;
		}
		/**
		* Sets the state of the `MotionValue`.
		*
		* @remarks
		*
		* ```jsx
		* const x = useMotionValue(0)
		* x.set(10)
		* ```
		*
		* @param latest - Latest value to set.
		* @param render - Whether to notify render subscribers. Defaults to `true`
		*
		* @public
		*/
		set(v) {
			this.passiveEffect ? this.passiveEffect(v, this.updateAndNotify) : this.updateAndNotify(v);
		}
		setWithVelocity(prev, current, delta) {
			this.set(current);
			this.prev = void 0;
			this.prevFrameValue = prev;
			this.prevUpdatedAt = this.updatedAt - delta;
		}
		/**
		* Set the state of the `MotionValue`, stopping any active animations,
		* effects, and resets velocity to `0`.
		*/
		jump(v, endAnimation = true) {
			var _this$stopPassiveEffe;
			if (endAnimation) {
				/**
				* Stop first, as stopping a running animation can set the
				* value it's showing, which would replace v. Marking the value
				* as updated now skips a JS animation's catch-up tick on stop,
				* which could otherwise complete it.
				*/
				this.updatedAt = time.now();
				this.stop();
			}
			this.updateAndNotify(v);
			this.prev = v;
			this.prevUpdatedAt = this.prevFrameValue = void 0;
			(_this$stopPassiveEffe = this.stopPassiveEffect) === null || _this$stopPassiveEffe === void 0 || _this$stopPassiveEffe.call(this);
		}
		dirty() {
			const { current, changeSubscriber } = this;
			/**
			* One or the other exists. Subscribing during the direct
			* subscriber's call moves it into a new manager, which must not
			* then be notified for the same change.
			*/
			if (changeSubscriber) changeSubscriber(current);
			else {
				var _this$events$change2;
				(_this$events$change2 = this.events.change) === null || _this$events$change2 === void 0 || _this$events$change2.notify(current);
			}
		}
		addDependent(dependent) {
			(this.dependents || (this.dependents = /* @__PURE__ */ new Set())).add(dependent);
		}
		removeDependent(dependent) {
			var _this$dependents;
			(_this$dependents = this.dependents) === null || _this$dependents === void 0 || _this$dependents.delete(dependent);
		}
		/**
		* Returns the latest state of `MotionValue`
		*
		* @returns - The latest state of `MotionValue`
		*
		* @public
		*/
		get() {
			var _collectMotionValues$, _this$animation, _this$animation$liveV;
			(_collectMotionValues$ = collectMotionValues.current) === null || _collectMotionValues$ === void 0 || _collectMotionValues$.push(this);
			/**
			* A value animating on the compositor isn't updated every frame,
			* so read it from its animation.
			*/
			const sampled = (_this$animation = this.animation) === null || _this$animation === void 0 || (_this$animation$liveV = _this$animation.liveValue) === null || _this$animation$liveV === void 0 ? void 0 : _this$animation$liveV.call(_this$animation);
			return sampled === void 0 ? this.current : sampled;
		}
		/**
		* The value as last set. Unlike get(), this doesn't read an animation
		* running on the compositor, which renders the value itself.
		*/
		getCurrent() {
			return this.current;
		}
		/**
		* @public
		*/
		getPrevious() {
			return this.prev;
		}
		/**
		* Returns the latest velocity of `MotionValue`
		*
		* @returns - The latest velocity of `MotionValue`. Returns `0` if the state is non-numerical.
		*
		* @public
		*/
		getVelocity() {
			const currentTime = time.now();
			if (!this.canTrackVelocity || this.prevFrameValue === void 0 || currentTime - this.updatedAt > MAX_VELOCITY_DELTA) return 0;
			const delta = Math.min(this.updatedAt - this.prevUpdatedAt, MAX_VELOCITY_DELTA);
			return /* @__PURE__ */ velocityPerSecond(parseFloat(this.current) - parseFloat(this.prevFrameValue), delta);
		}
		/**
		* Registers a new animation to control this `MotionValue`. Only one
		* animation can drive a `MotionValue` at one time.
		*
		* ```jsx
		* value.start()
		* ```
		*
		* @param animation - A function that starts the provided animation
		*/
		start(startAnimation) {
			return new Promise((resolve) => this.run(startAnimation, resolve));
		}
		/**
		* As start(), without making a promise, for animations started
		* internally, which complete through their own controls.
		*/
		run(startAnimation, onComplete) {
			var _this$events$animatio2;
			this.stop();
			this.hasAnimated = true;
			/**
			* Guard against animations that complete before startAnimation
			* has returned.
			*/
			let isComplete = false;
			let animation;
			animation = startAnimation(() => {
				var _this$events$animatio;
				isComplete = true;
				(_this$events$animatio = this.events.animationComplete) === null || _this$events$animatio === void 0 || _this$events$animatio.notify();
				if (this.animation === animation) this.animation = void 0;
				onComplete === null || onComplete === void 0 || onComplete();
			});
			if (!isComplete) this.animation = animation;
			(_this$events$animatio2 = this.events.animationStart) === null || _this$events$animatio2 === void 0 || _this$events$animatio2.notify();
		}
		/**
		* Stop the currently active animation.
		*
		* @public
		*/
		stop() {
			if (this.animation) {
				var _this$events$animatio3;
				this.animation.stop();
				(_this$events$animatio3 = this.events.animationCancel) === null || _this$events$animatio3 === void 0 || _this$events$animatio3.notify();
			}
			this.animation = void 0;
		}
		/**
		* Returns `true` if this value is currently animating.
		*
		* @public
		*/
		isAnimating() {
			return !!this.animation;
		}
		/**
		* Destroy and clean up subscribers to this `MotionValue`.
		*
		* The `MotionValue` hooks like `useMotionValue` and `useTransform` automatically
		* handle the lifecycle of the returned `MotionValue`, so this method is only necessary if you've manually
		* created a `MotionValue` via the `motionValue` function.
		*
		* @public
		*/
		destroy() {
			var _this$dependents2, _this$events$destroy, _this$stopPassiveEffe2;
			(_this$dependents2 = this.dependents) === null || _this$dependents2 === void 0 || _this$dependents2.clear();
			(_this$events$destroy = this.events.destroy) === null || _this$events$destroy === void 0 || _this$events$destroy.notify();
			this.clearListeners();
			this.stop();
			(_this$stopPassiveEffe2 = this.stopPassiveEffect) === null || _this$stopPassiveEffe2 === void 0 || _this$stopPassiveEffe2.call(this);
		}
	};
	function motionValue(init, options) {
		return new MotionValue(init, options);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/utils/resolve-transition.mjs
	var _excluded$7 = ["inherit"];
	/**
	* If `transition` has `inherit: true`, shallow-merge it with
	* `parentTransition` (child keys win) and strip the `inherit` key.
	* Otherwise return `transition` unchanged.
	*/
	function resolveTransition(transition, parentTransition) {
		if ((transition === null || transition === void 0 ? void 0 : transition.inherit) && parentTransition) {
			const { inherit: _ } = transition, rest = _objectWithoutProperties(transition, _excluded$7);
			return _objectSpread2(_objectSpread2({}, parentTransition), rest);
		}
		return transition;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/utils/get-value-transition.mjs
	function getValueTransition$1(transition, key) {
		var _ref, _transition$key;
		const valueTransition = (_ref = (_transition$key = transition === null || transition === void 0 ? void 0 : transition[key]) !== null && _transition$key !== void 0 ? _transition$key : transition === null || transition === void 0 ? void 0 : transition["default"]) !== null && _ref !== void 0 ? _ref : transition;
		if (valueTransition !== transition) return resolveTransition(valueTransition, transition);
		return valueTransition;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/utils/default-transitions.mjs
	var underDampedSpring = {
		type: "spring",
		stiffness: 500,
		damping: 25,
		restSpeed: 10
	};
	var criticallyDampedSpring = (target) => ({
		type: "spring",
		stiffness: 550,
		damping: target === 0 ? 2 * Math.sqrt(550) : 30,
		restSpeed: 10
	});
	var keyframesTransition = {
		type: "keyframes",
		duration: .8
	};
	/**
	* Default easing curve is a slightly shallower version of
	* the default browser easing curve.
	*/
	var ease = {
		type: "keyframes",
		ease: [
			.25,
			.1,
			.35,
			1
		],
		duration: .3
	};
	var getDefaultTransition = (valueKey, { keyframes }) => {
		if (keyframes.length > 2) return keyframesTransition;
		else if (transformProps.has(valueKey)) return valueKey.startsWith("scale") ? criticallyDampedSpring(keyframes[1]) : underDampedSpring;
		return ease;
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/utils/is-transition-defined.mjs
	var orchestrationKeys = /* @__PURE__ */ new Set([
		"when",
		"delay",
		"delayChildren",
		"staggerChildren",
		"staggerDirection",
		"repeat",
		"repeatType",
		"repeatDelay",
		"from",
		"elapsed",
		"out",
		"mixer"
	]);
	/**
	* Decide whether a transition is defined on a given Transition.
	* This filters out orchestration options and returns true
	* if any options are left.
	*/
	function isTransitionDefined(transition) {
		for (const key in transition) if (!orchestrationKeys.has(key)) return true;
		return false;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/interfaces/motion-value.mjs
	var animateMotionValue = (name, value, target, transition = {}, element, isHandoff) => (onComplete) => {
		const valueTransition = getValueTransition$1(transition, name) || {};
		/**
		* Most transition values are currently completely overwritten by value-specific
		* transitions. In the future it'd be nicer to blend these transitions. But for now
		* delay actually does inherit from the root transition if not value-specific.
		*/
		const delay = valueTransition.delay || transition.delay || 0;
		/**
		* Elapsed isn't a public transition option but can be passed through from
		* optimized appear effects in milliseconds.
		*/
		let { elapsed = 0 } = transition;
		elapsed = elapsed - /* @__PURE__ */ secondsToMilliseconds(delay);
		const options = _objectSpread2(_objectSpread2({
			keyframes: Array.isArray(target) ? target : [null, target],
			ease: "easeOut",
			velocity: value.getVelocity()
		}, valueTransition), {}, {
			delay: -elapsed,
			onUpdate: (v) => {
				value.set(v);
				valueTransition.onUpdate && valueTransition.onUpdate(v);
			},
			onComplete: () => {
				onComplete();
				valueTransition.onComplete && valueTransition.onComplete();
			},
			name,
			motionValue: value,
			element: isHandoff ? void 0 : element,
			hasOnUpdate: !!valueTransition.onUpdate
		});
		/**
		* If there's no transition defined for this value, we can generate
		* unique transition settings for this value.
		*/
		if (!isTransitionDefined(valueTransition)) Object.assign(options, getDefaultTransition(name, options));
		/**
		* Both WAAPI and our internal animation functions use durations
		* as defined by milliseconds, while our external API defines them
		* as seconds.
		*/
		options.duration && (options.duration = /* @__PURE__ */ secondsToMilliseconds(options.duration));
		options.repeatDelay && (options.repeatDelay = /* @__PURE__ */ secondsToMilliseconds(options.repeatDelay));
		/**
		* Support deprecated way to set initial value. Prefer keyframe syntax.
		*/
		if (options.from !== void 0) options.keyframes[0] = options.from;
		let shouldSkip = false;
		if (options.type === false || options.duration === 0 && !options.repeatDelay) {
			makeAnimationInstant(options);
			if (options.delay === 0) shouldSkip = true;
		}
		if (MotionGlobalConfig.instantAnimations || MotionGlobalConfig.skipAnimations || (element === null || element === void 0 ? void 0 : element.shouldSkipAnimations) || valueTransition.skipAnimations) {
			shouldSkip = true;
			makeAnimationInstant(options);
			options.delay = 0;
		}
		/**
		* If the transition type or easing has been explicitly set by the user
		* then we don't want to allow flattening the animation.
		*/
		options.allowFlatten = !valueTransition.type && !valueTransition.ease;
		/**
		* If we can or must skip creating the animation, and apply only
		* the final keyframe, do so. We also check once keyframes are resolved but
		* this early check prevents the need to create an animation at all.
		*/
		if (shouldSkip && !isHandoff && value.get() !== void 0) {
			const finalKeyframe = getFinalKeyframe(options.keyframes, valueTransition);
			if (finalKeyframe !== void 0) {
				frame.update(() => {
					options.onUpdate(finalKeyframe);
					options.onComplete();
				});
				return;
			}
		}
		return valueTransition.isSync ? new JSAnimation(options) : new AsyncMotionValueAnimation(options);
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/utils/css-variables-conversion.mjs
	/**
	* Parse Framer's special CSS variable format into a CSS token and a fallback.
	*
	* ```
	* `var(--foo, #fff)` => [`--foo`, '#fff']
	* ```
	*
	* @param current
	*/
	var splitCSSVariableRegex = /^var\(--(?:([\w-]+)|([\w-]+), ?([a-zA-Z\d ()%#.,-]+))\)/u;
	function parseCSSVariable(current) {
		const match = splitCSSVariableRegex.exec(current);
		if (!match) return [,];
		const [, token1, token2, fallback] = match;
		return [`--${token1 !== null && token1 !== void 0 ? token1 : token2}`, fallback];
	}
	var maxDepth = 4;
	function getVariableValue(current, element, depth = 1) {
		process.env.NODE_ENV !== "production" && invariant(depth <= maxDepth, `Max CSS variable fallback depth detected in property "${current}". This may indicate a circular fallback dependency.`, "max-css-var-depth");
		const [token, fallback] = parseCSSVariable(current);
		if (!token) return;
		const resolved = window.getComputedStyle(element).getPropertyValue(token);
		if (resolved) {
			const trimmed = resolved.trim();
			return isNumericalString(trimmed) ? parseFloat(trimmed) : trimmed;
		}
		return isCSSVariableToken(fallback) ? getVariableValue(fallback, element, depth + 1) : fallback;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/utils/keys-position.mjs
	var positionalKeys = /* @__PURE__ */ new Set([
		"width",
		"height",
		"top",
		"left",
		"right",
		"bottom",
		...transformPropOrder
	]);
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/utils/is-motion-value.mjs
	var isMotionValue = (value) => Boolean(value && value.getVelocity);
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/will-change/is.mjs
	function isWillChangeMotionValue(value) {
		return Boolean(isMotionValue(value) && value.add);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/will-change/add-will-change.mjs
	function addValueToWillChange(visualElement, key) {
		const willChange = visualElement.getValue("willChange");
		/**
		* It could be that a user has set willChange to a regular MotionValue,
		* in which case we can't add the value to it.
		*/
		if (isWillChangeMotionValue(willChange)) return willChange.add(key);
		else if (!willChange && MotionGlobalConfig.WillChange) {
			const newWillChange = new MotionGlobalConfig.WillChange("auto");
			visualElement.addValue("willChange", newWillChange);
			newWillChange.add(key);
		}
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/auto.mjs
	/**
	* ValueType for "auto"
	*/
	var auto = {
		test: (v) => v === "auto",
		parse: (v) => v
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/test.mjs
	/**
	* Tests a provided value against a ValueType
	*/
	var testValueType = (v) => (type) => type.test(v);
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/types/dimensions.mjs
	/**
	* A list of value types commonly used for dimensions
	*/
	var dimensionValueTypes = [
		number,
		px,
		percent,
		degrees,
		vw,
		vh,
		auto
	];
	/**
	* Tests a dimensional value against the list of dimension ValueTypes
	*/
	var findDimensionValueType = (v) => dimensionValueTypes.find(testValueType(v));
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/keyframes/utils/is-none.mjs
	function isNone(value) {
		if (typeof value === "number") return value === 0;
		else if (value !== null) return value === "none" || value === "0" || isZeroValueString(value);
		else return true;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/keyframes/utils/make-none-animatable.mjs
	/**
	* If we encounter keyframes like "none" or "0" and we also have keyframes like
	* "#fff" or "200px 200px" we want to find a keyframe to serve as a template for
	* the "none" keyframes. In this case "#fff" or "200px 200px" - then these get turned into
	* zero equivalents, i.e. "#fff0" or "0px 0px".
	*/
	var invalidTemplates = /* @__PURE__ */ new Set([
		"auto",
		"none",
		"0"
	]);
	function makeNoneKeyframesAnimatable(unresolvedKeyframes, noneKeyframeIndexes, name) {
		let i = 0;
		let animatableTemplate = void 0;
		while (i < unresolvedKeyframes.length && !animatableTemplate) {
			const keyframe = unresolvedKeyframes[i];
			if (typeof keyframe === "string" && !invalidTemplates.has(keyframe) && hasComplexValues(keyframe)) animatableTemplate = unresolvedKeyframes[i];
			i++;
		}
		if (animatableTemplate && name) for (const noneIndex of noneKeyframeIndexes) {
			/**
			* A zero-valued template like "0%" is already its own
			* animatable none, so there's nothing to derive.
			*/
			if (unresolvedKeyframes[noneIndex] === animatableTemplate) continue;
			unresolvedKeyframes[noneIndex] = getAnimatableNone(name, animatableTemplate);
		}
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/keyframes/DOMKeyframesResolver.mjs
	var DOMKeyframesResolver = class extends KeyframeResolver {
		/**
		* Passes isAsync to the base constructor rather than setting it as a
		* class field, which would compile to a constructor that spreads
		* `arguments` into super(). That spread is slow in the interpreter,
		* and animate() constructs one resolver per value.
		*/
		constructor(unresolvedKeyframes, onComplete, name, motionValue, element) {
			super(unresolvedKeyframes, onComplete, name, motionValue, element, true);
		}
		/**
		* Keyframes that don't need reading from the DOM, or measuring,
		* resolve straight away rather than in the frame loop's batched read.
		*/
		scheduleResolve() {
			if (this.canReadNow()) {
				this.readKeyframes();
				if (!this.needsMeasurement) return this.complete();
			}
			super.scheduleResolve();
		}
		canReadNow() {
			var _unresolvedKeyframes$;
			const { unresolvedKeyframes, element, motionValue } = this;
			const origin = (_unresolvedKeyframes$ = unresolvedKeyframes[0]) !== null && _unresolvedKeyframes$ !== void 0 ? _unresolvedKeyframes$ : motionValue === null || motionValue === void 0 ? void 0 : motionValue.get();
			if (!(element === null || element === void 0 ? void 0 : element.current) || origin === void 0) return false;
			for (let i = 0; i < unresolvedKeyframes.length; i++) if (containsCSSVariable(i ? unresolvedKeyframes[i] : origin)) return false;
			return true;
		}
		readKeyframes() {
			const { unresolvedKeyframes, element, name } = this;
			if (!(element === null || element === void 0 ? void 0 : element.current)) return;
			super.readKeyframes();
			/**
			* If any keyframe is a CSS variable, we need to find its value by sampling the element
			*/
			for (let i = 0; i < unresolvedKeyframes.length; i++) {
				let keyframe = unresolvedKeyframes[i];
				if (typeof keyframe === "string") {
					keyframe = keyframe.trim();
					if (isCSSVariableToken(keyframe)) {
						const resolved = getVariableValue(keyframe, element.current);
						if (resolved !== void 0) unresolvedKeyframes[i] = resolved;
						if (i === unresolvedKeyframes.length - 1) this.finalKeyframe = keyframe;
					}
				}
			}
			/**
			* Resolve "none" values. We do this potentially twice - once before and once after measuring keyframes.
			* This could be seen as inefficient but it's a trade-off to avoid measurements in more situations, which
			* have a far bigger performance impact.
			*/
			this.resolveNoneKeyframes();
			/**
			* Check to see if unit type has changed. If so schedule jobs that will
			* temporarily set styles to the destination keyframes.
			* Skip if we have more than two keyframes or this isn't a positional value.
			* TODO: We can throw if there are multiple keyframes and the value type changes.
			*/
			if (!positionalKeys.has(name) || unresolvedKeyframes.length !== 2) return;
			const [origin, target] = unresolvedKeyframes;
			if (typeof origin === "number" && typeof target === "number") return;
			const originType = findDimensionValueType(origin);
			const targetType = findDimensionValueType(target);
			if (containsCSSVariable(origin) !== containsCSSVariable(target) && positionalValues[name]) {
				this.needsMeasurement = true;
				return;
			}
			/**
			* Either we don't recognise these value types or we can animate between them.
			*/
			if (originType === targetType) return;
			/**
			* If both values are numbers or pixels, we can animate between them by
			* converting them to numbers.
			*/
			if (isNumOrPxType(originType) && isNumOrPxType(targetType)) for (let i = 0; i < unresolvedKeyframes.length; i++) {
				const value = unresolvedKeyframes[i];
				if (typeof value === "string") unresolvedKeyframes[i] = parseFloat(value);
			}
			else if (positionalValues[name])
 /**
			* Else, the only way to resolve this is by measuring the element.
			*/
			this.needsMeasurement = true;
		}
		resolveNoneKeyframes() {
			const { unresolvedKeyframes, name } = this;
			const noneKeyframeIndexes = [];
			for (let i = 0; i < unresolvedKeyframes.length; i++) if (unresolvedKeyframes[i] === null || isNone(unresolvedKeyframes[i])) noneKeyframeIndexes.push(i);
			if (noneKeyframeIndexes.length) makeNoneKeyframesAnimatable(unresolvedKeyframes, noneKeyframeIndexes, name);
		}
		measure() {
			const { element, name } = this;
			return positionalValues[name](window.getComputedStyle(element.current), () => element.measureViewportBox());
		}
		measureInitialState() {
			const { element, unresolvedKeyframes, name } = this;
			if (!(element === null || element === void 0 ? void 0 : element.current)) return;
			if (name === "height") this.suspendedScrollY = window.pageYOffset;
			this.measuredOrigin = this.measure();
			unresolvedKeyframes[0] = this.measuredOrigin;
			const measureKeyframe = unresolvedKeyframes[unresolvedKeyframes.length - 1];
			if (measureKeyframe !== void 0) {
				var _this$motionValue;
				(_this$motionValue = this.motionValue) === null || _this$motionValue === void 0 || _this$motionValue.jump(measureKeyframe, false);
			}
		}
		measureEndState() {
			var _this$motionValue2;
			const { element, unresolvedKeyframes } = this;
			if (!(element === null || element === void 0 ? void 0 : element.current)) return;
			(_this$motionValue2 = this.motionValue) === null || _this$motionValue2 === void 0 || _this$motionValue2.jump(this.measuredOrigin, false);
			const finalKeyframeIndex = unresolvedKeyframes.length - 1;
			const finalKeyframe = unresolvedKeyframes[finalKeyframeIndex];
			unresolvedKeyframes[finalKeyframeIndex] = this.measure();
			if (finalKeyframe !== null && this.finalKeyframe === void 0) this.finalKeyframe = finalKeyframe;
			this.resolveNoneKeyframes();
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/animate/effects.mjs
	/**
	* Effects registered via `animate.addEffect()`, most recent first.
	*/
	var effects = [];
	function addEffect(effect) {
		process.env.NODE_ENV !== "production" && invariant(typeof effect.test === "function" && typeof effect.read === "function", "Effects passed to animate.addEffect() need test() and read().", "effect-missing-test");
		removeEffect(effect);
		effects.unshift(effect);
	}
	function removeEffect(effect) {
		removeItem(effects, effect);
	}
	function findEffect(subject) {
		return effects.find((effect) => effect.test(subject));
	}
	/**
	* Animate each key in `keyframes` on the motion value `getValue` returns
	* for it. `element` is what the keyframe resolver uses to read, render
	* and measure the subject when the effect defers resolution to it.
	*/
	function animateValues(getValue, keyframes, transition = {}, element) {
		var _transition$reduceMot;
		const animations = [];
		const { velocity, path } = transition;
		const reduceMotion = (_transition$reduceMot = transition.reduceMotion) !== null && _transition$reduceMot !== void 0 ? _transition$reduceMot : element === null || element === void 0 ? void 0 : element.shouldReduceMotion;
		/**
		* Only elements have x/y to move along a path. path claims them by
		* deleting them, so hand it a copy.
		*/
		if ((path === null || path === void 0 ? void 0 : path.animateValues) && element) {
			keyframes = _objectSpread2({}, keyframes);
			path.animateValues(getValue, keyframes, transition, 0, animations);
		}
		for (const key in keyframes) {
			if (key === "transition" || key === "transitionEnd") continue;
			const target = keyframes[key];
			if (target === void 0) continue;
			const value = getValue(key);
			/**
			* If the value is already at the defined target, skip the animation.
			* We still re-assert the value via frame.update to take precedence
			* over any stale transitionEnd callbacks from previous animations.
			*/
			const current = value.get();
			if (current !== void 0 && !value.isAnimating() && !Array.isArray(target) && target === current && !velocity) {
				frame.update(() => value.set(target));
				continue;
			}
			value.run(animateMotionValue(key, value, target, reduceMotion && positionalKeys.has(key) ? { type: false } : transition, element));
			value.animation && animations.push(value.animation);
		}
		const { transitionEnd } = keyframes;
		if (transitionEnd) {
			const applyTransitionEnd = () => frame.update(() => {
				for (const key in transitionEnd) getValue(key).set(transitionEnd[key]);
			});
			animations.length ? Promise.all(animations).then(applyTransitionEnd) : applyTransitionEnd();
		}
		return animations;
	}
	/**
	* Animate the keys of `subject` via `effect`. Motion values are created on
	* first animation and bound to the subject through the effect for the
	* rest of its life.
	*
	* Without `element`, a new value is seeded synchronously from the first
	* keyframe or `effect.read()`. With it, the value starts undefined and the
	* keyframe resolver reads the subject (batched, with unit conversion by
	* measurement) via `element`.
	*/
	function animateEffectSubject(effect, subject, keyframes, transition, element) {
		/**
		* Values made for this call are bound with one effect call, after the
		* loop, rather than one each.
		*/
		let created;
		let isBound = false;
		const animations = animateValues((key) => {
			var _created$key;
			let value = (_created$key = created === null || created === void 0 ? void 0 : created[key]) !== null && _created$key !== void 0 ? _created$key : effect.get(subject, key);
			if (!value) {
				let initial;
				if (!element) {
					var _firstKeyframe;
					const target = keyframes[key];
					initial = (_firstKeyframe = firstKeyframe(target)) !== null && _firstKeyframe !== void 0 ? _firstKeyframe : effect.read(subject, key, target);
					process.env.NODE_ENV !== "production" && invariant(initial !== void 0, `"${key}" can't be read from the animated subject. Provide [from, to] keyframes.`, "effect-unreadable-value");
				}
				value = motionValue(initial, { owner: element });
				isBound ? effect(subject, { [key]: value }) : (created || (created = {}))[key] = value;
			}
			return value;
		}, keyframes, transition, element);
		isBound = true;
		created && effect(subject, created);
		return animations;
	}
	function firstKeyframe(target) {
		const first = Array.isArray(target) ? target[0] : void 0;
		return first === null ? void 0 : first;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/is-html-element.mjs
	/**
	* Checks if an element is an HTML element in a way
	* that works across iframes
	*/
	function isHTMLElement(element) {
		return isObject(element) && "offsetHeight" in element && !("ownerSVGElement" in element);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/is-svg-element.mjs
	/**
	* Checks if an element is an SVG element in a way
	* that works across iframes
	*/
	function isSVGElement(element) {
		return isObject(element) && "ownerSVGElement" in element;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/scope/active.mjs
	var activeScope = {};
	/**
	* Register `cleanup` with the active scope, if there is one, so stopping
	* the scope also runs it.
	*/
	function addToScope(cleanup) {
		var _activeScope$current;
		(_activeScope$current = activeScope.current) === null || _activeScope$current === void 0 || _activeScope$current.add(cleanup);
		return cleanup;
	}
	/**
	* Bind `callback` to the active scope, so anything it starts later (for
	* instance an animation in an `inView()` callback) is collected too.
	*/
	var bindToScope = (callback) => activeScope.current ? activeScope.current.bind(callback) : callback;
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/resolve-elements.mjs
	function resolveElements(elementOrSelector, scope, selectorCache) {
		if (elementOrSelector == null) return [];
		if (elementOrSelector instanceof EventTarget) return [elementOrSelector];
		else if (typeof elementOrSelector === "string") {
			var _activeScope$current, _selectorCache$elemen;
			const root = scope ? scope.current : ((_activeScope$current = activeScope.current) === null || _activeScope$current === void 0 ? void 0 : _activeScope$current.root) || document;
			const elements = (_selectorCache$elemen = selectorCache === null || selectorCache === void 0 ? void 0 : selectorCache[elementOrSelector]) !== null && _selectorCache$elemen !== void 0 ? _selectorCache$elemen : root.querySelectorAll(elementOrSelector);
			return elements ? Array.from(elements) : [];
		}
		return Array.from(elementOrSelector).filter((element) => element != null);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/effects/utils/create-dom-effect.mjs
	function createSelectorEffect(subjectEffect) {
		const effect = (subject, values) => {
			const elements = resolveElements(subject);
			const subscriptions = [];
			for (const element of elements) {
				const remove = subjectEffect(element, values);
				subscriptions.push(remove);
			}
			return () => {
				for (const remove of subscriptions) remove();
			};
		};
		const { test, read, get, flush, state } = subjectEffect;
		return Object.assign(effect, {
			test,
			read,
			get,
			flush,
			state
		});
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/effects/MotionValueState.mjs
	var MotionValueState = class {
		/**
		* @param step - The frameloop step renders are scheduled in. Defaults
		* to `frame.render`. Effects that feed a render loop running in
		* `frame.render` (GPU scenes) should write in `frame.preRender`.
		*/
		constructor(step = frame.render) {
			this.step = step;
			this.values = /* @__PURE__ */ new Map();
			/**
			* Renders scheduled for the next flush, usually one or two (values
			* bound to the same computed render, e.g. `x` and `y` to `transform`,
			* share an entry). Tracked with a count rather than truncating the
			* array so no backing store is reallocated every frame. Kept per
			* state so pending writes can be flushed synchronously before the
			* subject is measured.
			*/
			this.pending = [];
			this.numPending = 0;
			/**
			* Run the pending renders. Resetting the count first means a render
			* scheduled while flushing lands in the next frame, as with the
			* frameloop itself.
			*/
			this.flush = () => {
				const { pending, numPending } = this;
				this.numPending = 0;
				for (let i = 0; i < numPending; i++) pending[i]();
			};
		}
		/**
		* @param render - Writes the value to the subject. Renders read the
		* motion value directly rather than a cached copy, so there is one
		* place a value lives.
		* @param computed - A value already in this state (e.g. `transform`)
		* whose render should run whenever `value` changes.
		*/
		set(name, value, render, computed) {
			var _this$values$get;
			(_this$values$get = this.values.get(name)) === null || _this$values$get === void 0 || _this$values$get.onRemove();
			if (computed) {
				for (const entry of this.values.values()) if (entry.value === computed) render = entry.render;
			}
			const onChange = () => render && this.schedule(render);
			/**
			* Values created ahead of a DOM read start out undefined and
			* have nothing to render until they're set.
			*/
			value.get() !== void 0 && onChange();
			const cancelOnChange = value.on("change", onChange);
			const onRemove = () => {
				var _this$values$get2;
				cancelOnChange();
				render && !computed && this.cancel(render);
				/**
				* A later set() of the same name has already removed this
				* entry, so leave the one that replaced it.
				*/
				((_this$values$get2 = this.values.get(name)) === null || _this$values$get2 === void 0 ? void 0 : _this$values$get2.onRemove) === onRemove && this.values.delete(name);
			};
			this.values.set(name, {
				value,
				render: computed ? void 0 : render,
				onRemove
			});
			return onRemove;
		}
		get(name) {
			var _this$values$get3;
			return (_this$values$get3 = this.values.get(name)) === null || _this$values$get3 === void 0 ? void 0 : _this$values$get3.value;
		}
		/**
		* Detach every value from this state and return them, so another
		* renderer can take them over. The state stays cached by its effect,
		* so the bound transforms are reset too rather than leaking into
		* values bound later.
		*/
		release() {
			const values = /* @__PURE__ */ new Map();
			this.values.forEach((entry, name) => {
				values.set(name, entry.value);
				entry.onRemove();
			});
			this.transformKeys = this.transformValues = void 0;
			return values;
		}
		schedule(render) {
			const { pending, numPending } = this;
			for (let i = 0; i < numPending; i++) if (pending[i] === render) return;
			numPending || this.step(this.flush);
			pending[this.numPending++] = render;
		}
		cancel(render) {
			const { pending } = this;
			for (let i = 0; i < this.numPending; i++) if (pending[i] === render) {
				pending[i] = pending[--this.numPending];
				return;
			}
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/effects/utils/create-effect.mjs
	var _excluded$6 = ["step"];
	function createEffect(addValue, _ref = {}) {
		let { step } = _ref, options = _objectWithoutProperties(_ref, _excluded$6);
		const stateCache = /* @__PURE__ */ new WeakMap();
		const effect = (subject, values) => {
			var _stateCache$get;
			const state = (_stateCache$get = stateCache.get(subject)) !== null && _stateCache$get !== void 0 ? _stateCache$get : new MotionValueState(step);
			stateCache.set(subject, state);
			const subscriptions = [];
			for (const key in values) {
				const value = values[key];
				const remove = addValue(subject, state, key, value);
				subscriptions.push(remove);
			}
			return () => {
				for (const cancel of subscriptions) cancel();
			};
		};
		return Object.assign(effect, options, {
			get: (subject, key) => {
				var _stateCache$get2;
				return (_stateCache$get2 = stateCache.get(subject)) === null || _stateCache$get2 === void 0 ? void 0 : _stateCache$get2.get(key);
			},
			flush: (subject) => {
				var _stateCache$get3;
				return (_stateCache$get3 = stateCache.get(subject)) === null || _stateCache$get3 === void 0 ? void 0 : _stateCache$get3.flush();
			},
			state: (subject) => stateCache.get(subject)
		});
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/effects/style/transform.mjs
	function buildTransform(state) {
		var _state$get;
		let transform = "";
		const { transformKeys: keys = [], transformValues: values = {} } = state;
		/**
		* Loop over the bound transforms in order, adding the ones that
		* aren't at their default value to the transform string.
		*/
		for (let i = 0; i < keys.length; i++) {
			const key = keys[i];
			const value = values[key].getCurrent();
			if (value === void 0) continue;
			if (!isDefaultTransform(key, value)) transform += (transform && " ") + transformFunction(key, value);
		}
		const pathRotation = (_state$get = state.get("pathRotation")) === null || _state$get === void 0 ? void 0 : _state$get.get();
		if (pathRotation) transform += (transform && " ") + transformFunction("rotate", pathRotation);
		return transform || "none";
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/effects/style/index.mjs
	var originProps = /* @__PURE__ */ new Set([
		"originX",
		"originY",
		"originZ"
	]);
	/**
	* A bound value in its default unit, e.g. `originX: 50` -> `"50%"`.
	*/
	var styleValue = (state, key) => {
		var _state$get;
		return getValueAsType((_state$get = state.get(key)) === null || _state$get === void 0 ? void 0 : _state$get.get(), numberValueTypes[key]);
	};
	var addStyleValue = (element, state, key, value) => {
		let render = void 0;
		let computed = void 0;
		if (transformProps.has(key)) {
			if (key !== "pathRotation") {
				var _state$transformKeys, _state$transformValue;
				const keys = (_state$transformKeys = state.transformKeys) !== null && _state$transformKeys !== void 0 ? _state$transformKeys : state.transformKeys = [];
				((_state$transformValue = state.transformValues) !== null && _state$transformValue !== void 0 ? _state$transformValue : state.transformValues = {})[key] = value;
				if (!keys.includes(key)) {
					keys.push(key);
					keys.sort((a, b) => transformPropOrder.indexOf(a) - transformPropOrder.indexOf(b));
				}
			}
			if (!state.get("transform")) {
				if (!isHTMLElement(element) && !state.get("transformBox")) addStyleValue(element, state, "transformBox", new MotionValue("fill-box"));
				state.set("transform", new MotionValue("none"), () => {
					var _transformGroups$get;
					(_transformGroups$get = transformGroups.get(element)) === null || _transformGroups$get === void 0 || _transformGroups$get.check();
					element.style.transform = buildTransform(state);
				});
			}
			computed = state.get("transform");
		} else if (originProps.has(key)) {
			if (!state.get("transformOrigin")) state.set("transformOrigin", new MotionValue(""), () => {
				var _styleValue, _styleValue2, _styleValue3;
				const originX = (_styleValue = styleValue(state, "originX")) !== null && _styleValue !== void 0 ? _styleValue : "50%";
				const originY = (_styleValue2 = styleValue(state, "originY")) !== null && _styleValue2 !== void 0 ? _styleValue2 : "50%";
				const originZ = (_styleValue3 = styleValue(state, "originZ")) !== null && _styleValue3 !== void 0 ? _styleValue3 : 0;
				element.style.transformOrigin = `${originX} ${originY} ${originZ}`;
			});
			computed = state.get("transformOrigin");
		} else if (isCSSVar(key)) render = () => {
			element.style.setProperty(key, value.getCurrent());
		};
		else render = () => {
			element.style[key] = getValueAsType(value.getCurrent(), numberValueTypes[key]);
		};
		return state.set(key, value, render, computed);
	};
	var isStyleSubject = (subject) => isHTMLElement(subject) || isSVGElement(subject);
	/**
	* Reads the current value of a style from the element, as the initial
	* keyframe when `animate()` targets an element via this effect. Transforms
	* are parsed out of the computed matrix; everything else is the computed
	* style. Units aren't converted to match the target keyframes. A style
	* the browser can't report is 0, as a VisualElement reports it.
	*/
	var readStyleValue = (element, key) => {
		if (transformProps.has(key)) return readTransformValue(element, key);
		const computedStyle = getComputedStyle(element);
		const value = isCSSVar(key) ? computedStyle.getPropertyValue(key) : computedStyle[key];
		return typeof value === "string" && value.trim() || 0;
	};
	/**
	* The per-element effect `animate()` binds through, so HTML values share
	* state with a direct `styleEffect()` call. The exported `styleEffect`
	* is this wrapped to also accept selectors.
	*/
	var styleSubjectEffect = /*@__PURE__*/ createEffect(addStyleValue, {
		test: isStyleSubject,
		read: readStyleValue
	});
	var styleEffect = /*@__PURE__*/ createSelectorEffect(styleSubjectEffect);
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/dom/utils/camel-to-dash.mjs
	function camelToDash(str) {
		return str.replace(/([A-Z])/g, (match) => `-${match.toLowerCase()}`);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/html/utils/build-styles.mjs
	function buildHTMLStyles(state, latestValues, transformTemplate) {
		const { style, vars, transformOrigin } = state;
		let hasTransform = false;
		let hasTransformOrigin = false;
		/**
		* Loop over all our latest animated values and decide whether to handle them
		* as a style or CSS variable.
		*
		* Transforms and transform origins are kept separately for further processing.
		*/
		for (const key in latestValues) {
			const value = latestValues[key];
			if (transformProps.has(key)) {
				hasTransform = true;
				continue;
			} else if (isCSSVariableName(key)) {
				vars[key] = value;
				continue;
			} else {
				const valueAsType = getValueAsType(value, numberValueTypes[key]);
				if (key.startsWith("origin")) {
					hasTransformOrigin = true;
					transformOrigin[key] = valueAsType;
				} else style[key] = valueAsType;
			}
		}
		if (!latestValues.transform) {
			if (hasTransform || transformTemplate) style.transform = buildTransform$1(latestValues, state.transform, transformTemplate);
			else if (style.transform)
 /**
			* If we have previously created a transform but currently don't have any,
			* reset transform style to none.
			*/
			style.transform = "none";
		}
		/**
		* Build a transformOrigin style. Uses the same defaults as the browser for
		* undefined origins.
		*/
		if (hasTransformOrigin) {
			const { originX = "50%", originY = "50%", originZ = 0 } = transformOrigin;
			style.transformOrigin = `${originX} ${originY} ${originZ}`;
		}
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/svg/utils/build-attrs.mjs
	/**
	* Values rendered via style rather than as attributes. This must include
	* every value WAAPI can accelerate, as WAAPI writes its final value to
	* style, which would otherwise override later attribute writes.
	*/
	var cssStyleProperties = [
		"transform",
		"opacity",
		"clipPath",
		"filter",
		"offsetDistance",
		"offsetPath",
		"offsetRotate",
		"offsetAnchor"
	];
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/effects/attr/index.mjs
	function canSetAsProperty(element, name) {
		if (!(name in element)) return false;
		const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), name) || Object.getOwnPropertyDescriptor(element, name);
		return descriptor && typeof descriptor.set === "function";
	}
	/**
	* `name` is the attribute written when it differs from the key the value
	* is stored under, e.g. `attrX` -> `x`. Numbers take the attribute's
	* default unit (`x: 100` -> `"100px"`), as they do when key and name match.
	*/
	var addAttrValue = (element, state, key, value, name = key) => {
		const isProp = canSetAsProperty(element, name);
		if (!isProp && (name.startsWith("data") || name.startsWith("aria"))) name = camelToDash(name);
		const type = numberValueTypes[key] || numberValueTypes[name];
		/**
		* Set attribute directly via property if available
		*/
		const render = isProp ? () => {
			element[name] = getValueAsType(value.get(), numberValueTypes[key]);
		} : () => {
			const v = getValueAsType(value.get(), type);
			if (v === null || v === void 0) element.removeAttribute(name);
			else element.setAttribute(name, String(v));
		};
		return state.set(key, value, render);
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/effects/svg/index.mjs
	function addSVGPathValue(element, state, key, value) {
		frame.render(() => element.setAttribute("pathLength", "1"));
		if (key === "pathOffset") return state.set(key, value, () => {
			const offset = value.get();
			element.setAttribute("stroke-dashoffset", `${-offset}`);
		});
		else {
			if (!state.get("stroke-dasharray")) state.set("stroke-dasharray", new MotionValue("1 1"), () => {
				var _state$get$get, _state$get, _state$get2;
				const pathLength = (_state$get$get = (_state$get = state.get("pathLength")) === null || _state$get === void 0 ? void 0 : _state$get.get()) !== null && _state$get$get !== void 0 ? _state$get$get : 1;
				const pathSpacing = (_state$get2 = state.get("pathSpacing")) === null || _state$get2 === void 0 ? void 0 : _state$get2.get();
				element.setAttribute("stroke-dasharray", `${pathLength} ${pathSpacing !== null && pathSpacing !== void 0 ? pathSpacing : 1 - Number(pathLength)}`);
			});
			return state.set(key, value, void 0, state.get("stroke-dasharray"));
		}
	}
	var addSVGValue = (element, state, key, value) => {
		if (key.startsWith("path") && !transformProps.has(key)) return addSVGPathValue(element, state, key, value);
		else if (key.startsWith("attr")) return addAttrValue(element, state, key, value, convertAttrKey(key));
		else if (key === "d")
 /**
		* `d` is a CSS property in Chrome and Firefox, but only as
		* `path(...)`, so path data goes to the attribute, taken out of
		* `path(...)` if it's written that way. Path data itself has no
		* quotes or brackets.
		*/
		return state.set(key, value, () => {
			var _value$get;
			const d = (_value$get = value.get()) === null || _value$get === void 0 ? void 0 : _value$get.replace(/path\(|["')]/g, "");
			d === void 0 ? element.removeAttribute(key) : element.setAttribute(key, d);
		});
		return (transformProps.has(key) || originProps.has(key) || isCSSVar(key) || key in element.style ? addStyleValue : addAttrValue)(element, state, key, value);
	};
	/**
	* Reads the current value of `key` from an SVG element as the origin of
	* an animation, as the SVG VisualElement does: transforms start from
	* their defaults, CSS variables and the few CSS-only properties come from
	* computed style, falling back to the attribute when that's empty (e.g.
	* the element isn't rendered), and everything else is read from the
	* attribute, dash-cased (`strokeWidth` -> `stroke-width`) or, failing
	* that, as written (`baseFrequency`).
	*/
	var readSVGValue = (element, key) => {
		var _ref, _element$getAttribute;
		if (transformProps.has(key)) {
			var _numberValueTypes$key;
			return ((_numberValueTypes$key = numberValueTypes[key]) === null || _numberValueTypes$key === void 0 ? void 0 : _numberValueTypes$key.default) || 0;
		}
		if (isCSSVar(key) || cssStyleProperties.includes(key)) return readStyleValue(element, key) || element.getAttribute(camelToDash(key)) || 0;
		key = convertAttrKey(key);
		return (_ref = (_element$getAttribute = element.getAttribute(camelToDash(key))) !== null && _element$getAttribute !== void 0 ? _element$getAttribute : element.getAttribute(key)) !== null && _ref !== void 0 ? _ref : void 0;
	};
	/**
	* The per-element effect `animate()` binds through, so SVG values share
	* state with a direct `svgEffect()` call.
	*/
	var svgSubjectEffect = /*@__PURE__*/ createEffect(addSVGValue, {
		test: isSVGElement,
		read: readSVGValue
	});
	function convertAttrKey(key) {
		return key.replace(/^attr([A-Z])/, (_, firstChar) => firstChar.toLowerCase());
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/projection/geometry/conversion.mjs
	/**
	* Bounding boxes tend to be defined as top, left, right, bottom. For various operations
	* it's easier to consider each axis individually. This function returns a bounding box
	* as a map of single-axis min/max values.
	*/
	function convertBoundingBoxToBox({ top, left, right, bottom }) {
		return {
			x: {
				min: left,
				max: right
			},
			y: {
				min: top,
				max: bottom
			}
		};
	}
	function convertBoxToBoundingBox({ x, y }) {
		return {
			top: y.min,
			right: x.max,
			bottom: y.max,
			left: x.min
		};
	}
	/**
	* Applies a TransformPoint function to a bounding box. TransformPoint is usually a function
	* provided by Framer to allow measured points to be corrected for device scaling. This is used
	* when measuring DOM elements and DOM event points.
	*/
	function transformBoxPoints(point, transformPoint) {
		if (!transformPoint) return point;
		const topLeft = transformPoint({
			x: point.left,
			y: point.top
		});
		const bottomRight = transformPoint({
			x: point.right,
			y: point.bottom
		});
		return {
			top: topLeft.y,
			left: topLeft.x,
			bottom: bottomRight.y,
			right: bottomRight.x
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/projection/utils/has-transform.mjs
	function isIdentityScale(scale) {
		return scale === void 0 || scale === 1;
	}
	function hasScale({ scale, scaleX, scaleY }) {
		return !isIdentityScale(scale) || !isIdentityScale(scaleX) || !isIdentityScale(scaleY);
	}
	function hasTransform(values) {
		return hasScale(values) || has2DTranslate(values) || hasDistortingTransform(values);
	}
	function hasDistortingTransform(values) {
		return values.z || values.rotate || values.rotateX || values.rotateY || values.rotateZ || values.skewX || values.skewY;
	}
	function has2DTranslate(values) {
		return is2DTranslate(values.x) || is2DTranslate(values.y);
	}
	function is2DTranslate(value) {
		return value && value !== "0%";
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/projection/geometry/delta-apply.mjs
	function translateAxis(axis, distance) {
		axis.min += distance;
		axis.max += distance;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/projection/utils/measure.mjs
	function measureViewportBox(instance, transformPoint) {
		return convertBoundingBoxToBox(transformBoxPoints(instance.getBoundingClientRect(), transformPoint));
	}
	function measurePageBox(element, rootProjectionNode, transformPagePoint) {
		const viewportBox = measureViewportBox(element, transformPagePoint);
		const { scroll } = rootProjectionNode;
		if (scroll) {
			translateAxis(viewportBox.x, scroll.offset.x);
			translateAxis(viewportBox.y, scroll.offset.y);
		}
		return viewportBox;
	}
	var measureDocumentScroll = () => {
		var _document$body, _document$body2;
		return {
			x: document.documentElement.scrollLeft || ((_document$body = document.body) === null || _document$body === void 0 ? void 0 : _document$body.scrollLeft) || 0,
			y: document.documentElement.scrollTop || ((_document$body2 = document.body) === null || _document$body2 === void 0 ? void 0 : _document$body2.scrollTop) || 0
		};
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/animate/element.mjs
	var noProps = {};
	var getElementEffect = (element) => isSVGElement(element) ? svgSubjectEffect : styleSubjectEffect;
	/**
	* Presents an effect bound to a DOM element in the shape the DOM keyframe
	* resolver and WAAPI expect, which is that of a VisualElement. Holds no
	* state: everything delegates to the effect. Goes once the resolver takes
	* an effect and subject directly.
	*/
	var EffectSubject = class {
		constructor(effect, current) {
			this.effect = effect;
			this.current = current;
			this.KeyframeResolver = DOMKeyframesResolver;
		}
		getValue(key) {
			return this.effect.get(this.current, key);
		}
		readValue(key, target) {
			return this.effect.read(this.current, key, target);
		}
		render() {
			this.effect.flush(this.current);
		}
		measureViewportBox() {
			return measureViewportBox(this.current);
		}
		getProps() {
			return noProps;
		}
	};
	/**
	* Animate a DOM element's styles. HTML elements are bound through
	* styleEffect, SVG through svgEffect, and both are resolved with the DOM
	* keyframe resolver so reads are batched, units are converted by
	* measurement and eligible values run on WAAPI.
	*
	* Pass the element's VisualElement (a <motion.*> component or an
	* animateLayout() node) to animate its values instead, so the two keep
	* sharing values and a renderer.
	*/
	function animateElement(element, keyframes, transition, visualElement) {
		var _activeScope$current;
		(_activeScope$current = activeScope.current) === null || _activeScope$current === void 0 || _activeScope$current.track(element);
		if (visualElement) return animateValues((key) => visualElement.getValue(key, null), keyframes, transition, visualElement);
		const effect = getElementEffect(element);
		return animateEffectSubject(effect, element, keyframes, transition, new EffectSubject(effect, element));
	}
	/**
	* Detach the values styleEffect/svgEffect bound to `element`, so the
	* next animation reads its starting values from the DOM again.
	*/
	var releaseElement = (element) => {
		var _getElementEffect$sta;
		return (_getElementEffect$sta = getElementEffect(element).state(element)) === null || _getElementEffect$sta === void 0 ? void 0 : _getElementEffect$sta.release();
	};
	/**
	* Hand the values styleEffect/svgEffect are rendering on `element`,
	* whether bound by animate() or directly, to a VisualElement that now
	* owns the element (e.g. created by animateLayout()), so a single
	* renderer drives them alongside its own values.
	*/
	function handOffElementState(element, visualElement) {
		const state = getElementEffect(element).state(element);
		if (!state) return;
		/**
		* A transform group reads values through the effect state, which is
		* about to be emptied. Hand its animations to the main thread (writing
		* their current transform) and detach it, so animations the
		* VisualElement starts form a new group that reads from it.
		*/
		const group = transformGroups.get(element);
		if (group) {
			group.demote();
			transformGroups.delete(element);
		}
		const { transformKeys } = state;
		state.release().forEach((value, key) => {
			if (!(key === "transformBox" || key === "transform" && (transformKeys === null || transformKeys === void 0 ? void 0 : transformKeys.length))) {
				value.owner = visualElement;
				visualElement.addValue(key, value);
			}
		});
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/effects/prop/index.mjs
	/**
	* Writes motion values to the properties of any object. This is
	* animate()'s fallback for subjects no registered effect claims.
	*/
	var propEffect = /*@__PURE__*/ createEffect((subject, state, key, value) => {
		return state.set(key, value, () => {
			subject[key] = value.get();
		});
	}, {
		test: (subject) => isObject(subject),
		read: (subject, key) => {
			const value = subject[key];
			return typeof value === "string" || typeof value === "number" ? value : void 0;
		}
	});
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/frameloop/microtask.mjs
	var { schedule: microtask, cancel: cancelMicrotask } = /* @__PURE__ */ createRenderBatcher(queueMicrotask, false);
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/animate/single-value.mjs
	function animateSingleValue(value, keyframes, options) {
		const motionValue$1 = isMotionValue(value) ? value : motionValue(value);
		motionValue$1.run(animateMotionValue("", motionValue$1, keyframes, options));
		return motionValue$1.animation;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/projection/styles/scale-correction.mjs
	var scaleCorrectors = {};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/delay.mjs
	/**
	* Timeout defined in ms
	*/
	function delay(callback, timeout) {
		const start = time.now();
		callback = bindToScope(callback);
		const checkElapsed = ({ timestamp }) => {
			const elapsed = timestamp - start;
			if (elapsed >= timeout) {
				cancelFrame(checkElapsed);
				callback(elapsed - timeout);
			}
		};
		frame.setup(checkElapsed, true);
		return addToScope(() => cancelFrame(checkElapsed));
	}
	function delayInSeconds(callback, timeout) {
		return delay(callback, /* @__PURE__ */ secondsToMilliseconds(timeout));
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/utils/as-number.mjs
	var asNumber = (v) => typeof v === "number" ? v : parseFloat(v);
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/projection/geometry/delta-calc.mjs
	function calcLength(axis) {
		return axis.max - axis.min;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/projection/geometry/round.mjs
	var userAgentContains = (string) => typeof navigator !== "undefined" && navigator.userAgent && navigator.userAgent.toLowerCase().includes(string);
	/**
	* Measured bounding boxes must be rounded in Safari and
	* left untouched in Chrome, otherwise non-integer layouts within scaled-up elements
	* can appear to jump.
	*/
	var roundPoint = userAgentContains("applewebkit/") && !userAgentContains("chrome/") ? Math.round : noop;
	function roundAxis(axis) {
		axis.min = roundPoint(axis.min);
		axis.max = roundPoint(axis.max);
	}
	function roundBox(box) {
		roundAxis(box.x);
		roundAxis(box.y);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/projection/geometry/models.mjs
	var createAxis = () => ({
		min: 0,
		max: 0
	});
	var createBox = () => ({
		x: createAxis(),
		y: createAxis()
	});
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/projection/utils/each-axis.mjs
	function eachAxis(callback) {
		return [callback("x"), callback("y")];
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/events/add-dom-event.mjs
	function addDomEvent(target, eventName, handler, options = { passive: true }) {
		target.addEventListener(eventName, handler, options);
		return () => target.removeEventListener(eventName, handler, options);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/store.mjs
	var visualElementStore = /* @__PURE__ */ new WeakMap();
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/utils/is-animation-controls.mjs
	function isAnimationControls(v) {
		return v !== null && typeof v === "object" && typeof v.start === "function";
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/utils/is-variant-label.mjs
	/**
	* Decides if the supplied variable is variant label
	*/
	function isVariantLabel(v) {
		return typeof v === "string" || Array.isArray(v);
	}
	var variantProps = /* @__PURE__ */ ["initial"].concat([
		"animate",
		"whileInView",
		"whileFocus",
		"whileHover",
		"whileTap",
		"whileDrag",
		"exit"
	]);
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/utils/is-controlling-variants.mjs
	function isControllingVariants(props) {
		if (isAnimationControls(props.animate)) return true;
		for (let i = 0; i < variantProps.length; i++) if (isVariantLabel(props[variantProps[i]])) return true;
		return false;
	}
	function isVariantNode(props) {
		return Boolean(isControllingVariants(props) || props.variants);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/utils/motion-values.mjs
	/**
	* Updates motion values from props changes.
	* Uses `any` type for element to avoid circular dependencies with VisualElement.
	*/
	function updateMotionValuesFromProps(element, next, prev) {
		for (const key in next) {
			const nextValue = next[key];
			const prevValue = prev[key];
			if (isMotionValue(nextValue))
 /**
			* If this is a motion value found in props or style, we want to add it
			* to our visual element's motion value map.
			*/
			element.addValue(key, nextValue);
			else if (isMotionValue(prevValue))
 /**
			* If we're swapping from a motion value to a static value,
			* create a new motion value from that
			*/
			element.addValue(key, motionValue(nextValue, { owner: element }));
			else if (prevValue !== nextValue)
 /**
			* If this is a flat value that has changed, update the motion value
			* or create one if it doesn't exist. We only want to do this if we're
			* not handling the value with our animation state.
			*/
			if (element.hasValue(key)) {
				const existingValue = element.getValue(key);
				if (existingValue.liveStyle === true) existingValue.jump(nextValue);
				else if (!existingValue.hasAnimated) existingValue.set(nextValue);
			} else {
				const latestValue = element.getStaticValue(key);
				element.addValue(key, motionValue(latestValue !== void 0 ? latestValue : nextValue, { owner: element }));
			}
		}
		for (const key in prev) if (next[key] === void 0) element.removeValue(key);
		return next;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/utils/reduced-motion/state.mjs
	var prefersReducedMotion = { current: null };
	var hasReducedMotionListener = { current: false };
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/utils/reduced-motion/index.mjs
	var isBrowser = typeof window !== "undefined";
	function initPrefersReducedMotion() {
		hasReducedMotionListener.current = true;
		if (!isBrowser) return;
		if (window.matchMedia) {
			const motionMediaQuery = window.matchMedia("(prefers-reduced-motion)");
			const setReducedMotionPreferences = () => prefersReducedMotion.current = motionMediaQuery.matches;
			motionMediaQuery.addEventListener("change", setReducedMotionPreferences);
			setReducedMotionPreferences();
		} else prefersReducedMotion.current = false;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/VisualElement.mjs
	var _excluded$5 = ["willChange"];
	var propEventHandlers = [
		"AnimationStart",
		"AnimationComplete",
		"Update",
		"BeforeLayoutMeasure",
		"LayoutMeasure",
		"LayoutAnimationStart",
		"LayoutAnimationComplete"
	];
	/**
	* Static feature definitions - can be injected by framework layer
	*/
	var featureDefinitions = {};
	/**
	* A VisualElement is an imperative abstraction around UI elements such as
	* HTMLElement, SVGElement, Three.Object3D etc.
	*/
	var VisualElement = class {
		/**
		* This method takes React props and returns found MotionValues. For example, HTML
		* MotionValues will be found within the style prop, whereas for Three.js within attribute arrays.
		*
		* This isn't an abstract method as it needs calling in the constructor, but it is
		* intended to be one.
		*/
		scrapeMotionValuesFromProps(_props, _prevProps, _visualElement) {
			return {};
		}
		constructor({ parent, props, presenceContext, reducedMotionConfig, skipAnimations, blockInitialAnimation, visualState }, options = {}) {
			/**
			* A reference to the current underlying Instance, e.g. a HTMLElement
			* or Three.Mesh etc.
			*/
			this.current = null;
			/**
			* A set containing references to this VisualElement's children.
			*/
			this.children = /* @__PURE__ */ new Set();
			/**
			* Determine what role this visual element should take in the variant tree.
			*/
			this.isVariantNode = false;
			this.isControllingVariants = false;
			/**
			* Decides whether this VisualElement should animate in reduced motion
			* mode.
			*
			* TODO: This is currently set on every individual VisualElement but feels
			* like it could be set globally.
			*/
			this.shouldReduceMotion = null;
			/**
			* Decides whether animations should be skipped for this VisualElement.
			* Useful for E2E tests and visual regression testing.
			*/
			this.shouldSkipAnimations = false;
			/**
			* A map of all motion values attached to this visual element. Motion
			* values are source of truth for any given animated value. A motion
			* value might be provided externally by the component via props.
			*/
			this.values = /* @__PURE__ */ new Map();
			this.KeyframeResolver = KeyframeResolver;
			/**
			* Cleanup functions for active features (hover/tap/exit etc)
			*/
			this.features = {};
			/**
			* A map of every subscription that binds the provided or generated
			* motion values onChange listeners to this visual element.
			*/
			this.valueSubscriptions = /* @__PURE__ */ new Map();
			/**
			* A reference to the previously-provided motion values as returned
			* from scrapeMotionValuesFromProps. We use the keys in here to determine
			* if any motion values need to be removed after props are updated.
			*/
			this.prevMotionValues = {};
			/**
			* Track whether this element has been mounted before, to detect
			* remounts after Suspense unmount/remount cycles.
			*/
			this.hasBeenMounted = false;
			/**
			* An object containing a SubscriptionManager for each active event.
			*/
			this.events = {};
			/**
			* An object containing an unsubscribe function for each prop event subscription.
			* For example, every "Update" event can have multiple subscribers via
			* VisualElement.on(), but only one of those can be defined via the onUpdate prop.
			*/
			this.propEventSubscriptions = {};
			this.notifyUpdate = () => this.notify("Update", this.latestValues);
			this.render = () => {
				if (!this.current) return;
				this.triggerBuild();
				this.renderInstance(this.current, this.renderState, this.props.style, this.projection);
			};
			this.renderScheduledAt = 0;
			this.scheduleRender = () => {
				const now = time.now();
				if (this.renderScheduledAt < now) {
					this.renderScheduledAt = now;
					frame.render(this.render, false, true);
				}
			};
			const { latestValues, renderState } = visualState;
			this.latestValues = latestValues;
			this.baseTarget = _objectSpread2({}, latestValues);
			this.initialValues = props.initial ? _objectSpread2({}, latestValues) : {};
			this.renderState = renderState;
			this.parent = parent;
			this.props = props;
			this.presenceContext = presenceContext;
			this.depth = parent ? parent.depth + 1 : 0;
			this.reducedMotionConfig = reducedMotionConfig;
			this.skipAnimationsConfig = skipAnimations;
			this.options = options;
			this.blockInitialAnimation = Boolean(blockInitialAnimation);
			this.isControllingVariants = isControllingVariants(props);
			this.isVariantNode = isVariantNode(props);
			if (this.isVariantNode) this.variantChildren = /* @__PURE__ */ new Set();
			this.manuallyAnimateOnMount = Boolean(parent && parent.current);
			/**
			* Any motion values that are provided to the element when created
			* aren't yet bound to the element, as this would technically be impure.
			* However, we iterate through the motion values and set them to the
			* initial values for this component.
			*
			* TODO: This is impure and we should look at changing this to run on mount.
			* Doing so will break some tests but this isn't necessarily a breaking change,
			* more a reflection of the test.
			*/
			const _this$scrapeMotionVal = this.scrapeMotionValuesFromProps(props, {}, this), { willChange } = _this$scrapeMotionVal, initialMotionValues = _objectWithoutProperties(_this$scrapeMotionVal, _excluded$5);
			for (const key in initialMotionValues) {
				const value = initialMotionValues[key];
				if (latestValues[key] !== void 0 && isMotionValue(value)) value.set(latestValues[key]);
			}
		}
		mount(instance) {
			var _this$projection, _this$projection2, _this$skipAnimationsC, _this$parent;
			/**
			* If this element has been mounted before (e.g. after a Suspense
			* unmount/remount), reset motion values to their initial state
			* so animations replay correctly from initial → animate, unless
			* the presence asks to keep them or the element is only shown
			* again to exit (#4049).
			*/
			const presence = this.presenceContext;
			if (this.hasBeenMounted && (presence === null || presence === void 0 ? void 0 : presence.isPresent) !== false && !(presence === null || presence === void 0 ? void 0 : presence.keepValuesOnRemount)) for (const key in this.initialValues) {
				var _this$values$get;
				(_this$values$get = this.values.get(key)) === null || _this$values$get === void 0 || _this$values$get.jump(this.initialValues[key]);
				this.latestValues[key] = this.initialValues[key];
			}
			this.current = instance;
			visualElementStore.set(instance, this);
			(_this$projection = this.projection) !== null && _this$projection !== void 0 && _this$projection.instance || (_this$projection2 = this.projection) === null || _this$projection2 === void 0 || _this$projection2.mount(instance);
			/**
			* Join the closest variant node above, so its variant changes
			* propagate here, unless inherit={false} cuts the chain.
			*/
			if (this.isVariantNode && !this.isControllingVariants) {
				let node = this;
				do
					node = node.props.inherit !== false && node.parent;
				while (node && !node.isVariantNode);
				if (node) {
					const { variantChildren } = node;
					variantChildren.add(this);
					this.removeFromVariantTree = () => variantChildren.delete(this);
				}
			}
			this.values.forEach((value, key) => this.bindToMotionValue(key, value));
			/**
			* Determine reduced motion preference. Only initialize the matchMedia
			* listener if we actually need the dynamic value (i.e., when config
			* is neither "never" nor "always").
			*/
			if (this.reducedMotionConfig === "never") this.shouldReduceMotion = false;
			else if (this.reducedMotionConfig === "always") this.shouldReduceMotion = true;
			else {
				if (!hasReducedMotionListener.current) initPrefersReducedMotion();
				this.shouldReduceMotion = prefersReducedMotion.current;
			}
			if (process.env.NODE_ENV !== "production") warnOnce(this.shouldReduceMotion !== true, "You have Reduced Motion enabled on your device. Animations may not appear as expected.", "reduced-motion-disabled");
			/**
			* Set whether animations should be skipped based on the config.
			*/
			this.shouldSkipAnimations = (_this$skipAnimationsC = this.skipAnimationsConfig) !== null && _this$skipAnimationsC !== void 0 ? _this$skipAnimationsC : false;
			(_this$parent = this.parent) === null || _this$parent === void 0 || _this$parent.addChild(this);
			this.update(this.props, this.presenceContext);
			this.hasBeenMounted = true;
		}
		unmount() {
			var _this$projection3, _this$removeFromVaria, _this$parent2;
			(_this$projection3 = this.projection) === null || _this$projection3 === void 0 || _this$projection3.unmount();
			cancelFrame(this.notifyUpdate);
			cancelFrame(this.render);
			this.valueSubscriptions.forEach((remove) => remove());
			this.valueSubscriptions.clear();
			(_this$removeFromVaria = this.removeFromVariantTree) === null || _this$removeFromVaria === void 0 || _this$removeFromVaria.call(this);
			(_this$parent2 = this.parent) === null || _this$parent2 === void 0 || _this$parent2.removeChild(this);
			for (const key in this.events) this.events[key].clear();
			for (const key in this.features) {
				const feature = this.features[key];
				if (feature) {
					feature.unmount();
					feature.isMounted = false;
				}
			}
			this.current = null;
		}
		addChild(child) {
			this.children.add(child);
			(this.enteringChildren || (this.enteringChildren = /* @__PURE__ */ new Set())).add(child);
		}
		removeChild(child) {
			var _this$enteringChildre;
			this.children.delete(child);
			(_this$enteringChildre = this.enteringChildren) === null || _this$enteringChildre === void 0 || _this$enteringChildre.delete(child);
		}
		bindToMotionValue(key, value) {
			var _this$valueSubscripti;
			(_this$valueSubscripti = this.valueSubscriptions.get(key)) === null || _this$valueSubscripti === void 0 || _this$valueSubscripti();
			if (value.accelerate && acceleratedValues.has(key) && this.current instanceof HTMLElement) {
				const { factory, keyframes, times, ease, duration } = value.accelerate;
				const animation = new NativeAnimation({
					element: this.current,
					name: key,
					keyframes,
					times,
					ease,
					duration: /* @__PURE__ */ secondsToMilliseconds(duration)
				});
				const cleanup = factory(animation);
				this.valueSubscriptions.set(key, () => {
					cleanup();
					animation.cancel();
				});
				return;
			}
			const valueIsTransform = transformProps.has(key);
			if (valueIsTransform && this.onBindTransform) this.onBindTransform();
			const removeOnChange = value.on("change", (latestValue) => {
				this.latestValues[key] = latestValue;
				this.props.onUpdate && frame.preRender(this.notifyUpdate);
				if (valueIsTransform) {
					var _transformGroups$get;
					if (this.projection) this.projection.isTransformDirty = true;
					(_transformGroups$get = transformGroups.get(this.current)) === null || _transformGroups$get === void 0 || _transformGroups$get.check();
				}
				this.scheduleRender();
			});
			let removeSyncCheck;
			if (typeof window !== "undefined" && window.MotionCheckAppearSync) removeSyncCheck = window.MotionCheckAppearSync(this, key, value);
			this.valueSubscriptions.set(key, () => {
				removeOnChange();
				removeSyncCheck === null || removeSyncCheck === void 0 || removeSyncCheck();
			});
		}
		sortNodePosition(other) {
			/**
			* If either node isn't mounted, or they aren't even of the same type,
			* we can't compare their document order.
			*/
			if (!this.current || !other.current || !this.sortInstanceNodePosition || this.type !== other.type) return 0;
			return this.sortInstanceNodePosition(this.current, other.current);
		}
		updateFeatures() {
			let key = "animation";
			for (key in featureDefinitions) {
				const featureDefinition = featureDefinitions[key];
				if (!featureDefinition) continue;
				const { isEnabled, Feature: FeatureConstructor } = featureDefinition;
				/**
				* If this feature is enabled but not active, make a new instance.
				*/
				if (!this.features[key] && FeatureConstructor && isEnabled(this.props)) this.features[key] = new FeatureConstructor(this);
				/**
				* If we have a feature, mount or update it.
				*/
				if (this.features[key]) {
					const feature = this.features[key];
					if (feature.isMounted) feature.update();
					else {
						feature.mount();
						feature.isMounted = true;
					}
				}
			}
		}
		triggerBuild() {
			this.build(this.renderState, this.latestValues, this.props);
		}
		/**
		* Measure the current viewport box with or without transforms.
		* Only measures axis-aligned boxes, rotate and skew must be manually
		* removed with a re-render to work.
		*/
		measureViewportBox() {
			return this.current ? this.measureInstanceViewportBox(this.current, this.props) : createBox();
		}
		getStaticValue(key) {
			return this.latestValues[key];
		}
		setStaticValue(key, value) {
			this.latestValues[key] = value;
		}
		/**
		* Update the provided props. Ensure any newly-added motion values are
		* added to our map, old ones removed, and listeners updated.
		*/
		update(props, presenceContext) {
			var _this$handleChildMoti;
			const { transformTemplate, onUpdate } = this.props;
			if (props.transformTemplate || transformTemplate) this.scheduleRender();
			/**
			* Transforms on the compositor can't use a new transformTemplate
			* or onUpdate, so move them to the main thread.
			*/
			if (props.transformTemplate && !transformTemplate || props.onUpdate && !onUpdate) {
				var _transformGroups$get2;
				(_transformGroups$get2 = transformGroups.get(this.current)) === null || _transformGroups$get2 === void 0 || _transformGroups$get2.demote();
			}
			this.prevProps = this.props;
			this.props = props;
			this.prevPresenceContext = this.presenceContext;
			this.presenceContext = presenceContext;
			/**
			* Update prop event handlers ie onAnimationStart, onAnimationComplete
			*/
			for (let i = 0; i < propEventHandlers.length; i++) {
				var _this$propEventSubscr, _this$propEventSubscr2;
				const key = propEventHandlers[i];
				(_this$propEventSubscr = (_this$propEventSubscr2 = this.propEventSubscriptions)[key]) === null || _this$propEventSubscr === void 0 || _this$propEventSubscr.call(_this$propEventSubscr2);
				delete this.propEventSubscriptions[key];
				const listener = props["on" + key];
				if (listener) this.propEventSubscriptions[key] = this.on(key, listener);
			}
			this.prevMotionValues = updateMotionValuesFromProps(this, this.scrapeMotionValuesFromProps(props, this.prevProps || {}, this), this.prevMotionValues);
			(_this$handleChildMoti = this.handleChildMotionValue) === null || _this$handleChildMoti === void 0 || _this$handleChildMoti.call(this);
		}
		getProps() {
			return this.props;
		}
		/**
		* Returns the variant definition with a given name.
		*/
		getVariant(name) {
			var _this$props$variants;
			return (_this$props$variants = this.props.variants) === null || _this$props$variants === void 0 ? void 0 : _this$props$variants[name];
		}
		/**
		* Returns the defined default transition on this component.
		*/
		getDefaultTransition() {
			return this.props.transition;
		}
		getTransformPagePoint() {
			return this.props.transformPagePoint;
		}
		/**
		* Add a motion value and bind it to this visual element.
		*/
		addValue(key, value) {
			const existingValue = this.values.get(key);
			if (value !== existingValue) {
				if (existingValue) this.removeValue(key);
				this.bindToMotionValue(key, value);
				this.values.set(key, value);
				/**
				* An animated value with no base value is undefined until the
				* keyframe resolver reads its origin. Rendering it before then
				* writes an invalid placeholder (e.g. points="undefined") that
				* the resolver can read back from the DOM as the origin.
				*/
				const latest = value.get();
				if (latest !== void 0) this.latestValues[key] = latest;
			}
		}
		/**
		* Remove a motion value and unbind any active subscriptions.
		*/
		removeValue(key) {
			var _this$valueSubscripti2;
			this.values.delete(key);
			(_this$valueSubscripti2 = this.valueSubscriptions.get(key)) === null || _this$valueSubscripti2 === void 0 || _this$valueSubscripti2();
			this.valueSubscriptions.delete(key);
			delete this.latestValues[key];
			this.removeValueFromRenderState(key, this.renderState);
		}
		/**
		* Check whether we have a motion value for this key
		*/
		hasValue(key) {
			return this.values.has(key);
		}
		getValue(key, defaultValue) {
			var _this$props$values;
			let value = (_this$props$values = this.props.values) === null || _this$props$values === void 0 ? void 0 : _this$props$values[key];
			if (value) return value;
			value = this.values.get(key);
			if (value === void 0 && defaultValue !== void 0) {
				var _this$getDefaultValue;
				value = motionValue(defaultValue !== null && defaultValue !== void 0 ? defaultValue : (_this$getDefaultValue = this.getDefaultValue) === null || _this$getDefaultValue === void 0 ? void 0 : _this$getDefaultValue.call(this, key), { owner: this });
				this.addValue(key, value);
			}
			return value;
		}
		/**
		* If we're trying to animate to a previously unencountered value,
		* we need to check for it in our state and as a last resort read it
		* directly from the instance (which might have performance implications).
		*/
		readValue(key, target) {
			var _this$getBaseTargetFr;
			let value = this.latestValues[key] !== void 0 || !this.current ? this.latestValues[key] : (_this$getBaseTargetFr = this.getBaseTargetFromProps(this.props, key)) !== null && _this$getBaseTargetFr !== void 0 ? _this$getBaseTargetFr : this.readValueFromInstance(this.current, key, this.options);
			if (value !== void 0 && value !== null) {
				if (typeof value === "string" && (isNumericalString(value) || isZeroValueString(value))) value = parseFloat(value);
				else if (typeof value !== "number" && !complex.test(value) && complex.test(target)) value = getAnimatableNone(key, target);
				this.setBaseTarget(key, isMotionValue(value) ? value.get() : value);
			}
			return isMotionValue(value) ? value.get() : value;
		}
		/**
		* Set the base target to later animate back to. This is currently
		* only hydrated on creation and when we first read a value.
		*/
		setBaseTarget(key, value) {
			this.baseTarget[key] = value;
		}
		on(eventName, callback) {
			return (this.events[eventName] || (this.events[eventName] = new SubscriptionManager())).add(callback);
		}
		notify(eventName, ...args) {
			var _this$events$eventNam;
			(_this$events$eventNam = this.events[eventName]) === null || _this$events$eventNam === void 0 || _this$events$eventNam.notify(...args);
		}
		scheduleRenderMicrotask() {
			microtask.render(this.render);
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/dom/DOMVisualElement.mjs
	var DOMVisualElement = class extends VisualElement {
		constructor() {
			super(...arguments);
			this.KeyframeResolver = DOMKeyframesResolver;
		}
		sortInstanceNodePosition(a, b) {
			/**
			* compareDocumentPosition returns a bitmask, by using the bitwise &
			* we're returning true if 2 in that bitmask is set to true. 2 is set
			* to true if b precedes a.
			*/
			return a.compareDocumentPosition(b) & 2 ? 1 : -1;
		}
		getBaseTargetFromProps(props, key) {
			const style = props.style;
			return style ? style[key] : void 0;
		}
		removeValueFromRenderState(key, { vars, style }) {
			delete vars[key];
			delete style[key];
		}
		handleChildMotionValue() {
			if (this.childSubscription) {
				this.childSubscription();
				delete this.childSubscription;
			}
			const { children } = this.props;
			if (isMotionValue(children)) this.childSubscription = children.on("change", (latest) => {
				if (this.current) this.current.textContent = `${latest}`;
			});
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/html/utils/render.mjs
	function renderHTML(element, { style, vars }, styleProp, projection) {
		const elementStyle = element.style;
		let key;
		for (key in style) elementStyle[key] = style[key];
		projection === null || projection === void 0 || projection.applyProjectionStyles(elementStyle, styleProp);
		for (key in vars) elementStyle.setProperty(key, vars[key]);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/utils/is-forced-motion-value.mjs
	function isForcedMotionValue(key, { layout, layoutId }) {
		return transformProps.has(key) || key.startsWith("origin") || (layout || layoutId !== void 0) && (!!scaleCorrectors[key] || key === "opacity");
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/html/utils/scrape-motion-values.mjs
	function scrapeMotionValuesFromProps(props, prevProps, visualElement) {
		const style = props.style;
		const prevStyle = prevProps === null || prevProps === void 0 ? void 0 : prevProps.style;
		const newValues = {};
		if (!style) return newValues;
		for (const key in style) {
			var _visualElement$getVal;
			if (isMotionValue(style[key]) || prevStyle && isMotionValue(prevStyle[key]) || isForcedMotionValue(key, props) || (visualElement === null || visualElement === void 0 || (_visualElement$getVal = visualElement.getValue(key)) === null || _visualElement$getVal === void 0 ? void 0 : _visualElement$getVal.liveStyle) !== void 0) newValues[key] = style[key];
		}
		return newValues;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/render/html/HTMLVisualElement.mjs
	function getComputedStyle$1(element) {
		return window.getComputedStyle(element);
	}
	var HTMLVisualElement = class extends DOMVisualElement {
		constructor() {
			super(...arguments);
			this.type = "html";
			this.renderInstance = renderHTML;
		}
		mount(instance) {
			/**
			* If a custom component forwards its ref to something other than a
			* HTML/SVG element (a class instance, an imperative handle) there's
			* nothing for Motion to style, measure or attach gestures to. #2777
			*/
			process.env.NODE_ENV !== "production" && invariant(Boolean(instance.style), "motion.create() components must forward their ref to a HTML or SVG element", "custom-component-ref");
			super.mount(instance);
		}
		readValueFromInstance(instance, key) {
			if (transformProps.has(key)) {
				var _this$projection;
				return ((_this$projection = this.projection) === null || _this$projection === void 0 ? void 0 : _this$projection.isProjecting) ? defaultTransformValue(key) : readTransformValue(instance, key);
			} else {
				const computedStyle = getComputedStyle$1(instance);
				const value = (isCSSVariableName(key) ? computedStyle.getPropertyValue(key) : computedStyle[key]) || 0;
				return typeof value === "string" ? value.trim() : value;
			}
		}
		measureInstanceViewportBox(instance, { transformPagePoint }) {
			return measureViewportBox(instance, transformPagePoint);
		}
		build(renderState, latestValues, props) {
			buildHTMLStyles(renderState, latestValues, props.transformTemplate);
		}
		scrapeMotionValuesFromProps(props, prevProps, visualElement) {
			return scrapeMotionValuesFromProps(props, prevProps, visualElement);
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/layout/visual-element.mjs
	/**
	* Get the VisualElement that imperative APIs like animateLayout() and
	* drag() render an element with, creating one if it has none, ready for
	* a projection node to be attached.
	*/
	function resolveVisualElement(element) {
		let visualElement = visualElementStore.get(element);
		if (!visualElement) {
			visualElement = new HTMLVisualElement({
				props: {},
				presenceContext: null,
				visualState: {
					latestValues: {},
					renderState: {
						transform: {},
						transformOrigin: {},
						style: {},
						vars: {}
					}
				}
			}, { allowProjection: true });
			/**
			* Values animate() has been rendering on this element move to
			* the VisualElement, so the layout animation composes with
			* them instead of overwriting them.
			*/
			handOffElementState(element, visualElement);
		}
		/**
		* A first-time element may carry a projection transform in its
		* inline style (e.g. it was cloned from an element mid-animation).
		* That transform isn't tracked in latestValues so the engine can't
		* reset it before measuring - clear it now so the first layout
		* measurement isn't inflated.
		*/
		if (element.style.transform && !hasTransform(visualElement.latestValues)) element.style.transform = "";
		return visualElement;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/gestures/drag/projection.mjs
	/**
	* animateLayout() registers a function here that creates nodes in the
	* layout projection tree. When it's in the bundle, drag() uses those, so
	* the two work together (e.g. a drag follows a layout change mid-gesture).
	* Otherwise drag() makes do with a node that only measures. Bundles that
	* don't tree-shake (dev pre-bundling, CDN builds) always register it, and
	* a drag() started before animateLayout() is lazy loaded keeps its node.
	*/
	var layoutProjection = {};
	/**
	* The document root of measurement-only nodes. Like the projection tree's
	* root, it keeps its scroll until drag controls clear it to re-measure.
	*/
	var root = { updateScroll: () => {
		root.scroll || (root.scroll = { offset: measureDocumentScroll() });
	} };
	/**
	* The part of a projection node that drag controls use: measuring the
	* element's page box, for its layout and constraints. It never projects
	* or joins a layout update.
	*/
	var createMeasureNode = (element) => {
		const visualElement = resolveVisualElement(element);
		const measureListeners = new SubscriptionManager();
		const node = {
			instance: element,
			root,
			path: [root],
			setOptions: noop,
			/**
			* Truthy like the full node's method, which HTMLVisualElement reads
			* (rather than calls) to default transform values.
			*/
			isProjecting: noop,
			applyProjectionStyles: noop,
			removeElementScroll: (box) => box,
			updateLayout: () => {
				const layoutBox = measurePageBox(element, root, visualElement.getTransformPagePoint());
				roundBox(layoutBox);
				node.layout = { layoutBox };
				measureListeners.notify();
			},
			addEventListener: (name, handler) => name === "measure" ? measureListeners.add(handler) : noop,
			/**
			* Detach from the VisualElement too, so it doesn't later remount
			* (or a `motion` component's layout feature adopt) a node that
			* can't do either.
			*/
			unmount: () => {
				node.instance = void 0;
				if (visualElement.projection === node) visualElement.projection = void 0;
			}
		};
		visualElement.projection = node;
		visualElement.current || visualElement.mount(element);
		return [node, node.unmount];
	};
	/**
	* Get a projection node for drag() to measure an element with, and a
	* function that releases it. Reuses a node a `motion` component or
	* animateLayout() owns.
	*/
	var acquireDragNode = (element) => {
		var _visualElementStore$g;
		const owned = (_visualElementStore$g = visualElementStore.get(element)) === null || _visualElementStore$g === void 0 ? void 0 : _visualElementStore$g.projection;
		/**
		* A VisualElement can outlive its node (e.g. an unmounted `motion`
		* component's), so only reuse a node that's still mounted.
		*/
		return (owned === null || owned === void 0 ? void 0 : owned.instance) ? [owned, noop] : (layoutProjection.create || createMeasureNode)(element);
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/gestures/utils/is-primary-pointer.mjs
	var isPrimaryPointer = (event) => {
		if (event.pointerType === "mouse") return typeof event.button !== "number" || event.button <= 0;
		else
 /**
		* isPrimary is true for all mice buttons, whereas every touch point
		* is regarded as its own input. So subsequent concurrent touch points
		* will be false.
		*
		* Specifically match against false here as incomplete versions of
		* PointerEvents in very old browser might have it set as undefined.
		*/
		return event.isPrimary !== false;
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/events/event-info.mjs
	function extractEventInfo(event) {
		return { point: {
			x: event.pageX,
			y: event.pageY
		} };
	}
	var addPointerInfo = (handler) => (event) => isPrimaryPointer(event) && handler(event, extractEventInfo(event));
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/events/add-pointer-event.mjs
	function addPointerEvent(target, eventName, handler, options) {
		return addDomEvent(target, eventName, addPointerInfo(handler), options);
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/resize/handle-element.mjs
	var resizeHandlers = /* @__PURE__ */ new WeakMap();
	var observer;
	var getSize = (borderBoxAxis, svgAxis, htmlAxis) => (target, borderBoxSize) => {
		if (borderBoxSize && borderBoxSize[0]) return borderBoxSize[0][borderBoxAxis + "Size"];
		else if (isSVGElement(target) && "getBBox" in target) return target.getBBox()[svgAxis];
		else return target[htmlAxis];
	};
	var getWidth = /*@__PURE__*/ getSize("inline", "width", "offsetWidth");
	var getHeight = /*@__PURE__*/ getSize("block", "height", "offsetHeight");
	function notifyTarget({ target, borderBoxSize }) {
		var _resizeHandlers$get;
		(_resizeHandlers$get = resizeHandlers.get(target)) === null || _resizeHandlers$get === void 0 || _resizeHandlers$get.forEach((handler) => {
			handler(target, {
				get width() {
					return getWidth(target, borderBoxSize);
				},
				get height() {
					return getHeight(target, borderBoxSize);
				}
			});
		});
	}
	function notifyAll(entries) {
		entries.forEach(notifyTarget);
	}
	function createResizeObserver() {
		if (typeof ResizeObserver === "undefined") return;
		observer = new ResizeObserver(notifyAll);
	}
	function resizeElement(target, handler) {
		if (!observer) createResizeObserver();
		const elements = resolveElements(target);
		elements.forEach((element) => {
			let elementHandlers = resizeHandlers.get(element);
			if (!elementHandlers) {
				elementHandlers = /* @__PURE__ */ new Set();
				resizeHandlers.set(element, elementHandlers);
			}
			elementHandlers.add(handler);
			observer === null || observer === void 0 || observer.observe(element);
		});
		return () => {
			elements.forEach((element) => {
				const elementHandlers = resizeHandlers.get(element);
				elementHandlers === null || elementHandlers === void 0 || elementHandlers.delete(handler);
				if (!(elementHandlers === null || elementHandlers === void 0 ? void 0 : elementHandlers.size)) observer === null || observer === void 0 || observer.unobserve(element);
			});
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/resize/handle-window.mjs
	var windowCallbacks = /* @__PURE__ */ new Set();
	var windowResizeHandler;
	function createWindowResizeHandler() {
		windowResizeHandler = () => {
			const info = {
				get width() {
					return window.innerWidth;
				},
				get height() {
					return window.innerHeight;
				}
			};
			windowCallbacks.forEach((callback) => callback(info));
		};
		window.addEventListener("resize", windowResizeHandler);
	}
	function resizeWindow(callback) {
		windowCallbacks.add(callback);
		if (!windowResizeHandler) createWindowResizeHandler();
		return () => {
			windowCallbacks.delete(callback);
			if (!windowCallbacks.size && typeof windowResizeHandler === "function") {
				window.removeEventListener("resize", windowResizeHandler);
				windowResizeHandler = void 0;
			}
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/resize/index.mjs
	function resize(a, b) {
		return addToScope(typeof a === "function" ? resizeWindow(a) : resizeElement(a, b));
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/distance.mjs
	var distance = (a, b) => Math.abs(a - b);
	function distance2D(a, b) {
		const xDelta = distance(a.x, b.x);
		const yDelta = distance(a.y, b.y);
		return Math.sqrt(Math.pow(xDelta, 2) + Math.pow(yDelta, 2));
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/gestures/pan/PanSession.mjs
	var overflowStyles = /*#__PURE__*/ new Set(["auto", "scroll"]);
	var PanSession = class {
		constructor(event, handlers, { transformPagePoint, contextWindow = window, dragSnapToOrigin = false, distanceThreshold = 3, element, immediate } = {}) {
			this.startEvent = null;
			this.lastMoveEvent = null;
			this.lastMoveEventInfo = null;
			/**
			* Raw (untransformed) event info, re-transformed each frame
			* so transformPagePoint sees the current parent matrix.
			*/
			this.lastRawMoveEventInfo = null;
			this.handlers = {};
			this.contextWindow = window;
			/**
			* Scroll positions of scrollable ancestors and window.
			*/
			this.scrollPositions = /* @__PURE__ */ new Map();
			this.onElementScroll = (event) => {
				this.handleScroll(event.target);
			};
			this.onWindowScroll = () => {
				this.handleScroll(window);
			};
			this.updatePoint = () => {
				if (!(this.lastMoveEvent && this.lastMoveEventInfo)) return;
				this.hasPendingMove = false;
				if (this.lastRawMoveEventInfo) this.lastMoveEventInfo = transformPoint(this.lastRawMoveEventInfo, this.transformPagePoint);
				const info = getPanInfo(this.lastMoveEventInfo, this.history);
				const isPanStarted = this.startEvent !== null;
				const isDistancePastThreshold = distance2D(info.offset, {
					x: 0,
					y: 0
				}) >= this.distanceThreshold;
				if (!isPanStarted && !isDistancePastThreshold) return;
				const { point } = info;
				this.history.push(_objectSpread2(_objectSpread2({}, point), {}, { timestamp: time.now() }));
				const { onStart, onMove } = this.handlers;
				if (!isPanStarted) {
					onStart === null || onStart === void 0 || onStart(this.lastMoveEvent, info);
					this.startEvent = this.lastMoveEvent;
				}
				onMove === null || onMove === void 0 || onMove(this.lastMoveEvent, info);
			};
			this.handlePointerMove = (event, info) => {
				/**
				* This event's pageX/pageY already include any window scroll that
				* hasn't fired its scroll event yet. Settle it now, so that scroll
				* event doesn't add it to the new point a second time.
				*/
				this.handleScroll(window);
				this.lastMoveEvent = event;
				this.lastRawMoveEventInfo = info;
				this.lastMoveEventInfo = transformPoint(info, this.transformPagePoint);
				this.hasPendingMove = true;
				frame.update(this.updatePoint, true);
			};
			this.handlePointerUp = (event, info) => {
				this.hasPendingMove && this.updatePoint();
				this.end();
				const { onEnd, onSessionEnd, resumeAnimation } = this.handlers;
				if (this.dragSnapToOrigin || !this.startEvent) resumeAnimation === null || resumeAnimation === void 0 || resumeAnimation();
				if (!(this.lastMoveEvent && this.lastMoveEventInfo)) return;
				const panInfo = getPanInfo(event.type === "pointercancel" ? this.lastMoveEventInfo : transformPoint(info, this.transformPagePoint), this.history);
				this.startEvent && (onEnd === null || onEnd === void 0 || onEnd(event, panInfo));
				onSessionEnd === null || onSessionEnd === void 0 || onSessionEnd(event, panInfo);
			};
			if (!isPrimaryPointer(event)) return;
			this.dragSnapToOrigin = dragSnapToOrigin;
			this.handlers = handlers;
			this.transformPagePoint = transformPagePoint;
			this.distanceThreshold = immediate ? 0 : distanceThreshold;
			this.contextWindow = contextWindow || window;
			const info = extractEventInfo(event);
			const initialInfo = transformPoint(info, this.transformPagePoint);
			const { point } = initialInfo;
			/**
			* Stamp the origin with time.now(), not frameData.timestamp: when
			* the frameloop is idle, frameData.timestamp is from the last frame
			* that ran, which can be seconds old, and a fast flick from a
			* standstill would then report near-zero velocity. See #1747.
			*/
			this.history = [_objectSpread2(_objectSpread2({}, point), {}, { timestamp: time.now() })];
			const { onSessionStart } = handlers;
			onSessionStart && onSessionStart(event, getPanInfo(initialInfo, this.history));
			const eventOptions = {
				passive: true,
				capture: true
			};
			this.removeListeners = pipe(addPointerEvent(this.contextWindow, "pointermove", this.handlePointerMove, eventOptions), addPointerEvent(this.contextWindow, "pointerup", this.handlePointerUp, eventOptions), addPointerEvent(this.contextWindow, "pointercancel", this.handlePointerUp, eventOptions));
			if (element) this.startScrollTracking(element);
			if (immediate) {
				this.handlePointerMove(event, info);
				this.updatePoint();
			}
		}
		/**
		* Start tracking scroll on ancestors and window.
		*/
		startScrollTracking(element) {
			let current = element.parentElement;
			while (current) {
				const style = getComputedStyle(current);
				if (overflowStyles.has(style.overflowX) || overflowStyles.has(style.overflowY)) this.scrollPositions.set(current, getScroll(current));
				current = current.parentElement;
			}
			this.scrollPositions.set(window, getScroll(window));
			this.removeScrollListeners = pipe(addDomEvent(window, "scroll", this.onElementScroll, { capture: true }), addDomEvent(window, "scroll", this.onWindowScroll, {}));
		}
		/**
		* Handle scroll compensation during drag.
		*
		* For element scroll: adjusts history origin since pageX/pageY doesn't change.
		* For window scroll: adjusts lastMoveEventInfo since pageX/pageY would change.
		*/
		handleScroll(target) {
			const initial = this.scrollPositions.get(target);
			if (!initial) return;
			const isWindow = target === window;
			const current = getScroll(target);
			const delta = {
				x: current.x - initial.x,
				y: current.y - initial.y
			};
			if (delta.x === 0 && delta.y === 0) return;
			if (isWindow) {
				if (this.lastMoveEventInfo) {
					this.lastMoveEventInfo.point.x += delta.x;
					this.lastMoveEventInfo.point.y += delta.y;
				}
			} else if (this.history.length > 0) {
				this.history[0].x -= delta.x;
				this.history[0].y -= delta.y;
			}
			this.scrollPositions.set(target, current);
			frame.update(this.updatePoint, true);
		}
		updateHandlers(handlers) {
			this.handlers = handlers;
		}
		end() {
			var _this$removeListeners, _this$removeScrollLis;
			(_this$removeListeners = this.removeListeners) === null || _this$removeListeners === void 0 || _this$removeListeners.call(this);
			(_this$removeScrollLis = this.removeScrollListeners) === null || _this$removeScrollLis === void 0 || _this$removeScrollLis.call(this);
			this.scrollPositions.clear();
			cancelFrame(this.updatePoint);
		}
	};
	var getScroll = (target) => target === window ? {
		x: window.scrollX,
		y: window.scrollY
	} : {
		x: target.scrollLeft,
		y: target.scrollTop
	};
	function transformPoint(info, transformPagePoint) {
		return transformPagePoint ? { point: transformPagePoint(info.point) } : info;
	}
	function subtractPoint(a, b) {
		return {
			x: a.x - b.x,
			y: a.y - b.y
		};
	}
	function getPanInfo({ point }, history) {
		return {
			point,
			delta: subtractPoint(point, lastDevicePoint(history)),
			offset: subtractPoint(point, startDevicePoint(history)),
			velocity: getVelocity(history, .1)
		};
	}
	function startDevicePoint(history) {
		return history[0];
	}
	function lastDevicePoint(history) {
		return history[history.length - 1];
	}
	function getVelocity(history, timeDelta) {
		if (history.length < 2) return {
			x: 0,
			y: 0
		};
		let i = history.length - 1;
		let timestampedPoint = null;
		const lastPoint = lastDevicePoint(history);
		while (i >= 0) {
			timestampedPoint = history[i];
			if (lastPoint.timestamp - timestampedPoint.timestamp > /* @__PURE__ */ secondsToMilliseconds(timeDelta)) break;
			i--;
		}
		if (!timestampedPoint) return {
			x: 0,
			y: 0
		};
		/**
		* If the selected point is the pointer-down origin (history[0]),
		* there are better movement points available, and the time gap
		* is suspiciously large (>2x timeDelta), use the next point instead.
		* This prevents stale pointer-down points from diluting velocity
		* in hold-then-flick gestures.
		*/
		if (timestampedPoint === history[0] && history.length > 2 && lastPoint.timestamp - timestampedPoint.timestamp > /* @__PURE__ */ secondsToMilliseconds(timeDelta) * 2) timestampedPoint = history[1];
		const seconds = /* @__PURE__ */ millisecondsToSeconds(lastPoint.timestamp - timestampedPoint.timestamp);
		if (seconds === 0) return {
			x: 0,
			y: 0
		};
		const currentVelocity = {
			x: (lastPoint.x - timestampedPoint.x) / seconds,
			y: (lastPoint.y - timestampedPoint.y) / seconds
		};
		if (currentVelocity.x === Infinity) currentVelocity.x = 0;
		if (currentVelocity.y === Infinity) currentVelocity.y = 0;
		return currentVelocity;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/gestures/press/utils/is-keyboard-accessible.mjs
	var keyboardAccessibleElements = /* @__PURE__ */ new Set([
		"BUTTON",
		"INPUT",
		"SELECT",
		"TEXTAREA",
		"A"
	]);
	/**
	* Checks if an element is natively keyboard accessible (focusable).
	* Used by the press gesture to determine if we need to add tabIndex.
	*/
	function isElementKeyboardAccessible(element) {
		return keyboardAccessibleElements.has(element.tagName) || element.isContentEditable === true;
	}
	var textInputElements = /* @__PURE__ */ new Set([
		"INPUT",
		"SELECT",
		"TEXTAREA"
	]);
	/**
	* Checks if an element has text selection or direct interaction behavior
	* that should block drag gestures from starting.
	*
	* This specifically targets form controls where the user might want to select
	* text or interact with the control (e.g., sliders, dropdowns).
	*
	* Buttons and links are NOT included because they don't have click-and-move
	* actions of their own - they only respond to click events, so dragging
	* should still work when initiated from these elements.
	*/
	function isElementTextInput(element) {
		return textInputElements.has(element.tagName) || element.isContentEditable === true;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/gestures/drag/state/is-active.mjs
	var isDragging = {
		x: false,
		y: false
	};
	function isDragActive() {
		return isDragging.x || isDragging.y;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/gestures/drag/state/set-active.mjs
	function setDragLock(axis) {
		if (axis === "x" || axis === "y") if (isDragging[axis]) return null;
		else {
			isDragging[axis] = true;
			return () => {
				isDragging[axis] = false;
			};
		}
		else if (isDragging.x || isDragging.y) return null;
		else {
			isDragging.x = isDragging.y = true;
			return () => {
				isDragging.x = isDragging.y = false;
			};
		}
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/gestures/drag/utils/constraints.mjs
	/**
	* Apply constraints to a point. These constraints are both physical along an
	* axis, and an elastic factor that determines how much to constrain the point
	* by if it does lie outside the defined parameters.
	*/
	function applyConstraints(point, { min, max }, elastic) {
		if (min !== void 0 && point < min) point = elastic ? mixNumber$1(min, point, elastic.min) : Math.max(point, min);
		else if (max !== void 0 && point > max) point = elastic ? mixNumber$1(max, point, elastic.max) : Math.min(point, max);
		return point;
	}
	/**
	* Calculate constraints in terms of the viewport when defined relatively to the
	* measured axis. This is measured from the nearest edge, so a max constraint of 200
	* on an axis with a max value of 300 would return a constraint of 500 - axis length
	*/
	function calcRelativeAxisConstraints(axis, min, max) {
		return {
			min: min !== void 0 ? axis.min + min : void 0,
			max: max !== void 0 ? axis.max + max - (axis.max - axis.min) : void 0
		};
	}
	/**
	* Calculate constraints in terms of the viewport when
	* defined relatively to the measured bounding box.
	*/
	function calcRelativeConstraints(layoutBox, { top, left, bottom, right }) {
		return {
			x: calcRelativeAxisConstraints(layoutBox.x, left, right),
			y: calcRelativeAxisConstraints(layoutBox.y, top, bottom)
		};
	}
	/**
	* Calculate viewport constraints when defined as another viewport-relative axis
	*/
	function calcViewportAxisConstraints(layoutAxis, constraintsAxis) {
		let min = constraintsAxis.min - layoutAxis.min;
		let max = constraintsAxis.max - layoutAxis.max;
		if (constraintsAxis.max - constraintsAxis.min < layoutAxis.max - layoutAxis.min) [min, max] = [max, min];
		return {
			min,
			max
		};
	}
	/**
	* Calculate viewport constraints when defined as another viewport-relative box
	*/
	function calcViewportConstraints(layoutBox, constraintsBox) {
		return {
			x: calcViewportAxisConstraints(layoutBox.x, constraintsBox.x),
			y: calcViewportAxisConstraints(layoutBox.y, constraintsBox.y)
		};
	}
	/**
	* Calculate a transform origin relative to the source axis, between 0-1, that results
	* in an aesthetically pleasing scale/transform needed to project from source to target.
	*/
	function calcOrigin(source, target) {
		let origin = .5;
		const sourceLength = calcLength(source);
		const targetLength = calcLength(target);
		if (targetLength > sourceLength) origin = /* @__PURE__ */ progress(target.min, target.max - sourceLength, source.min);
		else if (sourceLength > targetLength) origin = /* @__PURE__ */ progress(source.min, source.max - targetLength, target.min);
		return clamp(0, 1, origin);
	}
	/**
	* Rebase the calculated viewport constraints relative to the layout.min point.
	*/
	function rebaseAxisConstraints(layout, constraints) {
		const relativeConstraints = {};
		if (constraints.min !== void 0) relativeConstraints.min = constraints.min - layout.min;
		if (constraints.max !== void 0) relativeConstraints.max = constraints.max - layout.min;
		return relativeConstraints;
	}
	var defaultElastic = .35;
	/**
	* Accepts a dragElastic prop and returns resolved elastic values for each axis.
	*/
	function resolveDragElastic(dragElastic = defaultElastic) {
		if (dragElastic === false) dragElastic = 0;
		else if (dragElastic === true) dragElastic = defaultElastic;
		return {
			x: resolveAxisElastic(dragElastic, "left", "right"),
			y: resolveAxisElastic(dragElastic, "top", "bottom")
		};
	}
	function resolveAxisElastic(dragElastic, minLabel, maxLabel) {
		return {
			min: resolvePointElastic(dragElastic, minLabel),
			max: resolvePointElastic(dragElastic, maxLabel)
		};
	}
	function resolvePointElastic(dragElastic, label) {
		return typeof dragElastic === "number" ? dragElastic : dragElastic[label] || 0;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/gestures/drag/VisualElementDragControls.mjs
	/**
	* Re-read the scroll of the projection's ancestors, and return that of the
	* `layoutScroll` ones as a key that changes when any of them scroll.
	*
	* Clear the cached scroll first so `updateScroll` bypasses its
	* per-animationId cache and re-reads the live value.
	*/
	function measureScroll(projection) {
		let key = "";
		for (const node of projection.path) {
			node.scroll = void 0;
			node.updateScroll();
			const { scroll } = node;
			if (node !== projection.root && scroll) key += scroll.offset.x + "," + scroll.offset.y + ",";
		}
		return key;
	}
	var elementDragControls = /* @__PURE__ */ new WeakMap();
	var VisualElementDragControls = class {
		constructor(visualElement, readProps = () => visualElement.getProps()) {
			this.openDragLock = null;
			this.isDragging = false;
			this.currentDirection = null;
			this.originPoint = {
				x: 0,
				y: 0
			};
			/**
			* The permitted boundaries of travel, in pixels.
			*/
			this.constraints = false;
			this.hasMutatedConstraints = false;
			/**
			* The per-axis resolved elastic values.
			*/
			this.elastic = createBox();
			/**
			* The latest pointer event. Used as fallback when the `cancel` and `stop` functions are called without arguments.
			*/
			this.latestPointerEvent = null;
			/**
			* The latest pan info. Used as fallback when the `cancel` and `stop` functions are called without arguments.
			*/
			this.latestPanInfo = null;
			this.visualElement = visualElement;
			this.readProps = readProps;
		}
		start(originEvent, options = {}) {
			var _this$visualElement$p, _this$visualElement$c;
			/**
			* Don't start dragging if this component is exiting
			*/
			if (((_this$visualElement$p = this.visualElement.presenceContext) === null || _this$visualElement$p === void 0 ? void 0 : _this$visualElement$p.isPresent) === false) return;
			const onSessionStart = (event) => {
				if (options.snapToCursor) this.snapToCursor(event);
				this.stopAnimation();
			};
			const onStart = (event, info) => {
				var _this$visualElement$a;
				const { drag, dragConstraints, dragPropagation, onDragStart } = this.getProps();
				if (drag && !dragPropagation) {
					var _this$openDragLock;
					(_this$openDragLock = this.openDragLock) === null || _this$openDragLock === void 0 || _this$openDragLock.call(this);
					this.openDragLock = setDragLock(drag);
					if (!this.openDragLock) return;
				}
				this.latestPointerEvent = event;
				this.latestPanInfo = info;
				this.isDragging = true;
				this.currentDirection = null;
				this.resolveConstraints();
				const { projection } = this.visualElement;
				if (projection) {
					projection.isAnimationBlocked = true;
					projection.target = void 0;
				}
				/**
				* Record gesture origin and pointer offset
				*/
				eachAxis((axis) => {
					let current = this.getAxisMotionValue(axis).get() || 0;
					/**
					* If the MotionValue is a CSS variable, like "var(--y)",
					* resolve it so it can be converted to px below.
					*/
					if (isCSSVariableToken(current)) current = getVariableValue(current, this.visualElement.current) || 0;
					/**
					* If the MotionValue is a px or percentage value convert to px
					*/
					if (px.test(current)) current = parseFloat(current);
					else if (percent.test(current)) {
						var _projection$layout;
						const measuredAxis = projection === null || projection === void 0 || (_projection$layout = projection.layout) === null || _projection$layout === void 0 ? void 0 : _projection$layout.layoutBox[axis];
						if (measuredAxis) current = calcLength(measuredAxis) * (parseFloat(current) / 100);
					}
					this.originPoint[axis] = current;
				});
				this.point = typeof dragConstraints === "function" && dragConstraints(this);
				if (onDragStart) frame.update(() => onDragStart(event, info), false, true);
				addValueToWillChange(this.visualElement, "transform");
				(_this$visualElement$a = this.visualElement.animationState) === null || _this$visualElement$a === void 0 || _this$visualElement$a.setActive("whileDrag", true);
			};
			const onMove = (event, info) => {
				this.latestPointerEvent = event;
				this.latestPanInfo = info;
				const { dragPropagation, dragDirectionLock, onDirectionLock, onDrag } = this.getProps();
				if (!dragPropagation && !this.openDragLock) return;
				const { offset } = info;
				if (dragDirectionLock && this.currentDirection === null) {
					this.currentDirection = getCurrentDirection(offset);
					/**
					* Wait for more movement until a direction is set. Once
					* it is, apply this move too: it can be the last before
					* release when the browser coalesces a fast gesture.
					*/
					if (this.currentDirection === null) return;
					onDirectionLock && onDirectionLock(this.currentDirection);
				}
				this.updateAxis("x", offset);
				this.updateAxis("y", offset);
				this.point && this.point.move();
				/**
				* Ideally we would leave the renderer to fire naturally at the end of
				* this frame but if the element is about to change layout as the result
				* of a re-render we want to ensure the browser can read the latest
				* bounding box to ensure the pointer and element don't fall out of sync.
				*/
				this.visualElement.render();
				/**
				* This must fire after the render call as it might trigger a state
				* change which itself might trigger a layout update.
				*/
				if (onDrag) frame.update(() => onDrag(event, info), false, true);
			};
			const onSessionEnd = (event, info) => {
				this.latestPointerEvent = event;
				this.latestPanInfo = info;
				this.stop(event, info);
				this.latestPointerEvent = null;
				this.latestPanInfo = null;
			};
			const resumeAnimation = () => {
				const { dragSnapToOrigin: snap } = this.getProps();
				if (snap || this.constraints || this.point) this.startAnimation({
					x: 0,
					y: 0
				});
			};
			const { dragSnapToOrigin } = this.getProps();
			this.panSession = new PanSession(originEvent, {
				onSessionStart,
				onStart,
				onMove,
				onSessionEnd,
				resumeAnimation
			}, _objectSpread2(_objectSpread2({}, options), {}, {
				transformPagePoint: this.visualElement.getTransformPagePoint(),
				dragSnapToOrigin,
				contextWindow: (_this$visualElement$c = this.visualElement.current) === null || _this$visualElement$c === void 0 ? void 0 : _this$visualElement$c.ownerDocument.defaultView,
				element: this.visualElement.current
			}));
		}
		/**
		* @param dragAxes - The axes to animate on release, if not the `drag`
		* prop's, e.g. when drag was disabled mid-gesture.
		*/
		stop(event, panInfo, dragAxes) {
			const finalEvent = event || this.latestPointerEvent;
			const finalPanInfo = panInfo || this.latestPanInfo;
			const isDragging = this.isDragging;
			this.cancel();
			if (!isDragging || !finalPanInfo || !finalEvent) return;
			const { velocity } = finalPanInfo;
			this.startAnimation(velocity, dragAxes);
			const { onDragEnd } = this.getProps();
			if (onDragEnd) frame.postRender(() => onDragEnd(finalEvent, finalPanInfo));
		}
		cancel() {
			this.isDragging = false;
			const { projection, animationState } = this.visualElement;
			if (projection) projection.isAnimationBlocked = false;
			this.endPanSession();
			if (!this.getProps().dragPropagation && this.openDragLock) {
				this.openDragLock();
				this.openDragLock = null;
			}
			animationState === null || animationState === void 0 || animationState.setActive("whileDrag", false);
		}
		/**
		* Clean up the pan session without modifying other drag state.
		* This is used during unmount to ensure event listeners are removed
		* without affecting projection animations or drag locks.
		*/
		endPanSession() {
			var _this$panSession;
			(_this$panSession = this.panSession) === null || _this$panSession === void 0 || _this$panSession.end();
			this.panSession = void 0;
		}
		updateAxis(axis, offset) {
			/**
			* Read drag per axis: a callback fired while updating the x axis
			* can synchronously re-render with new props.
			*/
			const { drag } = this.readProps();
			if (!offset || !shouldDrag(axis, drag, this.currentDirection)) return;
			const axisValue = this.getAxisMotionValue(axis);
			let next = this.originPoint[axis] + offset[axis];
			const constraints = this.constraints && this.constraints[axis];
			if (constraints) next = applyConstraints(next, constraints, this.elastic[axis]);
			this.point ? this.point[axis] = next : axisValue.set(next);
		}
		resolveConstraints() {
			const { dragConstraints, dragElastic } = this.getProps();
			const { projection } = this.visualElement;
			const layout = projection && (projection.layout || projection.measure(false));
			const prevConstraints = this.constraints;
			if (isElementConstraints(dragConstraints)) {
				/**
				* Ref constraints are measured with the layout. Scrolling a
				* `layoutScroll` ancestor since can move the element relative
				* to them without a layout measurement, so measure them again
				* (#2024). Otherwise keep them: they and the layout can both
				* have moved on the page since, e.g. when content above grows.
				*/
				if (!this.constraints || this.scroll !== measureScroll(projection)) this.constraints = this.resolveRefConstraints();
			} else if (dragConstraints && layout && typeof dragConstraints === "object") this.constraints = calcRelativeConstraints(layout.layoutBox, dragConstraints);
			else this.constraints = false;
			this.elastic = resolveDragElastic(dragElastic);
			/**
			* If we're outputting to external MotionValues, we want to rebase the measured constraints
			* from viewport-relative to component-relative. This only applies to relative (non-ref)
			* constraints, as ref-based constraints from calcViewportConstraints are already in the
			* correct coordinate space for the motion value transform offset.
			*/
			if (prevConstraints !== this.constraints && !isElementConstraints(dragConstraints) && layout && this.constraints && !this.hasMutatedConstraints) eachAxis((axis) => {
				if (this.constraints !== false && this.getAxisMotionValue(axis)) this.constraints[axis] = rebaseAxisConstraints(layout.layoutBox[axis], this.constraints[axis]);
			});
		}
		resolveRefConstraints() {
			const { dragConstraints: constraints, onMeasureDragConstraints } = this.getProps();
			if (!isElementConstraints(constraints)) return false;
			const constraintsElement = resolveConstraintsElement(constraints);
			process.env.NODE_ENV !== "production" && invariant(!!constraintsElement, "If `dragConstraints` is set as a React ref, that ref must be passed to another component's `ref` prop.", "drag-constraints-ref");
			const { projection } = this.visualElement;
			if (!projection || !projection.layout) return false;
			/**
			* Refresh the scroll offsets of the root and `layoutScroll`
			* ancestors so the constraint's viewport box translates to the
			* layout's coordinates. The scroll captured when the layout was
			* measured can be stale if they've scrolled since — e.g. via the
			* browser restoring scroll on refresh, or an ancestor layout effect
			* running after this element's mount (#2829).
			*/
			this.scroll = measureScroll(projection);
			const constraintsBox = measurePageBox(constraintsElement, projection.root, this.visualElement.getTransformPagePoint());
			/**
			* layoutBox removes the scroll of `layoutScroll` ancestors, so
			* remove it from the constraints box too.
			*/
			let measuredConstraints = calcViewportConstraints(projection.layout.layoutBox, projection.removeElementScroll(constraintsBox));
			/**
			* If there's an onMeasureDragConstraints listener we call it and
			* if different constraints are returned, set constraints to that
			*/
			if (onMeasureDragConstraints) {
				const userConstraints = onMeasureDragConstraints(convertBoxToBoundingBox(measuredConstraints));
				this.hasMutatedConstraints = !!userConstraints;
				if (userConstraints) measuredConstraints = convertBoundingBoxToBox(userConstraints);
			}
			return measuredConstraints;
		}
		startAnimation(velocity, dragAxes) {
			const { drag, dragMomentum, dragElastic, dragTransition, dragSnapToOrigin, onDragTransitionEnd } = this.getProps();
			/**
			* Overdamp the boundary spring if `dragElastic` is disabled. There's still a frame
			* of spring animations so we should look into adding a disable spring option to `inertia`.
			* We could do something here where we affect the `bounceStiffness` and `bounceDamping`
			* using the value of `dragElastic`.
			*/
			const options = _objectSpread2({
				bounceStiffness: dragElastic ? 200 : 1e6,
				bounceDamping: dragElastic ? 40 : 1e7,
				timeConstant: 750,
				restDelta: 1,
				restSpeed: 10
			}, dragTransition);
			const axisVelocity = (axis) => dragMomentum && !(this.point && dragSnapToOrigin) && shouldDrag(axis, dragAxes || drag, this.currentDirection) ? velocity[axis] : 0;
			if (this.point && !dragSnapToOrigin) return this.point.release({
				x: axisVelocity("x"),
				y: axisVelocity("y")
			}, options).then(onDragTransitionEnd);
			const constraints = this.constraints || {};
			const momentumAnimations = eachAxis((axis) => {
				if (!shouldDrag(axis, dragAxes || drag, this.currentDirection)) return;
				let transition = constraints[axis] || {};
				if (dragSnapToOrigin === true || dragSnapToOrigin === axis) transition = {
					min: 0,
					max: 0
				};
				const inertia = _objectSpread2(_objectSpread2({
					type: "inertia",
					velocity: axisVelocity(axis)
				}, options), transition);
				return this.startAxisValueAnimation(axis, inertia);
			});
			return Promise.all(momentumAnimations).then(onDragTransitionEnd);
		}
		startAxisValueAnimation(axis, transition) {
			const axisValue = this.getAxisMotionValue(axis);
			addValueToWillChange(this.visualElement, axis);
			return axisValue.start(animateMotionValue(axis, axisValue, 0, transition, this.visualElement, false));
		}
		stopAnimation() {
			eachAxis((axis) => this.getAxisMotionValue(axis).stop());
		}
		/**
		* Drag works differently depending on which props are provided.
		*
		* - If _dragX and _dragY are provided, we output the gesture delta directly to those motion values.
		* - Otherwise, we apply the delta to the x/y motion values.
		*/
		getAxisMotionValue(axis) {
			var _this$visualElement$l;
			const dragKey = `_drag${axis.toUpperCase()}`;
			const externalMotionValue = this.readProps()[dragKey];
			return externalMotionValue ? externalMotionValue : this.visualElement.getValue(axis, (_this$visualElement$l = this.visualElement.latestValues[axis]) !== null && _this$visualElement$l !== void 0 ? _this$visualElement$l : 0);
		}
		/**
		* Measure the live box - projection.layout may or may not include the
		* drag transform, depending on when it was measured.
		*/
		snapToCursor({ clientX, clientY }) {
			var _this$visualElement$g;
			const { drag } = this.getProps();
			const point = {
				x: clientX,
				y: clientY
			};
			const cursor = ((_this$visualElement$g = this.visualElement.getTransformPagePoint()) === null || _this$visualElement$g === void 0 ? void 0 : _this$visualElement$g(point)) || point;
			const box = this.visualElement.measureViewportBox();
			eachAxis((axis) => {
				if (!shouldDrag(axis, drag, this.currentDirection)) return;
				const axisValue = this.getAxisMotionValue(axis);
				const { min, max } = box[axis];
				axisValue.set((axisValue.get() || 0) + cursor[axis] - mixNumber$1(min, max, .5));
			});
		}
		/**
		* When the viewport resizes we want to check if the measured constraints
		* have changed and, if so, reposition the element within those new constraints
		* relative to where it was before the resize.
		*/
		scalePositionWithinConstraints() {
			var _projection$root;
			if (!this.visualElement.current) return;
			const { drag, dragConstraints } = this.getProps();
			const { projection } = this.visualElement;
			if (!isElementConstraints(dragConstraints) || !projection || !this.constraints) return;
			/**
			* Stop current animations as there can be visual glitching if we try to do
			* this mid-animation
			*/
			this.stopAnimation();
			/**
			* Record the relative position of the dragged element relative to the
			* constraints box and save as a progress value.
			*/
			const constraints = this.constraints;
			const boxProgress = {
				x: 0,
				y: 0
			};
			eachAxis((axis) => {
				const latest = this.getAxisMotionValue(axis).get();
				boxProgress[axis] = calcOrigin({
					min: latest,
					max: latest
				}, constraints[axis]);
			});
			/**
			* Update the layout of this element and resolve the latest drag constraints
			*/
			const { transformTemplate } = this.visualElement.getProps();
			this.visualElement.current.style.transform = transformTemplate ? transformTemplate({}, "") : "none";
			(_projection$root = projection.root) === null || _projection$root === void 0 || _projection$root.updateScroll();
			projection.updateLayout();
			/**
			* Reset constraints so resolveConstraints() will recalculate them
			* with the freshly measured layout rather than returning the cached value.
			*/
			this.constraints = false;
			this.resolveConstraints();
			/**
			* For each axis, calculate the current progress of the layout axis
			* within the new constraints.
			*/
			eachAxis((axis) => {
				const axisValue = this.getAxisMotionValue(axis);
				/**
				* An element resting at its origin has no offset to preserve,
				* and re-projecting 0 into the new constraints would move it.
				*/
				if (!shouldDrag(axis, drag, null) || !axisValue.get()) return;
				/**
				* Calculate a new transform based on the previous box progress
				*/
				const { min, max } = this.constraints[axis];
				axisValue.set(mixNumber$1(min, max, boxProgress[axis]));
			});
			/**
			* Flush the updated transform to the DOM synchronously to prevent
			* a visual flash at the element's CSS layout position (0,0) when
			* the transform was stripped for measurement.
			*/
			this.visualElement.render();
		}
		addListeners() {
			if (!this.visualElement.current) return;
			elementDragControls.set(this.visualElement, this);
			const element = this.visualElement.current;
			/**
			* Attach a pointerdown event listener on this DOM element to initiate drag tracking.
			*/
			const stopPointerListener = addPointerEvent(element, "pointerdown", (event) => {
				const { drag, dragListener = true } = this.getProps();
				const target = event.target;
				/**
				* Only block drag if clicking on a text input child element
				* (input, textarea, select, contenteditable) where users might
				* want to select text or interact with the control.
				*
				* Buttons and links don't block drag since they don't have
				* click-and-move actions of their own.
				*/
				const isClickingTextInputChild = target !== element && isElementTextInput(target);
				if (drag && dragListener && !isClickingTextInputChild) this.start(event);
			});
			/**
			* If using ref-based constraints, observe both the draggable element
			* and the constraint container for size changes via ResizeObserver.
			* Setup is deferred because dragConstraints.current is null when
			* addListeners first runs (React hasn't committed the ref yet).
			*/
			let stopResizeObservers;
			const measureDragConstraints = () => {
				const { dragConstraints } = this.getProps();
				const constraintsElement = isElementConstraints(dragConstraints) && resolveConstraintsElement(dragConstraints);
				if (constraintsElement) {
					this.constraints = this.resolveRefConstraints();
					if (!stopResizeObservers) stopResizeObservers = startResizeObservers(element, constraintsElement, () => this.scalePositionWithinConstraints());
				}
			};
			const { projection } = this.visualElement;
			const stopMeasureLayoutListener = projection.addEventListener("measure", measureDragConstraints);
			if (!projection.layout) {
				var _projection$root2;
				(_projection$root2 = projection.root) === null || _projection$root2 === void 0 || _projection$root2.updateScroll();
				projection.updateLayout();
			}
			frame.read(measureDragConstraints);
			/**
			* Attach a window resize listener to scale the draggable target within its defined
			* constraints as the window resizes.
			*/
			const stopResizeListener = addDomEvent(window, "resize", () => this.scalePositionWithinConstraints());
			/**
			* If the element's layout changes, calculate the delta and apply that to
			* the drag gesture's origin point.
			*/
			const stopLayoutUpdateListener = projection.addEventListener("didUpdate", (({ delta, hasLayoutChanged }) => {
				if (this.isDragging && hasLayoutChanged) {
					eachAxis((axis) => {
						/**
						* Only compensate axes this gesture drags. A
						* non-drag axis follows its layout instead, as
						* nothing would ever move it back (e.g. snapping
						* to origin only animates drag axes).
						*/
						if (!shouldDrag(axis, this.getProps().drag, this.currentDirection)) return;
						const motionValue = this.getAxisMotionValue(axis);
						this.originPoint[axis] += delta[axis].translate;
						motionValue.set(motionValue.get() + delta[axis].translate);
					});
					this.visualElement.render();
				}
			}));
			return () => {
				stopResizeListener();
				stopPointerListener();
				stopMeasureLayoutListener();
				stopLayoutUpdateListener();
				stopResizeObservers === null || stopResizeObservers === void 0 || stopResizeObservers();
			};
		}
		getProps() {
			const props = this.readProps();
			const { dragElastic = defaultElastic, dragMomentum = true } = props;
			return _objectSpread2(_objectSpread2({}, props), {}, {
				dragElastic,
				dragMomentum
			});
		}
	};
	/**
	* `dragConstraints` can be an element, or a ref (`{ current }`) to one.
	*/
	function isElementConstraints(constraints) {
		return !!constraints && typeof constraints === "object" && ("current" in constraints || "nodeType" in constraints);
	}
	var resolveConstraintsElement = (constraints) => "current" in constraints ? constraints.current : constraints;
	function skipFirstCall(callback) {
		let isFirst = true;
		return () => {
			if (isFirst) {
				isFirst = false;
				return;
			}
			callback();
		};
	}
	function startResizeObservers(element, constraintsElement, onResize) {
		const stopElement = resize(element, skipFirstCall(onResize));
		const stopContainer = resize(constraintsElement, skipFirstCall(onResize));
		return () => {
			stopElement();
			stopContainer();
		};
	}
	function shouldDrag(direction, drag, currentDirection) {
		return (drag === true || drag === direction) && (currentDirection === null || currentDirection === direction);
	}
	/**
	* Based on an x/y offset determine the current drag direction. If both axis' offsets are lower
	* than the provided threshold, return `null`.
	*
	* @param offset - The x/y offset from origin.
	* @param lockThreshold - (Optional) - the minimum absolute offset before we can determine a drag direction.
	*/
	function getCurrentDirection(offset, lockThreshold = 10) {
		let direction = null;
		if (Math.abs(offset.y) > lockThreshold) direction = "y";
		else if (Math.abs(offset.x) > lockThreshold) direction = "x";
		return direction;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/gestures/drag/index.mjs
	var toProps = ({ axis, constraints, elastic, momentum, transition, snapToOrigin, directionLock, propagation, onStart, onMove, onEnd, onDirectionLock, onTransitionEnd, onMeasureConstraints, x, y }) => ({
		drag: axis || true,
		_dragX: x || y && motionValue(0),
		_dragY: y || x && motionValue(0),
		dragConstraints: constraints,
		dragElastic: elastic,
		dragMomentum: momentum,
		dragTransition: transition,
		dragSnapToOrigin: snapToOrigin,
		dragDirectionLock: directionLock,
		dragPropagation: propagation,
		onDragStart: onStart,
		onDrag: onMove,
		onDragEnd: onEnd,
		onDirectionLock,
		onDragTransitionEnd: onTransitionEnd,
		onMeasureDragConstraints: onMeasureConstraints
	});
	var dragStyles = [
		"user-select",
		"-webkit-user-select",
		"-webkit-touch-callout",
		"touch-action"
	];
	/**
	* Apply the styles React's drag prop applies, so touch input drags
	* instead of panning the page, and text selection and native drag (ghost
	* image) don't interrupt the gesture. Returns a function that restores
	* the element's previous values.
	*/
	function applyDragStyles(element, axis) {
		const { style } = element;
		const draggable = element.getAttribute("draggable");
		const prev = dragStyles.map((key) => style.getPropertyValue(key));
		const touchAction = axis ? "pan-" + (axis === "x" ? "y" : "x") : "none";
		dragStyles.forEach((key, i) => style.setProperty(key, i < 3 ? "none" : touchAction));
		element.setAttribute("draggable", "false");
		return () => {
			dragStyles.forEach((key, i) => style.setProperty(key, prev[i]));
			draggable === null ? element.removeAttribute("draggable") : element.setAttribute("draggable", draggable);
		};
	}
	/**
	* Make elements draggable. Returns a function that removes the gesture.
	*
	* ```javascript
	* const stop = drag("#box", { axis: "x", constraints: { left: 0, right: 300 } })
	* ```
	*
	* The element's `x` and `y` are motion values shared with `animate()`
	* and `animateLayout()`, so these can animate the element after a drag.
	*
	* @public
	*/
	function drag(elementOrSelector, options = {}) {
		const props = toProps(options);
		const scope = activeScope.current;
		/**
		* Run callbacks in the active scope, so work they start is collected.
		*/
		if (scope) for (const key in props) {
			const value = props[key];
			if (typeof value === "function") props[key] = scope.bind(value);
		}
		const cleanups = resolveElements(elementOrSelector).map((element) => {
			scope === null || scope === void 0 || scope.track(element);
			const [node, release] = acquireDragNode(element);
			/**
			* Measure layout even when not animating it, as constraints and
			* layout-shift correction are computed from it.
			*/
			node.setOptions({ alwaysMeasureLayout: true });
			const controls = new VisualElementDragControls(visualElementStore.get(element), () => props);
			const removeListeners = controls.addListeners();
			const removeStyles = applyDragStyles(element, options.axis);
			return () => {
				removeStyles();
				removeListeners === null || removeListeners === void 0 || removeListeners();
				controls.cancel();
				controls.stopAnimation();
				release();
			};
		});
		return addToScope(() => cleanups.forEach((cleanup) => cleanup()));
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/gestures/utils/setup.mjs
	function setupGesture(elementOrSelector, options) {
		const elements = resolveElements(elementOrSelector);
		const gestureAbortController = new AbortController();
		return [
			elements,
			_objectSpread2(_objectSpread2({ passive: true }, options), {}, { signal: gestureAbortController.signal }),
			addToScope(() => gestureAbortController.abort())
		];
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/gestures/hover.mjs
	function isValidHover(event) {
		return !(event.pointerType === "touch" || isDragActive());
	}
	/**
	* Create a hover gesture. hover() is different to .addEventListener("pointerenter")
	* in that it has an easier syntax, filters out polyfilled touch events, interoperates
	* with drag gestures, and automatically removes the "pointerleave" event listener when the hover ends.
	*
	* @public
	*/
	function hover(elementOrSelector, onHoverStart, options = {}) {
		onHoverStart = bindToScope(onHoverStart);
		const [elements, eventOptions, cancel] = setupGesture(elementOrSelector, options);
		elements.forEach((element) => {
			let isPressed = false;
			let deferredHoverEnd = false;
			let hoverEndCallback;
			const removePointerLeave = () => {
				element.removeEventListener("pointerleave", onPointerLeave);
			};
			const endHover = (event) => {
				if (hoverEndCallback) {
					hoverEndCallback(event);
					hoverEndCallback = void 0;
				}
				removePointerLeave();
			};
			const onPointerUp = (event) => {
				isPressed = false;
				window.removeEventListener("pointerup", onPointerUp);
				window.removeEventListener("pointercancel", onPointerUp);
				if (deferredHoverEnd) {
					deferredHoverEnd = false;
					endHover(event);
				}
			};
			const onPointerDown = () => {
				isPressed = true;
				window.addEventListener("pointerup", onPointerUp, eventOptions);
				window.addEventListener("pointercancel", onPointerUp, eventOptions);
			};
			const onPointerLeave = (leaveEvent) => {
				if (leaveEvent.pointerType === "touch") return;
				if (isPressed) {
					deferredHoverEnd = true;
					return;
				}
				endHover(leaveEvent);
			};
			const onPointerEnter = (enterEvent) => {
				if (!isValidHover(enterEvent)) return;
				deferredHoverEnd = false;
				const onHoverEnd = onHoverStart(element, enterEvent);
				if (typeof onHoverEnd !== "function") return;
				hoverEndCallback = onHoverEnd;
				element.addEventListener("pointerleave", onPointerLeave, eventOptions);
			};
			element.addEventListener("pointerenter", onPointerEnter, eventOptions);
			element.addEventListener("pointerdown", onPointerDown, eventOptions);
		});
		return cancel;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/gestures/utils/is-node-or-child.mjs
	/**
	* Recursively traverse up the tree to check whether the provided child node
	* is the parent or a descendant of it.
	*
	* @param parent - Element to find
	* @param child - Element to test against parent
	*/
	var isNodeOrChild = (parent, child) => {
		if (!child) return false;
		else if (parent === child) return true;
		else return isNodeOrChild(parent, child.parentElement);
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/gestures/press/utils/state.mjs
	var isPressing = /* @__PURE__ */ new WeakSet();
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/gestures/press/utils/keyboard.mjs
	/**
	* Filter out events that are not "Enter" keys.
	*/
	function filterEvents(callback) {
		return (event) => {
			if (event.key !== "Enter") return;
			callback(event);
		};
	}
	function firePointerEvent(target, type) {
		target.dispatchEvent(new PointerEvent("pointer" + type, {
			isPrimary: true,
			bubbles: true
		}));
	}
	var enableKeyboardPress = (element, eventOptions) => {
		/**
		* Listeners are scoped to this focus and all released on blur, rather
		* than added per Enter press, so they can't accumulate and fire
		* duplicate pointerup/pointercancel events. See #3935.
		*/
		let isKeyPressing = false;
		const handleKeydown = filterEvents(() => {
			if (isKeyPressing || isPressing.has(element)) return;
			isKeyPressing = true;
			firePointerEvent(element, "down");
		});
		const handleKeyup = filterEvents(() => {
			if (!isKeyPressing) return;
			isKeyPressing = false;
			firePointerEvent(element, "up");
		});
		element.addEventListener("keydown", handleKeydown, eventOptions);
		element.addEventListener("keyup", handleKeyup, eventOptions);
		/**
		* On blur, remove the key listeners and cancel any keyboard press.
		*/
		element.addEventListener("blur", () => {
			element.removeEventListener("keydown", handleKeydown);
			element.removeEventListener("keyup", handleKeyup);
			if (isKeyPressing) firePointerEvent(element, "cancel");
		}, _objectSpread2(_objectSpread2({}, eventOptions), {}, { once: true }));
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/gestures/press/index.mjs
	/**
	* Filter out events that are not primary pointer events, or are triggering
	* while a Motion gesture is active.
	*/
	function isValidPressEvent(event) {
		return isPrimaryPointer(event) && !isDragActive();
	}
	var claimedPointerDownEvents = /* @__PURE__ */ new WeakSet();
	/**
	* Max distance in px between consecutive presses of a `count` sequence.
	* Android's `ViewConfiguration` double tap slop is 100dp.
	*/
	var sequenceSlop = 100;
	/**
	* Max distance in px a pointer can move during a held press (`hold`
	* pending, or `repeat`). Android's `ViewConfiguration` touch slop is 8dp.
	*/
	var holdSlop = 8;
	var exceeds = (a, b, max) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) > max;
	var preventDefault = (event) => event.preventDefault();
	/**
	* Create a press gesture.
	*
	* Press is different to `"pointerdown"`, `"pointerup"` in that it
	* automatically filters out secondary pointer events like right
	* click and multitouch.
	*
	* It also adds accessibility support for keyboards, where
	* an element with a press gesture will receive focus and
	*  trigger on Enter `"keydown"` and `"keyup"` events.
	*
	* This is different to a browser's `"click"` event, which does
	* respond to keyboards but only for the `"click"` itself, rather
	* than the press start and end/cancel. The element also needs
	* to be focusable for this to work, whereas a press gesture will
	* make an element focusable by default.
	*
	* `onPressStart` fires on the first pointer or key down, and can return
	* a function to call when the press ends, or an object of handlers for
	* this press:
	*
	* ```js
	* press(button, () => ({
	*   onHold: (progress) => {},
	*   onComplete: (event, { success }) => {},
	* }), { hold: 0.5 })
	* ```
	*
	* @public
	*/
	function press(targetOrSelector, onPressStart, options = {}) {
		onPressStart = bindToScope(onPressStart);
		const [targets, eventOptions, cancelEvents] = setupGesture(targetOrSelector, options);
		const sequences = /* @__PURE__ */ new WeakMap();
		const startPress = (startEvent) => {
			var _handlers$onActive;
			const target = startEvent.currentTarget;
			if (!isValidPressEvent(startEvent)) return;
			if (claimedPointerDownEvents.has(startEvent)) return;
			if (options.stopPropagation) claimedPointerDownEvents.add(startEvent);
			/**
			* Options are read per press so they can be updated between presses.
			*/
			const { count: presses = 1, countTimeout = .3, hold = 0, repeat } = options;
			const downTime = time.now();
			const holdTime = /* @__PURE__ */ secondsToMilliseconds(hold);
			const timeout = /* @__PURE__ */ secondsToMilliseconds(countTimeout);
			let previous = sequences.get(target);
			/**
			* A press during a `count` sequence continues it. If it's too late
			* or too far away, the sequence is cancelled and this press starts
			* a new one.
			*/
			if (previous === null || previous === void 0 ? void 0 : previous.expire(exceeds(previous.event, startEvent, sequenceSlop))) previous = void 0;
			else if (previous) {
				cancelFrame(previous.expire);
				sequences.delete(target);
			}
			const count = previous ? previous.count + 1 : 1;
			const isFinal = count >= presses;
			const isHeld = isFinal && (hold || repeat);
			let isActive = !hold;
			let repeats = 0;
			let handlers;
			isPressing.add(target);
			if (previous) handlers = previous.handlers;
			else {
				const result = onPressStart(target, startEvent);
				handlers = typeof result === "function" ? { onComplete: result } : result || {};
			}
			isFinal && isActive && ((_handlers$onActive = handlers.onActive) === null || _handlers$onActive === void 0 || _handlers$onActive.call(handlers));
			/**
			* While held, `onHold` reports progress from 0 to 1 over `hold`,
			* then over each `repeat`. Each cycle reports exactly 1 at its end,
			* then 0 on the next frame.
			*/
			const repeatTime = /* @__PURE__ */ secondsToMilliseconds(repeat);
			let length = holdTime || repeatTime;
			let cycleEnd = downTime + length;
			let isCycleStart = true;
			const tick = () => {
				var _handlers$onHold;
				if (eventOptions.signal.aborted) return cancelFrame(tick);
				let progress = Math.min(1 - (cycleEnd - time.now()) / length, 1);
				/**
				* The frame after a boundary reports 0, so each cycle visibly
				* restarts. Boundaries are timed from `downTime`, so this
				* doesn't delay the next one. If a long frame has already
				* passed the next boundary, it reports 1 instead.
				*/
				if (isCycleStart && progress < 1) progress = 0;
				isCycleStart = false;
				(_handlers$onHold = handlers.onHold) === null || _handlers$onHold === void 0 || _handlers$onHold.call(handlers, progress);
				if (progress < 1) return;
				if (isActive) {
					var _handlers$onRepeat;
					(_handlers$onRepeat = handlers.onRepeat) === null || _handlers$onRepeat === void 0 || _handlers$onRepeat.call(handlers, ++repeats);
				} else {
					var _handlers$onActive2;
					isActive = true;
					(_handlers$onActive2 = handlers.onActive) === null || _handlers$onActive2 === void 0 || _handlers$onActive2.call(handlers);
				}
				if (repeat) {
					isCycleStart = true;
					cycleEnd += length = repeatTime;
				} else cancelFrame(tick);
			};
			/**
			* End listeners run in the capture phase so a descendant calling
			* stopPropagation() in its own pointerup handler can't prevent the
			* press gesture from ending. This also keeps the gesture-end
			* ordering consistent with the drag gesture. See #2794.
			*/
			const endEventOptions = _objectSpread2(_objectSpread2({}, eventOptions), {}, { capture: true });
			const onPointerEnd = (endEvent, success) => {
				window.removeEventListener("pointerup", onPointerUp, endEventOptions);
				window.removeEventListener("pointercancel", onPointerCancel, endEventOptions);
				window.removeEventListener("pointermove", onPointerMove, endEventOptions);
				target.removeEventListener("contextmenu", preventDefault);
				cancelFrame(tick);
				isPressing.delete(target);
				if (!isPrimaryPointer(endEvent)) return;
				/**
				* A press that ends while a drag is active is a cancel.
				*/
				if (isDragActive()) success = false;
				if (success && !isFinal) {
					/**
					* Wait for the next press of the sequence, and cancel the
					* gesture if it doesn't arrive in time.
					*/
					const end = time.now();
					/**
					* Cancels the sequence if it's `force`d, or the interval
					* has passed. Runs every frame, where `force` is frame
					* data, so it's checked with `=== true`.
					*/
					const expire = (force) => {
						const isAborted = eventOptions.signal.aborted;
						if (isAborted || force === true || time.now() - end > timeout) {
							var _handlers$onComplete;
							cancelFrame(expire);
							sequences.delete(target);
							isAborted || (_handlers$onComplete = handlers.onComplete) === null || _handlers$onComplete === void 0 || _handlers$onComplete.call(handlers, endEvent, { success: false });
							return true;
						}
					};
					sequences.set(target, {
						count,
						event: startEvent,
						handlers,
						expire
					});
					frame.update(expire, true);
				} else {
					var _handlers$onComplete2;
					/**
					* Releasing before `hold` is reached is a cancel.
					*/
					(_handlers$onComplete2 = handlers.onComplete) === null || _handlers$onComplete2 === void 0 || _handlers$onComplete2.call(handlers, endEvent, { success: success && isActive });
				}
			};
			const onPointerUp = (upEvent) => {
				onPointerEnd(upEvent, target === window || target === document || options.useGlobalTarget || isNodeOrChild(target, upEvent.target));
			};
			const onPointerCancel = (cancelEvent) => {
				onPointerEnd(cancelEvent, false);
			};
			/**
			* Moving during a pending long press, or a repeating press, cancels
			* it, so scrolling on touch devices doesn't trigger it. A drag
			* starting during a `count` sequence cancels it.
			*/
			const onPointerMove = (moveEvent) => {
				if (isPrimaryPointer(moveEvent) && ((repeat || !isActive) && exceeds(startEvent, moveEvent, holdSlop) || presses > 1 && isDragActive())) onPointerCancel(moveEvent);
			};
			window.addEventListener("pointerup", onPointerUp, endEventOptions);
			window.addEventListener("pointercancel", onPointerCancel, endEventOptions);
			if (isHeld || presses > 1) window.addEventListener("pointermove", onPointerMove, endEventOptions);
			if (isHeld) {
				frame.update(tick, true);
				/**
				* Touch devices open a context menu or callout on long press,
				* which would cancel the gesture.
				*/
				target.addEventListener("contextmenu", preventDefault, _objectSpread2(_objectSpread2({}, eventOptions), {}, { passive: false }));
			}
		};
		targets.forEach((target) => {
			(options.useGlobalTarget ? window : target).addEventListener("pointerdown", startPress, eventOptions);
			if (isHTMLElement(target)) {
				target.addEventListener("focus", () => enableKeyboardPress(target, eventOptions), eventOptions);
				if (!isElementKeyboardAccessible(target) && !target.hasAttribute("tabindex")) target.tabIndex = 0;
			}
		});
		return cancelEvents;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/scope/media.mjs
	var keywords = {
		reducedMotion: "(prefers-reduced-motion: reduce)",
		motion: "(prefers-reduced-motion: no-preference)",
		dark: "(prefers-color-scheme: dark)",
		light: "(prefers-color-scheme: light)",
		hover: "(hover: hover) and (pointer: fine)",
		touch: "(pointer: coarse)",
		portrait: "(orientation: portrait)",
		landscape: "(orientation: landscape)"
	};
	/**
	* Turn a condition into a media query. Full media queries pass through
	* unchanged. Otherwise each space-separated token must match:
	*
	* - A width comparison: `">=800"`, `"<1200px"`, `"> 40em"`
	* - A keyword: `reducedMotion`, `motion`, `dark`, `light`, `hover`,
	*   `touch`, `portrait`, `landscape`
	*
	* Prefix a token with `!` to negate it, for instance `">=800 !touch"`.
	*/
	function toMediaQuery(condition) {
		if (condition.includes("(")) return condition;
		return condition.replace(/([<>!]=?)\s+/g, "$1").trim().split(/\s+/).map((token) => {
			const isNot = token[0] === "!";
			if (isNot) token = token.slice(1);
			const width = /^([<>]=?)([\d.]+)([a-z]*)$/.exec(token);
			const query = width ? `(width ${width[1]} ${width[2]}${width[3] || "px"})` : keywords[token] || token;
			return isNot ? `(not (${query}))` : query;
		}).join(" and ");
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/scope/index.mjs
	function scopeMotion(...args) {
		const root = typeof args[0] === "function" ? void 0 : args.shift();
		const [setup, options = {}] = args;
		const { transition, matchMedia } = options;
		const queries = [];
		const styles = /* @__PURE__ */ new Map();
		let cleanups = [];
		let isPending = false;
		const active = {
			root: resolveElements(root)[0],
			transition,
			add(cleanup) {
				cleanups.push(cleanup);
				return () => removeItem(cleanups, cleanup);
			},
			bind: (callback) => ((...args) => {
				const result = scope.run(() => callback(...args));
				return typeof result === "function" ? active.bind(result) : result;
			}),
			track(element) {
				styles.has(element) || styles.set(element, element.getAttribute("style"));
			}
		};
		const clear = (restore) => {
			const current = cleanups;
			cleanups = [];
			for (let i = current.length - 1; i >= 0; i--) current[i]();
			restore && styles.forEach((style, element) => {
				releaseElement(element);
				style === null ? element.removeAttribute("style") : element.setAttribute("style", style);
			});
			styles.clear();
		};
		const start = () => {
			scope.state = "active";
			let matches = !queries.length;
			scope.media = {};
			for (const [name, query] of queries) matches = (scope.media[name] = query.matches) || matches;
			if (matches && setup) {
				const cleanup = scope.run(() => setup(scope));
				typeof cleanup === "function" && active.add(cleanup);
			}
		};
		const onChange = () => {
			if (isPending) return;
			isPending = true;
			/**
			* Several conditions can change together, for instance two
			* breakpoints crossed by one resize. Refresh once.
			*/
			queueMicrotask(() => {
				isPending = false;
				queries.length && scope.refresh();
			});
		};
		const kill = (restore) => {
			scope.state = restore ? "cancelled" : "stopped";
			for (const [, query] of queries) query.removeEventListener("change", onChange);
			queries.length = 0;
			clear(restore);
		};
		const runIn = (target, callback) => {
			const prev = activeScope.current;
			activeScope.current = target;
			try {
				return callback();
			} finally {
				activeScope.current = prev;
			}
		};
		const scope = {
			state: "active",
			media: {},
			run: (callback) => runIn(active, callback),
			ignore: (callback) => runIn(void 0, callback),
			bind: active.bind,
			stop: () => kill(),
			cancel: () => kill(true),
			refresh() {
				clear(true);
				start();
			}
		};
		if (matchMedia && typeof window !== "undefined") {
			const conditions = typeof matchMedia === "string" ? { matches: matchMedia } : matchMedia;
			for (const name in conditions) {
				const query = window.matchMedia(toMediaQuery(conditions[name]));
				query.addEventListener("change", onChange);
				queries.push([name, query]);
			}
		}
		/**
		* A scope created inside another is cancelled with it.
		*/
		addToScope(scope.cancel);
		start();
		return scope;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/stagger.mjs
	function stagger(duration = .1, { startDelay = 0, from = 0, ease, grid } = {}) {
		/**
		* Distances from the origin for each element count. The final entry
		* holds the distance used to normalise easing.
		*/
		const cache = {};
		return (i, total) => {
			let distances = cache[total];
			if (!distances) {
				const [columns, rows] = grid || [Infinity, 1];
				const lastX = Math.min(columns, total) - 1;
				const lastY = Math.max(rows, Math.ceil(total / columns)) - 1;
				const isIndex = typeof from === "number";
				const scale = from === "first" ? 0 : from === "last" ? 1 : .5;
				const originX = isIndex ? from % columns : lastX * scale;
				const originY = isIndex ? Math.floor(from / columns) : lastY * scale;
				distances = cache[total] = [];
				for (let j = 0; j < total; j++) {
					const x = j % columns;
					const y = Math.floor(j / columns);
					const edgeX = Math.min(x, lastX - x);
					const edgeY = Math.min(y, lastY - y);
					if (from === "random") {
						const k = Math.random() * (j + 1) | 0;
						distances[j] = distances[k];
						distances[k] = j;
					} else distances[j] = from === "edges" ? Math.min(lastX ? edgeX : edgeY, lastY ? edgeY : edgeX) : Math.hypot(x - originX, y - originY);
				}
				distances.push(grid ? Math.max(...distances) : total);
			}
			let delay = duration * distances[i];
			const maxDelay = duration * distances[total];
			if (ease && maxDelay) delay = easingDefinitionToFunction(ease)(delay / maxDelay) * maxDelay;
			return startDelay + delay;
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/utils/transform.mjs
	function transform(...args) {
		const useImmediate = !Array.isArray(args[0]);
		const argOffset = useImmediate ? 0 : -1;
		const inputValue = args[0 + argOffset];
		const inputRange = args[1 + argOffset];
		const outputRange = args[2 + argOffset];
		const options = args[3 + argOffset];
		const interpolator = interpolate(inputRange, outputRange, options);
		return useImmediate ? interpolator(inputValue) : interpolator;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/animation/FollowAnimation.mjs
	/**
	* Every running follower ticks from this one frame callback.
	*/
	var active = /* @__PURE__ */ new Set();
	var tickAll = ({ timestamp }) => {
		active.forEach((animation) => animation.tick(timestamp));
	};
	/**
	* A lean animation for values that follow a target (`followValue`,
	* `springValue`): a single numeric generator, retargeted in place as
	* the target moves and ticked from a frame callback shared by every
	* follower. Only implements the controls `MotionValue.animation`
	* exposes. Repeat options are ignored: a follower only ever heads for
	* its latest target.
	*/
	var FollowAnimation = class extends WithPromise {
		constructor(options) {
			super();
			this.state = "idle";
			this.startTime = 0;
			this.currentTime = 0;
			/**
			* Whether the first tick has fired `onPlay`.
			*/
			this.started = false;
			/**
			* A target set since the last tick, applied at the next one so any
			* number of sets per frame cost one retarget.
			*/
			this.hasNextTarget = false;
			this.nextTarget = 0;
			/**
			* Bound to the instance so `animation.stop` can be passed around.
			*/
			this.stop = () => {
				var _this$options$onStop, _this$options;
				if (this.state === "idle") return;
				this.teardown();
				(_this$options$onStop = (_this$options = this.options).onStop) === null || _this$options$onStop === void 0 || _this$options$onStop.call(_this$options);
			};
			this.options = options;
			this.factory = options.type;
			this.generator = this.factory(options);
			const { driver } = options;
			if (driver) this.driver = driver((timestamp) => this.tick(timestamp));
			this.startTime = this.now();
			this.state = "running";
			if (this.driver) this.driver.start();
			else {
				active.size || frame.update(tickAll, true);
				active.add(this);
			}
		}
		/**
		* Aim at a new target from wherever the animation has reached by the
		* next tick. `velocity` fixes the velocity to steer with, otherwise
		* the generator's is used.
		*/
		setTarget(target, velocity) {
			this.nextTarget = target;
			this.nextVelocity = velocity;
			this.hasNextTarget = true;
		}
		/**
		* Steer towards new keyframes from the current position and velocity.
		* Springs are updated in place; other generators are recreated.
		*/
		retarget(keyframes, velocity) {
			const { options, generator } = this;
			options.keyframes = keyframes;
			options.velocity = velocity;
			this.startTime = this.now();
			this.currentTime = 0;
			if (generator.retarget) generator.retarget(keyframes, velocity);
			else this.generator = this.factory(options);
		}
		tick(timestamp) {
			const { options, hasNextTarget: retargeted } = this;
			const { delay = 0, onUpdate, onPlay } = options;
			if (!this.started) this.startTime = resolveStartTime(this.startTime, timestamp);
			const elapsed = Math.round(timestamp - this.startTime) - delay;
			const t = this.currentTime = Math.max(0, elapsed);
			const state = this.generator.next(t);
			const value = elapsed < 0 ? options.keyframes[0] : state.value;
			if (retargeted) {
				var _this$nextVelocity;
				/**
				* Steer from where the current trajectory has reached this
				* frame, then render that position as the new origin.
				*/
				this.hasNextTarget = false;
				const { keyframes } = options;
				keyframes[0] = value;
				keyframes[1] = this.nextTarget;
				this.retarget(keyframes, (_this$nextVelocity = this.nextVelocity) !== null && _this$nextVelocity !== void 0 ? _this$nextVelocity : this.getGeneratorVelocity());
			}
			if (retargeted || !this.started) {
				this.started = true;
				onPlay === null || onPlay === void 0 || onPlay();
			}
			/**
			* Callbacks may stop this animation or set a new target, so check
			* the live state rather than what was read at the top of the tick.
			*/
			if (this.state !== "running") return;
			onUpdate === null || onUpdate === void 0 || onUpdate(value);
			if (state.done && elapsed >= 0 && !retargeted && !this.hasNextTarget && this.state === "running") {
				var _options$onComplete;
				this.notifyFinished();
				this.teardown();
				this.state = "finished";
				(_options$onComplete = options.onComplete) === null || _options$onComplete === void 0 || _options$onComplete.call(options);
			}
		}
		getGeneratorVelocity() {
			return calcGeneratorVelocity(this.generator, this.currentTime, this.options.velocity);
		}
		now() {
			return this.driver ? this.driver.now() : time.now();
		}
		teardown() {
			this.state = "idle";
			if (this.driver) this.driver.stop();
			else {
				active.delete(this);
				active.size || cancelFrame(tickAll);
			}
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/utils/follow.mjs
	/**
	* Animate `value` to its latest value with the generator in
	* `options.type`, tracking `source` if it's a `MotionValue`. Takes a
	* generator rather than a type name, so spring-only callers don't
	* bundle every generator.
	*/
	function follow(value, source, options) {
		const initialValue = value.get();
		let activeAnimation = null;
		let set;
		const unit = typeof initialValue === "string" ? initialValue.replace(/[\d.-]/g, "") : void 0;
		const onUpdate = (v) => set(unit ? v + unit : v);
		const onPlay = () => {
			var _value$events$animati;
			return (_value$events$animati = value["events"].animationStart) === null || _value$events$animati === void 0 ? void 0 : _value$events$animati.notify();
		};
		const stopAnimation = () => {
			if (activeAnimation) {
				activeAnimation.stop();
				activeAnimation = null;
			}
			value.animation = void 0;
		};
		value.attach((v, safeSet) => {
			set = safeSet;
			const target = asNumber(v);
			if ((activeAnimation === null || activeAnimation === void 0 ? void 0 : activeAnimation.state) === "running") {
				/**
				* Steer the running animation rather than replacing it. This
				* keeps its completion promise and uses its analytical velocity
				* for accuracy, preventing systematic velocity loss at high
				* frame rates (240hz+).
				*/
				activeAnimation.setTarget(target, options.velocity);
				return;
			}
			const current = asNumber(value.get());
			const velocity = activeAnimation ? activeAnimation.getGeneratorVelocity() : value.getVelocity();
			stopAnimation();
			if (current === target) return;
			const animation = activeAnimation = new FollowAnimation(_objectSpread2(_objectSpread2({}, _objectSpread2(_objectSpread2({
				keyframes: [current, target],
				velocity,
				restDelta: .001,
				restSpeed: .01
			}, options), {}, { onUpdate })), {}, { onPlay }));
			value.animation = animation;
			animation.then(() => {
				var _value$events$animati2;
				if (activeAnimation !== animation) return;
				activeAnimation = null;
				value.animation = void 0;
				(_value$events$animati2 = value["events"].animationComplete) === null || _value$events$animati2 === void 0 || _value$events$animati2.notify();
			});
		}, stopAnimation);
		if (isMotionValue(source)) {
			let skipNextAnimation = options.skipInitialAnimation === true;
			const onSourceChange = (v) => {
				if (skipNextAnimation) {
					skipNextAnimation = false;
					value.jump(parseValue(v, unit), false);
				} else value.set(parseValue(v, unit));
			};
			const removeSourceOnChange = source.on("change", onSourceChange);
			/**
			* Catch up on a change made before we subscribed, for instance
			* between a React render reading the source and the effect
			* attaching to it. Subtracting is falsy for equal or non-numeric
			* (NaN) values.
			*/
			const latest = source.get();
			if (asNumber(latest) - asNumber(value.get())) onSourceChange(latest);
			const removeValueOnDestroy = value.on("destroy", removeSourceOnChange);
			/**
			* Stop our animation on detach, otherwise a re-attach (new
			* options, Strict Mode) starts a second animation that fights
			* this orphaned one. The catch-up above resumes from the
			* current value and velocity.
			*/
			return () => {
				removeSourceOnChange();
				removeValueOnDestroy();
				stopAnimation();
			};
		}
		return stopAnimation;
	}
	function parseValue(v, unit) {
		return unit ? v + unit : v;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/subscribe-value.mjs
	function subscribeValue(inputValues, outputValue, getLatest) {
		const update = () => outputValue.set(getLatest());
		const scheduleUpdate = () => frame.preRender(update, false, true);
		const subscriptions = inputValues.map((v) => v.on("change", scheduleUpdate));
		outputValue.on("destroy", () => {
			subscriptions.forEach((unsubscribe) => unsubscribe());
			cancelFrame(update);
		});
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/transform-value.mjs
	/**
	* Create a `MotionValue` that transforms the output of other `MotionValue`s by
	* passing their latest values through a transform function.
	*
	* Whenever a `MotionValue` referred to in the provided function is updated,
	* it will be re-evaluated.
	*
	* ```jsx
	* const x = motionValue(0)
	* const y = transformValue(() => x.get() * 2) // double x
	* ```
	*
	* @param transformer - A transform function. This function must be pure with no side-effects or conditional statements.
	* @returns `MotionValue`
	*
	* @public
	*/
	function transformValue(transform) {
		const collectedValues = [];
		/**
		* Open session of collectMotionValues. Any MotionValue that calls get()
		* inside transform will be saved into this array.
		*/
		collectMotionValues.current = collectedValues;
		const initialValue = transform();
		collectMotionValues.current = void 0;
		const value = motionValue(initialValue);
		subscribeValue(collectedValues, value, transform);
		return value;
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/map-value.mjs
	/**
	* Create a `MotionValue` that maps the output of another `MotionValue` by
	* mapping it from one range of values into another.
	*
	* @remarks
	*
	* Given an input range of `[-200, -100, 100, 200]` and an output range of
	* `[0, 1, 1, 0]`, the returned `MotionValue` will:
	*
	* - When provided a value between `-200` and `-100`, will return a value between `0` and  `1`.
	* - When provided a value between `-100` and `100`, will return `1`.
	* - When provided a value between `100` and `200`, will return a value between `1` and  `0`
	*
	* The input range must be a linear series of numbers. The output range
	* can be any value type supported by Motion: numbers, colors, shadows, etc.
	*
	* Every value in the output range must be of the same type and in the same format.
	*
	* ```jsx
	* const x = motionValue(0)
	* const xRange = [-200, -100, 100, 200]
	* const opacityRange = [0, 1, 1, 0]
	* const opacity = mapValue(x, xRange, opacityRange)
	* ```
	*
	* @param inputValue - `MotionValue`
	* @param inputRange - A linear series of numbers (either all increasing or decreasing)
	* @param outputRange - A series of numbers, colors or strings. Must be the same length as `inputRange`.
	* @param options -
	*
	*  - clamp: boolean. Clamp values to within the given range. Defaults to `true`
	*  - ease: EasingFunction[]. Easing functions to use on the interpolations between each value in the input and output ranges. If provided as an array, the array must be one item shorter than the input and output ranges, as the easings apply to the transition between each.
	*
	* @returns `MotionValue`
	*
	* @public
	*/
	function mapValue(inputValue, inputRange, outputRange, options) {
		const map = transform(inputRange, outputRange, options);
		return transformValue(() => map(inputValue.get()));
	}
	//#endregion
	//#region node_modules/motion/node_modules/motion-dom/dist/es/value/spring-value.mjs
	/**
	* Create a `MotionValue` that animates to its latest value using a spring.
	* Can either be a value or track another `MotionValue`.
	*
	* ```jsx
	* const x = motionValue(0)
	* const y = springValue(x, { stiffness: 300 })
	* ```
	*
	* @param source - Initial value or MotionValue to track
	* @param options - Spring configuration options
	* @returns `MotionValue`
	*
	* @public
	*/
	function springValue(source, options) {
		const value = motionValue(isMotionValue(source) ? source.get() : source);
		attachSpring(value, source, options);
		return value;
	}
	/**
	* Attach a spring animation to a MotionValue that will animate whenever the value changes.
	*
	* @param value - The MotionValue to animate
	* @param source - Initial value or MotionValue to track
	* @param options - Spring configuration options
	* @returns Cleanup function
	*
	* @public
	*/
	function attachSpring(value, source, options) {
		return follow(value, source, _objectSpread2(_objectSpread2({}, options), {}, { type: spring }));
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/animation/utils/is-dom-keyframes.mjs
	function isDOMKeyframes(keyframes) {
		return typeof keyframes === "object" && !Array.isArray(keyframes);
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/animation/animate/resolve-subjects.mjs
	function resolveSubjects(subject, keyframes, scope, selectorCache) {
		if (subject == null) return [];
		if (typeof subject === "string" && isDOMKeyframes(keyframes)) return resolveElements(subject, scope, selectorCache);
		else if (subject instanceof NodeList) return Array.from(subject);
		else if (Array.isArray(subject)) return subject.filter((s) => s != null);
		else return [subject];
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/animation/sequence/utils/calc-repeat-duration.mjs
	function calculateRepeatDuration(duration, repeat, repeatDelay) {
		return duration * (repeat + 1) + repeatDelay * repeat;
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/animation/sequence/utils/calc-time.mjs
	/**
	* The time of a label, or a label with an offset like "label+1" or
	* "label-0.5". An exact label name wins over an offset.
	*/
	function calcLabelTime(position, labels) {
		if (labels.has(position)) return labels.get(position);
		const [, name, offset] = position.match(/^(.+?)([+-][\d.]+)$/) || [];
		return labels.has(name) ? Math.max(0, labels.get(name) + parseFloat(offset)) : void 0;
	}
	/**
	* Given a absolute or relative time definition and current/prev time state of the sequence,
	* calculate an absolute time for the next keyframes.
	*/
	function calcNextTime(current, next, prev, labels) {
		if (typeof next === "number") return next;
		else if (next.startsWith("-") || next.startsWith("+")) return Math.max(0, current + parseFloat(next));
		else if (next === "<") return prev;
		else if (next.startsWith("<")) return Math.max(0, prev + parseFloat(next.slice(1)));
		else {
			var _calcLabelTime;
			return (_calcLabelTime = calcLabelTime(next, labels)) !== null && _calcLabelTime !== void 0 ? _calcLabelTime : current;
		}
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/animation/sequence/utils/edit.mjs
	function eraseKeyframes(sequence, startTime, endTime) {
		for (let i = 0; i < sequence.length; i++) {
			const keyframe = sequence[i];
			if (keyframe.at > startTime && keyframe.at < endTime) {
				removeItem(sequence, keyframe);
				i--;
			}
		}
	}
	function addKeyframes(sequence, keyframes, easing, offset, startTime, endTime) {
		/**
		* Erase every existing value between currentTime and targetTime,
		* this will essentially splice this timeline into any currently
		* defined ones.
		*/
		eraseKeyframes(sequence, startTime, endTime);
		for (let i = 0; i < keyframes.length; i++) sequence.push({
			value: keyframes[i],
			at: mixNumber$1(startTime, endTime, offset[i]),
			easing: /* @__PURE__ */ getEasingForSegment(easing, i)
		});
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/animation/sequence/utils/normalize-times.mjs
	/**
	* Take an array of times that represent repeated keyframes. For instance
	* if we have original times of [0, 0.5, 1] then our repeated times will
	* be [0, 0.5, 1, 1, 1.5, 2]. Loop over the times and scale them back
	* down to a 0-1 scale.
	*
	* `repeatDelayUnits` is the repeatDelay expressed in units of a single
	* iteration's duration, so the total span equals `(repeat + 1) + repeat * repeatDelayUnits`.
	*/
	function normalizeTimes(times, repeat, repeatDelayUnits = 0) {
		const totalUnits = repeat + 1 + repeat * repeatDelayUnits;
		for (let i = 0; i < times.length; i++) times[i] = times[i] / totalUnits;
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/animation/sequence/utils/sort.mjs
	function compareByTime(a, b) {
		if (a.at === b.at) {
			if (a.value === null) return 1;
			if (b.value === null) return -1;
			return 0;
		} else return a.at - b.at;
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/animation/sequence/create.mjs
	var _excluded$4 = ["defaultTransition"];
	var _excluded2 = [
		"delay",
		"times",
		"type",
		"repeat",
		"repeatType",
		"repeatDelay"
	];
	var _excluded3 = ["type"];
	var defaultSegmentEasing = "easeInOut";
	var MAX_REPEAT = 20;
	function createAnimationsFromSequence(sequence, _ref = {}, scope, generators, info) {
		let { defaultTransition = {} } = _ref, sequenceTransition = _objectWithoutProperties(_ref, _excluded$4);
		const defaultDuration = defaultTransition.duration || .3;
		const animationDefinitions = /* @__PURE__ */ new Map();
		const sequences = /* @__PURE__ */ new Map();
		const elementCache = {};
		const timeLabels = /* @__PURE__ */ new Map();
		let prevTime = 0;
		let currentTime = 0;
		let totalDuration = 0;
		/**
		* Build the timeline by mapping over the sequence array and converting
		* the definitions into keyframes and offsets with absolute time values.
		* These will later get converted into relative offsets in a second pass.
		*
		* Nested sequences are resolved recursively. `base` is the absolute
		* start of the sequence being resolved, so numeric `at` values inside
		* a nested sequence are relative to where it starts. Returns the time
		* the sequence ends.
		*/
		const resolveSequence = (sequence, base) => {
			let sequenceEnd = base;
			const resolveTime = (at) => typeof at === "number" ? base + at : calcNextTime(currentTime, at, prevTime, timeLabels);
			for (let i = 0; i < sequence.length; i++) {
				const segment = sequence[i];
				/**
				* If this is a timeline label, mark it and skip the rest of this iteration.
				*/
				if (typeof segment === "string") {
					timeLabels.set(segment, currentTime);
					continue;
				} else if (!Array.isArray(segment)) {
					const start = segment.at === void 0 ? currentTime : resolveTime(segment.at);
					if ("sequence" in segment) {
						/**
						* Resolve the nested sequence from its start. Afterwards
						* "<" points at its start and the next segment follows
						* its end, as if it were a single segment.
						*/
						prevTime = currentTime = start;
						currentTime = resolveSequence(segment.sequence, start);
						prevTime = start;
						sequenceEnd = Math.max(sequenceEnd, currentTime);
					} else timeLabels.set(segment.name, start);
					continue;
				}
				let [subject, keyframes, transition = {}] = segment;
				/**
				* If a relative or absolute time value has been specified we need to resolve
				* it in relation to the currentTime.
				*/
				if (transition.at !== void 0) currentTime = resolveTime(transition.at);
				/**
				* Keep track of the maximum duration in this definition. This will be
				* applied to currentTime once the definition has been parsed.
				*/
				let maxDuration = 0;
				const resolveValueSequence = (valueKeyframes, valueTransition, valueSequence, elementIndex = 0, numSubjects = 0) => {
					var _duration;
					const valueKeyframesAsList = keyframesAsList(valueKeyframes);
					const { delay = 0, times = defaultOffset$1(valueKeyframesAsList), type = defaultTransition.type || "keyframes", repeat, repeatType, repeatDelay = 0 } = valueTransition, remainingTransition = _objectWithoutProperties(valueTransition, _excluded2);
					let { ease = defaultTransition.ease || "easeOut", duration } = valueTransition;
					/**
					* The value animates as one, so it takes the first mixer
					* given for it, or else the default transition's.
					*/
					valueSequence.mixer || (valueSequence.mixer = valueTransition.mixer);
					/**
					* Resolve stagger() if defined.
					*/
					const calculatedDelay = typeof delay === "function" ? delay(elementIndex, numSubjects) : delay;
					/**
					* If this animation should and can use a spring, generate a spring easing function.
					*/
					const numKeyframes = valueKeyframesAsList.length;
					const createGenerator = isGenerator(type) ? type : generators === null || generators === void 0 ? void 0 : generators[type || "keyframes"];
					if (numKeyframes <= 2 && createGenerator) {
						/**
						* As we're creating an easing function from a spring,
						* ideally we want to generate it using the real distance
						* between the two keyframes. However this isn't always
						* possible - in these situations we use 0-100.
						*/
						let absoluteDelta = 100;
						if (numKeyframes === 2 && isNumberKeyframesArray(valueKeyframesAsList)) {
							const delta = valueKeyframesAsList[1] - valueKeyframesAsList[0];
							absoluteDelta = Math.abs(delta);
						}
						const springTransition = _objectSpread2(_objectSpread2({}, defaultTransition), remainingTransition);
						if (duration !== void 0) springTransition.duration = /* @__PURE__ */ secondsToMilliseconds(duration);
						const springEasing = createGeneratorEasing(springTransition, absoluteDelta, createGenerator);
						ease = springEasing.ease;
						duration = springEasing.duration;
					}
					(_duration = duration) !== null && _duration !== void 0 || (duration = defaultDuration);
					const startTime = currentTime + calculatedDelay;
					/**
					* If there's only one time offset of 0, fill in a second with length 1
					*/
					if (times.length === 1 && times[0] === 0) times[1] = 1;
					/**
					* Fill out if offset if fewer offsets than keyframes
					*/
					const remainder = times.length - valueKeyframesAsList.length;
					remainder > 0 && fillOffset(times, remainder);
					/**
					* If only one value has been set, ie [1], push a null to the start of
					* the keyframe array. This will let us mark a keyframe at this point
					* that will later be hydrated with the previous value.
					*/
					valueKeyframesAsList.length === 1 && valueKeyframesAsList.unshift(null);
					/**
					* Segments can't express `repeat: Infinity` or very large
					* counts — they'd leave dead time after the segment or
					* explode the keyframe array. Ignore with a warning.
					*/
					if (repeat) typeof process !== "undefined" && process.env.NODE_ENV !== "production" && warning(repeat < MAX_REPEAT, `Sequence segments can't repeat ${repeat} times — ignoring repeat option. Use a value below ${MAX_REPEAT} or apply repeat at the sequence level instead.`);
					if (repeat && repeat < MAX_REPEAT) {
						/**
						* Express repeatDelay in units of a single iteration's duration
						* so it can be added to the per-iteration time offsets below
						* before they're normalized to 0-1.
						*/
						const repeatDelayUnits = duration > 0 ? repeatDelay / duration : 0;
						duration = calculateRepeatDuration(duration, repeat, repeatDelay);
						const originalKeyframes = [...valueKeyframesAsList];
						const originalTimes = [...times];
						ease = Array.isArray(ease) ? [...ease] : [ease];
						const originalEase = [...ease];
						/**
						* For reverse/mirror, alternate iterations play the segment
						* backwards. mirror matches JSAnimation's mirroredGenerator:
						* reversed keyframes, easings unchanged. reverse matches
						* JSAnimation's iterationProgress = 1 - p: reversed
						* keyframes, easing array reversed AND each function easing
						* mapped through reverseEasing (string easings unchanged —
						* they're resolved later by the keyframes engine).
						*/
						const isFlipping = repeatType === "reverse" || repeatType === "mirror";
						let flippedKeyframes = originalKeyframes;
						let flippedEases = originalEase;
						if (isFlipping) {
							flippedKeyframes = [...originalKeyframes].reverse();
							if (repeatType === "reverse") flippedEases = [...originalEase].reverse().map((e) => typeof e === "function" ? /* @__PURE__ */ reverseEasing(e) : e);
						}
						for (let repeatIndex = 0; repeatIndex < repeat; repeatIndex++) {
							const isFlipped = isFlipping && repeatIndex % 2 === 0;
							const iterKeyframes = isFlipped ? flippedKeyframes : originalKeyframes;
							const iterEase = isFlipped ? flippedEases : originalEase;
							const iterStartOffset = (repeatIndex + 1) * (1 + repeatDelayUnits);
							/**
							* If repeatDelay is set, hold the previous iteration's
							* final value through the delay by inserting a keyframe
							* at the moment the next iteration begins.
							*/
							if (repeatDelayUnits > 0) {
								valueKeyframesAsList.push(valueKeyframesAsList[valueKeyframesAsList.length - 1]);
								times.push(iterStartOffset);
								ease.push("linear");
							}
							valueKeyframesAsList.push(...iterKeyframes);
							for (let keyframeIndex = 0; keyframeIndex < iterKeyframes.length; keyframeIndex++) {
								times.push(originalTimes[keyframeIndex] + iterStartOffset);
								ease.push(keyframeIndex === 0 ? "linear" : /* @__PURE__ */ getEasingForSegment(iterEase, keyframeIndex - 1));
							}
						}
						normalizeTimes(times, repeat, repeatDelayUnits);
					}
					const targetTime = startTime + duration;
					/**
					* Add keyframes, mapping offsets to absolute time.
					*/
					addKeyframes(valueSequence, valueKeyframesAsList, ease, times, startTime, targetTime);
					maxDuration = Math.max(calculatedDelay + duration, maxDuration);
					totalDuration = Math.max(targetTime, totalDuration);
				};
				if (isMotionValue(subject)) {
					const subjectSequence = getSubjectSequence(subject, sequences);
					resolveValueSequence(keyframes, transition, getValueSequence("default", subjectSequence));
				} else {
					const subjects = resolveSubjects(subject, keyframes, scope, elementCache);
					const numSubjects = subjects.length;
					/**
					* For every element in this segment, process the defined values.
					*/
					for (let subjectIndex = 0; subjectIndex < numSubjects; subjectIndex++) {
						/**
						* Cast necessary, but we know these are of this type
						*/
						keyframes = keyframes;
						transition = transition;
						const thisSubject = subjects[subjectIndex];
						const subjectSequence = getSubjectSequence(thisSubject, sequences);
						for (const key in keyframes) resolveValueSequence(keyframes[key], getValueTransition(transition, key), getValueSequence(key, subjectSequence), subjectIndex, numSubjects);
					}
				}
				prevTime = currentTime;
				currentTime += maxDuration;
				sequenceEnd = Math.max(sequenceEnd, currentTime);
			}
			return sequenceEnd;
		};
		resolveSequence(sequence, 0);
		if (info) {
			info.duration = totalDuration;
			info.labels = timeLabels;
		}
		/**
		* Exclude `type` from defaultTransition since springs have been
		* converted to duration-based easing functions in resolveValueSequence.
		* Including `type: "spring"` would cause JSAnimation to error when
		* the merged keyframes array has more than 2 keyframes.
		*/
		const { type: _type } = defaultTransition, remainingDefaultTransition = _objectWithoutProperties(defaultTransition, _excluded3);
		/**
		* For every element and value combination create a new animation.
		*/
		sequences.forEach((valueSequences, element) => {
			for (const key in valueSequences) {
				const valueSequence = valueSequences[key];
				/**
				* Arrange all the keyframes in ascending time order.
				*/
				valueSequence.sort(compareByTime);
				const keyframes = [];
				const valueOffset = [];
				const valueEasing = [];
				/**
				* For each keyframe, translate absolute times into
				* relative offsets based on the total duration of the timeline.
				*/
				for (let i = 0; i < valueSequence.length; i++) {
					const { at, value, easing } = valueSequence[i];
					keyframes.push(value);
					valueOffset.push(/* @__PURE__ */ progress(0, totalDuration, at));
					valueEasing.push(easing || "easeOut");
				}
				/**
				* If the first keyframe doesn't land on offset: 0
				* provide one by duplicating the initial keyframe. This ensures
				* it snaps to the first keyframe when the animation starts.
				*/
				if (valueOffset[0] !== 0) {
					valueOffset.unshift(0);
					keyframes.unshift(keyframes[0]);
					valueEasing.unshift(defaultSegmentEasing);
				}
				/**
				* If the last keyframe doesn't land on offset: 1
				* provide one with a null wildcard value. This will ensure it
				* stays static until the end of the animation.
				*/
				if (valueOffset[valueOffset.length - 1] !== 1) {
					valueOffset.push(1);
					keyframes.push(null);
				}
				if (!animationDefinitions.has(element)) animationDefinitions.set(element, {
					keyframes: {},
					transition: {}
				});
				const definition = animationDefinitions.get(element);
				definition.keyframes[key] = keyframes;
				definition.transition[key] = _objectSpread2(_objectSpread2({}, remainingDefaultTransition), {}, {
					duration: totalDuration,
					ease: valueEasing,
					times: valueOffset,
					mixer: valueSequence.mixer || defaultTransition.mixer
				}, sequenceTransition);
			}
		});
		return animationDefinitions;
	}
	function getSubjectSequence(subject, sequences) {
		!sequences.has(subject) && sequences.set(subject, {});
		return sequences.get(subject);
	}
	function getValueSequence(name, sequences) {
		if (!sequences[name]) sequences[name] = [];
		return sequences[name];
	}
	function keyframesAsList(keyframes) {
		return Array.isArray(keyframes) ? keyframes : [keyframes];
	}
	function getValueTransition(transition, key) {
		return transition && transition[key] ? _objectSpread2(_objectSpread2({}, transition), transition[key]) : _objectSpread2({}, transition);
	}
	var isNumber = (keyframe) => typeof keyframe === "number";
	var isNumberKeyframesArray = (keyframes) => keyframes.every(isNumber);
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/animation/animate/subject.mjs
	function isSingleValue(subject, keyframes) {
		return isMotionValue(subject) || typeof subject === "number" || typeof subject === "string" && !isDOMKeyframes(keyframes);
	}
	/**
	* Implementation
	*/
	function animateSubject(subject, keyframes, options, scope) {
		const animations = [];
		if (isSingleValue(subject, keyframes)) animations.push(animateSingleValue(subject, isDOMKeyframes(keyframes) ? keyframes.default || keyframes : keyframes, options ? options.default || options : options));
		else {
			if (subject == null) return animations;
			const subjects = resolveSubjects(subject, keyframes, scope);
			const numSubjects = subjects.length;
			process.env.NODE_ENV !== "production" && invariant(Boolean(numSubjects), "No valid elements provided.", "no-valid-elements");
			for (let i = 0; i < numSubjects; i++) {
				const thisSubject = subjects[i];
				const transition = _objectSpread2({}, options);
				/**
				* Resolve stagger function if provided.
				*/
				if ("delay" in transition && typeof transition.delay === "function") transition.delay = transition.delay(i, numSubjects);
				if (thisSubject instanceof Element)
 /**
				* An element already owned by a VisualElement (a <motion.*>
				* component or animateLayout()) animates its values so they
				* share one renderer. Anything else is driven through
				* styleEffect (or svgEffect) and the DOM keyframe resolver,
				* without creating a VisualElement.
				*/
				animations.push(...animateElement(thisSubject, keyframes, transition, visualElementStore.get(thisSubject)));
				else {
					var _findEffect;
					/**
					* Registered effects (animate.addEffect) claim non-DOM
					* subjects before we fall back to writing plain properties.
					*/
					animations.push(...animateEffectSubject((_findEffect = findEffect(thisSubject)) !== null && _findEffect !== void 0 ? _findEffect : propEffect, thisSubject, keyframes, transition));
				}
			}
		}
		return animations;
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/animation/animate/sequence.mjs
	function animateSequence(sequence, options, scope, info) {
		var _options$reduceMotion, _options$defaultTrans;
		const animations = [];
		const animationDefinitions = createAnimationsFromSequence(sequence.map((segment) => {
			if (Array.isArray(segment) && typeof segment[0] === "function") {
				const callback = segment[0];
				const mv = motionValue(0);
				mv.on("change", callback);
				if (segment.length === 1) return [mv, [0, 1]];
				else if (segment.length === 2) return [
					mv,
					[0, 1],
					segment[1]
				];
				else return [
					mv,
					segment[1],
					segment[2]
				];
			}
			return segment;
		}), options, scope, { spring }, info);
		/**
		* Transitions are made per value, but reduceMotion is read from the
		* top level. animate() resolves it into options, and the default
		* transition covers timelines made directly.
		*/
		const reduceMotion = (_options$reduceMotion = options === null || options === void 0 ? void 0 : options.reduceMotion) !== null && _options$reduceMotion !== void 0 ? _options$reduceMotion : options === null || options === void 0 || (_options$defaultTrans = options.defaultTransition) === null || _options$defaultTrans === void 0 ? void 0 : _options$defaultTrans.reduceMotion;
		animationDefinitions.forEach(({ keyframes, transition }, subject) => {
			animations.push(...animateSubject(subject, keyframes, _objectSpread2(_objectSpread2({}, transition), {}, { reduceMotion })));
		});
		return animations;
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/animation/timeline/index.mjs
	var _excluded$3 = [
		"defaultTransition",
		"onComplete",
		"onUpdate",
		"onRepeat",
		"onReverseComplete",
		"autoplay",
		"scope"
	];
	var markerId = 0;
	/**
	* Split a time across repeats into its repeat and the playhead position in
	* the sequence. A time on a repeat boundary is the end of the repeat
	* before it, as it is for the clock's value. With `index`, join a position
	* in that repeat back into a time. Mirrored and reversed repeats play
	* every other repeat backwards.
	*/
	function inRepeat({ repeat = 0, repeatDelay = 0, repeatType = "loop", delay = 0 }, duration, time, index) {
		const cycle = duration + repeatDelay;
		const isSplit = index === void 0;
		if (isSplit) {
			const t = Math.max(0, time - delay);
			index = cycle && t > 0 ? Math.min(repeat, Math.ceil(t / cycle - 1e-9) - 1) : 0;
			time = Math.min(t - index * cycle, duration);
		}
		if (repeatType !== "loop" && index % 2) time = duration - time;
		return [index, isSplit ? time : delay + index * cycle + time];
	}
	/**
	* Copy a segment with a new `at`, adding a transition if it has none.
	*/
	function withAt(segment, at) {
		const copy = [...segment];
		const i = typeof copy[0] === "function" ? Math.max(1, copy.length - 1) : 2;
		copy[i] = _objectSpread2(_objectSpread2({}, copy[i]), {}, { at });
		return copy;
	}
	var label = (name, at) => at === void 0 ? name : {
		name,
		at
	};
	/**
	* Rewind to the start and stop, so every value is back at the value it
	* started from and the next build reads those values as its origin.
	*/
	function rewind(animation) {
		animation.pause();
		animation.time = 0;
		animation.stop();
	}
	/**
	* A sequence that can be changed after it's created. Segments, labels,
	* callbacks, pauses and other timelines can be added, moved and removed
	* at any point, including while it plays.
	*
	* Changes are batched and applied once per microtask. Each change
	* rebuilds the underlying animations from the timeline's starting
	* values, then restores the playhead, speed and play state, so changes
	* made while playing take effect without a jump.
	*/
	var Timeline = class Timeline {
		/**
		* `animations` are already running animations of `items`, as
		* animate() makes them. The timeline plays these until it's first
		* changed, so it costs nothing over the animations themselves until
		* then.
		*/
		constructor(items = [], options = {}, animations) {
			this.options = options;
			this.entries = [];
			/**
			* The repeat the playhead is in, to detect when it starts another.
			*/
			this.repeatIndex = 0;
			this.prevTime = 0;
			this.markers = [];
			this.labels = /* @__PURE__ */ new Map();
			this.totalDuration = 0;
			this.isDirty = false;
			this.isDone = false;
			this.isRebuilding = false;
			this.playbackSpeed = 1;
			/**
			* The scopeMotion() scope this was created in. Rebuilds run in it, so
			* selectors resolve in its root and cancel() restores what they
			* animate.
			*/
			this.motionScope = activeScope.current;
			/**
			* Set when the scope stops, so later changes don't restart it.
			*/
			this.isKilled = false;
			/**
			* True while this plays the animations it was created with, before
			* any change compiles it as a sequence.
			*/
			this.isWrapped = false;
			this.stop = () => {
				var _this$group;
				this.flush();
				(_this$group = this.group) === null || _this$group === void 0 || _this$group.stop();
			};
			this.isPaused = options.autoplay === false;
			this.newFinished();
			items.forEach((item) => this.add(item));
			if (animations) {
				this.isDirty = false;
				this.isWrapped = true;
				this.group = new GroupAnimationWithThen(animations);
				this.watch();
			} else {
				/**
				* Build now, like animate(), so selectors resolve while a
				* scope is attached. Later changes are batched.
				*/
				this.invalidate();
				this.flush();
			}
		}
		/**
		* Add a segment, label or timeline. `at` overrides any `at` already
		* on the segment. The item itself is the handle for `move()` and
		* `remove()`.
		*/
		add(item, at) {
			if (item instanceof Timeline) item.adopt(this);
			return this.push({
				item,
				at
			});
		}
		/**
		* Fire a callback when the playhead crosses `at`, in either direction.
		* It receives the direction: 1 forwards, -1 backwards.
		*/
		call(callback, at) {
			return this.push({
				item: callback,
				at,
				marker: {
					name: "_m" + markerId++,
					time: 0,
					callback
				}
			});
		}
		/**
		* Pause when the playhead reaches `at`.
		*/
		addPause(at, callback) {
			return this.push({
				item: callback || {},
				at,
				marker: {
					name: "_m" + markerId++,
					time: 0,
					callback,
					pause: true
				}
			});
		}
		/**
		* Change where an item starts.
		*/
		move(item, at) {
			this.entries.forEach((entry) => {
				if (entry.item === item) entry.at = at;
			});
			return this.invalidate();
		}
		/**
		* Remove a segment, label, callback or timeline.
		*/
		remove(item) {
			if (item instanceof Timeline) item.parent = void 0;
			this.entries = this.entries.filter((entry) => entry.item !== item);
			return this.invalidate();
		}
		clear() {
			this.entries = [];
			return this.invalidate();
		}
		/**
		* The time of a label in seconds, or `undefined` if there's no label
		* with this name.
		*/
		getLabelTime(name) {
			this.flush();
			return this.labels.get(name);
		}
		/**
		* Jump to a time in seconds or a label.
		*/
		seek(position) {
			this.time = this.resolve(position);
			return this;
		}
		/**
		* Play forwards or backwards to a time or label, then pause there.
		*/
		playTo(position) {
			const stopAt = this.resolve(position);
			const duration = this.iterationDuration;
			/**
			* A repeating timeline plays to the position in the repeat it's
			* already in, rather than all the way back to the first.
			*/
			const time = this.time;
			const [index] = inRepeat(this.options, duration, time);
			const target = inRepeat(this.options, duration, stopAt, index)[1];
			const speed = Math.abs(this.speed);
			this.speed = target < time ? -speed : speed;
			this.stopAt = stopAt;
			this.clock || this.invalidate();
			this.play();
			return this;
		}
		reverse() {
			this.speed = -this.speed;
			this.play();
			return this;
		}
		get progress() {
			return this.duration ? this.time / this.duration : 0;
		}
		set progress(progress) {
			this.time = progress * this.duration;
		}
		get time() {
			var _this$active$time, _this$active;
			return (_this$active$time = (_this$active = this.active()) === null || _this$active === void 0 ? void 0 : _this$active.time) !== null && _this$active$time !== void 0 ? _this$active$time : 0;
		}
		set time(time) {
			this.flush();
			this.prevTime = time;
			this.group && (this.group.time = time);
			this.repeatIndex = this.currentRepeat();
		}
		get speed() {
			return this.playbackSpeed;
		}
		set speed(speed) {
			this.playbackSpeed = speed;
			this.group && (this.group.speed = speed);
		}
		get duration() {
			this.flush();
			return this.isWrapped ? this.group.duration : this.totalDuration;
		}
		get iterationDuration() {
			this.flush();
			return this.isWrapped ? this.group.iterationDuration : this.totalDuration;
		}
		get state() {
			var _this$active$state, _this$active2;
			return (_this$active$state = (_this$active2 = this.active()) === null || _this$active2 === void 0 ? void 0 : _this$active2.state) !== null && _this$active$state !== void 0 ? _this$active$state : "idle";
		}
		get startTime() {
			var _this$active$startTim, _this$active3;
			return (_this$active$startTim = (_this$active3 = this.active()) === null || _this$active3 === void 0 ? void 0 : _this$active3.startTime) !== null && _this$active$startTim !== void 0 ? _this$active$startTim : null;
		}
		play() {
			var _this$group2;
			this.flush();
			this.isPaused = false;
			(_this$group2 = this.group) === null || _this$group2 === void 0 || _this$group2.play();
			/**
			* Watch after playing, so it waits for the restarted animations
			* rather than the ones that already finished.
			*/
			if (this.isDone) {
				this.newFinished();
				this.watch();
			}
		}
		pause() {
			var _this$group3;
			this.flush();
			this.isPaused = true;
			(_this$group3 = this.group) === null || _this$group3 === void 0 || _this$group3.pause();
		}
		cancel() {
			var _this$group4;
			this.flush();
			(_this$group4 = this.group) === null || _this$group4 === void 0 || _this$group4.cancel();
		}
		complete() {
			var _this$group5;
			this.flush();
			(_this$group5 = this.group) === null || _this$group5 === void 0 || _this$group5.complete();
		}
		attachTimeline(timeline) {
			var _this$group6;
			this.flush();
			this.scrollTimeline = timeline;
			this.detachScroll = (_this$group6 = this.group) === null || _this$group6 === void 0 ? void 0 : _this$group6.attachTimeline(timeline);
			return () => {
				var _this$detachScroll;
				this.scrollTimeline = void 0;
				(_this$detachScroll = this.detachScroll) === null || _this$detachScroll === void 0 || _this$detachScroll.call(this);
			};
		}
		then(onResolve, onReject) {
			return this.finished.then(onResolve, onReject);
		}
		/**
		* The current animations, if any are running. Skipped animations
		* (skipAnimations, reduced motion) can leave the group empty.
		*/
		active() {
			var _this$group7;
			this.flush();
			return ((_this$group7 = this.group) === null || _this$group7 === void 0 ? void 0 : _this$group7.animations.length) ? this.group : void 0;
		}
		push(entry) {
			this.entries.push(entry);
			return this.invalidate();
		}
		/**
		* Schedule a rebuild. A nested timeline passes changes up, as it's
		* built as part of its parent.
		*/
		invalidate() {
			if (this.parent) this.parent.invalidate();
			else if (!this.isDirty) {
				this.isDirty = true;
				queueMicrotask(() => this.flush());
			}
			return this;
		}
		/**
		* Apply pending changes now, so reads straight after a change
		* reflect it.
		*/
		flush() {
			this.isDirty && !this.parent && !this.isKilled && this.build();
		}
		adopt(parent) {
			if (this.group) {
				rewind(this.group);
				this.group = void 0;
			}
			this.isDirty = false;
			this.parent = parent;
		}
		build() {
			var _playback$duration;
			const prevDuration = this.isWrapped ? this.group.iterationDuration : this.totalDuration;
			this.isDirty = false;
			this.isWrapped = false;
			const prev = this.group;
			let time = 0;
			if (prev) {
				this.isRebuilding = true;
				if (this.scrollTimeline) {
					var _this$detachScroll2;
					/**
					* Scroll-linked animations can't be seeked in seconds.
					* Cancelling also returns them to their starting values,
					* and the new build is attached to scroll instead.
					*/
					(_this$detachScroll2 = this.detachScroll) === null || _this$detachScroll2 === void 0 || _this$detachScroll2.call(this);
					prev.cancel();
				} else {
					time = prev.animations.length ? prev.time : 0;
					rewind(prev);
				}
				this.isRebuilding = false;
			}
			const _this$options = this.options, { defaultTransition, onComplete, onUpdate, onRepeat, onReverseComplete, autoplay, scope } = _this$options, options = _objectWithoutProperties(_this$options, _excluded$3);
			/**
			* Inherit MotionConfig settings from a useAnimate() scope.
			*/
			const playback = {};
			if ((scope === null || scope === void 0 ? void 0 : scope.reduceMotion) !== void 0) playback.reduceMotion = scope.reduceMotion;
			if ((scope === null || scope === void 0 ? void 0 : scope.skipAnimations) !== void 0) playback.skipAnimations = scope.skipAnimations;
			Object.assign(playback, options);
			const markers = /* @__PURE__ */ new Map();
			const info = {};
			const prevScope = activeScope.current;
			activeScope.current = this.motionScope;
			let animations;
			try {
				animations = animateSequence(this.toSequence(markers), _objectSpread2({ defaultTransition }, playback), scope, info);
			} finally {
				activeScope.current = prevScope;
			}
			const labels = info.labels;
			let duration = (_playback$duration = playback.duration) !== null && _playback$duration !== void 0 ? _playback$duration : info.duration;
			/**
			* A `duration` option stretches every animation to fit, so scale
			* label and marker times to match.
			*/
			const scale = info.duration ? duration / info.duration : 1;
			labels.forEach((time, name) => labels.set(name, time * scale));
			/**
			* Markers are resolved as labels. Move them out of the label map
			* and extend the duration to reach any marker past the end.
			*/
			this.markers = [];
			markers.forEach((marker, name) => {
				marker.time = labels.get(name);
				labels.delete(name);
				duration = Math.max(duration, marker.time);
				this.markers.push(marker);
			});
			this.markers.sort((a, b) => a.time - b.time);
			this.labels = labels;
			this.totalDuration = duration;
			/**
			* Callbacks, pauses and playTo() watch a linear clock. Without
			* them, the timeline is only its animations.
			*/
			this.clock = this.clockAnimation = void 0;
			if (this.markers.length || this.stopAt !== void 0 || onUpdate || onRepeat) {
				const clock = this.clock = motionValue(0);
				clock.on("change", (t) => clock === this.clock && this.onClock(t));
				animations.unshift(this.clockAnimation = animateSingleValue(clock, [0, duration], _objectSpread2(_objectSpread2({}, playback), {}, {
					duration,
					ease: "linear"
				})));
			}
			const group = this.group = new GroupAnimationWithThen(animations);
			/**
			* Keep the playhead in the same repeat and at the same position,
			* so changing a repeating timeline doesn't jump it.
			*/
			const { delay = 0, repeat = 0, repeatDelay = 0 } = this.options;
			const [index, position] = inRepeat(this.options, prevDuration, time);
			if (time > delay) time = inRepeat(this.options, duration, Math.min(position, duration), index)[1];
			if (this.isDone && time < delay + (repeat + 1) * (duration + repeatDelay) - repeatDelay) this.newFinished();
			if (this.scrollTimeline) this.detachScroll = group.attachTimeline(this.scrollTimeline);
			else {
				group.speed = this.playbackSpeed;
				if (this.isPaused) group.pause();
				if (time) group.time = time;
			}
			this.repeatIndex = this.currentRepeat();
			/**
			* Treat a start from 0 as coming from just before it, so markers
			* at 0 fire.
			*/
			this.prevTime = time || -1;
			this.watch();
		}
		toSequence(markers) {
			return this.entries.map(({ item, at, marker }) => {
				if (marker) {
					markers.set(marker.name, marker);
					return label(marker.name, at);
				}
				if (item instanceof Timeline) return {
					sequence: item.toSequence(markers),
					at
				};
				if (typeof item === "string") return label(item, at);
				if (at === void 0) return item;
				return Array.isArray(item) ? withAt(item, at) : _objectSpread2(_objectSpread2({}, item), {}, { at });
			});
		}
		resolve(position) {
			var _calcLabelTime;
			this.flush();
			return typeof position === "number" ? position : (_calcLabelTime = calcLabelTime(position, this.labels)) !== null && _calcLabelTime !== void 0 ? _calcLabelTime : this.time;
		}
		/**
		* The repeat the clock is in, from its time across all repeats.
		*/
		currentRepeat() {
			var _this$clockAnimation$, _this$clockAnimation;
			return inRepeat(this.options, this.totalDuration, (_this$clockAnimation$ = (_this$clockAnimation = this.clockAnimation) === null || _this$clockAnimation === void 0 ? void 0 : _this$clockAnimation.time) !== null && _this$clockAnimation$ !== void 0 ? _this$clockAnimation$ : 0)[0];
		}
		onClock(time) {
			let prevTime = this.prevTime;
			this.prevTime = time;
			if (this.isRebuilding) return;
			const { onUpdate, onRepeat, repeatType = "loop" } = this.options;
			onUpdate === null || onUpdate === void 0 || onUpdate(time);
			/**
			* A frame can cross any number of repeats. Finish crossing each
			* repeat it leaves, then cross the next from its edge. A loop
			* starts each repeat from the same edge. The others turn around.
			*/
			const repeatIndex = this.currentRepeat();
			const step = repeatIndex > this.repeatIndex ? 1 : -1;
			while (repeatIndex !== this.repeatIndex) {
				const isForward = this.speed > 0 === (repeatType === "loop" || !(this.repeatIndex % 2));
				const edge = isForward ? this.totalDuration : 0;
				if (this.cross(prevTime, edge)) return;
				this.repeatIndex += step;
				onRepeat === null || onRepeat === void 0 || onRepeat();
				prevTime = repeatType === "loop" ? isForward ? -1 : Infinity : edge;
			}
			this.cross(prevTime, time);
		}
		/**
		* Fire markers between two playhead times. Returns `true` if it
		* paused.
		*/
		cross(from, to) {
			if (from === to) return;
			const isForward = to > from;
			const crossed = (t) => isForward ? t > from && t <= to : t < from && t >= to;
			const markers = isForward ? this.markers : [...this.markers].reverse();
			for (const marker of markers) {
				var _marker$callback;
				if (!crossed(marker.time)) continue;
				(_marker$callback = marker.callback) === null || _marker$callback === void 0 || _marker$callback.call(marker, isForward ? 1 : -1);
				if (marker.pause) return this.pauseAt(marker.time);
			}
			if (this.stopAt !== void 0 && crossed(this.stopAt)) {
				this.pauseAt(this.stopAt);
				this.stopAt = void 0;
				return true;
			}
		}
		/**
		* Pause at a playhead position in the current repeat.
		*/
		pauseAt(position) {
			this.pause();
			this.time = inRepeat(this.options, this.totalDuration, position, this.repeatIndex)[1];
			return true;
		}
		watch() {
			const group = this.group;
			group.finished.then(() => {
				if (group !== this.group || this.isDone) return;
				this.isDone = true;
				const { onComplete, onReverseComplete } = this.options;
				/**
				* Without onReverseComplete, onComplete fires in either
				* direction, as it does for a single animation.
				*/
				const callback = this.speed < 0 && onReverseComplete || onComplete;
				/**
				* Resolve this run's promise, even if the callback plays the
				* timeline again and so makes a new one.
				*/
				const resolve = this.resolveFinished;
				callback === null || callback === void 0 || callback();
				resolve();
			});
		}
		newFinished() {
			var _this$motionScope;
			this.isDone = false;
			this.finished = new Promise((resolve) => {
				this.resolveFinished = resolve;
			});
			/**
			* Stay in the scopeMotion() scope this was created in, and the
			* useAnimate() scope, while playing. Each replay, including a
			* change that restarts a finished timeline, registers again.
			*/
			const { scope } = this.options;
			const remove = (_this$motionScope = this.motionScope) === null || _this$motionScope === void 0 ? void 0 : _this$motionScope.add(() => {
				this.isKilled = true;
				this.stop();
			});
			scope === null || scope === void 0 || scope.animations.push(this);
			this.finished.then(() => {
				remove === null || remove === void 0 || remove();
				scope && removeItem(scope.animations, this);
			});
		}
	};
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/animation/animate/index.mjs
	var _excluded$2 = ["onComplete"];
	/**
	* A sequence has at least one segment or nested sequence. Labels alone
	* are never a sequence, as an array of strings isn't a subject either.
	*/
	function isSequence(value) {
		return Array.isArray(value) && value.some((item) => Array.isArray(item) || (item === null || item === void 0 ? void 0 : item.sequence));
	}
	/**
	* Creates an animation function that is optionally scoped
	* to a specific element.
	*/
	function createScopedAnimate(options = {}) {
		const { scope, reduceMotion, skipAnimations } = options;
		/**
		* Implementation
		*/
		function scopedAnimate(subjectOrSequence, optionsOrKeyframes, options) {
			var _activeScope$current;
			const scopeTransition = (_activeScope$current = activeScope.current) === null || _activeScope$current === void 0 ? void 0 : _activeScope$current.transition;
			const inherited = {};
			if (reduceMotion !== void 0) inherited.reduceMotion = reduceMotion;
			if (skipAnimations !== void 0) inherited.skipAnimations = skipAnimations;
			let timeline;
			if (isSequence(subjectOrSequence)) {
				var _ref, _optionsOrKeyframes$r, _sequenceOptions$defa;
				const sequenceOptions = _objectSpread2(_objectSpread2(_objectSpread2({}, inherited), optionsOrKeyframes), {}, { scope });
				if (scopeTransition) sequenceOptions.defaultTransition = _objectSpread2(_objectSpread2({}, scopeTransition), sequenceOptions.defaultTransition);
				/**
				* Resolve reduceMotion in the same order as a single
				* animation: options, then the default transition (which
				* includes the scope's), then useAnimate()'s.
				*/
				sequenceOptions.reduceMotion = (_ref = (_optionsOrKeyframes$r = optionsOrKeyframes === null || optionsOrKeyframes === void 0 ? void 0 : optionsOrKeyframes.reduceMotion) !== null && _optionsOrKeyframes$r !== void 0 ? _optionsOrKeyframes$r : (_sequenceOptions$defa = sequenceOptions.defaultTransition) === null || _sequenceOptions$defa === void 0 ? void 0 : _sequenceOptions$defa.reduceMotion) !== null && _ref !== void 0 ? _ref : reduceMotion;
				timeline = new Timeline(subjectOrSequence, sequenceOptions);
			} else {
				const _ref2 = options || {}, { onComplete } = _ref2, rest = _objectWithoutProperties(_ref2, _excluded$2);
				const transition = _objectSpread2(_objectSpread2(_objectSpread2({}, inherited), scopeTransition), rest);
				/**
				* Play the animations directly, and only compile them as a
				* sequence if the timeline is changed. Values animated from a
				* number are animated via their onUpdate callback instead.
				*/
				const { onUpdate } = rest;
				timeline = new Timeline([typeof subjectOrSequence === "number" || typeof subjectOrSequence === "string" && (typeof optionsOrKeyframes === "string" || Array.isArray(optionsOrKeyframes)) ? [
					onUpdate || (() => {}),
					Array.isArray(optionsOrKeyframes) ? optionsOrKeyframes : [subjectOrSequence, optionsOrKeyframes],
					_objectSpread2(_objectSpread2({}, transition), {}, { onUpdate: void 0 })
				] : [
					subjectOrSequence,
					optionsOrKeyframes,
					transition
				]], _objectSpread2(_objectSpread2({}, inherited), {}, {
					onComplete,
					scope
				}), animateSubject(subjectOrSequence, optionsOrKeyframes, transition, scope));
			}
			return timeline;
		}
		return scopedAnimate;
	}
	var animate = /* @__PURE__ */ Object.assign(/* @__PURE__ */ createScopedAnimate(), {
		/**
		* Register an effect so `animate()` can animate the subjects it
		* claims, for instance `animate.addEffect(threeEffect)`. The most
		* recently added effect is tested first. DOM elements are always
		* animated directly.
		*/
		addEffect,
		removeEffect
	});
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/render/dom/scroll/info.mjs
	/**
	* A time in milliseconds, beyond which we consider the scroll velocity to be 0.
	*/
	var maxElapsed = 50;
	var createAxisInfo = () => ({
		current: 0,
		offset: [],
		progress: 0,
		scrollLength: 0,
		targetOffset: 0,
		targetLength: 0,
		containerLength: 0,
		velocity: 0
	});
	var createScrollInfo = () => ({
		time: 0,
		x: createAxisInfo(),
		y: createAxisInfo()
	});
	/**
	* Also iterated with for...in as the list of axes.
	*/
	var axisKeys = {
		x: {
			length: "Width",
			position: "Left"
		},
		y: {
			length: "Height",
			position: "Top"
		}
	};
	var styles = /* @__PURE__ */ new WeakMap();
	/**
	* Whether an axis scrolls from its end, which browsers report as a scroll
	* position running from 0 to -scrollLength (#3340). This is read from style
	* rather than the sign of the scroll position, as elastic overscroll pushes
	* the position past 0 in either kind of axis (#3791).
	*/
	function isReversed(element, axisName) {
		/**
		* The viewport takes its writing mode and direction from <body>, which
		* not every browser reflects in the root element's computed style. It
		* doesn't adopt the root element's flex layout.
		*/
		const isRoot = element === document.scrollingElement;
		const source = isRoot && document.body || element;
		let style = styles.get(source);
		if (!style) styles.set(source, style = getComputedStyle(source));
		const { writingMode, flexDirection } = style;
		const isInline = axisName === "x" !== /^[vs]/.test(writingMode);
		return (isInline ? style.direction === "rtl" !== (writingMode === "sideways-lr") : writingMode.endsWith("rl")) !== (!isRoot && style.display.includes("flex") && (isInline !== (flexDirection[0] === "c") ? flexDirection : style.flexWrap).endsWith("reverse"));
	}
	function updateAxisInfo(element, axisName, info, time) {
		const axis = info[axisName];
		const { length, position } = axisKeys[axisName];
		const prev = axis.current;
		const prevTime = info.time;
		const scrollPosition = element[`scroll${position}`];
		axis.current = isReversed(element, axisName) ? -scrollPosition || 0 : scrollPosition;
		axis.containerLength = element[`client${length}`];
		axis.targetLength = element[`scroll${length}`];
		axis.scrollLength = axis.targetLength - axis.containerLength;
		axis.offset.length = 0;
		axis.offset[0] = 0;
		axis.offset[1] = axis.scrollLength;
		axis.progress = clamp(0, 1, /* @__PURE__ */ progress(0, axis.scrollLength, axis.current));
		const elapsed = time - prevTime;
		axis.velocity = elapsed > maxElapsed ? 0 : /* @__PURE__ */ velocityPerSecond(axis.current - prev, elapsed);
	}
	/**
	* Measures a scroll container. Runs once per container per frame; every
	* handler on that container derives its info from the result.
	*/
	function updateScrollInfo(element, info, time) {
		for (const axis in axisKeys) updateAxisInfo(element, axis, info, time);
		info.time = time;
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/render/dom/scroll/offsets/edge.mjs
	var namedEdges = {
		start: 0,
		center: .5,
		end: 1
	};
	function resolveEdge(edge, length, inset = 0) {
		let delta = 0;
		/**
		* If we have this edge defined as a preset, replace the definition
		* with the numerical value.
		*/
		if (edge in namedEdges) edge = namedEdges[edge];
		/**
		* Handle unit values
		*/
		if (typeof edge === "string") {
			const asNumber = parseFloat(edge);
			if (edge.endsWith("px")) delta = asNumber;
			else if (edge.endsWith("%")) edge = asNumber / 100;
			else if (edge.endsWith("vw")) delta = asNumber / 100 * document.documentElement.clientWidth;
			else if (edge.endsWith("vh")) delta = asNumber / 100 * document.documentElement.clientHeight;
			else edge = asNumber;
		}
		/**
		* If the edge is defined as a number, handle as a progress value.
		*/
		if (typeof edge === "number") delta = length * edge;
		return inset + delta;
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/render/dom/scroll/offsets/offset.mjs
	var defaultOffset = [0, 0];
	function resolveOffset(offset, containerLength, targetLength, targetInset) {
		let offsetDefinition = Array.isArray(offset) ? offset : defaultOffset;
		let targetPoint = 0;
		let containerPoint = 0;
		if (typeof offset === "number")
 /**
		* If we're provided offset: [0, 0.5, 1] then each number x should become
		* [x, x], so we default to the behaviour of mapping 0 => 0 of both target
		* and container etc.
		*/
		offsetDefinition = [offset, offset];
		else if (typeof offset === "string") {
			offset = offset.trim();
			if (offset.includes(" ")) offsetDefinition = offset.split(" ");
			else
 /**
			* If we're provided a definition like "100px" then we want to apply
			* that only to the top of the target point, leaving the container at 0.
			* Whereas a named offset like "end" should be applied to both.
			*/
			offsetDefinition = [offset, namedEdges[offset] ? offset : `0`];
		}
		targetPoint = resolveEdge(offsetDefinition[0], targetLength, targetInset);
		containerPoint = resolveEdge(offsetDefinition[1], containerLength);
		return targetPoint - containerPoint;
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/render/dom/scroll/offsets/presets.mjs
	var ScrollOffset = { All: [[0, 0], [1, 1]] };
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/render/dom/scroll/offsets/index.mjs
	/**
	* Resolved offsets map to evenly spaced progress values, so progress is
	* derived from the segment index rather than building an interpolator.
	*/
	function offsetsToProgress(offsets, v) {
		const n = offsets.length - 1;
		if (n < 1) return 0;
		const reverse = offsets[0] > offsets[n];
		const at = (i) => offsets[reverse ? n - i : i];
		/**
		* Matches interpolate(), which checks for a zero-length first range
		* before reversing descending offsets.
		*/
		if (offsets[0] === offsets[1] && v < at(0)) return reverse ? 1 : 0;
		let i = 0;
		while (i < n - 1 && v >= at(i + 1)) i++;
		const p = (i + /* @__PURE__ */ progress(at(i), at(i + 1), v)) / n;
		return reverse ? 1 - p : p;
	}
	/**
	* Resolves offsets on both axes, as useScroll reports the target's progress
	* on each (#2546). `axis` only picks which progress scroll() reports.
	*/
	function resolveOffsets(info, { offset: offsetDefinition = ScrollOffset.All }) {
		for (const axis in axisKeys) {
			const axisInfo = info[axis];
			/**
			* Reset the length of the resolved offset array rather than creating a new one.
			*/
			axisInfo.offset.length = 0;
			/**
			* Populate the offset array by resolving the user's offset definition into
			* a list of pixel scroll offsets.
			*/
			for (let i = 0; i < offsetDefinition.length; i++) axisInfo.offset[i] = resolveOffset(offsetDefinition[i], axisInfo.containerLength, axisInfo.targetLength, axisInfo.targetOffset);
			axisInfo.progress = clamp(0, 1, offsetsToProgress(axisInfo.offset, axisInfo.current));
		}
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/render/dom/scroll/offsets/inset.mjs
	function calcInset(element, container) {
		const inset = {
			x: 0,
			y: 0
		};
		let current = element;
		while (current && current !== container) if (isHTMLElement(current)) {
			inset.x += current.offsetLeft;
			inset.y += current.offsetTop;
			current = current.offsetParent;
		} else if (current.tagName === "svg") {
			/**
			* This isn't an ideal approach to measuring the offset of <svg /> tags.
			* It would be preferable, given they behave like HTMLElements in most ways
			* to use offsetLeft/Top. But these don't exist on <svg />. Likewise we
			* can't use .getBBox() like most SVG elements as these provide the offset
			* relative to the SVG itself, which for <svg /> is usually 0x0.
			*/
			const svgBoundingBox = current.getBoundingClientRect();
			current = current.parentElement;
			const parentBoundingBox = current.getBoundingClientRect();
			inset.x += svgBoundingBox.left - parentBoundingBox.left;
			inset.y += svgBoundingBox.top - parentBoundingBox.top;
		} else if (current instanceof SVGGraphicsElement) {
			const { x, y } = current.getBBox();
			inset.x += x;
			inset.y += y;
			let svg = null;
			let parent = current.parentNode;
			while (!svg) {
				if (parent.tagName === "svg") svg = parent;
				parent = current.parentNode;
			}
			current = svg;
		} else break;
		return inset;
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/render/dom/scroll/on-scroll-handler.mjs
	function getTargetSize(target) {
		return "getBBox" in target && target.tagName !== "svg" ? target.getBBox() : {
			width: target.clientWidth,
			height: target.clientHeight
		};
	}
	function createOnScrollHandler(container, onScroll, info, options = {}) {
		const { target } = options;
		/**
		* In development mode ensure scroll containers aren't position: static as this makes
		* it difficult to measure their relative positions. The document scrolling element
		* is exempt: offsetParent measurements naturally resolve relative to the document.
		*/
		if (process.env.NODE_ENV !== "production") {
			if (target && target !== container && container !== document.documentElement && container !== document.scrollingElement && container !== document.body) warnOnce(getComputedStyle(container).position !== "static", "Please ensure that the container has a non-static position, like 'relative', 'fixed', or 'absolute' to ensure scroll offset is calculated correctly.");
		}
		/**
		* Handlers without a target or offset are notified with the container's
		* shared info object, so they measure nothing themselves.
		*/
		const needsOwnInfo = target || options.offset;
		return {
			measure: (containerInfo) => {
				if (!needsOwnInfo) return;
				info.time = containerInfo.time;
				for (const key in axisKeys) {
					const axis = key;
					const { offset } = info[axis];
					Object.assign(info[axis], containerInfo[axis]);
					info[axis].offset = offset;
				}
				if (target && target !== container) {
					const inset = calcInset(target, container);
					const size = getTargetSize(target);
					info.x.targetOffset = inset.x;
					info.y.targetOffset = inset.y;
					info.x.targetLength = size.width;
					info.y.targetLength = size.height;
				}
				resolveOffsets(info, options);
			},
			notify: (containerInfo) => onScroll(needsOwnInfo ? info : containerInfo)
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/render/dom/scroll/track.mjs
	var _excluded$1 = ["container", "trackContentSize"];
	var scrollListeners = /* @__PURE__ */ new WeakMap();
	var resizeListeners = /* @__PURE__ */ new WeakMap();
	var onScrollHandlers = /* @__PURE__ */ new WeakMap();
	var dimensionCheckProcesses = /* @__PURE__ */ new WeakMap();
	var getEventTarget = (element) => element === document.scrollingElement ? window : element;
	function scrollInfo(onScroll, _ref = {}) {
		let { container = document.scrollingElement, trackContentSize = false } = _ref, options = _objectWithoutProperties(_ref, _excluded$1);
		if (!container) return noop;
		let containerHandlers = onScrollHandlers.get(container);
		/**
		* Get the onScroll handlers for this container.
		* If one isn't found, create a new one.
		*/
		if (!containerHandlers) {
			containerHandlers = /* @__PURE__ */ new Set();
			onScrollHandlers.set(container, containerHandlers);
		}
		const containerHandler = createOnScrollHandler(container, onScroll, createScrollInfo(), options);
		containerHandlers.add(containerHandler);
		/**
		* Check if there's a scroll event listener for this container.
		* If not, create one.
		*/
		if (!scrollListeners.has(container)) {
			const containerInfo = createScrollInfo();
			const measureAll = () => {
				updateScrollInfo(container, containerInfo, frameData.timestamp);
				for (const handler of containerHandlers) handler.measure(containerInfo);
				frame.preUpdate(notifyAll);
			};
			const notifyAll = () => {
				for (const handler of containerHandlers) handler.notify(containerInfo);
			};
			const listener = () => frame.read(measureAll);
			scrollListeners.set(container, listener);
			const target = getEventTarget(container);
			window.addEventListener("resize", listener);
			if (container !== document.documentElement) resizeListeners.set(container, resize(container, listener));
			target.addEventListener("scroll", listener);
			listener();
		}
		/**
		* Enable content size tracking if requested and not already enabled.
		*/
		if (trackContentSize && !dimensionCheckProcesses.has(container)) {
			const listener = scrollListeners.get(container);
			const size = {
				width: container.scrollWidth,
				height: container.scrollHeight
			};
			const checkScrollDimensions = () => {
				const newWidth = container.scrollWidth;
				const newHeight = container.scrollHeight;
				if (size.width !== newWidth || size.height !== newHeight) {
					listener();
					size.width = newWidth;
					size.height = newHeight;
				}
			};
			const dimensionCheckProcess = frame.read(checkScrollDimensions, true);
			dimensionCheckProcesses.set(container, dimensionCheckProcess);
		}
		const listener = scrollListeners.get(container);
		frame.read(listener, false, true);
		return () => {
			cancelFrame(listener);
			/**
			* Check if we even have any handlers for this container.
			*/
			const currentHandlers = onScrollHandlers.get(container);
			if (!currentHandlers) return;
			currentHandlers.delete(containerHandler);
			if (currentHandlers.size) return;
			/**
			* If no more handlers, remove the scroll listener too. The handler
			* set goes with it, as a measure still queued from this listener
			* would otherwise notify handlers added by a later scrollInfo call.
			*/
			onScrollHandlers.delete(container);
			const scrollListener = scrollListeners.get(container);
			scrollListeners.delete(container);
			if (scrollListener) {
				var _resizeListeners$get;
				getEventTarget(container).removeEventListener("scroll", scrollListener);
				(_resizeListeners$get = resizeListeners.get(container)) === null || _resizeListeners$get === void 0 || _resizeListeners$get();
				window.removeEventListener("resize", scrollListener);
			}
			const dimensionCheckProcess = dimensionCheckProcesses.get(container);
			if (dimensionCheckProcess) {
				cancelFrame(dimensionCheckProcess);
				dimensionCheckProcesses.delete(container);
			}
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/render/dom/scroll/utils/can-use-native-timeline.mjs
	function canUseNativeTimeline(target) {
		if (typeof window === "undefined") return false;
		return target ? supportsViewTimeline() : supportsScrollTimeline();
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/render/dom/scroll/utils/get-timeline.mjs
	var timelineCache = /* @__PURE__ */ new Map();
	/**
	* Native timelines are only attached to WAAPI animations. Offsets are
	* applied to each animation as a range, so a timeline is shared by every
	* offset.
	*/
	function getTimeline({ container, target, axis }) {
		let containerCache = timelineCache.get(container);
		if (!containerCache) {
			containerCache = /* @__PURE__ */ new Map();
			timelineCache.set(container, containerCache);
		}
		const targetKey = target !== null && target !== void 0 ? target : "self";
		let targetCache = containerCache.get(targetKey);
		if (!targetCache) {
			targetCache = {};
			containerCache.set(targetKey, targetCache);
		}
		return targetCache[axis] || (targetCache[axis] = target ? new ViewTimeline({
			subject: target,
			axis
		}) : new ScrollTimeline({
			source: container,
			axis
		}));
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/render/dom/scroll/utils/offset-to-range.mjs
	/**
	* Resolved offsets are linear in the target and container lengths, so
	* probing them gives [target progress, container progress, pixels].
	* vw/vh can resolve to 0px, so they're rejected up front.
	*/
	var toIntersection = (o) => {
		if (/v/u.test(o)) return [];
		const px = resolveOffset(o, 0, 0, 0);
		return [
			resolveOffset(o, 0, 1, 0) - px,
			px - resolveOffset(o, 1, 0, 0),
			px
		];
	};
	var toRange = ([t, c, px]) => !px && (c === 0 || c === 1) && `${c ? "entry" : "exit"}-crossing ${t * 100}%`;
	/**
	* Maps an offset to an equivalent ViewTimeline range. Returns undefined when
	* there isn't one, which signals the caller to fall back to JS-based scroll
	* tracking.
	*/
	function offsetToViewTimelineRange(offset = ScrollOffset.All) {
		if (offset.length !== 2) return;
		const [start, end] = offset.map(toIntersection);
		const points = [toRange(start), toRange(end)];
		const a = end[0] - start[0];
		const b = start[1] - end[1];
		if (points[0] && points[1] && (a || b)) return {
			points,
			a,
			b,
			cover: !start[0] && a === 1 && b === 1
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/render/dom/scroll/attach-animation.mjs
	function attachToAnimation(animation, options) {
		const { target, container, axis } = options;
		const range = target && offsetToViewTimelineRange(options.offset);
		/**
		* Use native timeline when:
		* - No target and no offset: ScrollTimeline
		* - Target with mappable offset: ViewTimeline with named range
		* - Otherwise: fall back to JS observe. A ScrollTimeline has no offset,
		*   so page offsets are applied by the JS timeline.
		*/
		const native = canUseNativeTimeline(target) && (target ? !!range : !options.offset);
		const animations = /* @__PURE__ */ new Map();
		const observed = /* @__PURE__ */ new Set();
		let stopObserving;
		let reverse = false;
		/**
		* When an offset's second point comes first, its range is swapped and
		* the animation played backwards. The range is set after the direction,
		* as that's what realigns a running animation with its timeline. Chrome
		* skips that realignment when the range changes in the frame the
		* animation starts, leaving it offset for good, so it's replayed too.
		*/
		const apply = (direction, waapi) => {
			const [start, end] = range.points;
			waapi.effect.updateTiming({ direction: reverse ? direction === "normal" ? "reverse" : "alternate-reverse" : direction });
			Object.assign(waapi, {
				rangeStart: reverse ? end : start,
				rangeEnd: reverse ? start : end
			});
			waapi.play();
		};
		const stops = [animation.attachTimeline({
			/**
			* Read only by WAAPI animations, so values driven from JS don't
			* create a native timeline they won't use.
			*/
			get timeline() {
				return native ? getTimeline(options) : void 0;
			},
			onAttach: range && ((waapi) => {
				const direction = waapi.effect.getTiming().direction;
				animations.set(waapi, direction);
				apply(direction, waapi);
			}),
			/**
			* Values driven from JS all track the offset with scrollInfo,
			* which measures once per frame for all of them.
			*/
			observe: (valueAnimation) => {
				valueAnimation.pause();
				observed.add(valueAnimation);
				stopObserving || (stopObserving = scrollInfo((info) => {
					observed.forEach((observedAnimation) => {
						observedAnimation.time = observedAnimation.iterationDuration * info[axis].progress;
					});
				}, options));
				return () => observed.delete(valueAnimation);
			}
		})];
		if (native && range) {
			const { a, b } = range;
			const length = axis === "y" ? "clientHeight" : "clientWidth";
			/**
			* Offsets like All only run forwards when the target is longer than
			* the container, so their direction is remeasured on resize.
			*/
			const update = () => {
				if (reverse !== (reverse = a * target[length] + b * container[length] < 0)) animations.forEach(apply);
			};
			update();
			if (a * b < 0) stops.push(resize(update), resize([target, container], update));
		}
		return () => {
			stops.forEach((stop) => stop());
			stopObserving === null || stopObserving === void 0 || stopObserving();
		};
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/render/dom/scroll/index.mjs
	var _excluded = [
		"axis",
		"source",
		"container"
	];
	function scroll(onScroll, _ref = {}) {
		let { axis = "y", source, container = document.scrollingElement } = _ref, options = _objectWithoutProperties(_ref, _excluded);
		if (!container) return noop;
		const optionsWithDefaults = _objectSpread2({
			axis,
			container: source || container
		}, options);
		if (typeof onScroll === "function") {
			const callback = bindToScope(onScroll);
			return addToScope(scrollInfo((info) => callback(info[axis].progress, info), optionsWithDefaults));
		}
		return addToScope(attachToAnimation(onScroll, optionsWithDefaults));
	}
	//#endregion
	//#region node_modules/motion/node_modules/framer-motion/dist/es/render/dom/viewport/index.mjs
	var thresholds = {
		some: 0,
		all: 1
	};
	function inView(elementOrSelector, onStart, { root, margin: rootMargin, amount = "some" } = {}) {
		const elements = resolveElements(elementOrSelector);
		onStart = bindToScope(onStart);
		const activeIntersections = /* @__PURE__ */ new WeakMap();
		const onIntersectionChange = (entries) => {
			entries.forEach((entry) => {
				const onEnd = activeIntersections.get(entry.target);
				/**
				* If there's no change to the intersection, we don't need to
				* do anything here.
				*/
				if (entry.isIntersecting === Boolean(onEnd)) return;
				if (entry.isIntersecting) {
					const newOnEnd = onStart(entry.target, entry);
					if (typeof newOnEnd === "function") activeIntersections.set(entry.target, newOnEnd);
					else observer.unobserve(entry.target);
				} else if (typeof onEnd === "function") {
					onEnd(entry);
					activeIntersections.delete(entry.target);
				}
			});
		};
		const observer = new IntersectionObserver(onIntersectionChange, {
			root,
			rootMargin,
			threshold: typeof amount === "number" ? amount : thresholds[amount]
		});
		elements.forEach((element) => observer.observe(element));
		return addToScope(() => observer.disconnect());
	}
	//#endregion
	exports.MotionGlobalConfig = MotionGlobalConfig;
	exports.addToScope = addToScope;
	exports.animate = animate;
	exports.anticipate = anticipate;
	exports.backIn = backIn;
	exports.backInOut = backInOut;
	exports.backOut = backOut;
	exports.cancelFrame = cancelFrame;
	exports.circIn = circIn;
	exports.circInOut = circInOut;
	exports.circOut = circOut;
	exports.clamp = clamp;
	exports.cubicBezier = cubicBezier;
	exports.delay = delayInSeconds;
	exports.distance = distance;
	exports.drag = drag;
	exports.easeIn = easeIn;
	exports.easeInOut = easeInOut;
	exports.easeOut = easeOut;
	exports.frame = frame;
	exports.hover = hover;
	exports.inView = inView;
	exports.interpolate = interpolate;
	exports.mapValue = mapValue;
	exports.mix = mix;
	exports.motionValue = motionValue;
	exports.press = press;
	exports.progress = progress;
	exports.resize = resize;
	exports.scopeMotion = scopeMotion;
	exports.scroll = scroll;
	exports.spring = spring;
	exports.springValue = springValue;
	exports.stagger = stagger;
	exports.steps = steps;
	exports.styleEffect = styleEffect;
	exports.transform = transform;
	exports.transformValue = transformValue;
	exports.wrap = wrap;
});
