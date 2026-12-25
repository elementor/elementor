import * as React from 'react';
import { act, renderHook } from '@testing-library/react';

import { ContentPanelCoordinatorProvider, useContentPanelCoordinator } from '../content-panel-coordinator';

describe( 'content-panel-coordinator', () => {
	it( 'runs create after navigate when the section registers later', () => {
		const startCreate = jest.fn();
		const setExpanded = jest.fn();

		const wrapper = ( { children }: { children: React.ReactNode } ) => (
			<ContentPanelCoordinatorProvider onNavigateToSection={ jest.fn() }>
				{ children }
			</ContentPanelCoordinatorProvider>
		);

		const { result } = renderHook( () => useContentPanelCoordinator(), { wrapper } );

		act( () => {
			result.current.requestCreate( 'page' );
		} );

		expect( startCreate ).not.toHaveBeenCalled();

		act( () => {
			result.current.registerSection( 'page', { setExpanded, startCreate } );
		} );

		expect( setExpanded ).toHaveBeenCalledWith( true );
		expect( startCreate ).toHaveBeenCalled();
	} );

	it( 'does not run pending create after the section unregisters before registration', () => {
		const startCreate = jest.fn();
		const setExpanded = jest.fn();

		const wrapper = ( { children }: { children: React.ReactNode } ) => (
			<ContentPanelCoordinatorProvider onNavigateToSection={ jest.fn() }>
				{ children }
			</ContentPanelCoordinatorProvider>
		);

		const { result } = renderHook( () => useContentPanelCoordinator(), { wrapper } );

		act( () => {
			result.current.requestCreate( 'page' );
		} );

		act( () => {
			result.current.unregisterSection( 'page' );
		} );

		act( () => {
			result.current.registerSection( 'page', { setExpanded, startCreate } );
		} );

		expect( startCreate ).not.toHaveBeenCalled();
		expect( setExpanded ).not.toHaveBeenCalled();
	} );

	it( 'navigates and starts create immediately when the section is already registered', () => {
		const startCreate = jest.fn();
		const setExpanded = jest.fn();
		const onNavigateToSection = jest.fn();

		const wrapper = ( { children }: { children: React.ReactNode } ) => (
			<ContentPanelCoordinatorProvider onNavigateToSection={ onNavigateToSection }>
				{ children }
			</ContentPanelCoordinatorProvider>
		);

		const { result } = renderHook( () => useContentPanelCoordinator(), { wrapper } );

		act( () => {
			result.current.registerSection( 'post', { setExpanded, startCreate } );
		} );

		act( () => {
			result.current.requestCreate( 'post' );
		} );

		expect( onNavigateToSection ).toHaveBeenCalledWith( 'post' );
		expect( setExpanded ).toHaveBeenCalledWith( true );
		expect( startCreate ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'does not start create twice when the section registers again after a handled request', () => {
		const startCreate = jest.fn();
		const setExpanded = jest.fn();

		const wrapper = ( { children }: { children: React.ReactNode } ) => (
			<ContentPanelCoordinatorProvider onNavigateToSection={ jest.fn() }>
				{ children }
			</ContentPanelCoordinatorProvider>
		);

		const { result } = renderHook( () => useContentPanelCoordinator(), { wrapper } );

		act( () => {
			result.current.registerSection( 'page', { setExpanded, startCreate } );
			result.current.requestCreate( 'page' );
			result.current.registerSection( 'page', { setExpanded, startCreate } );
		} );

		expect( startCreate ).toHaveBeenCalledTimes( 1 );
	} );
} );
