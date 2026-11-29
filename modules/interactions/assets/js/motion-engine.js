'use strict';

export const ENGINE_VERSION = 1;

const MAX_READY_ATTEMPTS = 10;
const READY_POLL_INTERVAL_MS = 100;

const CAPABILITY_EXPORTS = {
	animate: [ 'animate' ],
	inView: [ 'inView' ],
	scroll: [ 'scroll' ],
	hover: [ 'hover' ],
	press: [ 'press' ],
	drag: [ 'drag' ],
	resize: [ 'resize' ],
	scope: [ 'scopeMotion', 'addToScope' ],
};

export function resolve( capability ) {
	const exportNames = CAPABILITY_EXPORTS[ capability ];

	if ( ! exportNames || ! exportNames.every( isFunctionExport ) ) {
		return undefined;
	}

	return window.Motion[ exportNames[ 0 ] ];
}

function isFunctionExport( exportName ) {
	return 'function' === typeof window?.Motion?.[ exportName ];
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

	// Undocumented Motion API: addToScope (and scopeMotion(element) without a setup function).
	// Not part of Motion's public API, so semver doesn't protect it: it can change or be
	// removed in any release, even a minor 14.x one. If it breaks, animations are no longer
	// collected by the scope, cleanup misses them, and editor re-runs leak or duplicate effects.
	// Guarded by the Jest existence check (motion-adapter undocumented-exports test).
	// Before upgrading Motion, follow the upgrade procedure in ED-26504. Only this adapter may use it.
	const scope = window.Motion.scopeMotion( root );

	return {
		run: ( callback ) => scope.run( callback ),
		stop: () => scope.stop(),
		cancel: () => scope.cancel(),
		ignore: ( callback ) => scope.ignore( callback ),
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
	createScope,
	setSkipAnimations,
} );
