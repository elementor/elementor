import { getElementStylesInheritance, type StylesInheritanceAPI } from '@elementor/editor-editing-panel';

import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
} from '../../../closed-structure/__tests__/closed-structure-fixture';
import { cleanupRepeaterFixture, setupRepeaterFixture } from '../../../general/__tests__/repeater-fixture';
import { type CompositeWidgetPreset } from '../../../types';
import { WIDGET_STYLES_PROVIDER_KEY } from '../../../widget-styles/widget-styles-provider';
import { createPartSnapshotReader, isPresetOverridden } from '../is-preset-overridden';

jest.mock( '@elementor/editor-editing-panel', () => ( {
	...jest.requireActual( '@elementor/editor-editing-panel' ),
	getElementStylesInheritance: jest.fn(),
} ) );

const DESKTOP = { breakpoint: 'desktop', state: null } as const;

const PRESET: CompositeWidgetPreset = {
	id: 'label_color',
	label: 'Label color',
	default: 'dark',
	options: [
		{
			id: 'dark',
			label: 'Dark',
			styles: {
				label: {
					variants: [
						{ meta: DESKTOP, props: { color: { $$type: 'color', value: '#111111' } }, custom_css: null },
						{
							meta: { breakpoint: 'desktop', state: 'hover' },
							props: { 'background-color': { $$type: 'color', value: '#222222' } },
							custom_css: null,
						},
					],
				},
			},
		},
	],
};

const givenColorChain = ( providers: string[] ) => {
	jest.mocked( getElementStylesInheritance ).mockReturnValue( {
		getSnapshot: () => ( { color: providers.map( ( provider ) => ( { provider } ) ) } ),
	} as unknown as StylesInheritanceAPI );
};

describe( 'isPresetOverridden', () => {
	let fixture: ClosedStructureFixture;

	beforeEach( () => {
		fixture = setupClosedStructureFixture();
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
	} );

	it.each( [
		{ name: 'a local style', providers: [ 'document-elements-1', WIDGET_STYLES_PROVIDER_KEY ], expected: true },
		{ name: 'a global class', providers: [ 'global-classes', WIDGET_STYLES_PROVIDER_KEY ], expected: true },
		{ name: 'nothing', providers: [ WIDGET_STYLES_PROVIDER_KEY, WIDGET_STYLES_PROVIDER_KEY ], expected: false },
		{ name: 'only a base style below', providers: [ 'element-base-styles' ], expected: false },
	] )( 'should be $expected when $name wins the prop', ( { providers, expected } ) => {
		// Arrange
		givenColorChain( providers );

		// Act
		const result = isPresetOverridden( {
			rootId: fixture.root.id,
			preset: PRESET,
			optionId: 'dark',
			readPartSnapshot: createPartSnapshotReader( 'desktop' ),
		} );

		// Assert
		expect( result ).toBe( expected );
		expect( getElementStylesInheritance ).toHaveBeenCalledWith( fixture.label.id );
	} );

	it( 'should be overridden when any repeater item wins the prop', () => {
		// Arrange
		cleanupClosedStructureFixture();
		const repeaterFixture = setupRepeaterFixture();
		const itemPreset: CompositeWidgetPreset = {
			...PRESET,
			options: [ { ...PRESET.options[ 0 ], styles: { feature_text: PRESET.options[ 0 ].styles.label } } ],
		};
		const overriddenTextId = repeaterFixture.texts[ 1 ].id;
		jest.mocked( getElementStylesInheritance ).mockImplementation(
			( elementId ) =>
				( {
					getSnapshot: () => ( {
						color: [
							{
								provider:
									elementId === overriddenTextId ? 'document-elements-1' : WIDGET_STYLES_PROVIDER_KEY,
							},
							{ provider: WIDGET_STYLES_PROVIDER_KEY },
						],
					} ),
				} ) as unknown as StylesInheritanceAPI
		);

		// Act
		const result = isPresetOverridden( {
			rootId: repeaterFixture.root.id,
			preset: itemPreset,
			optionId: 'dark',
			readPartSnapshot: createPartSnapshotReader( 'desktop' ),
		} );

		// Assert
		expect( result ).toBe( true );
		cleanupRepeaterFixture();
	} );

	it( 'should ignore state variants and unknown options', () => {
		// Arrange
		jest.mocked( getElementStylesInheritance ).mockReturnValue( {
			getSnapshot: () => ( {
				'background-color': [ { provider: 'document-elements-1' }, { provider: WIDGET_STYLES_PROVIDER_KEY } ],
			} ),
		} as unknown as StylesInheritanceAPI );

		const readPartSnapshot = createPartSnapshotReader( 'desktop' );

		// Act & Assert
		expect(
			isPresetOverridden( { rootId: fixture.root.id, preset: PRESET, optionId: 'dark', readPartSnapshot } )
		).toBe( false );
		expect(
			isPresetOverridden( { rootId: fixture.root.id, preset: PRESET, optionId: 'missing', readPartSnapshot } )
		).toBe( false );
	} );

	it( 'should build the inheritance of a part once when presets that style it share a reader', () => {
		// Arrange
		givenColorChain( [ 'document-elements-1', WIDGET_STYLES_PROVIDER_KEY ] );
		jest.mocked( getElementStylesInheritance ).mockClear();

		const readPartSnapshot = createPartSnapshotReader( 'desktop' );
		const presetsStylingLabel = [ PRESET, { ...PRESET, id: 'label_tone' } ];

		// Act
		const results = presetsStylingLabel.map( ( preset ) =>
			isPresetOverridden( { rootId: fixture.root.id, preset, optionId: 'dark', readPartSnapshot } )
		);

		// Assert
		expect( results ).toEqual( [ true, true ] );
		expect( getElementStylesInheritance ).toHaveBeenCalledTimes( 1 );
		expect( getElementStylesInheritance ).toHaveBeenCalledWith( fixture.label.id );
	} );

	it( "should read each part at its reader's breakpoint", () => {
		// Arrange
		const getSnapshot = jest.fn( () => ( {} ) );

		jest.mocked( getElementStylesInheritance ).mockReturnValue( {
			getSnapshot,
		} as unknown as StylesInheritanceAPI );

		const readDesktop = createPartSnapshotReader( 'desktop' );
		const readTablet = createPartSnapshotReader( 'tablet' );

		// Act
		readDesktop( fixture.label.id );
		readTablet( fixture.label.id );

		// Assert
		expect( getSnapshot ).toHaveBeenNthCalledWith( 1, { breakpoint: 'desktop', state: null } );
		expect( getSnapshot ).toHaveBeenNthCalledWith( 2, { breakpoint: 'tablet', state: null } );
	} );
} );
