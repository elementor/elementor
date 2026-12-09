import { stylesRepository } from '@elementor/editor-styles-repository';
import { __privateListenTo as listenTo } from '@elementor/editor-v1-adapters';

import { subscribeToStructureChanges } from '../changes';
import { invalidateGlobalStyles } from '../data/layer-data';

jest.mock( '@elementor/editor-styles-repository', () => ( { stylesRepository: { subscribe: jest.fn() } } ) );
jest.mock( '@elementor/editor-v1-adapters', () => ( {
	__privateListenTo: jest.fn( () => jest.fn() ),
	commandEndEvent: ( command: string ) => ( { command } ),
	windowEvent: ( name: string ) => ( { name } ),
} ) );
jest.mock( '../data/layer-data' );

type Callback = ( event?: unknown ) => void;

describe( 'subscribeToStructureChanges', () => {
	const listener = jest.fn();
	let callbacks: Callback[];
	let onStylesChange: () => void;

	beforeEach( () => {
		jest.mocked( stylesRepository.subscribe ).mockImplementation( ( callback ) => {
			onStylesChange = callback as () => void;

			return jest.fn();
		} );
		subscribeToStructureChanges( listener );
		callbacks = jest.mocked( listenTo ).mock.calls.map( ( [ , callback ] ) => callback as Callback );
	} );

	afterEach( () => {
		jest.clearAllMocks();
	} );

	const [ INTERACTIONS, SETTINGS, FULL ] = [ 0, 1, 2 ];

	it( 'reports all elements when interactions change, since the event has no element id', () => {
		// Act.
		callbacks[ INTERACTIONS ]();

		// Assert.
		expect( listener ).toHaveBeenCalledWith( 'all' );
	} );

	it( 'reports the elements whose settings changed', () => {
		// Act.
		callbacks[ SETTINGS ]( { args: { containers: [ { id: 'a' }, { id: 'b' } ], settings: { classes: {} } } } );

		// Assert.
		expect( listener ).toHaveBeenCalledWith( [ 'a', 'b' ] );
	} );

	it( 'reports all elements when the user preferences change', () => {
		// Act.
		callbacks[ SETTINGS ]( {
			args: { container: { id: 'prefs' }, settings: { structure_indications_custom_css: '' } },
		} );

		// Assert.
		expect( listener ).toHaveBeenCalledWith( 'all' );
	} );

	it( 'reports all elements on undo, redo and style paste', () => {
		// Act.
		callbacks[ FULL ]();

		// Assert.
		expect( listener ).toHaveBeenCalledWith( 'all' );
	} );

	it( 'drops cached global classes and reports all elements when they change', () => {
		// Act.
		onStylesChange();

		// Assert.
		expect( invalidateGlobalStyles ).toHaveBeenCalled();
		expect( listener ).toHaveBeenCalledWith( 'all' );
	} );
} );
