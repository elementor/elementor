import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { screen } from '@testing-library/react';

import { LOGO_CHEVRON_TEST_ID } from '../../../constants';
import ToolbarLogo from '../toolbar-logo';

describe( 'ToolbarLogo', () => {
	it( 'should render one button named after the logo, with a hidden chevron inside it', () => {
		// Act.
		renderWithTheme( <ToolbarLogo alignWithSidebar /> );

		// Assert.
		const button = screen.getByRole( 'button', { name: 'Elementor Logo' } );
		// eslint-disable-next-line testing-library/no-test-id-queries -- The chevron is decorative (aria-hidden), so it has no role or name.
		const chevron = screen.getByTestId( LOGO_CHEVRON_TEST_ID );

		expect( button ).toContainElement( chevron );
		expect( chevron ).toHaveAttribute( 'aria-hidden', 'true' );
	} );

	it.each( [
		[ false, 'rotate(0deg)' ],
		[ true, 'rotate(180deg)' ],
	] )( 'should rotate the chevron when selected is %s', ( selected, transform ) => {
		// Act.
		renderWithTheme( <ToolbarLogo alignWithSidebar selected={ selected } /> );

		// Assert.
		// eslint-disable-next-line testing-library/no-test-id-queries -- The chevron is decorative (aria-hidden), so it has no role or name.
		expect( screen.getByTestId( LOGO_CHEVRON_TEST_ID ) ).toHaveStyle( { transform } );
	} );

	it( 'should not render the chevron when not aligned with the sidebar', () => {
		// Act.
		renderWithTheme( <ToolbarLogo /> );

		// Assert.
		// eslint-disable-next-line testing-library/no-test-id-queries -- The chevron is decorative (aria-hidden), so it has no role or name.
		expect( screen.queryByTestId( LOGO_CHEVRON_TEST_ID ) ).not.toBeInTheDocument();
	} );
} );
