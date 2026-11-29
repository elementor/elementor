import { getElementStylesInheritance, type StylesInheritanceAPI } from '@elementor/editor-editing-panel';

import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
} from '../../../closed-structure/__tests__/closed-structure-fixture';
import { cleanupRepeaterFixture, setupRepeaterFixture } from '../../../general/__tests__/repeater-fixture';
import { type CompositeWidgetPreset } from '../../../types';
import { WIDGET_STYLES_PROVIDER_KEY } from '../../../widget-styles/widget-styles-provider';
import { isPresetOverridden } from '../is-preset-overridden';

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
			breakpoint: 'desktop',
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
			breakpoint: 'desktop',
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

		// Act & Assert
		expect(
			isPresetOverridden( { rootId: fixture.root.id, preset: PRESET, optionId: 'dark', breakpoint: 'desktop' } )
		).toBe( false );
		expect(
			isPresetOverridden( {
				rootId: fixture.root.id,
				preset: PRESET,
				optionId: 'missing',
				breakpoint: 'desktop',
			} )
		).toBe( false );
	} );
} );
