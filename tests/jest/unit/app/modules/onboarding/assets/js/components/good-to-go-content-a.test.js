import React from 'react';
import { render, screen } from '@testing-library/react';
import GoodToGoContentA from 'elementor/app/modules/onboarding/assets/js/components/good-to-go-content-a';

/* eslint-disable react/prop-types */
jest.mock( 'elementor-app/ui/grid/grid', () => ( { children, justify } ) => (
	<div data-testid="cards-grid" data-justify={ justify }>{ children }</div>
) );
/* eslint-enable react/prop-types */

jest.mock( 'elementor/app/modules/onboarding/assets/js/components/layout/footer-buttons', () => () => null );

jest.mock( 'elementor/app/modules/onboarding/assets/js/utils/onboarding-event-tracking', () => ( {
	OnboardingEventTracking: { handleSiteStarterChoice: jest.fn() },
} ) );

const TEMPLATES_ALT = 'Click here to go to Elementor\'s Website Templates';
const BLANK_ALT = 'Click here to create a new page and open it in Elementor Editor';
const TWO_WAYS_TEXT = 'There are two ways to get started with Elementor:';
const BLANK_ONLY_TEXT = 'Start with a blank canvas in the Elementor Editor.';

describe( 'GoodToGoContentA', () => {
	const setFlow = ( flow ) => {
		global.elementorCommon = { config: { urls: { assets: '/assets/' } } };
		global.elementorAppConfig = {
			onboarding: {
				experiment: true,
				urls: { kitLibrary: '/kit?a=1', createNewPage: '/new' },
				...( undefined === flow ? {} : { flow } ),
			},
		};
	};

	const renderComponent = () => render( <GoodToGoContentA skipButton={ { text: 'Skip', href: '/new' } } /> );

	afterEach( () => {
		delete global.elementorCommon;
		delete global.elementorAppConfig;
	} );

	it( 'shows both cards when website templates are enabled', () => {
		setFlow( { showWebsiteTemplates: true } );
		renderComponent();

		expect( screen.getByAltText( TEMPLATES_ALT ) ).toBeTruthy();
		expect( screen.getByAltText( BLANK_ALT ) ).toBeTruthy();
		expect( screen.getByText( TWO_WAYS_TEXT ) ).toBeTruthy();
		expect( screen.getByTestId( 'cards-grid' ).getAttribute( 'data-justify' ) ).toBe( 'space-between' );
	} );

	it( 'keeps the current layout when flow config is missing', () => {
		setFlow( undefined );
		renderComponent();

		expect( screen.getByAltText( TEMPLATES_ALT ) ).toBeTruthy();
		expect( screen.getByAltText( BLANK_ALT ) ).toBeTruthy();
		expect( screen.getByText( TWO_WAYS_TEXT ) ).toBeTruthy();
		expect( screen.getByTestId( 'cards-grid' ).getAttribute( 'data-justify' ) ).toBe( 'space-between' );
	} );

	it( 'shows only a centered blank canvas when website templates are disabled', () => {
		setFlow( { showWebsiteTemplates: false } );
		renderComponent();

		expect( screen.queryByAltText( TEMPLATES_ALT ) ).toBeNull();
		expect( screen.getByAltText( BLANK_ALT ) ).toBeTruthy();
		expect( screen.getByText( BLANK_ONLY_TEXT ) ).toBeTruthy();
		expect( screen.queryByText( TWO_WAYS_TEXT ) ).toBeNull();
		expect( screen.getByTestId( 'cards-grid' ).getAttribute( 'data-justify' ) ).toBe( 'center' );
		expect( screen.getByText( 'Welcome aboard! What\'s next?' ) ).toBeTruthy();
	} );
} );
