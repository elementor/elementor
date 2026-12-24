jest.mock( '@elementor/editor-mcp', () => ( {
	sendPromptToAngie: jest.fn(),
} ) );

jest.mock( '@elementor/editor-elements', () => ( {
	getElementLabel: jest.fn(),
} ) );

jest.mock( '../../is-angie-entry-points-enabled', () => ( {
	shouldShowAngieEntryPoints: jest.fn( () => true ),
} ) );

import { sendPromptToAngie } from '@elementor/editor-mcp';

import { shouldShowAngieEntryPoints } from '../../is-angie-entry-points-enabled';
import {
	applyAngieConvertWidgetContextMenu,
	CONVERT_WIDGET_ACTION_NAME,
} from '../apply-angie-convert-widget-entry-point';

type Action = { name?: string; title?: string; isEnabled?: () => boolean; callback?: () => void };
type Group = { name: string; actions: Action[] };

const makeView = ( { elType = 'widget', widgetType = 'icon-box', title = 'Icon Box' } = {} ) => {
	const model = {
		get: ( key: string ) => ( { elType, widgetType } )[ key ],
		getTitle: () => title,
	};

	// The filter runs before the view is constructed: only the options exist, and getContainer() would throw.
	const view = {
		options: { model },
		getContainer: jest.fn( () => ( { id: 'abc123', model } ) ),
	};

	return view;
};

const makeGroups = (): Group[] => [
	{ name: 'general', actions: [ { name: 'edit' } ] },
	{ name: 'save', actions: [ { name: 'save', title: 'Save as a global' } ] },
];

describe( 'applyAngieConvertWidgetContextMenu', () => {
	let isAtomicWidget: jest.Mock;
	let isMultiple: jest.Mock;

	beforeEach( () => {
		jest.clearAllMocks();
		jest.mocked( shouldShowAngieEntryPoints ).mockReturnValue( true );
		isAtomicWidget = jest.fn( () => false );
		isMultiple = jest.fn( () => false );
		window.elementor = {
			helpers: { isAtomicWidget },
			selection: { isMultiple },
			documents: { getCurrent: () => ( { config: { type: 'page' } } ) },
		} as unknown as Window[ 'elementor' ];
	} );

	it( 'adds the convert action before "Save as a global" on a classic widget', () => {
		// Act
		const groups = applyAngieConvertWidgetContextMenu( makeGroups(), makeView() );

		// Assert
		const saveGroup = groups.find( ( group ) => 'save' === group.name );
		expect( saveGroup?.actions.map( ( action ) => action.name ) ).toEqual( [ CONVERT_WIDGET_ACTION_NAME, 'save' ] );
		expect( saveGroup?.actions[ 0 ].title ).toBe( 'Convert to atomic widget' );
		expect( saveGroup?.actions[ 0 ].isEnabled?.() ).toBe( true );
	} );

	it( 'does not touch the container while the menu is built', () => {
		// Arrange
		const view = makeView();

		// Act
		applyAngieConvertWidgetContextMenu( makeGroups(), view );

		// Assert
		expect( view.getContainer ).not.toHaveBeenCalled();
	} );

	it( 'opens Angie with the widget prompt when the action runs', () => {
		// Arrange
		const groups = applyAngieConvertWidgetContextMenu( makeGroups(), makeView() );
		const action = groups[ 1 ].actions[ 0 ];

		// Act
		action.callback?.();

		// Assert
		expect( sendPromptToAngie ).toHaveBeenCalledWith(
			'Convert the Icon Box (element abc123) to an atomic widget. Start with v3-widget-snapshot.'
		);
	} );

	it( 'disables the action while several elements are selected', () => {
		// Arrange
		isMultiple.mockReturnValue( true );

		// Act
		const groups = applyAngieConvertWidgetContextMenu( makeGroups(), makeView() );

		// Assert
		expect( groups[ 1 ].actions[ 0 ].isEnabled?.() ).toBe( false );
	} );

	it( 'leaves atomic widgets alone', () => {
		// Arrange
		isAtomicWidget.mockReturnValue( true );

		// Act
		const groups = applyAngieConvertWidgetContextMenu( makeGroups(), makeView( { widgetType: 'e-heading' } ) );

		// Assert
		expect( groups[ 1 ].actions.map( ( action ) => action.name ) ).toEqual( [ 'save' ] );
	} );

	it( 'leaves non-widgets alone', () => {
		// Act
		const groups = applyAngieConvertWidgetContextMenu( makeGroups(), makeView( { elType: 'container' } ) );

		// Assert
		expect( groups[ 1 ].actions.map( ( action ) => action.name ) ).toEqual( [ 'save' ] );
	} );

	it( 'does not add the action twice', () => {
		// Act
		const once = applyAngieConvertWidgetContextMenu( makeGroups(), makeView() );
		const twice = applyAngieConvertWidgetContextMenu( once, makeView() );

		// Assert
		expect( twice[ 1 ].actions.filter( ( action ) => CONVERT_WIDGET_ACTION_NAME === action.name ) ).toHaveLength(
			1
		);
	} );

	it( 'skips when entry points are disabled', () => {
		// Arrange
		jest.mocked( shouldShowAngieEntryPoints ).mockReturnValue( false );

		// Act
		const groups = applyAngieConvertWidgetContextMenu( makeGroups(), makeView() );

		// Assert
		expect( groups[ 1 ].actions.map( ( action ) => action.name ) ).toEqual( [ 'save' ] );
	} );
} );
