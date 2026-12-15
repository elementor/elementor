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

describe( 'InlineEditingReplacement', () => {
	const addItem = jest.fn();

	const createReplacement = () =>
		new InlineEditingReplacement( {
			getSetting: jest.fn(),
			setSetting: jest.fn(),
			element: document.createElement( 'div' ),
			type: 'e-heading',
			id: 'heading-1',
			refreshView: jest.fn(),
			reactRoot: { render: jest.fn() },
			reactContainer: document.createElement( 'div' ),
		} as unknown as ReplacementSettings );

	beforeEach( () => {
		jest.useFakeTimers();
		addItem.mockClear();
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
		[ 'H', 'He', 'Hel', 'Hell', 'Hello' ].forEach( ( value ) => {
			replacement.setContentValue( value );
			jest.advanceTimersByTime( HISTORY_DEBOUNCE_WAIT - 1 );
		} );
		jest.advanceTimersByTime( HISTORY_DEBOUNCE_WAIT );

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
} );
