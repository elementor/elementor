import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PostListContextProvider } from '../../../../../contexts/post-list-context';
import EditModeTemplate from '../edit-mode-template';

const renderEditRow = ( props: Partial< React.ComponentProps< typeof EditModeTemplate > > = {} ) => {
	const callback = jest.fn();
	const onDismiss = jest.fn();

	render(
		<PostListContextProvider type="page" setError={ () => {} }>
			<EditModeTemplate
				postTitle="About"
				isLoading={ false }
				callback={ callback }
				onDismiss={ onDismiss }
				{ ...props }
			/>
		</PostListContextProvider>
	);

	return { callback, onDismiss };
};

describe( 'EditModeTemplate', () => {
	it( 'renders a focused, named input with the current title', () => {
		// Act.
		renderEditRow();

		// Assert.
		const input = screen.getByRole( 'textbox', { name: 'Name' } );

		expect( input ).toHaveValue( 'About' );
		expect( input ).toHaveFocus();
		expect( input ).toHaveAttribute( 'aria-invalid', 'false' );
	} );

	it( 'submits the new title with Enter', async () => {
		// Arrange.
		const user = userEvent.setup();
		const { callback } = renderEditRow();
		const input = screen.getByRole( 'textbox', { name: 'Name' } );

		// Act.
		await user.clear( input );
		await user.type( input, 'Contact{Enter}' );

		// Assert.
		expect( callback ).toHaveBeenCalledWith( 'Contact' );
	} );

	it( 'marks the input invalid, shows an error, and does not submit when the name is empty', async () => {
		// Arrange.
		const user = userEvent.setup();
		const { callback } = renderEditRow();
		const input = screen.getByRole( 'textbox', { name: 'Name' } );

		// Act.
		await user.clear( input );
		await user.keyboard( '{Enter}' );

		// Assert.
		expect( input ).toHaveAttribute( 'aria-invalid', 'true' );
		expect( screen.getByText( 'Name is required' ) ).toBeInTheDocument();
		expect( callback ).not.toHaveBeenCalled();
	} );

	it( 'dismisses without saving when blurred before any change', () => {
		// Arrange.
		const { callback, onDismiss } = renderEditRow();

		// Act.
		fireEvent.blur( screen.getByRole( 'textbox', { name: 'Name' } ) );

		// Assert.
		expect( onDismiss ).toHaveBeenCalledTimes( 1 );
		expect( callback ).not.toHaveBeenCalled();
	} );

	it( 'disables the input and the close button while saving', () => {
		// Act.
		renderEditRow( { isLoading: true } );

		// Assert.
		expect( screen.getByRole( 'textbox', { name: 'Name' } ) ).toBeDisabled();
		expect( screen.getByRole( 'button' ) ).toBeDisabled();
	} );
} );
