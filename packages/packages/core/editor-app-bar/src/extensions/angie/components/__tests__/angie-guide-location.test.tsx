import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { act } from '@testing-library/react';

import { ANGIE_GUIDE_TOGGLE_EVENT, CREATE_WIDGET_EVENT } from '../../angie-consts';
import { AngieGuideLocation, getAngieGuideAnchor } from '../angie-guide-location';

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

	it( 'passes onConsent to AngieGuideCard and opens the consent flow when invoked', () => {
		// Arrange
		const createWidgetListener = jest.fn();
		window.addEventListener( CREATE_WIDGET_EVENT, createWidgetListener );
		renderWithTheme( <AngieGuideLocation /> );

		act( () => {
			window.dispatchEvent( new CustomEvent( ANGIE_GUIDE_TOGGLE_EVENT ) );
		} );

		// Act
		const lastProps = mockAngieGuideCardProps.mock.calls.at( -1 )?.[ 0 ] as { onConsent?: () => void };
		expect( typeof lastProps?.onConsent ).toBe( 'function' );

		act( () => {
			lastProps.onConsent?.();
		} );

		// Assert
		expect( createWidgetListener ).toHaveBeenCalledWith(
			expect.objectContaining( {
				detail: { entry_point: 'top_bar_icon' },
			} )
		);

		window.removeEventListener( CREATE_WIDGET_EVENT, createWidgetListener );
	} );

	it( 'anchors to the top bar button, not to hidden elements sharing the same aria-label', () => {
		// Arrange
		const hiddenPanel = document.createElement( 'aside' );
		hiddenPanel.setAttribute( 'aria-label', 'Angie' );
		hiddenPanel.setAttribute( 'aria-hidden', 'true' );
		hiddenPanel.setAttribute( 'inert', '' );
		hiddenPanel.style.visibility = 'hidden';
		document.body.prepend( hiddenPanel );

		// Act
		const resolvedAnchor = getAngieGuideAnchor();

		// Assert
		expect( resolvedAnchor ).toBe( anchor );

		hiddenPanel.remove();
	} );
} );
