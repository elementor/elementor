import * as React from 'react';
import { renderWithQuery } from 'test-utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';

import { createPopupsContentType } from '../../../__tests__/content-type-fixtures';
import { registerSiteContentType, resetSiteContentTypes } from '../../../content-types';
import { ContentPanelCoordinatorProvider } from '../../../contexts/content-panel-coordinator';
import useAccessiblePanelPostTypes from '../../../hooks/use-accessible-panel-post-types';
import ContentPanelHeaderAdd from '../content-panel-header-add';

jest.mock( '../../../hooks/use-accessible-panel-post-types', () => ( {
	__esModule: true,
	default: jest.fn( () => ( {
		accessiblePostTypes: [ 'page' ],
		isUserPending: false,
		showUserLoadError: false,
	} ) ),
} ) );

jest.mock( '../../../hooks/use-can-create', () => ( {
	__esModule: true,
	default: jest.fn( () => true ),
} ) );

describe( 'ContentPanelHeaderAdd popups item', () => {
	afterEach( () => {
		resetSiteContentTypes();
	} );

	it( 'shows a locked Popup upsell when no Popups type is registered', async () => {
		renderWithQuery(
			<ContentPanelCoordinatorProvider>
				<ContentPanelHeaderAdd />
			</ContentPanelCoordinatorProvider>
		);

		fireEvent.click( screen.getByRole( 'button', { name: 'Add new' } ) );

		await waitFor( () => {
			expect( screen.getByText( 'Popup' ) ).toBeInTheDocument();
		} );
	} );

	it( 'uses the registered Popups type instead of the upsell', async () => {
		registerSiteContentType( createPopupsContentType() );
		jest.mocked( useAccessiblePanelPostTypes ).mockReturnValue( {
			accessiblePostTypes: [ 'page', 'popups' ],
			isUserPending: false,
			showUserLoadError: false,
		} );

		renderWithQuery(
			<ContentPanelCoordinatorProvider>
				<ContentPanelHeaderAdd />
			</ContentPanelCoordinatorProvider>
		);

		fireEvent.click( screen.getByRole( 'button', { name: 'Add new' } ) );

		await waitFor( () => {
			expect( screen.getAllByText( 'Popup' ) ).toHaveLength( 1 );
		} );
		expect( screen.getByRole( 'menuitem', { name: 'Popup' } ) ).not.toHaveAttribute( 'aria-disabled', 'true' );
	} );
} );
