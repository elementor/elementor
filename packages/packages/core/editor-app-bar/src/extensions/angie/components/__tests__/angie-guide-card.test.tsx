import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { screen } from '@testing-library/react';

import { AngieGuideCard } from '../angie-guide-card';

const defaultProps = {
	imageUrl: 'http://example.com/image.png',
	description: 'Test description',
	learnMoreUrl: 'http://example.com/learn',
	onClose: jest.fn(),
};

describe( 'AngieGuideCard', () => {
	it( 'renders the Continue button when onConsent is provided', () => {
		// Arrange.
		const onConsent = jest.fn();

		// Act.
		renderWithTheme( <AngieGuideCard { ...defaultProps } onConsent={ onConsent } /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: /^Continue$/i } ) ).toBeInTheDocument();
	} );

	it( 'does not render the Continue button when onConsent is not provided', () => {
		// Act.
		renderWithTheme( <AngieGuideCard { ...defaultProps } /> );

		// Assert.
		expect( screen.queryByRole( 'button', { name: /^Continue$/i } ) ).not.toBeInTheDocument();
	} );

	it( 'always renders the Learn More button regardless of onConsent', () => {
		// Act.
		renderWithTheme( <AngieGuideCard { ...defaultProps } /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: /learn more/i } ) ).toBeInTheDocument();
	} );
} );
