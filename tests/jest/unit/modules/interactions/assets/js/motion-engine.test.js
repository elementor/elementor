import {
	animate,
	animateView,
	arc,
	attrEffect,
	clamp,
	createScope,
	cubicBezier,
	delay,
	distance,
	drag,
	easings,
	engine,
	ENGINE_VERSION,
	frame,
	hover,
	inView,
	interpolate,
	isAvailable,
	mapValue,
	mix,
	motionValue,
	press,
	progress,
	propEffect,
	render,
	resize,
	resolve,
	scroll,
	setSkipAnimations,
	springValue,
	stagger,
	steps,
	styleEffect,
	svgEffect,
	transform,
	transformValue,
	wrap,
	whenReady,
} from 'elementor/modules/interactions/assets/js/motion-engine.js';

const READY_POLL_INTERVAL_MS = 100;

describe( 'motion-engine', () => {
	beforeEach( () => {
		delete window.Motion;
	} );

	describe( 'isAvailable', () => {
		it( 'should be true when every capability exists', () => {
			// Arrange
			window.Motion = { animate: jest.fn(), inView: jest.fn() };

			// Act & Assert
			expect( isAvailable( 'animate', 'inView' ) ).toBe( true );
		} );

		it( 'should be false when a capability is missing', () => {
			// Arrange
			window.Motion = { animate: jest.fn() };

			// Act & Assert
			expect( isAvailable( 'animate', 'inView' ) ).toBe( false );
		} );

		it( 'should be false for an unknown capability', () => {
			// Arrange
			window.Motion = { animate: jest.fn() };

			// Act & Assert
			expect( isAvailable( 'unknown' ) ).toBe( false );
		} );

		it( 'should require every export behind the scope capability', () => {
			// Arrange
			window.Motion = { scopeMotion: jest.fn() };

			// Act & Assert
			expect( isAvailable( 'scope' ) ).toBe( false );
		} );

		it( 'should require every named easing behind the easings capability', () => {
			// Arrange
			window.Motion = { easeIn: jest.fn() };

			// Act & Assert
			expect( isAvailable( 'easings' ) ).toBe( false );
		} );

		it( 'should be true for easings when every named easing exists', () => {
			// Arrange
			window.Motion = Object.fromEntries(
				[ 'anticipate', 'backIn', 'backInOut', 'backOut', 'circIn', 'circInOut', 'circOut', 'easeIn', 'easeInOut', 'easeOut' ]
					.map( ( name ) => [ name, jest.fn() ] ),
			);

			// Act & Assert
			expect( isAvailable( 'easings' ) ).toBe( true );
		} );
	} );

	describe( 'delegates', () => {
		it.each( [
			[ 'animate', animate ],
			[ 'inView', inView ],
			[ 'scroll', scroll ],
			[ 'hover', hover ],
			[ 'press', press ],
			[ 'drag', drag ],
			[ 'resize', resize ],
			[ 'animateView', animateView ],
			[ 'arc', arc ],
			[ 'attrEffect', attrEffect ],
			[ 'clamp', clamp ],
			[ 'cubicBezier', cubicBezier ],
			[ 'delay', delay ],
			[ 'distance', distance ],
			[ 'interpolate', interpolate ],
			[ 'mapValue', mapValue ],
			[ 'mix', mix ],
			[ 'motionValue', motionValue ],
			[ 'progress', progress ],
			[ 'propEffect', propEffect ],
			[ 'springValue', springValue ],
			[ 'stagger', stagger ],
			[ 'steps', steps ],
			[ 'styleEffect', styleEffect ],
			[ 'svgEffect', svgEffect ],
			[ 'transform', transform ],
			[ 'transformValue', transformValue ],
			[ 'wrap', wrap ],
		] )( 'should pass %s arguments through and return the library value', ( name, delegate ) => {
			// Arrange
			const returned = { name };
			window.Motion = { [ name ]: jest.fn( () => returned ) };

			// Act
			const result = delegate( 'target', 'arg' );

			// Assert
			expect( window.Motion[ name ] ).toHaveBeenCalledWith( 'target', 'arg' );
			expect( result ).toBe( returned );
		} );

		it( 'should return null when the library lacks the export', () => {
			// Arrange
			window.Motion = {};

			// Act & Assert
			expect( drag( 'target' ) ).toBeNull();
		} );

		it( 'should look up the library lazily', () => {
			// Arrange
			const first = jest.fn();
			const second = jest.fn();
			window.Motion = { animate: first };
			resolve( 'animate' );

			// Act
			window.Motion = { animate: second };
			animate( 'el' );

			// Assert
			expect( first ).not.toHaveBeenCalled();
			expect( second ).toHaveBeenCalledWith( 'el' );
		} );

		it( 'should return the stop function of drag', () => {
			// Arrange
			const stop = jest.fn();
			window.Motion = { drag: jest.fn( () => stop ) };

			// Act
			const result = drag( 'el', { axis: 'x' } );

			// Assert
			expect( result ).toBe( stop );
		} );
	} );

	describe( 'frame', () => {
		it( 'should run the callback every frame and return a cancel function', () => {
			// Arrange
			const callback = jest.fn();
			window.Motion = { frame: { update: jest.fn() }, cancelFrame: jest.fn() };

			// Act
			const cancel = frame( callback );
			cancel();

			// Assert
			expect( window.Motion.frame.update ).toHaveBeenCalledWith( callback, true );
			expect( window.Motion.cancelFrame ).toHaveBeenCalledWith( callback );
		} );

		it( 'should return null when the library lacks frame', () => {
			// Arrange
			window.Motion = {};

			// Act & Assert
			expect( frame( jest.fn() ) ).toBeNull();
		} );
	} );

	describe( 'render', () => {
		it( 'should run the callback once on the render step and return a cancel function', () => {
			// Arrange
			const callback = jest.fn();
			window.Motion = { frame: { render: jest.fn() }, cancelFrame: jest.fn() };

			// Act
			const cancel = render( callback );
			cancel();

			// Assert
			expect( window.Motion.frame.render ).toHaveBeenCalledWith( callback );
			expect( window.Motion.cancelFrame ).toHaveBeenCalledWith( callback );
		} );

		it( 'should return null when the library lacks frame.render', () => {
			// Arrange
			window.Motion = {};

			// Act & Assert
			expect( render( jest.fn() ) ).toBeNull();
		} );
	} );

	describe( 'easings', () => {
		it( 'should delegate each named easing to the library', () => {
			// Arrange
			window.Motion = { backOut: jest.fn( () => 0.5 ) };

			// Act
			const result = easings.backOut( 0.2 );

			// Assert
			expect( window.Motion.backOut ).toHaveBeenCalledWith( 0.2 );
			expect( result ).toBe( 0.5 );
			expect( Object.isFrozen( easings ) ).toBe( true );
		} );
	} );

	describe( 'createScope', () => {
		const installScopeMock = () => {
			const nativeScope = {
				run: jest.fn( ( callback ) => callback() ),
				stop: jest.fn(),
				cancel: jest.fn(),
				ignore: jest.fn(),
				state: 'active',
			};
			window.Motion = {
				scopeMotion: jest.fn( () => nativeScope ),
				addToScope: jest.fn(),
				nativeScope,
			};
			return nativeScope;
		};

		it( 'should return null when scope exports are missing', () => {
			// Arrange
			window.Motion = {};

			// Act & Assert
			expect( createScope( 'root' ) ).toBeNull();
		} );

		it( 'should map run, stop, cancel and ignore to the native scope', () => {
			// Arrange
			const nativeScope = installScopeMock();
			const callback = jest.fn();

			// Act
			const scope = createScope( 'root' );
			scope.run( callback );
			scope.ignore( callback );
			scope.stop();
			scope.cancel();

			// Assert
			expect( window.Motion.scopeMotion ).toHaveBeenCalledWith( 'root' );
			expect( nativeScope.run ).toHaveBeenCalledWith( callback );
			expect( nativeScope.ignore ).toHaveBeenCalledWith( callback );
			expect( nativeScope.stop ).toHaveBeenCalled();
			expect( nativeScope.cancel ).toHaveBeenCalled();
		} );

		it.each( [
			[ 'active', true ],
			[ 'stopped', false ],
			[ 'cancelled', false ],
		] )( 'should report isActive for a native scope state of %s', ( state, expected ) => {
			// Arrange
			const nativeScope = installScopeMock();
			nativeScope.state = state;

			// Act
			const scope = createScope( 'root' );

			// Assert
			expect( scope.isActive() ).toBe( expected );
		} );

		it( 'should register cleanups inside the scope with add', () => {
			// Arrange
			const nativeScope = installScopeMock();
			const cleanup = jest.fn();

			// Act
			createScope( 'root' ).add( cleanup );

			// Assert
			expect( nativeScope.run ).toHaveBeenCalled();
			expect( window.Motion.addToScope ).toHaveBeenCalledWith( cleanup );
		} );
	} );

	describe( 'setSkipAnimations', () => {
		it( 'should toggle the global skipAnimations flag', () => {
			// Arrange
			window.Motion = { MotionGlobalConfig: {} };

			// Act
			setSkipAnimations( true );

			// Assert
			expect( window.Motion.MotionGlobalConfig.skipAnimations ).toBe( true );
		} );

		it( 'should not throw when the config is missing', () => {
			// Arrange
			window.Motion = {};

			// Act & Assert
			expect( () => setSkipAnimations( true ) ).not.toThrow();
		} );
	} );

	describe( 'reduced motion preference', () => {
		const MOTION_PATH = 'elementor/modules/interactions/assets/js/motion-engine.js';

		function loadEngine() {
			let loaded;

			jest.isolateModules( () => {
				loaded = require( MOTION_PATH );
			} );

			return loaded;
		}

		function mockPreference( matches ) {
			const query = { matches, addEventListener: jest.fn() };
			window.matchMedia = jest.fn( () => query );

			return query;
		}

		afterEach( () => {
			delete window.matchMedia;
		} );

		it( 'should skip animations when the visitor prefers reduced motion', () => {
			// Arrange
			window.Motion = { animate: jest.fn(), MotionGlobalConfig: {} };
			mockPreference( true );

			// Act
			loadEngine().whenReady( jest.fn() );

			// Assert
			expect( window.Motion.MotionGlobalConfig.skipAnimations ).toBe( true );
		} );

		it( 'should keep animations when the visitor does not prefer reduced motion', () => {
			// Arrange
			window.Motion = { animate: jest.fn(), MotionGlobalConfig: {} };
			mockPreference( false );

			// Act
			loadEngine().whenReady( jest.fn() );

			// Assert
			expect( window.Motion.MotionGlobalConfig.skipAnimations ).toBe( false );
		} );

		it( 'should follow later changes of the preference', () => {
			// Arrange
			window.Motion = { animate: jest.fn(), MotionGlobalConfig: {} };
			const query = mockPreference( false );
			loadEngine().whenReady( jest.fn() );
			const [ , onChange ] = query.addEventListener.mock.calls[ 0 ];

			// Act
			onChange( { matches: true } );

			// Assert
			expect( window.Motion.MotionGlobalConfig.skipAnimations ).toBe( true );
		} );

		it( 'should track the preference only once', () => {
			// Arrange
			window.Motion = { animate: jest.fn(), MotionGlobalConfig: {} };
			mockPreference( false );
			const { whenReady: readyOnce } = loadEngine();

			// Act
			readyOnce( jest.fn() );
			readyOnce( jest.fn() );

			// Assert
			expect( window.matchMedia ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should not throw when matchMedia is unavailable', () => {
			// Arrange
			window.Motion = { animate: jest.fn(), MotionGlobalConfig: {} };
			const callback = jest.fn();

			// Act
			loadEngine().whenReady( callback );

			// Assert
			expect( callback ).toHaveBeenCalledTimes( 1 );
			expect( window.Motion.MotionGlobalConfig.skipAnimations ).toBeUndefined();
		} );
	} );

	describe( 'engine', () => {
		it( 'should expose a frozen, versioned contract', () => {
			// Assert
			expect( engine.version ).toBe( ENGINE_VERSION );
			expect( Object.isFrozen( engine ) ).toBe( true );
			expect( Object.keys( engine ).sort() ).toEqual( [
				'animate',
				'animateView',
				'arc',
				'attrEffect',
				'clamp',
				'createScope',
				'cubicBezier',
				'delay',
				'distance',
				'drag',
				'easings',
				'frame',
				'hover',
				'inView',
				'interpolate',
				'isAvailable',
				'mapValue',
				'mix',
				'motionValue',
				'press',
				'progress',
				'propEffect',
				'render',
				'resize',
				'scroll',
				'setSkipAnimations',
				'springValue',
				'stagger',
				'steps',
				'styleEffect',
				'svgEffect',
				'transform',
				'transformValue',
				'version',
				'whenReady',
				'wrap',
			] );
		} );
	} );

	describe( 'whenReady', () => {
		beforeEach( () => jest.useFakeTimers() );
		afterEach( () => jest.useRealTimers() );

		it( 'should call back immediately when ready', () => {
			// Arrange
			window.Motion = { animate: jest.fn() };
			const callback = jest.fn();

			// Act
			whenReady( callback );

			// Assert
			expect( callback ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should poll until the library appears', () => {
			// Arrange
			const callback = jest.fn();
			whenReady( callback );

			// Act
			window.Motion = { animate: jest.fn() };
			jest.advanceTimersByTime( READY_POLL_INTERVAL_MS );

			// Assert
			expect( callback ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should give up after max attempts', () => {
			// Arrange
			const callback = jest.fn();
			const maxAttempts = 2;
			whenReady( callback, maxAttempts );

			// Act
			jest.advanceTimersByTime( READY_POLL_INTERVAL_MS * ( maxAttempts + 1 ) );
			window.Motion = { animate: jest.fn() };
			jest.advanceTimersByTime( READY_POLL_INTERVAL_MS );

			// Assert
			expect( callback ).not.toHaveBeenCalled();
		} );
	} );
} );
