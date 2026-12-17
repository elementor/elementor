import { type InteractionItemValue } from '../types';
import {
	buildDisplayLabel,
	createAnimationPreset,
	createExcludedBreakpoints,
	createInteractionBreakpoints,
	createString,
	extractCodeEffectName,
	extractExcludedBreakpoints,
} from '../utils/prop-value-utils';

describe( 'Breakpoints Utility Functions', () => {
	describe( 'createExcludedBreakpoints', () => {
		it( 'should create excluded breakpoints with empty array', () => {
			const result = createExcludedBreakpoints( [] );

			expect( result ).toEqual( {
				$$type: 'excluded-breakpoints',
				value: [],
			} );
		} );

		it( 'should create excluded breakpoints with single breakpoint', () => {
			const result = createExcludedBreakpoints( [ 'desktop' ] );

			expect( result ).toEqual( {
				$$type: 'excluded-breakpoints',
				value: [ { $$type: 'string', value: 'desktop' } ],
			} );
		} );

		it( 'should create excluded breakpoints with multiple breakpoints', () => {
			const result = createExcludedBreakpoints( [ 'desktop', 'tablet' ] );

			expect( result ).toEqual( {
				$$type: 'excluded-breakpoints',
				value: [
					{ $$type: 'string', value: 'desktop' },
					{ $$type: 'string', value: 'tablet' },
				],
			} );
		} );
	} );

	describe( 'createInteractionBreakpoints', () => {
		it( 'should create interaction breakpoints with empty excluded array', () => {
			const result = createInteractionBreakpoints( [] );

			expect( result ).toEqual( {
				$$type: 'interaction-breakpoints',
				value: {
					excluded: {
						$$type: 'excluded-breakpoints',
						value: [],
					},
				},
			} );
		} );

		it( 'should create interaction breakpoints with excluded breakpoints', () => {
			const result = createInteractionBreakpoints( [ 'desktop', 'tablet' ] );

			expect( result ).toEqual( {
				$$type: 'interaction-breakpoints',
				value: {
					excluded: {
						$$type: 'excluded-breakpoints',
						value: [
							{ $$type: 'string', value: 'desktop' },
							{ $$type: 'string', value: 'tablet' },
						],
					},
				},
			} );
		} );

		it( 'should create proper structure with all breakpoints excluded', () => {
			const result = createInteractionBreakpoints( [ 'desktop', 'tablet', 'mobile' ] );

			expect( result.$$type ).toBe( 'interaction-breakpoints' );
			expect( result.value.excluded.$$type ).toBe( 'excluded-breakpoints' );
			expect( result.value.excluded.value ).toHaveLength( 3 );
		} );
	} );

	describe( 'extractExcludedBreakpoints', () => {
		it( 'should return empty array when breakpoints is undefined', () => {
			const result = extractExcludedBreakpoints( undefined );

			expect( result ).toEqual( [] );
		} );

		it( 'should extract empty array from breakpoints with no exclusions', () => {
			const breakpoints = createInteractionBreakpoints( [] );
			const result = extractExcludedBreakpoints( breakpoints );

			expect( result ).toEqual( [] );
		} );

		it( 'should extract single excluded breakpoint', () => {
			const breakpoints = createInteractionBreakpoints( [ 'desktop' ] );
			const result = extractExcludedBreakpoints( breakpoints );

			expect( result ).toEqual( [ 'desktop' ] );
		} );

		it( 'should extract multiple excluded breakpoints', () => {
			const breakpoints = createInteractionBreakpoints( [ 'desktop', 'tablet' ] );
			const result = extractExcludedBreakpoints( breakpoints );

			expect( result ).toEqual( [ 'desktop', 'tablet' ] );
		} );

		it( 'should extract all excluded breakpoints correctly', () => {
			const breakpoints = createInteractionBreakpoints( [ 'desktop', 'tablet', 'mobile' ] );
			const result = extractExcludedBreakpoints( breakpoints );

			expect( result ).toEqual( [ 'desktop', 'tablet', 'mobile' ] );
		} );

		it( 'should handle manually created breakpoints structure', () => {
			const breakpoints = {
				$$type: 'interaction-breakpoints' as const,
				value: {
					excluded: {
						$$type: 'excluded-breakpoints' as const,
						value: [ createString( 'desktop' ), createString( 'mobile' ) ],
					},
				},
			};

			const result = extractExcludedBreakpoints( breakpoints );

			expect( result ).toEqual( [ 'desktop', 'mobile' ] );
		} );
	} );

	describe( 'Integration tests', () => {
		it( 'should create and extract breakpoints consistently', () => {
			const originalExcluded = [ 'desktop', 'tablet' ];
			const breakpoints = createInteractionBreakpoints( originalExcluded );
			const extracted = extractExcludedBreakpoints( breakpoints );

			expect( extracted ).toEqual( originalExcluded );
		} );

		it( 'should handle round-trip with empty array', () => {
			const originalExcluded: string[] = [];
			const breakpoints = createInteractionBreakpoints( originalExcluded );
			const extracted = extractExcludedBreakpoints( breakpoints );

			expect( extracted ).toEqual( originalExcluded );
		} );

		it( 'should handle round-trip with all breakpoints', () => {
			const originalExcluded = [ 'desktop', 'tablet', 'mobile' ];
			const breakpoints = createInteractionBreakpoints( originalExcluded );
			const extracted = extractExcludedBreakpoints( breakpoints );

			expect( extracted ).toEqual( originalExcluded );
		} );
	} );
} );

