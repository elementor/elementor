import { createElement, deleteElement, getContainer } from '@elementor/editor-elements';
import { httpService } from '@elementor/http-client';

import { applyAngieConvertWidgetContextMenu } from '../apply-angie-convert-widget-entry-point';
import {
	applyConvertElementContextMenu,
	CONVERT_ELEMENT_ACTION_NAME,
	convertWidgetInPlace,
	loadConvertibleTypes,
	resetConvertibleTypes,
} from '../apply-convert-element-entry-point';

jest.mock( '@elementor/editor-elements', () => ( {
	createElement: jest.fn(),
	deleteElement: jest.fn(),
	getContainer: jest.fn(),
} ) );

jest.mock( '@elementor/http-client', () => ( {
	httpService: jest.fn(),
} ) );

jest.mock( '@elementor/editor-mcp', () => ( {
	sendPromptToAngie: jest.fn(),
} ) );

jest.mock( '../../is-angie-entry-points-enabled', () => ( {
	shouldShowAngieEntryPoints: jest.fn( () => true ),
} ) );

const mockedHttpService = httpService as jest.MockedFunction< typeof httpService >;
const mockedGetContainer = getContainer as jest.MockedFunction< typeof getContainer >;

type EditorWindow = { elementor?: unknown };

const makeView = ( widgetType: string, elType = 'widget' ) => ( {
	options: { model: { get: ( key: string ) => ( { elType, widgetType } )[ key ] } },
	getContainer: () => ( { id: 'abc123' } ),
} );

const makeGroups = () => [ { name: 'save', actions: [ { name: 'save-as-global' } ] } ];

const setHttp = ( { types = [ 'form', 'icon-list' ], convert }: { types?: string[]; convert?: unknown } = {} ) => {
	const get = jest.fn().mockResolvedValue( { data: { data: types } } );
	const post = jest.fn().mockResolvedValue( { data: { data: convert } } );

	mockedHttpService.mockReturnValue( { get, post } as never );

	return { get, post };
};

describe( 'applyConvertElementContextMenu', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		resetConvertibleTypes();
		( window as unknown as EditorWindow ).elementor = {
			helpers: { isAtomicWidget: () => false },
			selection: { isMultiple: () => false },
		};
	} );

	it( 'adds nothing before the convertible types are loaded', () => {
		const groups = applyConvertElementContextMenu( makeGroups(), makeView( 'form' ) );

		expect( groups[ 0 ].actions.map( ( a ) => a.name ) ).toEqual( [ 'save-as-global' ] );
	} );

	it( 'adds the action first in the save group for a widget the converter maps', async () => {
		setHttp();
		await loadConvertibleTypes();

		const groups = applyConvertElementContextMenu( makeGroups(), makeView( 'form' ) );

		expect( groups[ 0 ].actions[ 0 ] ).toMatchObject( {
			name: CONVERT_ELEMENT_ACTION_NAME,
			title: 'Convert to atomic element',
		} );
	} );

	it( 'skips widgets without a mapper and atomic widgets', async () => {
		setHttp();
		await loadConvertibleTypes();

		expect( applyConvertElementContextMenu( makeGroups(), makeView( 'counter' ) )[ 0 ].actions ).toHaveLength( 1 );

		( window as unknown as EditorWindow ).elementor = { helpers: { isAtomicWidget: () => true } };

		expect( applyConvertElementContextMenu( makeGroups(), makeView( 'form' ) )[ 0 ].actions ).toHaveLength( 1 );
	} );

	it( 'hides the AI item for a widget the converter maps', async () => {
		setHttp();
		await loadConvertibleTypes();

		const groups = applyConvertElementContextMenu(
			applyAngieConvertWidgetContextMenu( makeGroups(), makeView( 'form' ) as never ),
			makeView( 'form' )
		);

		expect( groups[ 0 ].actions.map( ( a ) => a.name ) ).toEqual( [
			CONVERT_ELEMENT_ACTION_NAME,
			'save-as-global',
		] );

		const unmapped = applyConvertElementContextMenu(
			applyAngieConvertWidgetContextMenu( makeGroups(), makeView( 'counter' ) as never ),
			makeView( 'counter' )
		);

		expect( unmapped[ 0 ].actions.map( ( a ) => a.name ) ).toEqual( [ 'convert-to-atomic', 'save-as-global' ] );
	} );

	it( 'offers nothing when the types request fails (converter off)', async () => {
		mockedHttpService.mockReturnValue( { get: jest.fn().mockRejectedValue( new Error( '403' ) ) } as never );
		await loadConvertibleTypes();

		expect( applyConvertElementContextMenu( makeGroups(), makeView( 'form' ) )[ 0 ].actions ).toHaveLength( 1 );
	} );
} );

