import {
	getKeyframes,
	getTransformBaselineFromComputedStyle,
	getOpacityBaselineFromComputedStyle,
	getFadeTargetOpacity,
	preserveTransformKeyframes,
	preserveOpacityKeyframes,
	endsAtTransformBaseline,
	mergeCommittedTransformChannels,
	shouldResetElementStyles,
	parseAnimationName,
	skipInteraction,
	extractAnimationConfig,
	extractInteractionId,
	getAnimateFunction,
	getInViewFunction,
	isSupportedEffect,
	waitForAnimateFunction,
	parseInteractionsData,
} from 'elementor/modules/interactions/assets/js/interactions-utils';

import { initBreakpoints } from 'elementor/modules/interactions/assets/js/interactions-breakpoints.js';

import {
	mockInteraction,
	mockBreakpoints,
	mockAnimation,
	mockTiming,
	mockConfig,
	stubInteractionsConfig,
} from './utils';

describe( 'interactions-utils', () => {
	beforeAll( () => {
		stubInteractionsConfig();

		Object.defineProperty( window, 'innerWidth', {
			value: 1024,
			writable: true,
			configurable: true,
		} );
	} );

	beforeEach( () => {
		jest.resetModules();
	} );

	describe( 'skipInteraction', () => {
		it( 'should skip interaction when trigger is not supported', () => {
			const result = skipInteraction( { trigger: 'not-supported' } );
			expect( result ).toBe( true );
		} );

		it.each( [ 'custom', 'code', 'unknown-effect' ] )( 'should skip interaction when effect is %s', ( effect ) => {
			const result = skipInteraction( { trigger: 'load', effect } );
			expect( result ).toBe( true );
		} );

		it.each( [ 'fade', 'slide', 'scale' ] )( 'should not skip interaction when effect is %s', ( effect ) => {
			window.innerWidth = 1024;

			initBreakpoints();

			const result = skipInteraction( { trigger: 'load', effect, breakpoints: { excluded: [ 'mobile' ] } } );
			expect( result ).toBe( false );
		} );

		it( 'should skip interaction when breakpoint is excluded', () => {
			window.innerWidth = 1600;

			initBreakpoints();

			const result = skipInteraction( {
				trigger: 'load',
				effect: 'fade',
				breakpoints: {
					excluded: [ 'desktop' ],
				},
			} );

			expect( result ).toBe( true );
		} );

		it( 'should not skip interaction when breakpoint is not excluded', () => {
			window.innerWidth = 1024;

			initBreakpoints();

			const result = skipInteraction( {
				trigger: 'load',
				effect: 'fade',
				breakpoints: { excluded: [ 'mobile' ] },
			} );

			expect( result ).toBe( false );
		} );
	} );

	describe( 'isSupportedEffect', () => {
		it.each( [ 'fade', 'slide', 'scale' ] )( 'should be true for %s', ( effect ) => {
			expect( isSupportedEffect( { effect } ) ).toBe( true );
		} );

		it.each( [ 'custom', 'code', 'unknown-effect' ] )( 'should be false for %s', ( effect ) => {
			expect( isSupportedEffect( { effect } ) ).toBe( false );
		} );
	} );

	describe( 'getKeyframes', () => {
		it( 'should generate fade in keyframes without direction', () => {
			const result = getKeyframes( 'fade', 'in', '' );
			expect( result ).toEqual( { opacity: [ 0, 1 ] } );
		} );

		it( 'should generate fade out keyframes without direction', () => {
			const result = getKeyframes( 'fade', 'out', '' );
			expect( result ).toEqual( { opacity: [ 1, 0 ] } );
		} );

		it( 'should generate fade in keyframes with direction', () => {
			const result = getKeyframes( 'fade', 'in', 'top' );
			expect( result ).toEqual( {
				opacity: [ 0, 1 ],
				y: [ -100, 0 ],
			} );
		} );

		it( 'should generate fade out keyframes with direction', () => {
			const result = getKeyframes( 'fade', 'out', 'bottom' );
			expect( result ).toEqual( {
				opacity: [ 1, 0 ],
				y: [ 0, 100 ],
			} );
		} );

		it( 'should generate scale in keyframes', () => {
			const result = getKeyframes( 'scale', 'in', '' );
			expect( result ).toEqual( { scale: [ 0, 1 ] } );
		} );

		it( 'should generate scale out keyframes', () => {
			const result = getKeyframes( 'scale', 'out', '' );
			expect( result ).toEqual( { scale: [ 1, 0 ] } );
		} );

		it( 'should generate slide left keyframes', () => {
			const result = getKeyframes( 'slide', 'in', 'left' );
			expect( result ).toEqual( { x: [ -100, 0 ] } );
		} );

		it( 'should generate slide right keyframes', () => {
			const result = getKeyframes( 'slide', 'in', 'right' );
			expect( result ).toEqual( { x: [ 100, 0 ] } );
		} );

		it( 'should generate slide top keyframes', () => {
			const result = getKeyframes( 'slide', 'in', 'top' );
			expect( result ).toEqual( { y: [ -100, 0 ] } );
		} );

		it( 'should generate slide bottom keyframes', () => {
			const result = getKeyframes( 'slide', 'in', 'bottom' );
			expect( result ).toEqual( { y: [ 100, 0 ] } );
		} );

		it( 'should generate slide out keyframes', () => {
			const result = getKeyframes( 'slide', 'out', 'left' );
			expect( result ).toEqual( { x: [ 0, -100 ] } );
		} );

		it( 'should handle RTL direction correctly', () => {
			const originalDir = document.documentElement.dir;
			document.documentElement.dir = 'rtl';
			const result = getKeyframes( 'slide', 'in', 'left' );
			expect( result ).toEqual( { x: [ -100, 0 ] } );
			document.documentElement.dir = originalDir;
		} );

		describe( 'diagonal directions', () => {
			it( 'should generate slide top-left in keyframes with both x and y axes', () => {
				const result = getKeyframes( 'slide', 'in', 'top-left' );
				expect( result ).toEqual( { y: [ -100, 0 ], x: [ -100, 0 ] } );
			} );

			it( 'should generate slide top-right in keyframes', () => {
				const result = getKeyframes( 'slide', 'in', 'top-right' );
				expect( result ).toEqual( { y: [ -100, 0 ], x: [ 100, 0 ] } );
			} );

			it( 'should generate slide bottom-left in keyframes', () => {
				const result = getKeyframes( 'slide', 'in', 'bottom-left' );
				expect( result ).toEqual( { y: [ 100, 0 ], x: [ -100, 0 ] } );
			} );

			it( 'should generate slide bottom-right in keyframes', () => {
				const result = getKeyframes( 'slide', 'in', 'bottom-right' );
				expect( result ).toEqual( { y: [ 100, 0 ], x: [ 100, 0 ] } );
			} );

			it( 'should generate slide out keyframes for a diagonal direction', () => {
				const result = getKeyframes( 'slide', 'out', 'top-left' );
				expect( result ).toEqual( { y: [ 0, -100 ], x: [ 0, -100 ] } );
			} );

			it( 'should combine fade opacity with diagonal direction movement', () => {
				const result = getKeyframes( 'fade', 'in', 'top-left' );
				expect( result ).toEqual( { opacity: [ 0, 1 ], y: [ -100, 0 ], x: [ -100, 0 ] } );
			} );

			it( 'should ignore unknown parts in a direction string', () => {
				const result = getKeyframes( 'slide', 'in', 'top-invalid' );
				expect( result ).toEqual( { y: [ -100, 0 ] } );
			} );

			it( 'should not throw and should skip movement when direction is a non-string (e.g. a typed wrapper object)', () => {
				const nonStringDirection = { $$type: 'string', value: '' };
				expect( () => getKeyframes( 'fade', 'in', nonStringDirection ) ).not.toThrow();
				expect( getKeyframes( 'fade', 'in', nonStringDirection ) ).toEqual( { opacity: [ 0, 1 ] } );
			} );
		} );
	} );

	describe( 'computed transform keyframes preservation', () => {
		it( 'extracts baseline transform values from computed style', () => {
			const element = document.createElement( 'div' );
			const getComputedStyleSpy = jest.spyOn( window, 'getComputedStyle' ).mockReturnValue( {
				transform: 'matrix(1.2, 0, 0, 1.2, 30, 40)',
			} );

			const baseline = getTransformBaselineFromComputedStyle( element );

			expect( baseline ).toMatchObject( {
				x: 30,
				y: 40,
				scaleX: 1.2,
				scaleY: 1.2,
				rotate: 0,
			} );

			getComputedStyleSpy.mockRestore();
		} );

		/**
		 * Browsers normalize transform lists to matrix() (2D affine) or matrix3d() (3D / mixed).
		 * createMatrixFromTransform supports both via DOMMatrix and manual parsing — see interactions-shared-utils.js.
		 */
		describe( 'getTransformBaselineFromComputedStyle — matrix() vs matrix3d()', () => {
			function mockTransform( transform ) {
				const element = document.createElement( 'div' );
				const getComputedStyleSpy = jest.spyOn( window, 'getComputedStyle' ).mockReturnValue( { transform } );
				const baseline = getTransformBaselineFromComputedStyle( element );
				getComputedStyleSpy.mockRestore();
				return baseline;
			}

			it( 'parses 2D matrix() from scale + translate (browser-style normalization)', () => {
				// Equivalent to scale3d(1,1,1) translateX(5rem) translateY(20px) → 2D affine.
				const baseline = mockTransform( 'matrix(1, 0, 0, 1, 80, 20)' );
				expect( baseline ).not.toBeNull();
				expect( baseline.x ).toBe( 80 );
				expect( baseline.y ).toBe( 20 );
				expect( baseline.scaleX ).toBeCloseTo( 1, 5 );
				expect( baseline.scaleY ).toBeCloseTo( 1, 5 );
				expect( baseline.rotate ).toBeCloseTo( 0, 5 );
			} );

			it( 'parses matrix3d() that is equivalent to pure 2D translation (fourth column tx, ty)', () => {
				const baseline = mockTransform(
					'matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 80, 20, 0, 1)',
				);
				expect( baseline ).not.toBeNull();
				expect( baseline.x ).toBe( 80 );
				expect( baseline.y ).toBe( 20 );
				expect( baseline.scaleX ).toBeCloseTo( 1, 5 );
				expect( baseline.scaleY ).toBeCloseTo( 1, 5 );
				expect( baseline.rotate ).toBeCloseTo( 0, 5 );
			} );

			it( 'parses matrix3d() when 3D rotate is present (2D affine slice + translation)', () => {
				// Same shape as getComputedStyle after rotateX(5deg) + translate — matrix3d, not matrix().
				// rotate from atan2(m21,m11) stays 0 here; the tilt shows up in scaleY / skew (2D-only decomposition).
				const baseline = mockTransform(
					'matrix3d(1, 0, 0, 0, 0, 0.996195, 0.0871557, 0, 0, -0.0871557, 0.996195, 0, 80, 20, 0, 1)',
				);
				expect( baseline ).not.toBeNull();
				expect( baseline.x ).toBeCloseTo( 80, 5 );
				expect( baseline.y ).toBeCloseTo( 20, 5 );
				expect( baseline.scaleX ).toBeCloseTo( 1, 5 );
				expect( baseline.scaleY ).toBeCloseTo( 0.996195, 4 );
				expect( baseline.rotate ).toBeCloseTo( 0, 5 );
			} );

			it( 'returns null when computed transform is none', () => {
				expect( mockTransform( 'none' ) ).toBeNull();
			} );

			it( 'returns null when transform is empty', () => {
				expect( mockTransform( '' ) ).toBeNull();
			} );

			it( 'returns null for a non-matrix transform string', () => {
				expect( mockTransform( 'translate(10px)' ) ).toBeNull();
			} );
		} );

		it( 'preserves transform channels not affected by interaction keyframes', () => {
			const keyframes = { rotate: [ 0, 45 ] };
			const baseline = {
				x: 20,
				y: 10,
				scaleX: 1.5,
				scaleY: 1.5,
				rotate: 0,
				skewX: 0,
			};

			const merged = preserveTransformKeyframes( keyframes, baseline );

			expect( merged ).toEqual( {
				rotate: [ 0, 45 ],
				x: [ 20, 20 ],
				y: [ 10, 10 ],
				scale: [ 1.5, 1.5 ],
			} );
		} );

		it( 'does not override interaction-owned transform channels', () => {
			const keyframes = { x: [ -100, 0 ], scale: [ 0, 1 ] };
			const baseline = {
				x: 20,
				y: 10,
				scaleX: 1.5,
				scaleY: 1.5,
				rotate: 45,
				skewX: 0,
			};

			const merged = preserveTransformKeyframes( keyframes, baseline );

			expect( merged ).toEqual( {
				x: [ -100, 0 ],
				y: [ 10, 10 ],
				scale: [ 0, 1 ],
				rotate: [ 45, 45 ],
			} );
		} );
	} );

	describe( 'parseAnimationName', () => {
		it( 'should parse complete animation name', () => {
			const result = parseAnimationName( 'load-fade-in-top-300-100--easeIn' );
			expect( result ).toEqual( {
				trigger: 'load',
				effect: 'fade',
				type: 'in',
				direction: 'top',
				duration: 300,
				delay: 100,
				replay: false,
				easing: 'easeIn',
			} );
		} );

		it( 'should parse animation name without direction', () => {
			const result = parseAnimationName( 'scrollIn-fade-out--500-0' );
			expect( result ).toEqual( {
				trigger: 'scrollIn',
				effect: 'fade',
				type: 'out',
				direction: null,
				duration: 500,
				replay: false,
				delay: 0,
				easing: 'easeIn',
			} );
		} );

		it( 'should use default duration when missing', () => {
			const result = parseAnimationName( 'load-fade-in' );
			expect( result.duration ).toBe( 600 );
		} );

		it( 'should use default delay when missing', () => {
			const result = parseAnimationName( 'load-fade-in--300--easeIn' );
			expect( result.delay ).toBe( 0 );
		} );
	} );

	describe( 'extractAnimationConfig', () => {
		it( 'should parse legacy string into anim config', () => {
			const result = extractAnimationConfig( 'load-fade-in-top-300-100--easeIn' );
			expect( result ).toEqual( {
				trigger: 'load',
				effect: 'fade',
				type: 'in',
				direction: 'top',
				duration: 300,
				delay: 100,
				easing: 'easeIn',
				replay: false,
			} );
		} );

		it( 'should normalize typed wrapper interaction into anim config (ms)', () => {
			const interaction = {
				$$type: 'interaction-item',
				value: {
					trigger: { $$type: 'string', value: 'load' },
					animation: {
						$$type: 'animation-preset-props',
						value: {
							effect: { $$type: 'string', value: 'fade' },
							type: { $$type: 'string', value: 'in' },
							direction: { $$type: 'string', value: 'right' },
							timing_config: {
								$$type: 'timing-config',
								value: {
									duration: { $$type: 'size', value: { size: 300, unit: 'ms' } },
									delay: { $$type: 'size', value: { size: 0, unit: 'ms' } },
								},
							},
						},
					},
				},
			};

			const result = extractAnimationConfig( interaction );

			expect( result ).toEqual( {
				trigger: 'load',
				breakpoints: {},
				effect: 'fade',
				type: 'in',
				direction: 'right',
				duration: 300,
				delay: 0,
				easing: 'easeIn',
				replay: false,
			} );
		} );

		it( 'should normalize breakpoints into anim config', () => {
			const interaction = mockInteraction( {
				animation: mockAnimation( {
					effect: 'fade',
					type: 'in',
					direction: '',

					timingConfig: mockTiming( {
						duration: 600,
						delay: 100,
					} ),

					config: mockConfig( {
						replay: false,
						easing: 'easeIn',
					} ),
				} ),
				breakpoints: mockBreakpoints( {
					excluded: [ 'widescreen', 'desktop', 'laptop' ],
				} ),
			} );

			const parsed = extractAnimationConfig( interaction );

			expect( parsed.breakpoints ).toEqual( {
				excluded: [ 'widescreen', 'desktop', 'laptop' ],
			} );
		} );

		it( 'should return direction as empty string when typed wrapper has empty string value — regression for direction.split TypeError', () => {
			const interaction = mockInteraction( {
				trigger: 'load',
				animation: mockAnimation( {
					effect: 'fade',
					type: 'in',
					direction: '', // Wrapped as { $$type: 'string', value: '' } by mockAnimation
					timingConfig: mockTiming( { duration: 300, delay: 0 } ),
					config: mockConfig( { replay: false, easing: 'easeIn' } ),
				} ),
				breakpoints: mockBreakpoints( { excluded: [] } ),
			} );

			// Before the fix, direction would be set to the raw wrapper object { $$type: 'string', value: '' }
			// because '' is falsy and the || fallback kicked in, causing direction.split to throw.
			expect( () => extractAnimationConfig( interaction ) ).not.toThrow();
			expect( extractAnimationConfig( interaction ).direction ).toBe( '' );
		} );

		it( 'should normalize size in seconds into ms', () => {
			const interaction = {
				$$type: 'interaction-item',
				value: {
					trigger: { $$type: 'string', value: 'load' },
					animation: {
						$$type: 'animation-preset-props',
						value: {
							effect: { $$type: 'string', value: 'fade' },
							type: { $$type: 'string', value: 'in' },
							direction: { $$type: 'string', value: 'right' },
							timing_config: {
								$$type: 'timing-config',
								value: {
									duration: { $$type: 'size', value: { size: 0.6, unit: 's' } },
									delay: { $$type: 'size', value: { size: 0.1, unit: 's' } },
								},
							},
						},
					},
				},
			};

			const result = extractAnimationConfig( interaction );
			expect( result.duration ).toBe( 600 );
			expect( result.delay ).toBe( 100 );
		} );
	} );

	describe( 'getAnimateFunction', () => {
		beforeEach( () => {
			delete window.animate;
			delete window.Motion;
		} );

		it( 'should return Motion.animate', () => {
			const mockMotion = { animate: jest.fn() };
			window.Motion = mockMotion;
			expect( getAnimateFunction() ).toBe( mockMotion.animate );
		} );

		it( 'should return undefined when neither is available', () => {
			expect( getAnimateFunction() ).toBeUndefined();
		} );
	} );

	describe( 'getInViewFunction', () => {
		beforeEach( () => {
			delete window.inView;
			delete window.Motion;
		} );

		it( 'should return Motion.inView', () => {
			const mockMotion = { inView: jest.fn() };
			window.Motion = mockMotion;
			expect( getInViewFunction() ).toBe( mockMotion.inView );
		} );

		it( 'should return undefined when neither is available', () => {
			expect( getInViewFunction() ).toBeUndefined();
		} );
	} );

	describe( 'waitForAnimateFunction', () => {
		beforeEach( () => {
			jest.useFakeTimers();
			delete window.animate;
			delete window.Motion;
		} );

		afterEach( () => {
			jest.useRealTimers();
		} );

		it( 'should stop polling after maxAttempts', () => {
			const callback = jest.fn();
			waitForAnimateFunction( callback, 3 );
			jest.advanceTimersByTime( 500 );
			expect( callback ).not.toHaveBeenCalled();
		} );
	} );

	describe( 'parseInteractionsData', () => {
		it( 'should parse valid JSON string', () => {
			const data = JSON.stringify( { items: [], version: 1 } );
			const result = parseInteractionsData( data );
			expect( result ).toEqual( { items: [], version: 1 } );
		} );

		it( 'should return data as-is when it is already an object', () => {
			const data = { items: [], version: 1 };
			const result = parseInteractionsData( data );
			expect( result ).toBe( data );
		} );

		it( 'should return null for invalid JSON string', () => {
			const result = parseInteractionsData( '{ invalid json }' );
			expect( result ).toBeNull();
		} );

		it( 'should handle empty string', () => {
			const result = parseInteractionsData( '' );
			expect( result ).toBeNull();
		} );
	} );

	describe( 'extractInteractionId', () => {
		it( 'should extract interaction_id from valid interaction item', () => {
			const interaction = {
				$$type: 'interaction-item',
				value: {
					interaction_id: {
						$$type: 'string',
						value: 'test-interaction-id-123',
					},
					trigger: { $$type: 'string', value: 'load' },
				},
			};

			const result = extractInteractionId( interaction );
			expect( result ).toBe( 'test-interaction-id-123' );
		} );

		it( 'should return null when interaction_id is missing', () => {
			const interaction = {
				$$type: 'interaction-item',
				value: {
					trigger: { $$type: 'string', value: 'load' },
				},
			};

			const result = extractInteractionId( interaction );
			expect( result ).toBeNull();
		} );

		it( 'should return null when interaction_id value is missing', () => {
			const interaction = {
				$$type: 'interaction-item',
				value: {
					interaction_id: { $$type: 'string' },
					trigger: { $$type: 'string', value: 'load' },
				},
			};

			const result = extractInteractionId( interaction );
			expect( result ).toBeNull();
		} );

		it( 'should return null for invalid interaction structure', () => {
			expect( extractInteractionId( null ) ).toBeNull();
			expect( extractInteractionId( undefined ) ).toBeNull();
			expect( extractInteractionId( {} ) ).toBeNull();
			expect( extractInteractionId( { $$type: 'wrong-type' } ) ).toBeNull();
			expect( extractInteractionId( { $$type: 'interaction-item' } ) ).toBeNull();
			expect( extractInteractionId( { $$type: 'interaction-item', value: null } ) ).toBeNull();
		} );

		it( 'should handle temp IDs correctly', () => {
			const interaction = {
				$$type: 'interaction-item',
				value: {
					interaction_id: {
						$$type: 'string',
						value: 'temp-abc123xyz',
					},
					trigger: { $$type: 'string', value: 'load' },
				},
			};

			const result = extractInteractionId( interaction );
			expect( result ).toBe( 'temp-abc123xyz' );
		} );
	} );

	describe( 'shouldResetElementStyles', () => {
		it( 'returns true for an "in" end state that matches the CSS default', () => {
			expect( shouldResetElementStyles( { scale: [ 0, 1 ] } ) ).toBe( true );
			expect( shouldResetElementStyles( { x: [ -100, 0 ], y: [ 50, 0 ] } ) ).toBe( true );
			expect( shouldResetElementStyles( { opacity: [ 0, 1 ] } ) ).toBe( true );
			expect( shouldResetElementStyles( { opacity: [ 0, 1 ], x: [ -50, 0 ] } ) ).toBe( true );
		} );

		it( 'returns false for an "out" end state that is off-identity', () => {
			expect( shouldResetElementStyles( { opacity: [ 1, 0 ] } ) ).toBe( false );
			expect( shouldResetElementStyles( { scale: [ 1, 0 ] } ) ).toBe( false );
			expect( shouldResetElementStyles( { x: [ 0, -100 ] } ) ).toBe( false );
		} );

		it( 'returns true when no end state differs from the CSS default', () => {
			expect( shouldResetElementStyles( {} ) ).toBe( true );
		} );

		it( 'compares the end state against the transform baseline when one is given', () => {
			const baseline = { x: -100, y: 0, scaleX: 1.2, scaleY: 1.2 };

			expect( shouldResetElementStyles( { opacity: [ 0, 1 ], x: [ -100, -100 ] }, baseline ) ).toBe( true );
			expect( shouldResetElementStyles( { opacity: [ 0, 1 ], scale: [ 1.2, 1.2 ] }, baseline ) ).toBe( true );
			expect( shouldResetElementStyles( { opacity: [ 0, 1 ], x: [ -100, -100 ] } ) ).toBe( false );
		} );

		it( 'returns false when the end state differs from the transform baseline', () => {
			const baseline = { x: -100, y: 0, scaleX: 1.2, scaleY: 1.2 };

			expect( shouldResetElementStyles( { x: [ -50, 0 ] }, baseline ) ).toBe( false );
			expect( shouldResetElementStyles( { scale: [ 0, 1 ] }, baseline ) ).toBe( false );
		} );

		it( 'compares the opacity end state against the opacity baseline', () => {
			expect( shouldResetElementStyles( { opacity: [ 0, 0.6 ] }, null, 0.6 ) ).toBe( true );
			expect( shouldResetElementStyles( { opacity: [ 0, 1 ] }, null, 0.6 ) ).toBe( false );
			expect( shouldResetElementStyles( { opacity: [ 0.6, 0 ] }, null, 0.6 ) ).toBe( false );
		} );
	} );

	describe( 'getOpacityBaselineFromComputedStyle', () => {
		afterEach( () => {
			jest.restoreAllMocks();
		} );

		it( 'returns the authored opacity when it is between 0 and 1', () => {
			jest.spyOn( window, 'getComputedStyle' ).mockReturnValue( { opacity: '0.6' } );

			expect( getOpacityBaselineFromComputedStyle( document.createElement( 'div' ) ) ).toBe( 0.6 );
		} );

		it( 'returns 0 for a hidden element, so the reset sees the real stylesheet state', () => {
			jest.spyOn( window, 'getComputedStyle' ).mockReturnValue( { opacity: '0' } );

			expect( getOpacityBaselineFromComputedStyle( document.createElement( 'div' ) ) ).toBe( 0 );
		} );

		it( 'returns 1 for the default and an unreadable opacity', () => {
			const element = document.createElement( 'div' );
			const getComputedStyle = jest.spyOn( window, 'getComputedStyle' );

			[ '1', '', undefined ].forEach( ( opacity ) => {
				getComputedStyle.mockReturnValue( { opacity } );

				expect( getOpacityBaselineFromComputedStyle( element ) ).toBe( 1 );
			} );
		} );
	} );

	describe( 'getFadeTargetOpacity', () => {
		it( 'keeps an authored opacity between 0 and 1 as the fade target', () => {
			expect( getFadeTargetOpacity( 0.6 ) ).toBe( 0.6 );
		} );

		it( 'keeps the fade target at 1 for a default or a hidden element', () => {
			expect( getFadeTargetOpacity( 1 ) ).toBe( 1 );
			expect( getFadeTargetOpacity( 0 ) ).toBe( 1 );
		} );
	} );

	describe( 'endsAtTransformBaseline', () => {
		it( 'returns true when the keyframes do not write a transform', () => {
			expect( endsAtTransformBaseline( { opacity: [ 1, 0 ] } ) ).toBe( true );
		} );

		it( 'returns true when the transform end state matches the baseline', () => {
			const baseline = { x: -100, y: 0, scaleX: 1.2, scaleY: 1.2 };

			expect( endsAtTransformBaseline( { x: [ -200, -100 ] }, baseline ) ).toBe( true );
			expect( endsAtTransformBaseline( { scale: [ 0, 1.2 ] }, baseline ) ).toBe( true );
		} );

		it( 'returns false when the transform end state is off the baseline', () => {
			expect( endsAtTransformBaseline( { x: [ 0, -100 ] } ) ).toBe( false );
			expect( endsAtTransformBaseline( { scale: [ 0, 1 ] }, { x: 0, y: 0, scaleX: 1.2, scaleY: 1.2 } ) ).toBe( false );
		} );

		it( 'ignores a written channel that already matches the baseline', () => {
			expect( endsAtTransformBaseline( { x: [ -100, 0 ], scale: [ 0, 1 ] } ) ).toBe( true );
		} );

		it( 'checks each written scale axis against its own baseline', () => {
			expect( endsAtTransformBaseline( { scaleX: [ 1, 1 ], scaleY: [ 1, 0.5 ] } ) ).toBe( false );
			expect( endsAtTransformBaseline( { scaleX: [ 1, 1.2 ], scaleY: [ 1, 1.2 ] }, { scaleX: 1.2, scaleY: 1.2 } ) ).toBe( true );
		} );
	} );

	describe( 'mergeCommittedTransformChannels', () => {
		it( 'adds the channels an animation leaves off the baseline', () => {
			expect( [ ...mergeCommittedTransformChannels( undefined, { x: [ 0, -100 ] }, null ) ] ).toEqual( [ 'x' ] );
			expect( [ ...mergeCommittedTransformChannels( undefined, { scale: [ 1, 0.5 ] }, null ) ] ).toEqual( [ 'scale' ] );
		} );

		it( 'keeps a committed channel the new animation does not write', () => {
			const committed = mergeCommittedTransformChannels( [ 'x' ], { opacity: [ 0, 1 ] }, null );

			expect( [ ...committed ] ).toEqual( [ 'x' ] );
		} );

		it( 'clears a committed channel that an animation brings back to the baseline', () => {
			const committed = mergeCommittedTransformChannels( [ 'x' ], { x: [ -100, 0 ] }, null );

			expect( committed.size ).toBe( 0 );
		} );

		it( 'tracks channels independently on one element', () => {
			const committed = mergeCommittedTransformChannels( [ 'x' ], { scale: [ 1, 0.5 ] }, null );

			expect( [ ...committed ].sort() ).toEqual( [ 'scale', 'x' ] );
		} );
	} );

	describe( 'preserveOpacityKeyframes', () => {
		it( 'ends an "in" fade and starts an "out" fade at the baseline opacity', () => {
			expect( preserveOpacityKeyframes( { opacity: [ 0, 1 ] }, 0.6 ) ).toEqual( { opacity: [ 0, 0.6 ] } );
			expect( preserveOpacityKeyframes( { opacity: [ 1, 0 ] }, 0.6 ) ).toEqual( { opacity: [ 0.6, 0 ] } );
		} );

		it( 'returns the keyframes untouched when there is nothing to change', () => {
			const keyframes = { opacity: [ 0, 1 ] };

			expect( preserveOpacityKeyframes( keyframes, 1 ) ).toBe( keyframes );
			expect( preserveOpacityKeyframes( { x: [ -50, 0 ] }, 0.6 ) ).toEqual( { x: [ -50, 0 ] } );
		} );
	} );
} );
