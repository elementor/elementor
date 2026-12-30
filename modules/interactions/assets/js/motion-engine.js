'use strict';

// Bump only on breaking contract changes; consumers detect additions with isAvailable().
export const ENGINE_VERSION = 1;

const MAX_READY_ATTEMPTS = 10;
const READY_POLL_INTERVAL_MS = 100;
const SCOPE_ACTIVE_STATE = 'active';
const FRAME_STEP_RUNNERS = new Map( [
	[ 'read', ( motion, callback, keepAlive ) => motion.frame.read( callback, keepAlive ) ],
	[ 'update', ( motion, callback, keepAlive ) => motion.frame.update( callback, keepAlive ) ],
	[ 'render', ( motion, callback, keepAlive ) => motion.frame.render( callback, keepAlive ) ],
] );

const EASING_NAMES = [
	'anticipate',
	'backIn',
	'backInOut',
	'backOut',
	'circIn',
	'circInOut',
	'circOut',
	'easeIn',
	'easeInOut',
	'easeOut',
];

const CAPABILITY_EXPORTS = {
	animate: [ 'animate' ],
	inView: [ 'inView' ],
	scroll: [ 'scroll' ],
	hover: [ 'hover' ],
	press: [ 'press' ],
	drag: [ 'drag' ],
	resize: [ 'resize' ],
	scope: [ 'scopeMotion', 'addToScope' ],
	animateView: [ 'animateView' ],
	arc: [ 'arc' ],
	attrEffect: [ 'attrEffect' ],
	clamp: [ 'clamp' ],
	cubicBezier: [ 'cubicBezier' ],
	delay: [ 'delay' ],
	frame: [ 'frame.update', 'cancelFrame' ],
	render: [ 'frame.render', 'cancelFrame' ],
	schedule: [ 'frame.read', 'frame.update', 'frame.render', 'cancelFrame' ],
	distance: [ 'distance' ],
	interpolate: [ 'interpolate' ],
	mapValue: [ 'mapValue' ],
	mix: [ 'mix' ],
	motionValue: [ 'motionValue' ],
	progress: [ 'progress' ],
	propEffect: [ 'propEffect' ],
	springValue: [ 'springValue' ],
	stagger: [ 'stagger' ],
	steps: [ 'steps' ],
	styleEffect: [ 'styleEffect' ],
	svgEffect: [ 'svgEffect' ],
	transform: [ 'transform' ],
	transformValue: [ 'transformValue' ],
	wrap: [ 'wrap' ],
	easings: EASING_NAMES,
	...Object.fromEntries( EASING_NAMES.map( ( name ) => [ name, [ name ] ] ) ),
};

let cachedMotion;
let resolvedCapabilities = new Map();

export function resolve( capability ) {
	if ( cachedMotion !== window?.Motion ) {
		cachedMotion = window?.Motion;
		resolvedCapabilities = new Map();
	}

	if ( resolvedCapabilities.has( capability ) ) {
		return resolvedCapabilities.get( capability );
	}

	const exportNames = CAPABILITY_EXPORTS[ capability ];

	if ( ! exportNames || ! exportNames.every( isFunctionExport ) ) {
		return undefined;
	}

	const resolved = getExport( exportNames[ 0 ] );

	resolvedCapabilities.set( capability, resolved );

	return resolved;
}

function getExport( exportName ) {
	return exportName.split( '.' ).reduce( ( target, key ) => target?.[ key ], window?.Motion );
}

function isFunctionExport( exportName ) {
	return 'function' === typeof getExport( exportName );
}

export function isAvailable( ...capabilities ) {
	return capabilities.every( ( capability ) => !! resolve( capability ) );
}

export function whenReady( callback, maxAttempts = MAX_READY_ATTEMPTS ) {
	if ( isAvailable( 'animate' ) ) {
		callback();
		return;
	}

	if ( maxAttempts > 0 ) {
		setTimeout( () => whenReady( callback, maxAttempts - 1 ), READY_POLL_INTERVAL_MS );
	}
}

