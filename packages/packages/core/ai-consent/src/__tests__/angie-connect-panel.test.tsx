import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { screen } from '@testing-library/react';

import { AngieConnectPanel } from '../angie-connect-panel';

const CONNECT_URL = 'https://example.com/connect';

describe( 'AngieConnectPanel', () => {
	const onConnected = jest.fn();
	const elementorConnect = jest.fn();

	beforeEach( () => {
		jest.clearAllMocks();
		elementorConnect.mockReturnValue( {} );
		// @ts-expect-error test stub for Elementor Connect
		global.jQuery = Object.assign(
			jest.fn( () => ( { elementorConnect } ) ),
			{
				fn: { elementorConnect },
			}
		);
	} );

	afterEach( () => {
		// @ts-expect-error cleanup test stub
		delete global.jQuery;
	} );

	it( 'binds elementorConnect on mount and forwards success', () => {
		// Arrange
		renderWithTheme( <AngieConnectPanel connectUrl={ CONNECT_URL } onConnected={ onConnected } /> );

		// Assert
		expect( elementorConnect ).toHaveBeenCalledWith( {
			popup: true,
			success: expect.any( Function ),
			error: expect.any( Function ),
		} );
		expect( screen.getByRole( 'link', { name: /^Connect account$/i } ) ).toHaveAttribute( 'href', CONNECT_URL );

		// Act
		const { success } = elementorConnect.mock.calls[ 0 ][ 0 ];
		success();

		// Assert
		expect( onConnected ).toHaveBeenCalledTimes( 1 );
	} );
} );
