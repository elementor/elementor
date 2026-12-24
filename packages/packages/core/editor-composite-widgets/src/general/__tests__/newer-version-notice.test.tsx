import * as React from 'react';
import { buildCompositeWidgetId, renderWithStore } from 'test-utils';
import {
	__createStore as createStore,
	__deleteStore as deleteStore,
	__registerSlice as registerSlice,
	type SliceState,
	type Store,
} from '@elementor/store';
import { act, screen } from '@testing-library/react';

import { WIDGET_DEFINITION } from '../../closed-structure/__tests__/closed-structure-fixture';
import { slice } from '../../store/store';
import { type CompositeWidgetDefinition, type CompositeWidgetDefinitions } from '../../types';
import { NewerVersionNotice } from '../newer-version-notice';

const OLD_WIDGET_ID = buildCompositeWidgetId( 'promo', 'site' );
const NEW_WIDGET_ID = buildCompositeWidgetId( 'promo-v2', 'site' );
const NOTICE = 'A newer widget based on this one is available: Promo v2';

const OLD_WIDGET: CompositeWidgetDefinition = {
	...WIDGET_DEFINITION,
	id: OLD_WIDGET_ID,
	source: 'site',
	title: 'Promo',
};

const NEW_WIDGET: CompositeWidgetDefinition = { ...OLD_WIDGET, id: NEW_WIDGET_ID, title: 'Promo v2' };

const WITHOUT_SUCCESSOR: CompositeWidgetDefinitions = { [ OLD_WIDGET_ID ]: OLD_WIDGET };

const WITH_SUCCESSOR: CompositeWidgetDefinitions = {
	[ OLD_WIDGET_ID ]: { ...OLD_WIDGET, superseded_by: NEW_WIDGET_ID },
	[ NEW_WIDGET_ID ]: NEW_WIDGET,
};

describe( '<NewerVersionNotice />', () => {
	let store: Store< SliceState< typeof slice > >;

	beforeEach( () => {
		registerSlice( slice );
		store = createStore();
	} );

	afterEach( () => {
		deleteStore();
	} );

	const load = ( definitions: CompositeWidgetDefinitions ) => {
		act( () => {
			store.dispatch( slice.actions.load( definitions ) );
		} );
	};

	it( 'should name the newer widget on a superseded one', () => {
		// Arrange
		load( WITH_SUCCESSOR );

		// Act
		renderWithStore( <NewerVersionNotice widgetId={ OLD_WIDGET_ID } />, store );

		// Assert
		expect( screen.getByRole( 'alert' ) ).toHaveTextContent( NOTICE );
	} );

	it( 'should render nothing on the newest widget', () => {
		// Arrange
		load( WITH_SUCCESSOR );

		// Act
		renderWithStore( <NewerVersionNotice widgetId={ NEW_WIDGET_ID } />, store );

		// Assert
		expect( screen.queryByRole( 'alert' ) ).not.toBeInTheDocument();
	} );

	it( 'should appear once the definitions are reloaded with a newer widget', () => {
		// Arrange
		load( WITHOUT_SUCCESSOR );
		renderWithStore( <NewerVersionNotice widgetId={ OLD_WIDGET_ID } />, store );
		expect( screen.queryByRole( 'alert' ) ).not.toBeInTheDocument();

		// Act
		load( WITH_SUCCESSOR );

		// Assert
		expect( screen.getByRole( 'alert' ) ).toHaveTextContent( NOTICE );
	} );
} );
