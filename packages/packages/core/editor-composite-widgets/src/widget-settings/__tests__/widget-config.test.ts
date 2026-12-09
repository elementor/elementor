import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
	WIDGET_ID,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import { WIDGET_MARKER_CHANGE_EVENT } from '../../widget-marker/write-widget-marker';
import { createUndoableWidgetConfigUpdate, readWidgetConfig, writeWidgetConfig } from '../widget-config';

type UndoableWithUndo = ReturnType< typeof createUndoableWidgetConfigUpdate > & { undo: () => void };

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateRunCommandSync: jest.fn(),
	undoable: jest.fn( ( actions ) => {
		const run = ( payload: unknown ) => {
			const doReturn = actions.do( payload );

			run.undo = () => actions.undo( payload, doReturn );

			return doReturn;
		};

		run.undo = () => {};

		return run;
	} ),
} ) );

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	getElementLabel: jest.fn( () => 'Flexbox' ),
} ) );

const DURATION = { $$type: 'number', value: 3 };
const MESSAGE = { $$type: 'string', value: 'Done' };

describe( 'widget config', () => {
	let fixture: ClosedStructureFixture;

	beforeEach( () => {
		fixture = setupClosedStructureFixture();
		fixture.root.view = { render: jest.fn() } as unknown as typeof fixture.root.view;
		fixture.root.model.set( 'widget', {
			id: WIDGET_ID,
			version: 1,
			values: { presets: { tone: 'dark' } },
			future_key: true,
		} );
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
	} );

	it( 'should write the config on the root marker and keep its other keys', () => {
		// Arrange
		const onChange = jest.fn();
		window.addEventListener( WIDGET_MARKER_CHANGE_EVENT, onChange );

		// Act
		writeWidgetConfig( fixture.root.id, { duration: DURATION, message: MESSAGE } );

		// Assert
		expect( fixture.root.model.get( 'widget' ) ).toEqual( {
			id: WIDGET_ID,
			version: 1,
			values: { presets: { tone: 'dark' } },
			future_key: true,
			config: { duration: DURATION, message: MESSAGE },
		} );
		expect( onChange ).toHaveBeenCalledTimes( 1 );

		window.removeEventListener( WIDGET_MARKER_CHANGE_EVENT, onChange );
	} );

	it( 'should remove cleared settings, and the config once it is empty', () => {
		// Arrange
		writeWidgetConfig( fixture.root.id, { duration: DURATION, message: MESSAGE } );

		// Act
		writeWidgetConfig( fixture.root.id, { duration: null, message: MESSAGE } );
		const afterOneCleared = readWidgetConfig( fixture.root.id );

		writeWidgetConfig( fixture.root.id, { duration: null, message: null } );

		// Assert
		expect( afterOneCleared ).toEqual( { message: MESSAGE } );
		expect( fixture.root.model.get( 'widget' ) ).not.toHaveProperty( 'config' );
	} );

	it( 'should restore the previous config on undo', () => {
		// Arrange
		writeWidgetConfig( fixture.root.id, { message: MESSAGE } );
		const update = createUndoableWidgetConfigUpdate( fixture.root.id, 'Duration' ) as UndoableWithUndo;

		update( { message: MESSAGE, duration: DURATION } );

		// Act
		update.undo();

		// Assert
		expect( readWidgetConfig( fixture.root.id ) ).toEqual( { message: MESSAGE } );
	} );
} );
