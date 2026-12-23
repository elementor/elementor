import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { type Control } from '@elementor/editor-elements';
import { fireEvent, screen } from '@testing-library/react';

import { type Removable } from '../removable';
import { SettingsControl } from '../settings-control';

jest.mock( '../../controls-registry/settings-field', () => ( {
	SettingsField: ( { children }: React.PropsWithChildren ) => children,
} ) );

jest.mock( '../../controls-registry/control', () => ( {
	Control: ( { type, props }: { type: string; props: { headerEnd?: React.ReactNode } } ) => (
		<div role="group" aria-label={ type }>
			{ props.headerEnd }
		</div>
	),
} ) );

const createControl = ( type: string ): Control => ( {
	type: 'control',
	value: { bind: 'text', label: 'Text', type, props: {} },
} );

describe( '<SettingsControl />', () => {
	it( 'passes the button to a control that has its own header', () => {
		// Arrange.
		const control = createControl( 'inline-editing' );
		const removable: Removable = { label: 'Text', isShown: true, onToggle: jest.fn() };

		// Act.
		renderWithTheme( <SettingsControl control={ control } removable={ removable } /> );

		// Assert.
		expect( screen.getByRole( 'group', { name: 'inline-editing' } ) ).toContainElement(
			screen.getByRole( 'button', { name: 'Hide text' } )
		);
		expect( control.value.props ).toEqual( {} );
	} );

	it( 'places the button beside any other control', () => {
		// Arrange.
		const onToggle = jest.fn();

		// Act.
		renderWithTheme(
			<SettingsControl
				control={ createControl( 'text' ) }
				removable={ { label: 'Text', isShown: true, onToggle } }
			/>
		);
		fireEvent.click( screen.getByRole( 'button', { name: 'Hide text' } ) );

		// Assert.
		expect( screen.getByRole( 'group', { name: 'text' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'group', { name: 'text' } ) ).toBeEmptyDOMElement();
		expect( onToggle ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'renders no button when the control is not removable', () => {
		// Act.
		renderWithTheme( <SettingsControl control={ createControl( 'text' ) } /> );

		// Assert.
		expect( screen.queryByRole( 'button' ) ).not.toBeInTheDocument();
	} );
} );
