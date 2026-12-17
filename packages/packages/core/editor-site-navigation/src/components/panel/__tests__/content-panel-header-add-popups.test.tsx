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
		jest.mocked( useAccessiblePanelPostTypes ).mockReturnValue( {
			accessiblePostTypes: [ 'page' ],
			isUserPending: false,
			showUserLoadError: false,
		} );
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

	it( 'closes only the upgrade prompt on Escape, keeping the menu and panel open', async () => {
		// Arrange.
		const globalShortcut = jest.fn();
		document.addEventListener( 'keydown', globalShortcut );

		renderWithQuery(
			<ContentPanelCoordinatorProvider>
				<ContentPanelHeaderAdd />
			</ContentPanelCoordinatorProvider>
		);

		fireEvent.click( screen.getByRole( 'button', { name: 'Add new' } ) );
		fireEvent.click( await screen.findByText( 'Popup' ) );
		expect( await screen.findByText( 'Upgrade now' ) ).toBeInTheDocument();

		// Act.
		fireEvent.keyDown( document.body, { key: 'Escape' } );

		// Assert.
		await waitFor( () => {
			expect( screen.queryByText( 'Upgrade now' ) ).not.toBeInTheDocument();
		} );
		expect( screen.getByText( 'Page' ) ).toBeInTheDocument();
		expect( globalShortcut ).not.toHaveBeenCalled();

		document.removeEventListener( 'keydown', globalShortcut );
	} );
} );
