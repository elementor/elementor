import { createMockElement, createMockElementType } from 'test-utils';
import { getElementType } from '@elementor/editor-elements';
import { type PropType } from '@elementor/editor-props';

import { isContainerInlineEditable, isInlineEditingAllowed } from '../inline-editing-eligibility';

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	getElementType: jest.fn(),
} ) );

const createPlainPropType = ( key: string ): PropType => ( { kind: 'plain', key, settings: {}, meta: {} } );

const createUnionPropType = ( keys: string[] ): PropType =>
	( {
		kind: 'union',
		prop_types: Object.fromEntries( keys.map( ( key ) => [ key, createPlainPropType( key ) ] ) ),
		settings: {},
		meta: {},
	} ) as PropType;

describe( 'isInlineEditingAllowed', () => {
	it( 'should allow inline editing for escaped-html prop values', () => {
		expect(
			isInlineEditingAllowed( {
				rawValue: { $$type: 'escaped-html', value: 'Hello' },
				propTypeFromSchema: null,
			} )
		).toBe( true );
	} );

	it( 'should allow inline editing for string prop values', () => {
		expect(
			isInlineEditingAllowed( {
				rawValue: { $$type: 'string', value: 'Hello' },
				propTypeFromSchema: null,
			} )
		).toBe( true );
	} );

	it.each( [ 'dynamic', 'overridable', 'override' ] )( 'should disallow non-core wrappers: %s', ( $$type ) => {
		expect(
			isInlineEditingAllowed( {
				rawValue: { $$type, value: {} },
				propTypeFromSchema: null,
			} )
		).toBe( false );
	} );

	it( 'should allow when value is unset but schema key is escaped-html', () => {
		expect(
			isInlineEditingAllowed( {
				rawValue: undefined,
				propTypeFromSchema: createPlainPropType( 'escaped-html' ),
			} )
		).toBe( true );
	} );

	it( 'should allow when value is unset but schema key is string', () => {
		expect(
			isInlineEditingAllowed( {
				rawValue: null,
				propTypeFromSchema: createPlainPropType( 'string' ),
			} )
		).toBe( true );
	} );

	it( 'should disallow when value is unset and schema is not core text', () => {
		expect(
			isInlineEditingAllowed( {
				rawValue: undefined,
				propTypeFromSchema: createPlainPropType( 'image' ),
			} )
		).toBe( false );
	} );

	it( 'should allow when value is unset and union schema includes escaped-html', () => {
		expect(
			isInlineEditingAllowed( {
				rawValue: undefined,
				propTypeFromSchema: createUnionPropType( [ 'dynamic', 'escaped-html' ] ),
			} )
		).toBe( true );
	} );

	it( 'should disallow when value is unset and union schema does not include escaped-html/html-v3/string', () => {
		expect(
			isInlineEditingAllowed( {
				rawValue: undefined,
				propTypeFromSchema: createUnionPropType( [ 'dynamic', 'image' ] ),
			} )
		).toBe( false );
	} );
} );

describe( 'isContainerInlineEditable', () => {
	afterEach( () => {
		jest.clearAllMocks();
	} );

	it( 'should allow a text element with a text value', () => {
		// Arrange.
		const container = createMockElement( {
			model: { widgetType: 'e-heading' },
			settings: { title: { $$type: 'string', value: 'Title' } },
		} );

		// Act & Assert.
		expect( isContainerInlineEditable( container ) ).toBe( true );
	} );

	it( 'should allow a text element with an unset value when the schema is text', () => {
		// Arrange.
		jest.mocked( getElementType ).mockReturnValue(
			createMockElementType( { propsSchema: { title: createPlainPropType( 'string' ) } } )
		);
		const container = createMockElement( { model: { widgetType: 'e-heading' } } );

		// Act & Assert.
		expect( isContainerInlineEditable( container ) ).toBe( true );
	} );

	it( 'should disallow a text element with a dynamic value', () => {
		// Arrange.
		const container = createMockElement( {
			model: { widgetType: 'e-heading' },
			settings: { title: { $$type: 'dynamic', value: {} } },
		} );

		// Act & Assert.
		expect( isContainerInlineEditable( container ) ).toBe( false );
	} );

	it( 'should disallow an element type without inline editing', () => {
		// Arrange.
		const container = createMockElement( { model: { widgetType: 'e-image' } } );

		// Act & Assert.
		expect( isContainerInlineEditable( container ) ).toBe( false );
		expect( getElementType ).not.toHaveBeenCalled();
	} );
} );
