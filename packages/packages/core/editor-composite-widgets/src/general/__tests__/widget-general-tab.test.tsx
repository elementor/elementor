import * as React from 'react';
import { createMockElement, createMockElementType, dispatchCommandAfter, renderWithTheme } from 'test-utils';
import { highlightElement } from '@elementor/editor-canvas';
import { ElementProvider, type Removable } from '@elementor/editor-editing-panel';
import {
	type Control,
	type ControlItem,
	createElements,
	type ElementType,
	getElementType,
	removeElements,
} from '@elementor/editor-elements';
import { act, fireEvent, screen } from '@testing-library/react';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
	WIDGET_DEFINITION,
	WIDGET_ID,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import { type CompositeWidgetGeneralEntry, type CompositeWidgetSlotField } from '../../types';
import { editSlot } from '../edit-slot';
import { WidgetGeneralTab } from '../widget-general-tab';
import { actAndFlushFrame } from './act-and-flush-frame';

jest.mock( '../edit-slot' );

jest.mock( '@elementor/editor-canvas', () => ( {
	...jest.requireActual( '@elementor/editor-canvas' ),
	highlightElement: jest.fn(),
} ) );

jest.mock( '@elementor/editor-editing-panel', () => {
	const actual = jest.requireActual( '@elementor/editor-editing-panel' );
	const { createElement, Fragment } = jest.requireActual( 'react' );

	return {
		...actual,
		SettingsControl: ( { control, removable }: { control: Control; removable?: Removable | null } ) => {
			const { element } = actual.useElement();

			return createElement(
				Fragment,
				null,
				createElement(
					'div',
					{
						'data-control-variant': control.value.props?.controlVariant,
						'data-layout': control.value.meta?.layout,
						'data-has-promotion': 'promotion' in ( control.value.props ?? {} ),
					},
					`${ control.value.label } -> ${ element.id }`
				),
				removable && createElement( actual.RemovableRow, { removable, control } )
			);
		},
	};
} );

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	createElements: jest.fn(),
	getElementLabel: jest.fn( () => 'Flexbox' ),
	getElementType: jest.fn(),
	removeElements: jest.fn(),
} ) );

const GENERAL: CompositeWidgetGeneralEntry[] = [
	{
		section: 'Content',
		fields: [
			{ label: 'Text', target: { part: 'label', prop: 'paragraph' } },
			{ label: 'Icon', target: { part: 'icon', prop: 'svg' } },
			{ label: 'Unknown prop', target: { part: 'label', prop: 'missing' } },
			{ label: 'Panel', fields: [ { label: 'Panel link', target: { part: 'tab_content', prop: 'link' } } ] },
		],
	},
	{
		repeater: 'labels',
		label: 'Labels',
		item: 'label',
		container: 'root',
		item_fields: [],
		prototype: { elType: 'widget', widgetType: 'e-paragraph', part: 'label' },
	},
];

const createControl = ( bind: string ): Control => ( {
	type: 'control',
	value: { bind, label: bind, type: 'text', props: {} },
} );

const ROOT_SETTINGS_SECTION: ControlItem = {
	type: 'section',
	value: { label: 'Settings', items: [ createControl( 'link' ), createControl( 'tag' ) ] },
};

const ELEMENT_TYPES: Record< string, ElementType > = {
	'e-flexbox': createMockElementType( { key: 'e-flexbox', controls: [ ROOT_SETTINGS_SECTION ] } ),
	'e-paragraph': createMockElementType( { key: 'e-paragraph', controls: [ createControl( 'paragraph' ) ] } ),
};

