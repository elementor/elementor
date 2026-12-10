import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { registerSidebarNavigationGuard } from '../../navigation-guard';
import ToggleAction from '../actions/toggle-action';

const Icon = () => <span aria-hidden="true" />;

describe( 'ToggleAction', () => {
	it( 'should call onClick directly when there is no guard', () => {
		// Arrange.
		const onClick = jest.fn();
		render( <ToggleAction title="Components" icon={ Icon } onClick={ onClick } /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Components' } ) );

		// Assert.
		expect( onClick ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should route the click through the guard when the item is not selected', () => {
		// Arrange.
		const onClick = jest.fn();
		let proceed: () => void = () => {};
		const unregister = registerSidebarNavigationGuard( ( next ) => {
			proceed = next;
		} );
		render( <ToggleAction title="Components" icon={ Icon } onClick={ onClick } /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Components' } ) );

		// Assert.
		expect( onClick ).not.toHaveBeenCalled();

		// Act.
		proceed();

		// Assert.
		expect( onClick ).toHaveBeenCalledTimes( 1 );

		unregister();
	} );

	it( 'should bypass the guard when the item is selected', () => {
		// Arrange.
		const onClick = jest.fn();
		const guard = jest.fn();
		const unregister = registerSidebarNavigationGuard( guard );
		render( <ToggleAction title="Design System" icon={ Icon } onClick={ onClick } selected /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Design System' } ) );

		// Assert.
		expect( guard ).not.toHaveBeenCalled();
		expect( onClick ).toHaveBeenCalledTimes( 1 );

		unregister();
	} );
} );
