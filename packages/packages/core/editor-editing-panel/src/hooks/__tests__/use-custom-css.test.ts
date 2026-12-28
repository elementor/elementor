import { act, createElement } from 'react';
import { createMockStylesProvider, mockHistoryManager } from 'test-utils';
import { createElementStyle, deleteElementStyle } from '@elementor/editor-elements';
import { encodeString } from '@elementor/utils';
import { renderHook } from '@testing-library/react';

import { useClassesProp } from '../../contexts/classes-prop-context';
import { useElement } from '../../contexts/element-context';
import { LinkedElementsProvider } from '../../contexts/linked-elements-context';
import { useStyle } from '../../contexts/style-context';
import { getElementClassesProp, getElementLocalStyle } from '../../utils/element-local-style';
import { useCustomCss } from '../use-custom-css';

jest.mock( '../../contexts/element-context' );
jest.mock( '../../contexts/style-context' );
jest.mock( '../../contexts/classes-prop-context' );
jest.mock( '../../utils/element-local-style' );
jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	getElementLabel: jest.fn(),
	createElementStyle: jest.fn(),
	deleteElementStyle: jest.fn(),
} ) );

describe( 'useCustomCss', () => {
	const historyMock = mockHistoryManager();

	beforeEach( () => {
		historyMock.beforeEach();
		jest.useFakeTimers();
		jest.mocked( useElement ).mockReturnValue( {
			element: { id: 'test-element-id', type: 'test' },
			elementType: { key: 'test', controls: [], title: 'Test', propsSchema: {} },
			settings: {},
		} );
	} );

	afterEach( () => {
		historyMock.afterEach();
		jest.clearAllMocks();
	} );

	it( 'should read customCss from the style variant', () => {
		// Act.
		const mockProvider = createMockStylesProvider( {}, [
			{
				id: 'test-style-id',
				type: 'class',
				label: 'test-class',
				variants: [
					{
						meta: { breakpoint: null, state: null },
						props: {},
						custom_css: { raw: encodeString( '.foo { color: red; }' ) },
					},
				],
			},
		] );

		jest.mocked( useStyle ).mockReturnValue( {
			id: 'test-style-id',
			provider: mockProvider,
			meta: { breakpoint: null, state: null },
		} as never );
		jest.mocked( useClassesProp ).mockReturnValue( 'test-classes-prop' );

		// Act.
		const { result } = renderHook( () => useCustomCss() );

		// Assert.
		expect( result.current.customCss ).toEqual( { raw: '.foo { color: red; }' } );
	} );

	it( 'should return null if no customCss is set', () => {
		// Arrange.
		const mockProvider = createMockStylesProvider( {}, [
			{
				id: 'test-style-id',
				type: 'class',
				label: 'test-class',
				variants: [
					{
						meta: { breakpoint: null, state: null },
						props: {},
						custom_css: null,
					},
				],
			},
		] );

		jest.mocked( useStyle ).mockReturnValue( {
			id: 'test-style-id',
			provider: mockProvider,
			meta: { breakpoint: null, state: null },
		} as never );
		jest.mocked( useClassesProp ).mockReturnValue( 'test-classes-prop' );

		// Act.
		const { result } = renderHook( () => useCustomCss() );

		// Assert.
		expect( result.current.customCss ).toBeNull();
	} );

	it( 'should set customCss and create a style if needed', () => {
		// Arrange.
		jest.mocked( useStyle ).mockReturnValue( {
			id: null,
			provider: null,
			meta: { breakpoint: null, state: null },
		} as never );
		jest.mocked( createElementStyle ).mockReturnValue( 'test-style-id' );
		jest.mocked( useClassesProp ).mockReturnValue( 'test-classes-prop' );

		// Act.
		const { result } = renderHook( () => useCustomCss() );

		act( () => {
			result.current.setCustomCss( '.bar { color: blue; }', { history: { propDisplayName: 'Custom CSS' } } );
		} );

		jest.runAllTimers();

		// Assert.
		expect( createElementStyle ).toHaveBeenCalledWith( {
			elementId: 'test-element-id',
			meta: { breakpoint: null, state: null },
			props: {},
			label: 'local',
			classesProp: 'test-classes-prop',
			custom_css: { raw: encodeString( '.bar { color: blue; }' ) },
			styleId: undefined,
		} );
	} );

	it( 'should sanitize whitespace/empty customCss to empty string', () => {
		// Arrange.
		jest.mocked( useStyle ).mockReturnValue( {
			id: null,
			provider: null,
			meta: { breakpoint: null, state: null },
		} as never );
		jest.mocked( createElementStyle ).mockReturnValue( 'test-style-id' );
		jest.mocked( useClassesProp ).mockReturnValue( 'test-classes-prop' );

		// Act.
		const { result } = renderHook( () => useCustomCss() );

		act( () => {
			result.current.setCustomCss( '   \n\t', { history: { propDisplayName: 'Custom CSS' } } );
		} );

		jest.runAllTimers();

		// Assert.
		expect( createElementStyle ).toHaveBeenCalledWith( expect.objectContaining( { custom_css: { raw: '' } } ) );
	} );

	it( 'should support undo and redo of customCss changes', () => {
		// Arrange.
		const mockProvider = createMockStylesProvider( {}, [
			{
				id: 'test-style-id',
				type: 'class',
				label: 'test-class',
				variants: [
					{
						meta: { breakpoint: null, state: null },
						props: {},
						custom_css: { raw: 'old' },
					},
				],
			},
		] );

		const updateCustomCss = jest.fn();

		mockProvider.actions.updateCustomCss = updateCustomCss;

		jest.mocked( useStyle ).mockReturnValue( {
			id: 'test-style-id',
			provider: mockProvider,
			meta: { breakpoint: null, state: null },
		} as never );

		jest.mocked( useClassesProp ).mockReturnValue( 'test-classes-prop' );

		// Act.
		const { result } = renderHook( () => useCustomCss() );

		act( () => {
			result.current.setCustomCss( 'new', { history: { propDisplayName: 'Custom CSS' } } );
		} );

		jest.runAllTimers();

		expect( updateCustomCss ).toHaveBeenCalledWith(
			expect.objectContaining( { custom_css: { raw: encodeString( 'new' ) } } ),
			{
				elementId: 'test-element-id',
			}
		);

		act( () => {
			historyMock.instance.undo();
		} );

		act( () => {
			historyMock.instance.redo();
		} );

		expect( updateCustomCss ).toHaveBeenCalledTimes( 3 );
	} );

	describe( 'with linked elements', () => {
		const META = { breakpoint: null, state: null };
		const PREVIOUS_CSS = { raw: encodeString( 'color: red;' ) };

		const createLocalProvider = () =>
			createMockStylesProvider(
				{ key: 'document-elements-1', actions: { updateCustomCss: jest.fn() } },
				[ 'local-style', 'linked-style' ].map( ( id ) => ( {
					id,
					type: 'class' as const,
					label: 'local',
					variants: [ { meta: META, props: {}, custom_css: PREVIOUS_CSS } ],
				} ) )
			);

		const setCss = ( css: string ) => {
			const { result } = renderHook( () => useCustomCss(), {
				wrapper: ( { children } ) =>
					createElement(
						LinkedElementsProvider,
						{ elementIds: [ 'linked-with-style', 'linked-without-style' ] },
						children
					),
			} );

			act( () => result.current.setCustomCss( css, { history: { propDisplayName: 'Custom CSS' } } ) );

			jest.runAllTimers();
		};

		let provider: ReturnType< typeof createLocalProvider >;

		beforeEach( () => {
			provider = createLocalProvider();
			jest.mocked( useStyle ).mockReturnValue( { id: 'local-style', provider, meta: META } as never );
			jest.mocked( useClassesProp ).mockReturnValue( 'classes' );
			jest.mocked( getElementClassesProp ).mockReturnValue( 'classes' );
			jest.mocked( getElementLocalStyle ).mockImplementation( ( elementId ) =>
				elementId === 'linked-with-style' ? { styleId: 'linked-style', provider } : null
			);
			jest.mocked( createElementStyle ).mockReturnValue( 'created-style' );
		} );

		it( 'should write the CSS to every linked element and undo it in one step', () => {
			// Act.
			setCss( 'color: blue;' );

			// Assert.
			const customCss = { raw: encodeString( 'color: blue;' ) };

			expect( provider.actions.updateCustomCss ).toHaveBeenCalledWith(
				{ id: 'local-style', meta: META, custom_css: customCss },
				{ elementId: 'test-element-id' }
			);
			expect( provider.actions.updateCustomCss ).toHaveBeenCalledWith(
				{ id: 'linked-style', meta: META, custom_css: customCss },
				{ elementId: 'linked-with-style' }
			);
			expect( createElementStyle ).toHaveBeenCalledWith(
				expect.objectContaining( { elementId: 'linked-without-style', custom_css: customCss } )
			);

			// Act.
			act( () => historyMock.instance.undo() );

			// Assert.
			expect( provider.actions.updateCustomCss ).toHaveBeenLastCalledWith(
				{ id: 'linked-style', meta: META, custom_css: PREVIOUS_CSS },
				{ elementId: 'linked-with-style' }
			);
			expect( deleteElementStyle ).toHaveBeenCalledWith( 'linked-without-style', 'created-style' );
		} );

		it( 'should not create styles on linked elements when the CSS is cleared', () => {
			// Act.
			setCss( '' );

			// Assert.
			expect( provider.actions.updateCustomCss ).toHaveBeenCalledTimes( 2 );
			expect( createElementStyle ).not.toHaveBeenCalled();
		} );
	} );
} );