function delegate( capability ) {
	return ( ...args ) => resolve( capability )?.( ...args ) ?? null;
}

export const animate = delegate( 'animate' );
export const inView = delegate( 'inView' );
export const scroll = delegate( 'scroll' );
export const hover = delegate( 'hover' );
export const press = delegate( 'press' );
export const drag = delegate( 'drag' );
export const resize = delegate( 'resize' );
export const animateView = delegate( 'animateView' );
export const arc = delegate( 'arc' );
export const attrEffect = delegate( 'attrEffect' );
export const clamp = delegate( 'clamp' );
export const cubicBezier = delegate( 'cubicBezier' );
export const delay = delegate( 'delay' );
export const distance = delegate( 'distance' );
export const interpolate = delegate( 'interpolate' );
export const mapValue = delegate( 'mapValue' );
export const mix = delegate( 'mix' );
export const motionValue = delegate( 'motionValue' );
export const progress = delegate( 'progress' );
export const propEffect = delegate( 'propEffect' );
export const springValue = delegate( 'springValue' );
export const stagger = delegate( 'stagger' );
export const steps = delegate( 'steps' );
export const styleEffect = delegate( 'styleEffect' );
export const svgEffect = delegate( 'svgEffect' );
export const transform = delegate( 'transform' );
export const transformValue = delegate( 'transformValue' );
export const wrap = delegate( 'wrap' );

export function frame( callback ) {
	if ( ! isAvailable( 'frame' ) ) {
		return null;
	}

	const motion = window.Motion;

	motion.frame.update( callback, true );

	return () => motion.cancelFrame( callback );
}

export function render( callback ) {
	if ( ! isAvailable( 'render' ) ) {
		return null;
	}

	const motion = window.Motion;

	motion.frame.render( callback );

	return () => motion.cancelFrame( callback );
}

export function schedule( step, callback, keepAlive = false ) {
	const runStep = FRAME_STEP_RUNNERS.get( step );

	if ( ! runStep || ! isAvailable( 'schedule' ) ) {
		return null;
	}

	const motion = window.Motion;

	runStep( motion, callback, keepAlive );

	return () => motion.cancelFrame( callback );
}

export const easings = Object.freeze(
	Object.fromEntries( EASING_NAMES.map( ( name ) => [ name, delegate( name ) ] ) ),
);

export function setSkipAnimations( skip ) {
	const config = window?.Motion?.MotionGlobalConfig;

	if ( config ) {
		config.skipAnimations = !! skip;
	}
}

export function createScope( root ) {
	if ( ! isAvailable( 'scope' ) ) {
		return null;
	}

	// Undocumented Motion API: may break on upgrade. Guarded by motion-engine-undocumented-exports.test.js (see ED-26504).
	// scope.state is documented, but not that it is already non-active while the scope's cleanups run. isActive() relies on that order; guarded by the same test.
	// A scope created inside another scope's run is cancelled (styles restored) when the parent ends, even on stop(); create it inside ignore() to opt out.
	const scope = window.Motion.scopeMotion( root );

	return {
		run: ( callback ) => scope.run( callback ),
		stop: () => scope.stop(),
		cancel: () => scope.cancel(),
		ignore: ( callback ) => scope.ignore( callback ),
		isActive: () => SCOPE_ACTIVE_STATE === scope.state,
		add: ( cleanup ) => scope.run( () => window.Motion.addToScope( cleanup ) ),
	};
}

export const engine = Object.freeze( {
	version: ENGINE_VERSION,
	isAvailable,
	whenReady,
	animate,
	inView,
	scroll,
	hover,
	press,
	drag,
	resize,
	animateView,
	arc,
	attrEffect,
	clamp,
	cubicBezier,
	delay,
	distance,
	easings,
	frame,
	render,
	schedule,
	interpolate,
	mapValue,
	mix,
	motionValue,
	progress,
	propEffect,
	springValue,
	stagger,
	steps,
	styleEffect,
	svgEffect,
	transform,
	transformValue,
	wrap,
	createScope,
	setSkipAnimations,
} );
