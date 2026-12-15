import { __privateRunCommandSync as runCommandSync } from '@elementor/editor-v1-adapters';

import { type ReplacementSettings } from '../../../types';
import InlineEditingReplacement from '../inline-editing-elements';

jest.mock( '@elementor/editor-elements', () => ( {
	getContainer: jest.fn(),
	getElementLabel: jest.fn( () => 'Heading' ),
	getElementType: jest.fn( () => ( { propsSchema: {} } ) ),
} ) );

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateRunCommandSync: jest.fn(),
	getCurrentEditMode: jest.fn( () => 'edit' ),
} ) );

const HISTORY_DEBOUNCE_WAIT = 800;
const SETTING_KEY = 'title';

const toEscapedHtml = ( value: string ) => ( { $$type: 'escaped-html', value } );

describe( 'InlineEditingReplacement', () => {
	const addItem = jest.fn();
	let settings: Record< string, unknown >;

	const createReplacement = () =>
		new InlineEditingReplacement( {
			getSetting: ( key: string ) => settings[ key ],
			setSetting: jest.fn(),
			element: document.createElement( 'div' ),
			type: 'e-heading',
			id: 'heading-1',
			refreshView: jest.fn(),
			reactRoot: { render: jest.fn() },
			reactContainer: document.createElement( 'div' ),
		} as unknown as ReplacementSettings );

	const typeInBurst = ( replacement: InlineEditingReplacement, values: string[] ) => {
		values.forEach( ( value ) => {
			replacement.setContentValue( value );
			jest.advanceTimersByTime( HISTORY_DEBOUNCE_WAIT - 1 );
		} );
		jest.advanceTimersByTime( HISTORY_DEBOUNCE_WAIT );
	};

	beforeEach( () => {
		jest.useFakeTimers();
		addItem.mockClear();
		settings = { [ SETTING_KEY ]: toEscapedHtml( 'Title' ) };
		( runCommandSync as jest.Mock ).mockImplementation( ( command, args ) => {
			if ( command === 'document/elements/set-settings' ) {
				Object.assign( settings, args.settings );
			}
		} );
		( window as unknown as { elementor: unknown } ).elementor = {
			documents: { getCurrent: () => ( { history: { addItem } } ) },
		};
	} );

	afterEach( () => {
		jest.useRealTimers();
	} );

	it( 'should add a single history item for consecutive edits within the debounce window', () => {
		// Arrange
		const replacement = createReplacement();

		// Act
		typeInBurst( replacement, [ 'H', 'He', 'Hel', 'Hell', 'Hello' ] );

		// Assert
		expect( addItem ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should add a new history item after a pause longer than the debounce window', () => {
		// Arrange
		const replacement = createReplacement();

		// Act
		replacement.setContentValue( 'Hello' );
		jest.advanceTimersByTime( HISTORY_DEBOUNCE_WAIT );
		replacement.setContentValue( 'Hello world' );
		jest.advanceTimersByTime( HISTORY_DEBOUNCE_WAIT );

		// Assert
		expect( addItem ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'should restore the value from before the burst when undoing the history item', () => {
		// Arrange
		const replacement = createReplacement();
		typeInBurst( replacement, [ 'H', 'He', 'Hel', 'Hell', 'Hello' ] );
		const [ [ historyItem ] ] = addItem.mock.calls;

		// Act
		historyItem.restore( historyItem, false );

		// Assert
		expect( settings[ SETTING_KEY ] ).toEqual( toEscapedHtml( 'Title' ) );
	} );

	it( 'should restore the value from before the second burst, not the first, when undoing it', () => {
		// Arrange
		const replacement = createReplacement();
		typeInBurst( replacement, [ 'H', 'Hello' ] );
		typeInBurst( replacement, [ 'W', 'World' ] );
		const secondHistoryItem = addItem.mock.calls[ 1 ][ 0 ];

		// Act
		secondHistoryItem.restore( secondHistoryItem, false );

		// Assert
		expect( settings[ SETTING_KEY ] ).toEqual( toEscapedHtml( 'Hello' ) );
	} );
} );
