import { ELEMENT_WIDGET_MARKER_CHANGE_EVENT, updateElementWidgetMarker } from '@elementor/editor-elements';
import { buildCompositeWidgetId } from 'test-utils';

import { getContainer } from '../get-container';

jest.mock( '../get-container' );
jest.mock( '@elementor/editor-v1-adapters' );

const ELEMENT_ID = 'root-id';
const MARKER = { id: buildCompositeWidgetId( 'timer' ), version: 1 };

describe( 'updateElementWidgetMarker', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( "should store the marker, render the element's view and announce the change", () => {
		// Arrange.
		const element = { model: { set: jest.fn() }, view: { render: jest.fn() } };
		const onChange = jest.fn();

		jest.mocked( getContainer ).mockReturnValue( element as never );
		window.addEventListener( ELEMENT_WIDGET_MARKER_CHANGE_EVENT, onChange );

		// Act.
		updateElementWidgetMarker( { elementId: ELEMENT_ID, marker: MARKER } );

		// Assert.
		expect( element.model.set ).toHaveBeenCalledWith( 'widget', MARKER );
		expect( element.view.render ).toHaveBeenCalled();
		expect( onChange ).toHaveBeenCalledTimes( 1 );
		expect( ( onChange.mock.calls[ 0 ][ 0 ] as CustomEvent ).detail ).toEqual( { elementId: ELEMENT_ID } );

		window.removeEventListener( ELEMENT_WIDGET_MARKER_CHANGE_EVENT, onChange );
	} );
} );
