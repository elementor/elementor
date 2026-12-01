import { animate, createScope, drag, isAvailable, resolve } from 'elementor/modules/interactions/assets/js/motion-engine.js';

const MOTION_BUNDLE_PATH = '../../../../../../../assets/js/motion-code-effects-drag.js';
const ADAPTER_CAPABILITIES = [
	'animate', 'inView', 'scroll', 'hover', 'press', 'drag', 'resize', 'scope',
	'animateView', 'arc', 'attrEffect', 'clamp', 'cubicBezier', 'delay', 'distance', 'interpolate', 'mapValue', 'mix', 'motionValue',
	'progress', 'propEffect', 'springValue', 'stagger', 'steps', 'styleEffect', 'svgEffect', 'transform', 'transformValue', 'wrap', 'easings',
];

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

	it( 'should run a sequence with a label and at through the engine animate', () => {
		// Arrange
		const element = document.createElement( 'div' );
		document.body.appendChild( element );

		// Act
		const controls = animate( [
			[ element, { opacity: 1 }, { duration: 0.2 } ],
			'label',
			[ element, { opacity: 0 }, { duration: 0.2, at: 'label' } ],
		] );

		// Assert
		expect( controls ).not.toBeNull();
		expect( typeof controls.stop ).toBe( 'function' );
		controls.stop();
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

	it( 'should report the scope as inactive inside a cleanup that runs during stop', () => {
		// Arrange
		const scope = createScope( document.createElement( 'div' ) );
		const activeStates = [];
		scope.add( () => activeStates.push( scope.isActive() ) );
		activeStates.push( scope.isActive() );

		// Act
		scope.stop();

		// Assert
		expect( activeStates ).toEqual( [ true, false ] );
		expect( scope.isActive() ).toBe( false );
	} );

	it( 'should report a cancelled scope as inactive', () => {
		// Arrange
		const scope = createScope( document.createElement( 'div' ) );

		// Act
		scope.cancel();

		// Assert
		expect( scope.isActive() ).toBe( false );
	} );

	it( 'should read an array of segments with labels as a sequence and an array of elements as one animation', () => {
		// Arrange
		const first = document.createElement( 'div' );
		const second = document.createElement( 'div' );
		document.body.append( first, second );

		// Act
		const sequence = animate( [ [ first, { opacity: 1 }, { duration: 0.1 } ], 'end' ] );
		const group = animate( [ first, second ], { opacity: 1 }, { duration: 0.2 } );

		// Assert
		expect( sequence.getLabelTime( 'end' ) ).toBeCloseTo( 0.1 );
		expect( group.duration ).toBeCloseTo( 0.2 );
		sequence.stop();
		group.stop();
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
		'styleEffect',
		'mapValue',
		'motionValue',
		'springValue',
		'stagger',
		'delay',
		'frame',
		'cancelFrame',
		'transform',
		'transformValue',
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
