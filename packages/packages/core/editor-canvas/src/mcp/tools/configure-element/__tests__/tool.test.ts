import { getContainer, getWidgetsCache, updateElementSettings } from '@elementor/editor-elements';
import { __privateRunCommandSync as runCommandSync } from '@elementor/editor-v1-adapters';

import { convertCssToAtomic } from '../../../utils/convert-css-to-atomic';
import {
	doUpdateElementProperty,
	resolveLocalStyleMeta,
	UnsupportedPropertyError,
} from '../../../utils/do-update-element-property';
import { initConfigureElementTool } from '../tool';
import { scopeStyleSettingsToBreakpoint } from '../v3/configure-v3-element';

jest.mock( '@elementor/editor-elements', () => ( {
	getContainer: jest.fn(),
	getWidgetsCache: jest.fn(),
	updateElementSettings: jest.fn(),
} ) );

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	__privateRunCommandSync: jest.fn(),
	undoable: jest.fn(
		( actions: { do: ( payload: unknown ) => unknown } ) => ( payload: unknown ) => actions.do( payload )
	),
} ) );

jest.mock( '@elementor/editor-mcp', () => ( {
	dispatchMcpStylesAppliedEvent: jest.fn(),
} ) );

jest.mock( '@elementor/editor-props', () => ( {
	Schema: {
		isPropKeyConfigurable: jest.requireActual( '@elementor/editor-props' ).Schema.isPropKeyConfigurable,
	},
} ) );

jest.mock( '../prompt', () => ( {
	CONFIGURE_ELEMENT_GUIDE_URI: 'configure-element-guide-uri',
	generatePrompt: () => '',
} ) );

jest.mock( '../../../resources/widgets-schema-resource', () => ( {
	WIDGET_SCHEMA_URI: 'elementor://widgets/schema/{widgetType}',
} ) );

jest.mock( '../../../resources/dynamic-tags-resource', () => ( {
	DYNAMIC_TAGS_URI: 'elementor://dynamic-tags',
} ) );

jest.mock( '../../../utils/resolve-canonical-prop-name', () => ( {
	resolveCanonicalPropKeys: ( _elementType: string, props: Record< string, unknown > ) => props,
} ) );

jest.mock( '../../../utils/convert-css-to-atomic', () => ( {
	convertCssToAtomic: jest.fn().mockResolvedValue( { props: {}, customCss: '' } ),
} ) );

jest.mock( '../../../utils/do-update-element-property', () => ( {
	...jest.requireActual( '../../../utils/do-update-element-property' ),
	doUpdateElementProperty: jest.fn(),
	resolveLocalStyleMeta: jest.fn(),
} ) );

const ELEMENT_ID = 'el-1';
const ELEMENT_TYPE = 'e-youtube';

type Handler = ( params: {
	elementId: string;
	elementType: string;
	propertiesToChange: Record< string, unknown >;
	style: Record< string, string | null >;
	breakpoint?: string;
} ) => Promise< { success: boolean; warnings?: string } >;

const getHandler = (): Handler => {
	const addTool = jest.fn();
	initConfigureElementTool( { addTool, resource: jest.fn() } as never );
	return addTool.mock.calls[ 0 ][ 0 ].handler;
};

