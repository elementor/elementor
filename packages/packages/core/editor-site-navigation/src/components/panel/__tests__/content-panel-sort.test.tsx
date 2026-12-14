import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';

import { SiteContentSectionToolbarProvider } from '../../../contexts/site-content-section-toolbar';
import ContentPanelSort from '../content-panel-sort';

describe( 'ContentPanelSort', () => {
	it( 'closes the popover on Escape while focus stays on the toggle button', async () => {
		renderWithTheme(
			<SiteContentSectionToolbarProvider>
				<ContentPanelSort />
			</SiteContentSectionToolbarProvider>
		);

		fireEvent.click( screen.getByRole( 'button', { name: 'Sort' } ) );

		expect( screen.getByRole( 'menuitemradio', { name: /Newest/i } ) ).toBeInTheDocument();

		fireEvent.keyDown( document.body, { key: 'Escape' } );

		await waitFor( () => {
			expect( screen.queryByRole( 'menuitemradio', { name: /Newest/i } ) ).not.toBeInTheDocument();
		} );
	} );
} );
