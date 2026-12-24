import { createMockElementType } from 'test-utils';
import { createElements, getElementType, updateElementSettings } from '@elementor/editor-elements';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
	WIDGET_DEFINITION,
	WIDGET_ID,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import { createHiddenPartStore, getHiddenPartElement } from '../hidden-part';

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	createElements: jest.fn(),
	getElementLabel: jest.fn( () => 'Tabs' ),
	getElementType: jest.fn(),
	removeElements: jest.fn(),
	updateElementSettings: jest.fn(),
} ) );

const DEFAULT_SVG = { $$type: 'string', value: 'default-icon' };
const PICKED_SVG = { $$type: 'string', value: 'picked-icon' };

const HIDDEN_ICON = { scopeId: 'root', removablePart: 'icon_box', targetPart: 'icon' };
const SHOWN_LABEL = { scopeId: 'root', removablePart: 'label', targetPart: 'label' };

const SVG_TYPE = createMockElementType( {
	key: 'e-svg',
	propsSchema: {
		svg: { kind: 'plain', key: 'string', default: null, meta: {}, settings: {} },
		link: { kind: 'plain', key: 'string', default: null, meta: {}, settings: {} },
	},
} );

describe( 'hidden part', () => {
	let fixture: ClosedStructureFixture;

	beforeEach( () => {
		fixture = setupClosedStructureFixture();

		// The icon is in the template but not in the tree: the part is hidden.
		setCompositeWidgetDefinitions( {
			[ WIDGET_ID ]: {
				...WIDGET_DEFINITION,
				template: {
					elType: 'e-flexbox',
					part: 'root',
					elements: [
						{ elType: 'widget', widgetType: 'e-paragraph', part: 'label' },
						{
							elType: 'e-flexbox',
							part: 'icon_box',
							elements: [
								{ elType: 'widget', widgetType: 'e-svg', part: 'icon', settings: { svg: DEFAULT_SVG } },
							],
						},
					],
				},
				general: [
					{
						section: 'Content',
						fields: [
							{ label: 'Icon', target: { part: 'icon', prop: 'svg' }, removable: { part: 'icon_box' } },
						],
					},
				],
			},
		} );

		jest.mocked( getElementType ).mockImplementation( ( type ) => ( type === 'e-svg' ? SVG_TYPE : null ) );
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
		sessionStorage.clear();
		jest.clearAllMocks();
	} );

	describe( 'getHiddenPartElement', () => {
		it( 'should bind the part type and its template settings under the scope element', () => {
			// Act
			const element = getHiddenPartElement( HIDDEN_ICON, 'e-svg' );

			// Assert
			expect( element ).toEqual( {
				element: { id: fixture.root.id, type: 'e-svg' },
				elementType: SVG_TYPE,
				settings: { svg: DEFAULT_SVG, link: null },
			} );
		} );

		it( 'should give nothing for an unknown type or part', () => {
			// Act & Assert
			expect( getHiddenPartElement( HIDDEN_ICON, 'e-missing' ) ).toBeNull();
			expect( getHiddenPartElement( { ...HIDDEN_ICON, targetPart: 'missing' }, 'e-svg' ) ).toBeNull();
			expect( getHiddenPartElement( { ...HIDDEN_ICON, removablePart: 'missing' }, 'e-svg' ) ).toBeNull();
		} );
	} );

	describe( 'createHiddenPartStore', () => {
		it( 'should read the settings the part comes back with', () => {
			// Arrange
			const store = createHiddenPartStore( HIDDEN_ICON );

			// Act & Assert
			expect( store.read( fixture.root.id, [ 'svg', 'link' ] ) ).toEqual( { svg: DEFAULT_SVG, link: null } );
		} );

		it( 'should show the removable part with the written settings on its target part while it is hidden', () => {
			// Arrange
			const store = createHiddenPartStore( HIDDEN_ICON );

			// Act
			store.write( fixture.root.id, { svg: PICKED_SVG } );

			// Assert
			expect( updateElementSettings ).not.toHaveBeenCalled();
			expect( createElements ).toHaveBeenCalledTimes( 1 );

			const [ { elements } ] = jest.mocked( createElements ).mock.calls[ 0 ];

			expect( elements ).toHaveLength( 1 );
			expect( elements[ 0 ].container ).toBe( fixture.root );
			expect( elements[ 0 ].model ).toEqual(
				expect.objectContaining( {
					part: 'icon_box',
					elements: [
						expect.objectContaining( {
							part: 'icon',
							settings: expect.objectContaining( { svg: PICKED_SVG } ),
						} ),
					],
				} )
			);
		} );

		it( 'should write to the live part once it is shown', () => {
			// Arrange
			const store = createHiddenPartStore( SHOWN_LABEL );

			// Act
			store.write( fixture.root.id, { paragraph: PICKED_SVG } );

			// Assert
			expect( createElements ).not.toHaveBeenCalled();
			expect( updateElementSettings ).toHaveBeenCalledWith( {
				id: fixture.label.id,
				props: { paragraph: PICKED_SVG },
				withHistory: false,
			} );
		} );
	} );
} );