describe( 'convertWidgetInPlace', () => {
	const parent = { id: 'parent' };
	const legacyModel = { id: 'abc123', elType: 'widget', widgetType: 'form', settings: {} };

	beforeEach( () => {
		jest.clearAllMocks();
		mockedGetContainer.mockReturnValue( {
			id: 'abc123',
			parent,
			view: { _index: 2 },
			model: { toJSON: () => legacyModel },
		} as never );
	} );

	it( 'posts the widget to the converter and replaces it with the result at the same place', async () => {
		// The converter keeps the legacy ids; every element of the result gets a fresh one, children included.
		const converted = [
			{
				id: 'abc123',
				elType: 'e-form',
				settings: {},
				elements: [ { id: 'k1', elType: 'widget', widgetType: 'e-form-input', settings: {} } ],
			},
			{ id: 'n2', elType: 'e-paragraph', settings: {} },
		];
		const { post } = setHttp( {
			convert: { elements: converted, report: { counts: { converted: 1, partial: 0, kept_legacy: 0 } } },
		} );

		const count = await convertWidgetInPlace( 'abc123' );

		expect( post ).toHaveBeenCalledWith( 'elementor/v1/legacy-converter/convert', { elements: [ legacyModel ] } );

		const [ first, second ] = jest.mocked( createElement ).mock.calls.map( ( [ params ] ) => params );
		const idPattern = /^[0-9a-f]{7}$/;

		expect( first ).toMatchObject( { container: parent, options: { at: 2 } } );
		expect( first.model ).toMatchObject( { elType: 'e-form', settings: {} } );
		expect( first.model?.id ).toMatch( idPattern );
		expect( first.model?.id ).not.toBe( 'abc123' );

		const child = ( first.model as { elements?: Array< { id?: string; widgetType?: string } > } ).elements?.[ 0 ];

		expect( child ).toMatchObject( { widgetType: 'e-form-input' } );
		expect( child?.id ).toMatch( idPattern );
		expect( child?.id ).not.toBe( 'k1' );

		expect( second ).toMatchObject( { container: parent, options: { at: 3 } } );
		expect( second.model?.id ).not.toBe( 'n2' );
		expect( deleteElement ).toHaveBeenCalledWith( { container: expect.objectContaining( { id: 'abc123' } ) } );
		expect( count ).toBe( 2 );
	} );

	it( 'leaves the page alone when the converter kept the widget legacy', async () => {
		setHttp( {
			convert: { elements: [ legacyModel ], report: { counts: { converted: 0, partial: 0, kept_legacy: 1 } } },
		} );

		const count = await convertWidgetInPlace( 'abc123' );

		expect( count ).toBe( 0 );
		expect( createElement ).not.toHaveBeenCalled();
		expect( deleteElement ).not.toHaveBeenCalled();
	} );

	it( 'fails when the element has no parent', async () => {
		mockedGetContainer.mockReturnValue( null );

		await expect( convertWidgetInPlace( 'missing' ) ).rejects.toThrow( 'no parent' );
	} );
} );
