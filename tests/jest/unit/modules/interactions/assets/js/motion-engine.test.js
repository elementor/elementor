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
	schedule,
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

	describe( 'resolve caching', () => {
		it( 'should look up a successful capability only once per Motion object', () => {
			// Arrange
			const animateFn = jest.fn();
			const motion = { animate: animateFn };
			window.Motion = motion;
			resolve( 'animate' );
			motion.animate = jest.fn();

			// Act
			const result = resolve( 'animate' );

			// Assert
			expect( result ).toBe( animateFn );
		} );

		it( 'should drop the cache when window.Motion is replaced', () => {
			// Arrange
			window.Motion = { animate: jest.fn() };
			resolve( 'animate' );
			const replacement = jest.fn();
			window.Motion = { animate: replacement };

			// Act
			const result = resolve( 'animate' );

			// Assert
			expect( result ).toBe( replacement );
		} );

		it( 'should retry a missing capability until it appears', () => {
			// Arrange
			const motion = {};
			window.Motion = motion;
			expect( resolve( 'animate' ) ).toBeUndefined();
			motion.animate = jest.fn();

			// Act
			const result = resolve( 'animate' );

			// Assert
			expect( result ).toBe( motion.animate );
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

	describe( 'schedule', () => {
		const createMotion = () => ( {
			frame: { read: jest.fn(), update: jest.fn(), render: jest.fn() },
			cancelFrame: jest.fn(),
		} );

		it.each( [ 'read', 'update', 'render' ] )( 'should schedule the %s step once by default and return a cancel function', ( step ) => {
			// Arrange
			const callback = jest.fn();
			window.Motion = createMotion();

			// Act
			const cancel = schedule( step, callback );
			cancel();

			// Assert
			expect( window.Motion.frame[ step ] ).toHaveBeenCalledWith( callback, false );
			expect( window.Motion.cancelFrame ).toHaveBeenCalledWith( callback );
		} );

		it( 'should pass keepAlive through to the step', () => {
			// Arrange
			const callback = jest.fn();
			window.Motion = createMotion();

			// Act
			schedule( 'update', callback, true );

			// Assert
			expect( window.Motion.frame.update ).toHaveBeenCalledWith( callback, true );
		} );

		it( 'should return null for an unknown step', () => {
			// Arrange
			window.Motion = createMotion();

			// Act & Assert
			expect( schedule( 'postRender', jest.fn() ) ).toBeNull();
		} );

		it( 'should return null when the library lacks frame steps', () => {
			// Arrange
			window.Motion = {};

			// Act & Assert
			expect( schedule( 'update', jest.fn() ) ).toBeNull();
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
				'schedule',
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
