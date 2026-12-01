import { createScope, drag, isAvailable, resolve } from 'elementor/modules/interactions/assets/js/motion-engine.js';

const MOTION_BUNDLE_PATH = '../../../../../../../assets/js/motion-code-effects-drag.js';
const ADAPTER_CAPABILITIES = [ 'animate', 'inView', 'scroll', 'hover', 'press', 'drag', 'resize', 'scope' ];

describe( 'motion-engine undocumented exports (real bundle)', () => {
	beforeAll( () => {
		require( MOTION_BUNDLE_PATH );
	} );

	afterAll( () => {
		delete window.Motion;
	} );

	it( 'should expose addToScope as a function', () => {
		// Assert
		expect( typeof window.Motion.addToScope ).toBe( 'function' );
	} );

	it( 'should create a scope with stop and cancel when scopeMotion gets only an element', () => {
		// Arrange
		const element = document.createElement( 'div' );

		// Act
		const scope = window.Motion.scopeMotion( element );

		// Assert
		expect( typeof scope.stop ).toBe( 'function' );
		expect( typeof scope.cancel ).toBe( 'function' );
	} );

	it( 'should provide every capability the adapter relies on', () => {
		// Assert
		expect( ADAPTER_CAPABILITIES.filter( ( capability ) => ! isAvailable( capability ) ) ).toEqual( [] );
		expect( typeof resolve( 'animate' ) ).toBe( 'function' );
	} );

	it( 'should provide the global config used by setSkipAnimations', () => {
		// Assert
		expect( typeof window.Motion.MotionGlobalConfig ).toBe( 'object' );
	} );

	it( 'should end a drag that was started inside a scope when the scope stops', () => {
		// Arrange
		const element = document.createElement( 'div' );
		document.body.appendChild( element );
		const scope = createScope( element );
		let stopDrag;

		// Act
		scope.run( () => {
			stopDrag = drag( element, { axis: 'x' } );
		} );
		const draggableBeforeStop = element.getAttribute( 'draggable' );
		scope.stop();

		// Assert
		expect( typeof stopDrag ).toBe( 'function' );
		expect( draggableBeforeStop ).toBe( 'false' );
		expect( element.hasAttribute( 'draggable' ) ).toBe( false );
	} );

	it( 'should run the cleanups of a child scope created inside run when the parent stops', () => {
		// Arrange
		const parent = createScope( document.createElement( 'div' ) );
		const cleanup = jest.fn();

		// Act
		parent.run( () => createScope( document.createElement( 'div' ) ).add( cleanup ) );
		parent.stop();

		// Assert
		expect( cleanup ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should keep the cleanups of a child scope created inside ignore when the parent stops', () => {
		// Arrange
		const parent = createScope( document.createElement( 'div' ) );
		const cleanup = jest.fn();

		// Act
		parent.ignore( () => createScope( document.createElement( 'div' ) ).add( cleanup ) );
		parent.stop();

		// Assert
		expect( cleanup ).not.toHaveBeenCalled();
	} );

	it( 'should restore the styles tracked by a child scope when the parent stops', () => {
		// Arrange
		const element = document.createElement( 'div' );
		document.body.appendChild( element );
		const parent = createScope( element );

		// Act
		parent.run( () => {
			const child = createScope( element );
			child.run( () => drag( element, { axis: 'x' } ) );
			element.style.opacity = '0.5';
		} );
		parent.stop();

		// Assert
		expect( element.style.opacity ).toBe( '' );
	} );
} );

describe( 'motion split builds', () => {
	const MOTION_LIB_DIR = '../../../../../../../assets/js/';
	const PRESET_EXPORTS = [ 'animate', 'inView', 'scroll', 'hover', 'press' ];
	const CODE_EFFECT_EXPORTS = [
		...PRESET_EXPORTS,
		'resize',
		'scopeMotion',
		'addToScope',
		'MotionGlobalConfig',
		'cubicBezier',
		'steps',
		'mix',
		'interpolate',
		'clamp',
		'wrap',
		'progress',
		'distance',
		'animateView',
		'arc',
		'attrEffect',
		'propEffect',
		'svgEffect',
	];

	it.each( [
		[ 'motion-presets', PRESET_EXPORTS, [ 'drag', 'scopeMotion' ] ],
		[ 'motion-code-effects', CODE_EFFECT_EXPORTS, [ 'drag' ] ],
		[ 'motion-code-effects-drag', [ ...CODE_EFFECT_EXPORTS, 'drag' ], [] ],
	] )( 'should ship the expected exports in %s', ( build, expected, absent ) => {
		// Arrange
		require( MOTION_LIB_DIR + build + '.min.js' );
		const motion = window.Motion;

		// Act
		const missing = expected.filter( ( name ) => undefined === motion[ name ] );
		const unexpected = absent.filter( ( name ) => undefined !== motion[ name ] );

		// Assert
		expect( missing ).toEqual( [] );
		expect( unexpected ).toEqual( [] );
	} );
} );
