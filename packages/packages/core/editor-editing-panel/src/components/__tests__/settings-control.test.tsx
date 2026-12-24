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
	Control: ( {
		type,
		props,
	}: {
		type: string;
		props: {
			headerEnd?: React.ReactNode;
			endCell?: React.ReactNode;
			mutedPreview?: { label: string; onRestore: ( isKeyboard: boolean ) => void } | null;
		};
	} ) => (
		<div role="group" aria-label={ type }>
			{ props.mutedPreview && (
				<button type="button" onClick={ () => props.mutedPreview?.onRestore( false ) }>
					{ props.mutedPreview.label }
				</button>
			) }
			{ props.headerEnd }
			{ props.endCell && <span role="cell">{ props.endCell }</span> }
		</div>
	),
} ) );

const createControl = ( type: string, props: Record< string, unknown > = {} ): Control => ( {
	type: 'control',
	value: { bind: 'text', label: 'Text', type, props },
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

	it( 'passes a None cell to a compact media control instead of the button', () => {
		// Arrange.
		const onToggle = jest.fn();
		const control = createControl( 'image', { controlVariant: 'compact' } );

		// Act.
		renderWithTheme(
			<SettingsControl control={ control } removable={ { label: 'Image', isShown: true, onToggle } } />
		);
		fireEvent.click( screen.getByRole( 'button', { name: 'Hide image' } ) );

		// Assert.
		expect( screen.getByRole( 'cell' ) ).toContainElement( screen.getByRole( 'button', { name: 'Hide image' } ) );
		expect( screen.getAllByRole( 'button' ) ).toHaveLength( 1 );
		expect( onToggle ).toHaveBeenCalledTimes( 1 );
		expect( screen.queryByRole( 'button', { name: 'Show image' } ) ).not.toBeInTheDocument();
		expect( control.value.props ).toEqual( { controlVariant: 'compact' } );
	} );

	it( 'mutes the preview of a compact media control while its part is hidden, and lets it show the part', () => {
		// Arrange.
		const onToggle = jest.fn();
		const control = createControl( 'svg-media', { controlVariant: 'compact' } );

		// Act.
		renderWithTheme(
			<SettingsControl control={ control } removable={ { label: 'Icon', isShown: false, onToggle } } />
		);
		const [ previewButton, noneCell ] = screen.getAllByRole( 'button', { name: 'Show icon' } );
		fireEvent.click( previewButton );

		// Assert.
		expect( noneCell ).toHaveAttribute( 'aria-pressed', 'true' );
		expect( onToggle ).toHaveBeenCalledWith( false );
	} );

	it( 'places the button beside a media card', () => {
		// Act.
		renderWithTheme(
			<SettingsControl
				control={ createControl( 'image' ) }
				removable={ { label: 'Image', isShown: true, onToggle: jest.fn() } }
			/>
		);

		// Assert.
		expect( screen.queryByRole( 'cell' ) ).not.toBeInTheDocument();
		expect( screen.getByRole( 'group', { name: 'image' } ) ).not.toContainElement(
			screen.getByRole( 'button', { name: 'Hide image' } )
		);
	} );

	it( 'renders no button when the control is not removable', () => {
		// Act.
		renderWithTheme( <SettingsControl control={ createControl( 'text' ) } /> );

		// Assert.
		expect( screen.queryByRole( 'button' ) ).not.toBeInTheDocument();
	} );
} );
