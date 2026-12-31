import * as React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { type SecondaryBarConfig } from '../../types';
import { SecondaryBar } from '../secondary-bar';

const createConfig = ( overrides: Partial< SecondaryBarConfig > = {} ): SecondaryBarConfig => ( {
	label: 'Settings',
	tabs: [
		{ id: 'settings', event_id: 'settings', label: 'Settings', url: '/settings', is_active: true },
		{ id: 'tools', event_id: 'tools', label: 'Tools', url: '/tools', is_active: false },
	],
	addons: [],
	is_finder_available: true,
	...overrides,
} );

const addons = [ { id: 'dev-tools', event_id: 'dev_tools', label: 'Dev Tools', url: '/dev-tools' } ];

const getFinderDivider = ( finder: HTMLElement ) =>
	// eslint-disable-next-line testing-library/no-node-access
	finder.parentElement?.querySelector( '[aria-hidden="true"]' ) ?? null;

describe( '<SecondaryBar />', () => {
	afterEach( () => {
		delete window.$e;
	} );

	it( 'should render the tabs as links and mark the active one', () => {
		// Act
		render( <SecondaryBar config={ createConfig() } /> );

		// Assert
		expect( screen.getByRole( 'navigation', { name: 'Settings section' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'link', { name: 'Settings' } ) ).toHaveAttribute( 'href', '/settings' );
		expect( screen.getByRole( 'link', { name: 'Settings' } ) ).toHaveAttribute( 'aria-current', 'page' );
		expect( screen.getByRole( 'link', { name: 'Tools' } ) ).not.toHaveAttribute( 'aria-current' );
	} );

	it( 'should render the tag of a tab inside its link', () => {
		// Arrange
		const tabs = [
			{
				id: 'readiness-score',
				event_id: 'agents_ready',
				label: 'Readiness Score',
				url: '/readiness',
				is_active: true,
				tag: 'Beta',
			},
			{ id: 'tools', event_id: 'tools', label: 'Tools', url: '/tools', is_active: false },
		];

		// Act
		render( <SecondaryBar config={ createConfig( { tabs } ) } /> );

		// Assert
		expect(
			within( screen.getByRole( 'link', { name: /Readiness Score/ } ) ).getByText( 'Beta' )
		).toBeInTheDocument();
		expect( within( screen.getByRole( 'link', { name: 'Tools' } ) ).queryByText( 'Beta' ) ).not.toBeInTheDocument();
		expect( screen.getAllByText( 'Beta' ) ).toHaveLength( 1 );
	} );

	it( 'should keep all tabs reachable with Tab when none is active', () => {
		// Arrange
		const tabs = createConfig().tabs.map( ( tab ) => ( { ...tab, is_active: false } ) );

		// Act
		render( <SecondaryBar config={ createConfig( { tabs } ) } /> );

		// Assert
		screen.getAllByRole( 'link' ).forEach( ( link ) => {
			expect( link ).not.toHaveAttribute( 'aria-current' );
			expect( link ).not.toHaveAttribute( 'tabindex', '-1' );
		} );
	} );

	it( 'should hide the addons menu when there are no addons', () => {
		// Act
		render( <SecondaryBar config={ createConfig() } /> );

		// Assert
		expect( screen.queryByRole( 'button', { name: 'Addons' } ) ).not.toBeInTheDocument();
	} );

	it( 'should list the addons links when the menu is opened', () => {
		// Arrange
		render( <SecondaryBar config={ createConfig( { addons } ) } /> );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Addons' } ) );

		// Assert
		expect( screen.getByRole( 'menuitem', { name: 'Dev Tools' } ) ).toHaveAttribute( 'href', '/dev-tools' );
	} );

	it( 'should close the addons menu with Escape and return the focus to the button', async () => {
		// Arrange
		render( <SecondaryBar config={ createConfig( { addons } ) } /> );
		const button = screen.getByRole( 'button', { name: 'Addons' } );
		button.focus();
		fireEvent.click( button );

		// Act
		fireEvent.keyDown( screen.getByRole( 'menu' ), { key: 'Escape' } );

		// Assert
		await waitFor( () => expect( screen.queryByRole( 'menu' ) ).not.toBeInTheDocument() );
		expect( button ).toHaveFocus();
	} );

	it( 'should open Finder through the existing route', () => {
		// Arrange
		const route = jest.fn();
		window.$e = { route };
		render( <SecondaryBar config={ createConfig() } /> );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Finder' } ) );

		// Assert
		expect( route ).toHaveBeenCalledWith( 'finder' );
	} );

	it( 'should not throw when Finder is clicked without $e', () => {
		// Arrange
		render( <SecondaryBar config={ createConfig() } /> );

		// Act & Assert
		expect( () => fireEvent.click( screen.getByRole( 'button', { name: 'Finder' } ) ) ).not.toThrow();
	} );

	it( 'should render the finder divider when addons are shown', () => {
		// Act
		render( <SecondaryBar config={ createConfig( { addons } ) } /> );

		// Assert
		const finder = screen.getByRole( 'button', { name: 'Finder' } );

		expect( finder ).toBeInTheDocument();
		expect( getFinderDivider( finder ) ).toBeInTheDocument();
	} );

	it( 'should render the finder divider even when there are no addons', () => {
		// Act
		render( <SecondaryBar config={ createConfig( { addons: [] } ) } /> );

		// Assert
		const finder = screen.getByRole( 'button', { name: 'Finder' } );

		expect( finder ).toBeInTheDocument();
		expect( getFinderDivider( finder ) ).toBeInTheDocument();
	} );

	it( 'should hide Finder when it is not available', () => {
		// Act
		render( <SecondaryBar config={ createConfig( { is_finder_available: false } ) } /> );

		// Assert
		expect( screen.queryByRole( 'button', { name: 'Finder' } ) ).not.toBeInTheDocument();
	} );

	it( 'should hide icon actions when Finder and guided tours are unavailable', () => {
		// Act
		render( <SecondaryBar config={ createConfig( { is_finder_available: false, guided_tours: [] } ) } /> );

		// Assert
		expect( screen.queryByRole( 'button', { name: 'Finder' } ) ).not.toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Guided tours' } ) ).not.toBeInTheDocument();
	} );

	it( 'should list the guided tours in a menu', async () => {
		// Arrange
		const guidedTours = {
			ajax: { url: '/ajax', action: 'restart', nonce: 'nonce' },
			items: [ { id: 'admin-navigation', label: 'Take a tour' } ],
		};

		render( <SecondaryBar config={ createConfig( { guided_tours: guidedTours } ) } /> );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Guided tours' } ) );

		// Assert
		expect( await screen.findByRole( 'menuitem', { name: 'Take a tour' } ) ).toBeInTheDocument();
	} );

	it( 'should not throw when restarting a tour fails', async () => {
		// Arrange
		const guidedTours = {
			ajax: { url: '/ajax', action: 'restart', nonce: 'nonce' },
			items: [ { id: 'admin-navigation', label: 'Take a tour' } ],
		};
		const fetchMock = jest.fn().mockRejectedValue( new Error( 'network' ) );
		global.fetch = fetchMock;

		render( <SecondaryBar config={ createConfig( { guided_tours: guidedTours } ) } /> );
		fireEvent.click( screen.getByRole( 'button', { name: 'Guided tours' } ) );

		// Act
		fireEvent.click( await screen.findByRole( 'menuitem', { name: 'Take a tour' } ) );

		// Assert
		await waitFor( () => expect( fetchMock ).toHaveBeenCalled() );
	} );

	it( 'should track opening a guided tour', async () => {
		// Arrange
		const dispatchEvent = jest.fn();
		Object.assign( window, {
			elementorCommon: {
				eventsManager: {
					dispatchEvent,
					config: { names: { guidedTours: { opened: 'guided_tour_opened' } } },
				},
			},
		} );
		global.fetch = jest.fn().mockRejectedValue( new Error( 'network' ) );
		const guidedTours = {
			ajax: { url: '/ajax', action: 'restart', nonce: 'nonce' },
			items: [ { id: 'admin-navigation', label: 'Take a tour' } ],
		};

		render( <SecondaryBar config={ createConfig( { guided_tours: guidedTours } ) } /> );
		fireEvent.click( screen.getByRole( 'button', { name: 'Guided tours' } ) );

		// Act
		fireEvent.click( await screen.findByRole( 'menuitem', { name: 'Take a tour' } ) );

		// Assert
		expect( dispatchEvent ).toHaveBeenCalledWith(
			'guided_tour_opened',
			{ tour_id: 'admin-navigation', surface: 'wp_admin', source: 'top_bar' },
			{ transport: 'sendBeacon' }
		);
		Reflect.deleteProperty( window, 'elementorCommon' );
	} );

	it( 'should hide the guided tours button when there are no tours', () => {
		// Act
		render( <SecondaryBar config={ createConfig( { guided_tours: [] } ) } /> );

		// Assert
		expect( screen.queryByRole( 'button', { name: 'Guided tours' } ) ).not.toBeInTheDocument();
	} );

	it( 'should identify the Finder and guided tours buttons for action control tracking', () => {
		// Arrange
		const guidedTours = {
			ajax: { url: '/ajax', action: 'restart', nonce: 'nonce' },
			items: [ { id: 'admin-navigation', label: 'Take a tour' } ],
		};

		// Act
		render( <SecondaryBar config={ createConfig( { guided_tours: guidedTours } ) } /> );

		// Assert
		expect( screen.getByRole( 'button', { name: 'Finder' } ) ).toHaveAttribute( 'data-id', 'finder_button' );
		expect( screen.getByRole( 'button', { name: 'Guided tours' } ) ).toHaveAttribute(
			'data-id',
			'guided_tours_button'
		);
	} );

	it( 'should report every click on a tab, including the active one, and on an addon', () => {
		// Arrange
		const onNavClick = jest.fn();
		window.addEventListener( 'elementor/admin/nav-click', onNavClick );
		render( <SecondaryBar config={ createConfig( { addons } ) } /> );

		// Act
		fireEvent.click( screen.getByRole( 'link', { name: 'Settings' } ) );
		const addonsButton = screen.getByRole( 'button', { name: 'Addons' } );
		fireEvent.click( addonsButton );
		fireEvent.click( screen.getByRole( 'menuitem', { name: 'Dev Tools' } ) );

		// Assert
		expect( addonsButton ).not.toHaveAttribute( 'data-id' );
		expect( onNavClick.mock.calls.map( ( [ event ] ) => event.detail ) ).toEqual( [
			{ itemId: 'settings', area: 'contextual_nav' },
			{ itemId: 'dev_tools', area: 'addons_dropdown' },
		] );
		window.removeEventListener( 'elementor/admin/nav-click', onNavClick );
	} );
} );
