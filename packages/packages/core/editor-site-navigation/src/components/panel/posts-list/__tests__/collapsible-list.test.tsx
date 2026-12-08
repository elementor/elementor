import * as React from 'react';
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import CollapsibleList from '../collapsible-list';

const renderList = ( initialOpen = false, countChipLabel?: string ) => {
	const Wrapper = () => {
		const [ isOpen, setIsOpen ] = useState( initialOpen );

		return (
			<CollapsibleList
				count={ 3 }
				countChipLabel={ countChipLabel }
				isOpen={ isOpen }
				onOpenChange={ setIsOpen }
				title="Pages"
			>
				<li>Row</li>
			</CollapsibleList>
		);
	};

	return render( <Wrapper /> );
};

describe( 'CollapsibleList accessibility', () => {
	it( 'exposes the title and count as the accessible name of the collapse toggle', () => {
		// Act.
		renderList();

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Pages (3)' } ) ).toHaveAttribute( 'aria-expanded', 'false' );
	} );

	it( 'uses the narrowed count label in the accessible name', () => {
		// Act.
		renderList( false, '1 / 3' );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Pages (1 / 3)' } ) ).toBeInTheDocument();
	} );

	it.each( [
		[ 'Enter', '{Enter}' ],
		[ 'Space', ' ' ],
	] )( 'toggles with the %s key', async ( _name, key ) => {
		// Arrange.
		const user = userEvent.setup();
		renderList();
		const toggle = screen.getByRole( 'button', { name: 'Pages (3)' } );

		// Act.
		toggle.focus();
		await user.keyboard( key );

		// Assert.
		expect( toggle ).toHaveAttribute( 'aria-expanded', 'true' );
		expect( screen.getByText( 'Row' ) ).toBeInTheDocument();

		// Act.
		await user.keyboard( key );

		// Assert.
		expect( toggle ).toHaveAttribute( 'aria-expanded', 'false' );
	} );
} );
