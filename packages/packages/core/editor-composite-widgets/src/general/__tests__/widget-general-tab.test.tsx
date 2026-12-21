import * as React from 'react';
import { createMockElementType, renderWithTheme } from 'test-utils';
import { ElementProvider } from '@elementor/editor-editing-panel';
import {
	type Control,
	type ControlItem,
	createElements,
	type ElementType,
	getElementType,
	removeElements,
} from '@elementor/editor-elements';
import { fireEvent, screen } from '@testing-library/react';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
	WIDGET_DEFINITION,
	WIDGET_ID,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import { type CompositeWidgetGeneralEntry } from '../../types';
import { WidgetGeneralTab } from '../widget-general-tab';
import {
	setupRemovablePartControlHeaderForTests,
	teardownRemovablePartControlHeaderForTests,
} from './setup-removable-part-control-header';

jest.mock( '@elementor/editor-editing-panel', () => {
	const actual = jest.requireActual( '@elementor/editor-editing-panel' );
	const { createElement } = jest.requireActual( 'react' );
	const { MockSettingsControlWithHeader: MockControl } = jest.requireActual( './mock-settings-control-with-header' );

	return {
		...actual,
		SettingsControl: ( { control }: { control: Control } ) =>
			createElement( MockControl, { control, useElement: actual.useElement } ),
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
		setupRemovablePartControlHeaderForTests();
		fixture = setupClosedStructureFixture();

		setCompositeWidgetDefinitions( { [ WIDGET_ID ]: { ...WIDGET_DEFINITION, general: GENERAL } } );

		jest.mocked( getElementType ).mockImplementation( ( type ) => ELEMENT_TYPES[ type ] ?? null );
	} );

	afterEach( () => {
		teardownRemovablePartControlHeaderForTests();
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

	it.each( [ 'svg-media', 'video' ] )(
		'should lay out %s fields in two columns and leave other fields as they are',
		( controlType ) => {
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
			expect( screen.getByText( `Text -> ${ fixture.label.id }` ) ).toHaveAttribute(
				'data-layout',
				'two-columns'
			);
			expect( screen.getByText( `Panel link -> ${ fixture.slot.id }` ) ).not.toHaveAttribute( 'data-layout' );
		}
	);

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

	it( 'should render a switch for a removable field and hide its control when the part is missing', () => {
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
		expect( screen.getByRole( 'checkbox', { name: 'Badge' } ) ).toBeChecked();
		expect( screen.getAllByText( 'Badge' ) ).toHaveLength( 1 );
		expect( screen.getByText( `Badge -> ${ fixture.label.id }` ) ).toBeInTheDocument();
		expect( screen.getByRole( 'checkbox', { name: 'Icon' } ) ).not.toBeChecked();
		expect( screen.queryByText( /^Icon ->/ ) ).not.toBeInTheDocument();

		// Act: toggle Badge off and Icon on.
		fireEvent.click( screen.getByRole( 'checkbox', { name: 'Badge' } ) );
		fireEvent.click( screen.getByRole( 'checkbox', { name: 'Icon' } ) );

		// Assert.
		expect( removeElements ).toHaveBeenCalledWith(
			expect.objectContaining( { elementIds: [ fixture.label.id ] } )
		);
		expect( createElements ).toHaveBeenCalledWith(
			expect.objectContaining( {
				elements: [ expect.objectContaining( { container: fixture.root } ) ],
			} )
		);
	} );

	it( 'should render a switch for a removable group and hide its inner fields when the group part is absent', () => {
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
		expect( screen.getByRole( 'checkbox', { name: 'Present group' } ) ).toBeChecked();
		expect( screen.getByText( `Group text -> ${ fixture.label.id }` ) ).toBeInTheDocument();
		expect( screen.getByRole( 'checkbox', { name: 'Missing group' } ) ).not.toBeChecked();
		expect( screen.queryByText( /^Button text ->/ ) ).not.toBeInTheDocument();
	} );
} );
