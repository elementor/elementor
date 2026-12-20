import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { SiteContentSectionToolbarProvider } from '../../../contexts/site-content-section-toolbar';
import ContentPanelSort from '../content-panel-sort';

const renderSort = () =>
	renderWithTheme(
		<SiteContentSectionToolbarProvider>
			<ContentPanelSort />
		</SiteContentSectionToolbarProvider>
	);

describe( 'ContentPanelSort', () => {
	it( 'closes the popover on Escape while focus stays on the toggle button', async () => {
		const user = userEvent.setup();
		renderSort();
		const toggle = screen.getByRole( 'button', { name: 'Sort' } );

		await user.click( toggle );

		expect( screen.getByRole( 'menuitemradio', { name: /Newest/i } ) ).toBeInTheDocument();
		expect( toggle ).toHaveFocus();

		fireEvent.keyDown( document.body, { key: 'Escape' } );

		await waitFor( () => {
			expect( screen.queryByRole( 'menuitemradio', { name: /Newest/i } ) ).not.toBeInTheDocument();
		} );
	} );

	it( 'keeps focus on the toggle button when opened with the mouse', async () => {
		const user = userEvent.setup();
		renderSort();
		const toggle = screen.getByRole( 'button', { name: 'Sort' } );

		await user.click( toggle );

		expect( screen.getByRole( 'menuitemradio', { name: /Newest/i } ) ).toBeInTheDocument();
		expect( toggle ).toHaveFocus();
	} );

	it.each( [ '{Enter}', ' ' ] )(
		'moves focus into the menu when opened with %s, and arrows move between items',
		async ( key ) => {
			const user = userEvent.setup();
			renderSort();
			const toggle = screen.getByRole( 'button', { name: 'Sort' } );
			toggle.focus();

			await user.keyboard( key );

			const items = await screen.findAllByRole( 'menuitemradio' );
			await waitFor( () => expect( items[ 0 ] ).toHaveFocus() );

			await user.keyboard( '{ArrowDown}' );
			expect( items[ 1 ] ).toHaveFocus();

			await user.keyboard( '{ArrowUp}' );
			expect( items[ 0 ] ).toHaveFocus();
		}
	);

	it( 'closes on Escape and returns focus to the toggle button when opened with the keyboard', async () => {
		const user = userEvent.setup();
		renderSort();
		const toggle = screen.getByRole( 'button', { name: 'Sort' } );
		toggle.focus();

		await user.keyboard( '{Enter}' );
		const items = await screen.findAllByRole( 'menuitemradio' );
		await waitFor( () => expect( items[ 0 ] ).toHaveFocus() );

		await user.keyboard( '{Escape}' );

		await waitFor( () => {
			expect( screen.queryByRole( 'menuitemradio' ) ).not.toBeInTheDocument();
		} );
		expect( toggle ).toHaveFocus();
	} );
} );
