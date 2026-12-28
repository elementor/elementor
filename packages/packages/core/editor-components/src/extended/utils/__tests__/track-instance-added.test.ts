import { ELEMENT_ADDED_EVENT } from '@elementor/editor-canvas';
import { renderHook } from '@testing-library/react';

import { trackComponentEvent } from '../../../utils/tracking';
import { clearComponentAddMethod, markComponentAddMethod, TrackInstanceAdded } from '../track-instance-added';

jest.mock( '@elementor/editor-canvas', () => ( { ELEMENT_ADDED_EVENT: 'element-added' } ) );
jest.mock( '@elementor/editor-sidebar', () => ( { isEditorExperienceEnabled: jest.fn( () => true ) } ) );
jest.mock( '@elementor/editor-v1-adapters', () => ( { registerDataHook: jest.fn() } ) );
jest.mock( '@elementor/store', () => ( { __getState: jest.fn() } ) );
jest.mock( '../../../store/store', () => ( {
	selectComponentByUid: jest.fn(),
	selectCreatedThisSession: jest.fn( () => [] ),
} ) );
jest.mock( '../../../utils/tracking', () => ( { trackComponentEvent: jest.fn() } ) );

const addInstance = () =>
	window.dispatchEvent(
		new CustomEvent( ELEMENT_ADDED_EVENT, {
			detail: { element: { id: 'instance-id', widgetType: 'e-component' }, executedBy: 'user' },
		} )
	);

const getTrackedAddMethods = () => jest.mocked( trackComponentEvent ).mock.calls.map( ( [ data ] ) => data.add_method );

describe( 'TrackInstanceAdded add_method', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		Object.assign( window, {
			elementorCommon: { eventsManager: { config: { locations: {}, secondaryLocations: {} } } },
		} );
	} );

	it( 'should attach the marked add method to the next instance only', () => {
		// Arrange.
		renderHook( () => TrackInstanceAdded() );
		markComponentAddMethod( 'drag' );

		// Act.
		addInstance();
		addInstance();

		// Assert.
		expect( getTrackedAddMethods() ).toEqual( [ 'drag', undefined ] );
	} );

	it( 'should not attach a cleared add method', () => {
		// Arrange.
		renderHook( () => TrackInstanceAdded() );
		markComponentAddMethod( 'click' );

		// Act.
		clearComponentAddMethod();
		addInstance();

		// Assert.
		expect( getTrackedAddMethods() ).toEqual( [ undefined ] );
	} );
} );