describe( 'configure-element handler unsupported props', () => {
	beforeEach( () => {
		jest.mocked( getWidgetsCache ).mockReturnValue( {
			[ ELEMENT_TYPE ]: { atomic_props_schema: { title: { key: 'title' } } },
		} as never );
		jest.mocked( getContainer ).mockReturnValue( {
			settings: { get: () => ELEMENT_TYPE },
		} as never );
		jest.mocked( doUpdateElementProperty ).mockReset();
	} );

	it( 'skips an unsupported prop, reports it in warnings, and still applies supported props', async () => {
		// Arrange
		jest.mocked( doUpdateElementProperty ).mockImplementation( ( { propertyName } ) => {
			if ( 'link' === propertyName ) {
				throw new UnsupportedPropertyError( ELEMENT_TYPE, 'link', [ 'title' ] );
			}
		} );
		const handler = getHandler();

		// Act
		const result = await handler( {
			elementId: ELEMENT_ID,
			elementType: ELEMENT_TYPE,
			propertiesToChange: {
				title: { $$type: 'string', value: 'Hi' },
				link: { $$type: 'link', value: {} },
			},
			style: {},
		} );

		// Assert
		expect( result.success ).toBe( true );
		expect( result.warnings ).toContain( 'link' );
		expect( doUpdateElementProperty ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'returns no warnings when every prop is supported', async () => {
		// Arrange
		jest.mocked( doUpdateElementProperty ).mockImplementation( () => undefined );
		const handler = getHandler();

		// Act
		const result = await handler( {
			elementId: ELEMENT_ID,
			elementType: ELEMENT_TYPE,
			propertiesToChange: { title: { $$type: 'string', value: 'Hi' } },
			style: {},
		} );

		// Assert
		expect( result.success ).toBe( true );
		expect( result.warnings ).toBeUndefined();
	} );

	it( 'rethrows non-UnsupportedPropertyError failures', async () => {
		// Arrange
		jest.mocked( doUpdateElementProperty ).mockImplementation( () => {
			throw new Error( 'Invalid PropValue' );
		} );
		const handler = getHandler();

		// Act & Assert
		await expect(
			handler( {
				elementId: ELEMENT_ID,
				elementType: ELEMENT_TYPE,
				propertiesToChange: { title: { $$type: 'string', value: 'Hi' } },
				style: {},
			} )
		).rejects.toThrow( /Invalid PropValue/ );
	} );
} );

describe( 'configure-element handler sensitive props', () => {
	beforeEach( () => {
		jest.mocked( getWidgetsCache ).mockReturnValue( {
			[ ELEMENT_TYPE ]: {
				atomic_props_schema: {
					title: { key: 'string', kind: 'plain', settings: {}, meta: {} },
					api_key: { key: 'string', kind: 'plain', settings: {}, meta: { sensitive: true } },
				},
			},
		} as never );
		jest.mocked( getContainer ).mockReturnValue( {
			settings: { get: () => ELEMENT_TYPE },
		} as never );
		jest.mocked( doUpdateElementProperty ).mockReset();
	} );

	it( 'rejects a write to a sensitive prop', async () => {
		// Arrange
		const handler = getHandler();

		// Act & Assert
		await expect(
			handler( {
				elementId: ELEMENT_ID,
				elementType: ELEMENT_TYPE,
				propertiesToChange: { api_key: { $$type: 'string', value: 'secret' } },
				style: {},
			} )
		).rejects.toThrow( 'Not allowed to update api_key' );

		expect( doUpdateElementProperty ).not.toHaveBeenCalled();
	} );

	it( 'still writes non sensitive props', async () => {
		// Arrange
		jest.mocked( doUpdateElementProperty ).mockImplementation( () => undefined );
		const handler = getHandler();

		// Act
		const result = await handler( {
			elementId: ELEMENT_ID,
			elementType: ELEMENT_TYPE,
			propertiesToChange: { title: { $$type: 'string', value: 'Hi' } },
			style: {},
		} );

		// Assert
		expect( result.success ).toBe( true );
		expect( doUpdateElementProperty ).toHaveBeenCalledTimes( 1 );
	} );
} );

describe( 'configure-element handler V3 elements', () => {
	beforeEach( () => {
		jest.mocked( updateElementSettings ).mockReset();
		jest.mocked( runCommandSync ).mockReset();
		jest.mocked( doUpdateElementProperty ).mockReset();
	} );

	it( 'configures a V3 widget via updateElementSettings', async () => {
		// Arrange
		jest.mocked( getWidgetsCache ).mockReturnValue( { heading: {} } as never );
		jest.mocked( getContainer ).mockReturnValue( {
			settings: { get: () => 'heading' },
			controls: {
				title: { type: 'text' },
			},
		} as never );
		const handler = getHandler();

		// Act
		const result = await handler( {
			elementId: ELEMENT_ID,
			elementType: 'heading',
			propertiesToChange: { title: 'Hello' },
			style: {},
		} );

		// Assert
		expect( result.success ).toBe( true );
		expect( updateElementSettings ).toHaveBeenCalledWith(
			expect.objectContaining( {
				id: ELEMENT_ID,
				props: { title: 'Hello' },
				withHistory: true,
			} )
		);
		expect( runCommandSync ).toHaveBeenCalledWith(
			'document/save/set-is-modified',
			{ status: true },
			{ internal: true }
		);
		expect( doUpdateElementProperty ).not.toHaveBeenCalled();
	} );

	it( 'applies V3 common styles including percentage opacity', async () => {
		// Arrange
		jest.mocked( getWidgetsCache ).mockReturnValue( { heading: {} } as never );
		jest.mocked( getContainer ).mockReturnValue( {
			settings: { get: () => 'heading' },
			controls: {
				_z_index: { type: 'number' },
				_opacity: { type: 'slider' },
			},
		} as never );
		const handler = getHandler();

		// Act
		const result = await handler( {
			elementId: ELEMENT_ID,
			elementType: 'heading',
			propertiesToChange: {},
			style: { 'z-index': '5', opacity: '50%' },
		} );

		// Assert
		expect( result.success ).toBe( true );
		expect( updateElementSettings ).toHaveBeenCalledWith(
			expect.objectContaining( {
				id: ELEMENT_ID,
				props: {
					_z_index: 5,
					_opacity: { size: 0.5, unit: 'px' },
				},
				withHistory: true,
			} )
		);
	} );

	it( 'configures layout elements not present in widgetsCache', async () => {
		// Arrange
		jest.mocked( getWidgetsCache ).mockReturnValue( {} as never );
		jest.mocked( getContainer ).mockReturnValue( {
			model: { get: ( key: string ) => ( 'elType' === key ? 'container' : undefined ) },
			controls: {
				width: { type: 'slider', size_units: [ 'px', '%' ] },
			},
		} as never );
		const handler = getHandler();

		// Act
		const result = await handler( {
			elementId: ELEMENT_ID,
			elementType: 'container',
			propertiesToChange: { width: { size: 100, unit: '%' } },
			style: {},
		} );

		// Assert
		expect( result.success ).toBe( true );
		expect( updateElementSettings ).toHaveBeenCalled();
		expect( runCommandSync ).toHaveBeenCalled();
	} );

	it( 'throws for unknown element types without widget cache entry or controls', async () => {
		// Arrange
		jest.mocked( getWidgetsCache ).mockReturnValue( {} as never );
		jest.mocked( getContainer ).mockReturnValue( null );
		const handler = getHandler();

		// Act & Assert
		await expect(
			handler( {
				elementId: ELEMENT_ID,
				elementType: 'unknown-widget',
				propertiesToChange: {},
				style: {},
			} )
		).rejects.toThrow( /Unknown element type/ );
	} );

	it( 'writes V3 styles to responsive controls when breakpoint is provided and warns on non-responsive controls', async () => {
		// Arrange
		jest.mocked( getWidgetsCache ).mockReturnValue( { heading: {} } as never );
		jest.mocked( getContainer ).mockReturnValue( {
			settings: {
				get: () => 'heading',
				toJSON: () => ( {
					_padding_mobile: { top: '4', right: '8', bottom: '4', left: '8', unit: 'px', isLinked: false },
				} ),
			},
			controls: {
				_padding: { type: 'dimensions' },
				_padding_mobile: { type: 'dimensions' },
				_opacity: { type: 'slider' },
			},
		} as never );
		const handler = getHandler();

		// Act
		const result = await handler( {
			elementId: ELEMENT_ID,
			elementType: 'heading',
			propertiesToChange: {},
			style: { 'padding-top': '12px', opacity: '0.5' },
			breakpoint: 'mobile',
		} );

		// Assert
		expect( result.success ).toBe( true );
		expect( result.warnings ).toContain( '_opacity' );
		expect( result.warnings ).toContain( 'mobile' );
		expect( updateElementSettings ).toHaveBeenCalledWith(
			expect.objectContaining( {
				id: ELEMENT_ID,
				props: {
					_padding_mobile: {
						top: '12',
						right: '8',
						bottom: '4',
						left: '8',
						unit: 'px',
						isLinked: false,
					},
				},
				withHistory: true,
			} )
		);
	} );

	it( 'rejects an unknown breakpoint for V3 elements', async () => {
		// Arrange
		jest.mocked( getWidgetsCache ).mockReturnValue( { heading: {} } as never );
		jest.mocked( getContainer ).mockReturnValue( {
			settings: { get: () => 'heading' },
			controls: { _padding: { type: 'dimensions' } },
		} as never );
		const handler = getHandler();

		// Act & Assert
		await expect(
			handler( {
				elementId: ELEMENT_ID,
				elementType: 'heading',
				propertiesToChange: {},
				style: { padding: '10px' },
				breakpoint: 'watch',
			} )
		).rejects.toThrow( /Unknown breakpoint "watch"/ );
		expect( updateElementSettings ).not.toHaveBeenCalled();
	} );

	it( 'enables typography_typography on base control when writing responsive typography fields', () => {
		// Arrange
		const controls = {
			typography_typography: { type: 'popover_toggle' },
			typography_font_size: { type: 'slider' },
			typography_font_size_mobile: { type: 'slider' },
		};

		// Act
		const result = scopeStyleSettingsToBreakpoint(
			{
				typography_typography: 'custom',
				typography_font_size: { size: 16, unit: 'px' },
			},
			controls,
			'mobile'
		);

		// Assert
		expect( result.settings ).toEqual( {
			typography_typography: 'custom',
			typography_font_size_mobile: { size: 16, unit: 'px' },
		} );
		expect( result.warnings ).toEqual( [] );
	} );

	it( 'warns explicitly when mobile border is set without desktop border enabled', async () => {
		// Arrange
		jest.mocked( getWidgetsCache ).mockReturnValue( { heading: {} } as never );
		jest.mocked( getContainer ).mockReturnValue( {
			settings: {
				get: () => 'heading',
				toJSON: () => ( {} ),
			},
			controls: {
				_border_border: { type: 'select' },
				_border_width: { type: 'dimensions' },
				_border_width_mobile: { type: 'dimensions' },
				_border_color: { type: 'color' },
			},
		} as never );
		const handler = getHandler();

		// Act
		const result = await handler( {
			elementId: ELEMENT_ID,
			elementType: 'heading',
			propertiesToChange: {},
			style: { border: '1px solid red' },
			breakpoint: 'mobile',
		} );

		// Assert
		expect( result.success ).toBe( true );
		expect( result.warnings ).toContain( '_border_border' );
		expect( result.warnings ).toContain( 'will not apply unless "_border_border" is enabled on desktop' );
		expect( updateElementSettings ).toHaveBeenCalledWith(
			expect.objectContaining( {
				id: ELEMENT_ID,
				props: {
					_border_width_mobile: {
						top: '1',
						right: '1',
						bottom: '1',
						left: '1',
						unit: 'px',
						isLinked: true,
					},
				},
				withHistory: true,
			} )
		);
	} );

	it( 'omits the desktop-enabler warning when desktop border is already enabled', async () => {
		// Arrange
		jest.mocked( getWidgetsCache ).mockReturnValue( { heading: {} } as never );
		jest.mocked( getContainer ).mockReturnValue( {
			settings: {
				get: () => 'heading',
				toJSON: () => ( { _border_border: 'solid' } ),
			},
			controls: {
				_border_border: { type: 'select' },
				_border_width: { type: 'dimensions' },
				_border_width_mobile: { type: 'dimensions' },
			},
		} as never );
		const handler = getHandler();

		// Act
		const result = await handler( {
			elementId: ELEMENT_ID,
			elementType: 'heading',
			propertiesToChange: {},
			style: { border: '2px solid red' },
			breakpoint: 'mobile',
		} );

		// Assert
		expect( result.success ).toBe( true );
		expect( result.warnings ).toContain( '_border_border' );
		expect( result.warnings ).not.toContain( 'will not apply' );
	} );
} );

describe( 'configure-element handler Submenu entitlement', () => {
	const ENTRY_TYPE = 'e-menu-entry';

	const givenEntry = ( { submenuOn, locked }: { submenuOn: boolean; locked: boolean } ) => {
		jest.mocked( getWidgetsCache ).mockReturnValue( {
			[ ENTRY_TYPE ]: {
				atomic_props_schema: { submenu: { key: 'boolean', kind: 'plain', settings: {}, meta: {} } },
				meta: { submenu_entitlement: { locked } },
			},
		} as never );
		jest.mocked( getContainer ).mockReturnValue( {
			settings: {
				get: ( key: string ) => {
					if ( 'widgetType' === key ) {
						return ENTRY_TYPE;
					}

					return 'submenu' === key ? { value: submenuOn } : undefined;
				},
			},
			type: ENTRY_TYPE,
		} as never );
		jest.mocked( doUpdateElementProperty ).mockReset();
	};

	it( 'leaves the Submenu off when Submenu creation is locked, and reports it as a warning', async () => {
		// Arrange
		givenEntry( { submenuOn: false, locked: true } );
		const handler = getHandler();

		// Act
		const result = await handler( {
			elementId: ELEMENT_ID,
			elementType: ENTRY_TYPE,
			propertiesToChange: { submenu: { $$type: 'boolean', value: true } },
			style: {},
		} );

		// Assert
		expect( doUpdateElementProperty ).not.toHaveBeenCalled();
		expect( result.warnings ).toMatch( /Submenu creation is not available on this license/ );
	} );

	it( 'keeps an existing Submenu editable when locked', async () => {
		// Arrange
		givenEntry( { submenuOn: true, locked: true } );
		const handler = getHandler();

		// Act
		const result = await handler( {
			elementId: ELEMENT_ID,
			elementType: ENTRY_TYPE,
			propertiesToChange: { submenu: { $$type: 'boolean', value: false } },
			style: {},
		} );

		// Assert
		expect( result.success ).toBe( true );
		expect( doUpdateElementProperty ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'turns the Submenu on when not locked', async () => {
		// Arrange
		givenEntry( { submenuOn: false, locked: false } );
		const handler = getHandler();

		// Act
		const result = await handler( {
			elementId: ELEMENT_ID,
			elementType: ENTRY_TYPE,
			propertiesToChange: { submenu: { $$type: 'boolean', value: true } },
			style: {},
		} );

		// Assert
		expect( result.success ).toBe( true );
		expect( doUpdateElementProperty ).toHaveBeenCalledTimes( 1 );
	} );
} );

describe( 'configure-element handler Submenu layer sync', () => {
	const ENTRY_TYPE = 'e-menu-entry';

	it( 'writes the Submenu setting through the live element without a temporary reconcile', async () => {
		// Arrange
		jest.mocked( getWidgetsCache ).mockReturnValue( {
			[ ENTRY_TYPE ]: {
				atomic_props_schema: { submenu: { key: 'boolean', kind: 'plain', settings: {}, meta: {} } },
				meta: { submenu_entitlement: { locked: false } },
			},
		} as never );
		jest.mocked( getContainer ).mockReturnValue( {
			settings: { get: ( key: string ) => ( 'widgetType' === key ? ENTRY_TYPE : undefined ) },
			type: ENTRY_TYPE,
		} as never );
		jest.mocked( doUpdateElementProperty ).mockReset();
		const handler = getHandler();

		// Act
		await handler( {
			elementId: ELEMENT_ID,
			elementType: ENTRY_TYPE,
			propertiesToChange: { submenu: { $$type: 'boolean', value: true } },
			style: {},
		} );

		// Assert
		expect( doUpdateElementProperty ).toHaveBeenCalledTimes( 1 );
		expect( doUpdateElementProperty ).toHaveBeenCalledWith(
			expect.objectContaining( { elementId: ELEMENT_ID, propertyName: 'submenu' } )
		);
	} );
} );

describe( 'configure-element handler breakpoint', () => {
	beforeEach( () => {
		jest.mocked( getWidgetsCache ).mockReturnValue( {
			[ ELEMENT_TYPE ]: { atomic_props_schema: { title: { key: 'title' } } },
		} as never );
		jest.mocked( getContainer ).mockReturnValue( {
			settings: { get: () => ELEMENT_TYPE },
		} as never );
		jest.mocked( doUpdateElementProperty ).mockReset();
		jest.mocked( convertCssToAtomic ).mockResolvedValue( { props: {}, customCss: 'color: red;' } as never );
	} );

	it( 'passes the breakpoint to the style write', async () => {
		// Arrange
		const handler = getHandler();

		// Act
		await handler( {
			elementId: ELEMENT_ID,
			elementType: ELEMENT_TYPE,
			propertiesToChange: {},
			style: { color: 'red' },
			breakpoint: 'tablet',
		} );

		// Assert
		expect( resolveLocalStyleMeta ).toHaveBeenCalledWith( 'tablet' );
		expect( doUpdateElementProperty ).toHaveBeenCalledWith(
			expect.objectContaining( { propertyName: '_styles', breakpoint: 'tablet' } )
		);
	} );

	it( 'rejects an invalid breakpoint before writing any property or style', async () => {
		// Arrange
		jest.mocked( resolveLocalStyleMeta ).mockImplementationOnce( () => {
			throw new Error( 'Unknown or disabled breakpoint "watch"' );
		} );
		const handler = getHandler();

		// Act & Assert
		await expect(
			handler( {
				elementId: ELEMENT_ID,
				elementType: ELEMENT_TYPE,
				propertiesToChange: { title: 'new' },
				style: { color: 'red' },
				breakpoint: 'watch',
			} )
		).rejects.toThrow( /Unknown or disabled breakpoint "watch"/ );
		expect( resolveLocalStyleMeta ).toHaveBeenCalledWith( 'watch' );
		expect( doUpdateElementProperty ).not.toHaveBeenCalled();
	} );
} );