describe( 'createAnimationPreset code effect', () => {
	const baseProps = { effect: 'code', type: 'in', duration: 600, delay: 0, replay: false };
	const codeEffect = { $$type: 'code-effect', value: { selected: { $$type: 'number', value: 1 } } };

	it( 'should write the code effect unchanged when it is given', () => {
		// Act
		const result = createAnimationPreset( { ...baseProps, codeEffect } );

		// Assert
		expect( result.value.code_effect ).toBe( codeEffect );
	} );

	it( 'should drop the code effect when the effect is not code', () => {
		// Act
		const result = createAnimationPreset( { ...baseProps, effect: 'fade', codeEffect } );

		// Assert
		expect( result.value ).not.toHaveProperty( 'code_effect' );
	} );

	it( 'should not write a code effect key when it is not given', () => {
		// Act
		const result = createAnimationPreset( baseProps );

		// Assert
		expect( result.value ).not.toHaveProperty( 'code_effect' );
	} );
} );

describe( 'code effect display name', () => {
	const createCodeEffect = ( selected: number | undefined ) => ( {
		$$type: 'code-effect',
		value: {
			...( selected !== undefined && { selected: { $$type: 'number', value: selected } } ),
			options: {
				$$type: 'code-effect-options',
				value: [
					{ $$type: 'code-effect-option', value: { name: { $$type: 'string', value: 'First' } } },
					{ $$type: 'code-effect-option', value: { name: { $$type: 'string', value: 'Second' } } },
				],
			},
		},
	} );

	it( 'should return the name of the selected option', () => {
		// Act
		const name = extractCodeEffectName( createCodeEffect( 1 ) );

		// Assert
		expect( name ).toBe( 'Second' );
	} );

	it( 'should fall back to the first option when nothing valid is selected', () => {
		// Act
		const names = [ createCodeEffect( undefined ), createCodeEffect( 9 ) ].map( extractCodeEffectName );

		// Assert
		expect( names ).toEqual( [ 'First', 'First' ] );
	} );

	it( 'should label a code effect interaction with the option name', () => {
		// Arrange
		const item = {
			trigger: createString( 'click' ),
			animation: createAnimationPreset( {
				effect: 'code',
				type: 'in',
				duration: 600,
				delay: 0,
				replay: false,
				codeEffect: createCodeEffect( 1 ),
			} ),
		} as InteractionItemValue;

		// Act
		const label = buildDisplayLabel( item );

		// Assert
		expect( label ).toBe( 'Click: Second ' );
	} );
} );
