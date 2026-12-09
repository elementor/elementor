import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { act } from '@testing-library/react';

import { ANGIE_GUIDE_TOGGLE_EVENT, CREATE_WIDGET_EVENT } from '../../angie-consts';
import { AngieGuideLocation } from '../angie-guide-location';

const mockAngieGuideCardProps = jest.fn();

jest.mock( '../angie-guide-card', () => ( {
	AngieGuideCard: ( props: Record< string, unknown > ) => {
		mockAngieGuideCardProps( props );
		return <div data-testid="angie-guide-card" />;
	},
} ) );

const createAngieAnchor = () => {
	const anchor = document.createElement( 'button' );
	anchor.setAttribute( 'aria-label', 'Angie' );
	document.body.appendChild( anchor );
	return anchor;
};

describe( 'AngieGuideLocation', () => {
	let anchor: HTMLElement;

	beforeEach( () => {
		mockAngieGuideCardProps.mockReset();
		anchor = createAngieAnchor();
	} );

	afterEach( () => {
		anchor.remove();
	} );

	it( 'passes onInstall to AngieGuideCard and dispatches create-widget event when invoked', () => {
		// Arrange
		const createWidgetListener = jest.fn();
		window.addEventListener( CREATE_WIDGET_EVENT, createWidgetListener );
		renderWithTheme( <AngieGuideLocation /> );

		act( () => {
			window.dispatchEvent( new CustomEvent( ANGIE_GUIDE_TOGGLE_EVENT ) );
		} );

		// Act
		const lastProps = mockAngieGuideCardProps.mock.calls.at( -1 )?.[ 0 ] as { onInstall?: () => void };
		expect( typeof lastProps?.onInstall ).toBe( 'function' );

		act( () => {
			lastProps.onInstall?.();
		} );

		// Assert
		expect( createWidgetListener ).toHaveBeenCalledWith(
			expect.objectContaining( {
				detail: { entry_point: 'top_bar_icon' },
			} )
		);

		window.removeEventListener( CREATE_WIDGET_EVENT, createWidgetListener );
	} );
} );
