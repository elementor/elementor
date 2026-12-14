import { ELEMENT_WIDGET_MARKER_CHANGE_EVENT } from '@elementor/editor-elements';

import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
	WIDGET_ID,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import { readWidgetConfig, widgetConfigStore, writeWidgetConfig } from '../widget-config';

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateRunCommandSync: jest.fn(),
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
		window.addEventListener( ELEMENT_WIDGET_MARKER_CHANGE_EVENT, onChange );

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

		window.removeEventListener( ELEMENT_WIDGET_MARKER_CHANGE_EVENT, onChange );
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

	it( 'should return the same empty config while the marker has none', () => {
		// Act
		const first = readWidgetConfig( fixture.root.id );
		const second = readWidgetConfig( fixture.root.id );

		// Assert
		expect( first ).toEqual( {} );
		expect( first ).toBe( second );
	} );

	it( 'should read the asked keys from the store, unset ones as null', () => {
		// Arrange
		writeWidgetConfig( fixture.root.id, { message: MESSAGE } );

		// Act
		const values = widgetConfigStore.read( fixture.root.id, [ 'message', 'duration' ] );

		// Assert
		expect( values ).toEqual( { message: MESSAGE, duration: null } );
	} );

	it( 'should merge store writes into the config, so writing the read values back restores it', () => {
		// Arrange
		writeWidgetConfig( fixture.root.id, { message: MESSAGE } );
		const previous = widgetConfigStore.read( fixture.root.id, [ 'duration' ] );

		// Act
		widgetConfigStore.write( fixture.root.id, { duration: DURATION } );
		const afterWrite = readWidgetConfig( fixture.root.id );

		widgetConfigStore.write( fixture.root.id, previous );

		// Assert
		expect( afterWrite ).toEqual( { message: MESSAGE, duration: DURATION } );
		expect( readWidgetConfig( fixture.root.id ) ).toEqual( { message: MESSAGE } );
	} );
} );