describe( '<WidgetGeneralTab />', () => {
	let fixture: ClosedStructureFixture;

	beforeEach( () => {
		fixture = setupClosedStructureFixture();

		setCompositeWidgetDefinitions( { [ WIDGET_ID ]: { ...WIDGET_DEFINITION, general: GENERAL } } );

		jest.mocked( getElementType ).mockImplementation( ( type ) => ELEMENT_TYPES[ type ] ?? null );
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
		sessionStorage.clear();
		jest.clearAllMocks();
	} );

	it( "should render each field with the target atom's control in that atom's context", () => {
		// Arrange
		const element = { id: fixture.root.id, type: 'e-flexbox' };

		// Act
		renderWithTheme(
			<ElementProvider element={ element } elementType={ ELEMENT_TYPES[ 'e-flexbox' ] } settings={ {} }>
				<WidgetGeneralTab />
			</ElementProvider>
		);

		// Assert
		expect( screen.getByText( 'Content' ) ).toBeInTheDocument();
		expect( screen.getByText( `Text -> ${ fixture.label.id }` ) ).toBeInTheDocument();
		expect( screen.getByText( `Panel link -> ${ fixture.slot.id }` ) ).toBeInTheDocument();
	} );

	it( 'should render the fields with the compact control variant', () => {
		// Arrange
		const element = { id: fixture.root.id, type: 'e-flexbox' };

		// Act
		renderWithTheme(
			<ElementProvider element={ element } elementType={ ELEMENT_TYPES[ 'e-flexbox' ] } settings={ {} }>
				<WidgetGeneralTab />
			</ElementProvider>
		);

		// Assert
		expect( screen.getByText( `Text -> ${ fixture.label.id }` ) ).toHaveAttribute(
			'data-control-variant',
			'compact'
		);
		expect( screen.getByText( `Panel link -> ${ fixture.slot.id }` ) ).toHaveAttribute(
			'data-control-variant',
			'compact'
		);
	} );

	it.each( [
		{ controlType: 'svg-media', layout: 'two-columns' },
		{ controlType: 'video', layout: 'custom' },
	] )(
		'should lay out $controlType fields as $layout and leave other fields as they are',
		( { controlType, layout } ) => {
			// Arrange
			const element = { id: fixture.root.id, type: 'e-flexbox' };
			const paragraphType = createMockElementType( {
				key: 'e-paragraph',
				controls: [
					{ type: 'control', value: { bind: 'paragraph', label: 'paragraph', type: controlType, props: {} } },
				],
			} );

			jest.mocked( getElementType ).mockImplementation( ( type ) =>
				type === 'e-paragraph' ? paragraphType : ELEMENT_TYPES[ type ] ?? null
			);

			// Act
			renderWithTheme(
				<ElementProvider element={ element } elementType={ ELEMENT_TYPES[ 'e-flexbox' ] } settings={ {} }>
					<WidgetGeneralTab />
				</ElementProvider>
			);

			// Assert
			expect( screen.getByText( `Text -> ${ fixture.label.id }` ) ).toHaveAttribute( 'data-layout', layout );
			expect( screen.getByText( `Panel link -> ${ fixture.slot.id }` ) ).not.toHaveAttribute( 'data-layout' );
		}
	);

	it( "should leave out the atom's promotion and keep its other props", () => {
		// Arrange
		const element = { id: fixture.root.id, type: 'e-flexbox' };
		const paragraphType = createMockElementType( {
			key: 'e-paragraph',
			controls: [
				{
					type: 'control',
					value: {
						bind: 'paragraph',
						label: 'paragraph',
						type: 'inline-editing',
						props: { promotion: { label: 'Improve', content: 'Promotion content' } },
					},
				},
			],
		} );

		jest.mocked( getElementType ).mockImplementation( ( type ) =>
			type === 'e-paragraph' ? paragraphType : ELEMENT_TYPES[ type ] ?? null
		);

		// Act
		renderWithTheme(
			<ElementProvider element={ element } elementType={ ELEMENT_TYPES[ 'e-flexbox' ] } settings={ {} }>
				<WidgetGeneralTab />
			</ElementProvider>
		);

		// Assert
		const field = screen.getByText( `Text -> ${ fixture.label.id }` );

		expect( field ).toHaveAttribute( 'data-has-promotion', 'false' );
		expect( field ).toHaveAttribute( 'data-control-variant', 'compact' );
	} );

	it( "should render the root's own settings after the fields", () => {
		// Arrange
		const element = { id: fixture.root.id, type: 'e-flexbox' };

		// Act
		renderWithTheme(
			<ElementProvider element={ element } elementType={ ELEMENT_TYPES[ 'e-flexbox' ] } settings={ {} }>
				<WidgetGeneralTab />
			</ElementProvider>
		);

		fireEvent.click( screen.getByRole( 'button', { name: 'Settings section' } ) );

		// Assert
		expect( screen.getByText( 'link' ) ).toBeInTheDocument();
		expect( screen.getByText( 'tag' ) ).toBeInTheDocument();
	} );

	it( 'should render a repeater as its own section, in definition order', () => {
		// Arrange
		const element = { id: fixture.root.id, type: 'e-flexbox' };

		// Act
		renderWithTheme(
			<ElementProvider element={ element } elementType={ ELEMENT_TYPES[ 'e-flexbox' ] } settings={ {} }>
				<WidgetGeneralTab />
			</ElementProvider>
		);

		// Assert
		const sectionTitles = screen
			.getAllByRole( 'button', { name: /section$/ } )
			.map( ( { textContent } ) => textContent );

		expect( sectionTitles.slice( 0, 2 ) ).toEqual( [ 'Content', 'Labels' ] );
	} );

	it( 'should render a setting field next to the part fields of its section', () => {
		// Arrange
		const element = { id: fixture.root.id, type: 'e-flexbox' };
		const general: CompositeWidgetGeneralEntry[] = [
			{
				section: 'Content',
				fields: [
					{ label: 'Text', target: { part: 'label', prop: 'paragraph' } },
					{ label: 'Copied message', target: { setting: 'message' } },
				],
			},
		];

		setCompositeWidgetDefinitions( {
			[ WIDGET_ID ]: {
				...WIDGET_DEFINITION,
				general,
				settings: {
					schema: { message: { kind: 'plain', key: 'string', default: null, meta: {}, settings: {} } },
					controls: [ createControl( 'message' ) ],
				},
			},
		} );

		// Act
		renderWithTheme(
			<ElementProvider element={ element } elementType={ ELEMENT_TYPES[ 'e-flexbox' ] } settings={ {} }>
				<WidgetGeneralTab />
			</ElementProvider>
		);

		// Assert
		expect( screen.getByText( `Text -> ${ fixture.label.id }` ) ).toBeInTheDocument();
		expect( screen.getByText( `Copied message -> ${ fixture.root.id }` ) ).toBeInTheDocument();
	} );

	it( 'should hide fields whose part or control is missing', () => {
		// Arrange
		const element = { id: fixture.root.id, type: 'e-flexbox' };

		// Act
		renderWithTheme(
			<ElementProvider element={ element } elementType={ ELEMENT_TYPES[ 'e-flexbox' ] } settings={ {} }>
				<WidgetGeneralTab />
			</ElementProvider>
		);

		// Assert
		expect( screen.queryByText( /^Icon/ ) ).not.toBeInTheDocument();
		expect( screen.queryByText( /^Unknown prop/ ) ).not.toBeInTheDocument();
	} );

	it( 'should render a button for a removable field and hide its control when the part is missing', () => {
		// Arrange
		const element = { id: fixture.root.id, type: 'e-flexbox' };
		const general: CompositeWidgetGeneralEntry[] = [
			{
				section: 'Content',
				fields: [
					{ label: 'Badge', target: { part: 'label', prop: 'paragraph' }, removable: true },
					{ label: 'Icon', target: { part: 'icon', prop: 'svg' }, removable: { part: 'icon_box' } },
				],
			},
		];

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
							elements: [ { elType: 'widget', widgetType: 'e-svg', part: 'icon' } ],
						},
					],
				},
				general,
			},
		} );

		// Act
		renderWithTheme(
			<ElementProvider element={ element } elementType={ ELEMENT_TYPES[ 'e-flexbox' ] } settings={ {} }>
				<WidgetGeneralTab />
			</ElementProvider>
		);

		// Assert
		expect( screen.getByText( `Badge -> ${ fixture.label.id }` ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Hide badge' } ) ).toBeInTheDocument();
		expect( screen.getByText( 'Icon' ) ).toBeInTheDocument();
		expect( screen.queryByText( /^Icon ->/ ) ).not.toBeInTheDocument();

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Hide badge' } ) );
		fireEvent.click( screen.getByRole( 'button', { name: 'Show icon' } ) );

		// Assert
		expect( removeElements ).toHaveBeenCalledWith(
			expect.objectContaining( { elementIds: [ fixture.label.id ] } )
		);
		expect( createElements ).toHaveBeenCalledWith(
			expect.objectContaining( {
				elements: [ expect.objectContaining( { container: fixture.root } ) ],
			} )
		);
	} );

	it( 'should show a hidden media part again from the None cell of its row', () => {
		// Arrange
		const element = { id: fixture.root.id, type: 'e-flexbox' };
		const svgType = createMockElementType( {
			key: 'e-svg',
			controls: [ { type: 'control', value: { bind: 'svg', label: 'svg', type: 'svg-media', props: {} } } ],
		} );

		jest.mocked( getElementType ).mockImplementation( ( type ) =>
			type === 'e-svg' ? svgType : ELEMENT_TYPES[ type ] ?? null
		);

		setCompositeWidgetDefinitions( {
			[ WIDGET_ID ]: {
				...WIDGET_DEFINITION,
				template: {
					elType: 'e-flexbox',
					part: 'root',
					elements: [ { elType: 'widget', widgetType: 'e-svg', part: 'icon' } ],
				},
				general: [
					{
						section: 'Content',
						fields: [ { label: 'Icon', target: { part: 'icon', prop: 'svg' }, removable: true } ],
					},
				],
			},
		} );

		// Act
		renderWithTheme(
			<ElementProvider element={ element } elementType={ ELEMENT_TYPES[ 'e-flexbox' ] } settings={ {} }>
				<WidgetGeneralTab />
			</ElementProvider>
		);
		const noneCell = screen.getByRole( 'button', { name: 'Show icon' } );

		// Assert: the hidden row keeps the whole control, bound under the widget root, with "None" pressed.
		expect( screen.getByText( `Icon -> ${ fixture.root.id }` ) ).toBeInTheDocument();
		expect( noneCell ).toHaveAttribute( 'aria-pressed', 'true' );

		// Act
		fireEvent.click( noneCell );

		// Assert
		expect( createElements ).toHaveBeenCalledWith(
			expect.objectContaining( {
				elements: [ expect.objectContaining( { container: fixture.root } ) ],
			} )
		);
	} );

	it( 'should move focus to the show button once a field part is hidden', async () => {
		// Arrange
		const element = { id: fixture.root.id, type: 'e-flexbox' };

		setCompositeWidgetDefinitions( {
			[ WIDGET_ID ]: {
				...WIDGET_DEFINITION,
				template: {
					elType: 'e-flexbox',
					part: 'root',
					elements: [ { elType: 'widget', widgetType: 'e-paragraph', part: 'label' } ],
				},
				general: [
					{
						section: 'Content',
						fields: [ { label: 'Badge', target: { part: 'label', prop: 'paragraph' }, removable: true } ],
					},
				],
			},
		} );

		renderWithTheme(
			<ElementProvider element={ element } elementType={ ELEMENT_TYPES[ 'e-flexbox' ] } settings={ {} }>
				<WidgetGeneralTab />
			</ElementProvider>
		);

		const { children: rootChildren = [] } = fixture.root;
		const hideButton = screen.getByRole( 'button', { name: 'Hide badge' } );

		// Act
		act( () => hideButton.focus() );
		fireEvent.click( hideButton );
		await actAndFlushFrame( () => {
			rootChildren.splice( rootChildren.indexOf( fixture.label ), 1 );
			dispatchCommandAfter( 'document/elements/delete' );
		} );

		// Assert
		expect( screen.getByRole( 'button', { name: 'Show badge' } ) ).toHaveFocus();
	} );

	it( 'should keep the hide button when the control of a shown part is missing', () => {
		// Arrange
		const element = { id: fixture.root.id, type: 'e-flexbox' };
		const iconBox = createMockElement( {
			model: { id: 'icon-box', elType: 'e-flexbox', part: 'icon_box' },
			parent: fixture.root,
		} );

		const { children: rootChildren = [] } = fixture.root;
		rootChildren.push( iconBox );

		setCompositeWidgetDefinitions( {
			[ WIDGET_ID ]: {
				...WIDGET_DEFINITION,
				template: {
					elType: 'e-flexbox',
					part: 'root',
					elements: [
						{
							elType: 'e-flexbox',
							part: 'icon_box',
							elements: [ { elType: 'widget', widgetType: 'e-svg', part: 'icon' } ],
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

		// Act
		renderWithTheme(
			<ElementProvider element={ element } elementType={ ELEMENT_TYPES[ 'e-flexbox' ] } settings={ {} }>
				<WidgetGeneralTab />
			</ElementProvider>
		);

		// Assert
		expect( screen.getByText( 'Icon' ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Hide icon' } ) ).toBeInTheDocument();
	} );

	it( 'should render a button beside a setting field that removes a part', () => {
		// Arrange
		const element = { id: fixture.root.id, type: 'e-flexbox' };

		setCompositeWidgetDefinitions( {
			[ WIDGET_ID ]: {
				...WIDGET_DEFINITION,
				template: {
					elType: 'e-flexbox',
					part: 'root',
					elements: [ { elType: 'widget', widgetType: 'e-paragraph', part: 'label' } ],
				},
				general: [
					{
						section: 'Content',
						fields: [ { label: 'Message', target: { setting: 'message' }, removable: { part: 'label' } } ],
					},
				],
				settings: {
					schema: { message: { kind: 'plain', key: 'string', default: null, meta: {}, settings: {} } },
					controls: [ createControl( 'message' ) ],
				},
			},
		} );

		// Act
		renderWithTheme(
			<ElementProvider element={ element } elementType={ ELEMENT_TYPES[ 'e-flexbox' ] } settings={ {} }>
				<WidgetGeneralTab />
			</ElementProvider>
		);

		// Assert
		expect( screen.getByText( `Message -> ${ fixture.root.id }` ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Hide message' } ) ).toBeInTheDocument();
	} );

	it( 'should render a button for a removable group and hide its inner fields when the group part is absent', () => {
		// Arrange
		const element = { id: fixture.root.id, type: 'e-flexbox' };
		const general: CompositeWidgetGeneralEntry[] = [
			{
				section: 'Content',
				fields: [
					{
						label: 'Present group',
						removable: { part: 'label' },
						fields: [ { label: 'Group text', target: { part: 'label', prop: 'paragraph' } } ],
					},
					{
						label: 'Missing group',
						removable: { part: 'button' },
						fields: [ { label: 'Button text', target: { part: 'button', prop: 'text' } } ],
					},
				],
			},
		];

		setCompositeWidgetDefinitions( {
			[ WIDGET_ID ]: {
				...WIDGET_DEFINITION,
				template: {
					elType: 'e-flexbox',
					part: 'root',
					elements: [
						{ elType: 'widget', widgetType: 'e-paragraph', part: 'label' },
						{ elType: 'widget', widgetType: 'e-button', part: 'button' },
					],
				},
				general,
			},
		} );

		// Act
		renderWithTheme(
			<ElementProvider element={ element } elementType={ ELEMENT_TYPES[ 'e-flexbox' ] } settings={ {} }>
				<WidgetGeneralTab />
			</ElementProvider>
		);

		// Assert
		expect( screen.getByText( `Present group -> ${ fixture.label.id }` ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Hide present group' } ) ).toBeInTheDocument();
		expect( screen.getByText( 'Missing group' ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Show missing group' } ) ).toBeInTheDocument();
		expect( screen.queryByText( /^Button text ->/ ) ).not.toBeInTheDocument();
	} );

	it( 'should put the button of a section that is a single removable group in the section header', () => {
		// Arrange
		const element = { id: fixture.root.id, type: 'e-flexbox' };
		const general: CompositeWidgetGeneralEntry[] = [
			{
				section: 'Call to action',
				fields: [
					{
						label: 'CTA',
						removable: { part: 'label' },
						fields: [ { label: 'CTA text', target: { part: 'label', prop: 'paragraph' } } ],
					},
				],
			},
		];

		setCompositeWidgetDefinitions( {
			[ WIDGET_ID ]: {
				...WIDGET_DEFINITION,
				template: {
					elType: 'e-flexbox',
					part: 'root',
					elements: [ { elType: 'widget', widgetType: 'e-paragraph', part: 'label' } ],
				},
				general,
			},
		} );

		renderWithTheme(
			<ElementProvider element={ element } elementType={ ELEMENT_TYPES[ 'e-flexbox' ] } settings={ {} }>
				<WidgetGeneralTab />
			</ElementProvider>
		);

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Hide cta' } ) );

		// Assert
		expect( screen.getByRole( 'button', { name: 'Call to action section' } ) ).toBeInTheDocument();
		expect( screen.getByText( `CTA text -> ${ fixture.label.id }` ) ).toBeInTheDocument();
		expect( removeElements ).toHaveBeenCalledWith(
			expect.objectContaining( { elementIds: [ fixture.label.id ] } )
		);
	} );

	it( 'should keep a section that is a hidden removable group closed, without its fields', () => {
		// Arrange
		const element = { id: fixture.root.id, type: 'e-flexbox' };

		setCompositeWidgetDefinitions( {
			[ WIDGET_ID ]: {
				...WIDGET_DEFINITION,
				template: {
					elType: 'e-flexbox',
					part: 'root',
					elements: [ { elType: 'widget', widgetType: 'e-button', part: 'button' } ],
				},
				general: [
					{
						section: 'Button',
						fields: [
							{
								label: 'Button',
								removable: { part: 'button' },
								fields: [ { label: 'Button text', target: { part: 'button', prop: 'text' } } ],
							},
						],
					},
				],
			},
		} );

		// Act
		renderWithTheme(
			<ElementProvider element={ element } elementType={ ELEMENT_TYPES[ 'e-flexbox' ] } settings={ {} }>
				<WidgetGeneralTab />
			</ElementProvider>
		);

		// Assert
		expect( screen.getByRole( 'button', { name: 'Button section' } ) ).toHaveAttribute( 'tabindex', '-1' );
		expect( screen.queryByText( /^Button text ->/ ) ).not.toBeInTheDocument();

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Show button' } ) );

		// Assert
		expect( createElements ).toHaveBeenCalledWith(
			expect.objectContaining( { elements: [ expect.objectContaining( { container: fixture.root } ) ] } )
		);
	} );

	describe( 'slot field', () => {
		const setSlotField = ( field: Partial< CompositeWidgetSlotField > = {} ) =>
			setCompositeWidgetDefinitions( {
				[ WIDGET_ID ]: {
					...WIDGET_DEFINITION,
					template: {
						elType: 'e-flexbox',
						part: 'root',
						elements: [ { elType: 'e-flexbox', part: 'tab_content', slot: true } ],
					},
					general: [
						{
							section: 'Content',
							fields: [ { label: 'Panel', target: { part: 'tab_content' }, ...field } ],
						},
					],
				},
			} );

		const renderTab = () =>
			renderWithTheme(
				<ElementProvider
					element={ { id: fixture.root.id, type: 'e-flexbox' } }
					elementType={ ELEMENT_TYPES[ 'e-flexbox' ] }
					settings={ {} }
				>
					<WidgetGeneralTab />
				</ElementProvider>
			);

		it( "should render the field's label and a button that edits the slot", () => {
			// Arrange
			setSlotField();
			renderTab();

			// Act
			fireEvent.click( screen.getByRole( 'button', { name: 'Edit slot' } ) );

			// Assert
			expect( screen.getByText( 'Panel' ) ).toBeInTheDocument();
			expect( editSlot ).toHaveBeenCalledWith( fixture.slot.id );
		} );

		it( 'should outline the slot on the canvas only while its button is hovered', () => {
			// Arrange
			setSlotField();
			const { unmount } = renderTab();
			const button = screen.getByRole( 'button', { name: 'Edit slot' } );

			// Act & Assert
			fireEvent.mouseEnter( button );
			expect( highlightElement ).toHaveBeenLastCalledWith( fixture.slot.id );

			fireEvent.mouseLeave( button );
			expect( highlightElement ).toHaveBeenLastCalledWith( null );

			fireEvent.mouseEnter( button );
			unmount();
			expect( highlightElement ).toHaveBeenLastCalledWith( null );
		} );

		it( 'should hide the button of a removable slot that is toggled off', () => {
			// Arrange
			setSlotField( { removable: true } );
			const { unmount } = renderTab();

			// Assert
			expect( screen.getByRole( 'button', { name: 'Edit slot' } ) ).toBeInTheDocument();

			// Act
			fireEvent.click( screen.getByRole( 'button', { name: 'Hide panel' } ) );

			// Assert
			expect( removeElements ).toHaveBeenCalledWith(
				expect.objectContaining( { elementIds: [ fixture.slot.id ] } )
			);

			// Arrange
			unmount();
			const { children: rootChildren = [] } = fixture.root;
			rootChildren.splice( rootChildren.indexOf( fixture.slot ), 1 );

			// Act
			renderTab();

			// Assert
			expect( screen.getByRole( 'button', { name: 'Show panel' } ) ).toBeInTheDocument();
			expect( screen.queryByRole( 'button', { name: 'Edit slot' } ) ).not.toBeInTheDocument();
		} );
	} );
} );
