/* eslint-disable react/prop-types */
import { fireEvent, render, screen } from '@testing-library/react';

import { PoppyRow } from 'elementor/modules/agents/assets/js/admin/components/agent-discovery/poppy-row';

jest.mock( '@wordpress/i18n', () => ( {
	__: ( text ) => text,
} ) );

jest.mock( '@elementor/icons', () => ( {
	InfoCircleIcon: () => <span />,
} ) );

jest.mock( 'elementor/modules/agents/assets/js/admin/components/agent-discovery/poppy-preview-drawer', () => ( {
	PoppyPreviewDrawer: () => <div role="dialog" />,
} ) );

jest.mock( '@elementor/ui/Alert', () => ( { children } ) => <div role="alert">{ children }</div> );
jest.mock( '@elementor/ui/Box', () => ( { children } ) => <div>{ children }</div> );
jest.mock( '@elementor/ui/Button', () => ( { children, onClick } ) => <button type="button" onClick={ onClick }>{ children }</button> );
jest.mock( '@elementor/ui/Chip', () => ( { label } ) => <span>{ label }</span> );
jest.mock( '@elementor/ui/Infotip', () => ( { children } ) => children );
jest.mock( '@elementor/ui/Link', () => ( { children, href } ) => <a href={ href }>{ children }</a> );
jest.mock( '@elementor/ui/Stack', () => ( { children } ) => <div>{ children }</div> );
jest.mock( '@elementor/ui/Switch', () => ( { checked, disabled, onChange, inputProps } ) => (
	<input type="checkbox" role="switch" checked={ checked } disabled={ disabled } onChange={ onChange } aria-label={ inputProps?.[ 'aria-label' ] } />
) );
jest.mock( '@elementor/ui/Tooltip', () => ( { children } ) => children );
jest.mock( '@elementor/ui/Typography', () => ( { children } ) => <span>{ children }</span> );

const FILE_URL = 'https://example.com/.well-known/poppy.json';
const SWITCH_LABEL = 'Personal agent access (Poppy)';

const createPoppy = ( overrides = {} ) => ( {
	fileUrl: FILE_URL,
	isEnabled: false,
	isPreviewOpen: false,
	isSaving: false,
	isChecking: false,
	openPreview: jest.fn(),
	refreshStatus: jest.fn(),
	saveError: '',
	status: { state: 'off', reason: null, message: '' },
	toggleEnabled: jest.fn(),
	...overrides,
} );

describe( 'PoppyRow', () => {
	it( 'shows an off switch and a preview button without a file link when Poppy is off', () => {
		// Arrange & Act
		render( <PoppyRow poppy={ createPoppy() } /> );

		// Assert
		expect( screen.getByRole( 'switch', { name: SWITCH_LABEL } ).checked ).toBe( false );
		expect( screen.getByText( 'New standard' ) ).toBeTruthy();
		expect( screen.getByRole( 'button', { name: 'Preview' } ) ).toBeTruthy();
		expect( screen.queryByRole( 'link', { name: 'View file' } ) ).toBeNull();
	} );

	it( 'shows the live chip and links to the file when Poppy is live', () => {
		// Arrange & Act
		render( <PoppyRow poppy={ createPoppy( { isEnabled: true, status: { state: 'live', reason: null, message: '' } } ) } /> );

		// Assert
		expect( screen.getByRole( 'switch', { name: SWITCH_LABEL } ).checked ).toBe( true );
		expect( screen.getByText( 'Live at /.well-known/poppy.json.' ) ).toBeTruthy();
		expect( screen.getByRole( 'link', { name: 'View file' } ).getAttribute( 'href' ) ).toBe( FILE_URL );
	} );

	it( 'explains the problem when the self check finds an error', () => {
		// Arrange
		const status = { state: 'error', reason: 'cache_serving_html', message: 'A cache is returning a page.' };

		// Act
		render( <PoppyRow poppy={ createPoppy( { isEnabled: true, status } ) } /> );

		// Assert
		expect( screen.getByRole( 'alert' ).textContent ).toBe( 'A cache is returning a page.' );
	} );

	it( 'disables the switch, explains why and hides the preview when the file is not applicable', () => {
		// Arrange
		const status = { state: 'not_applicable', reason: 'own_file', message: 'This site already has its own file.' };

		// Act
		render( <PoppyRow poppy={ createPoppy( { status } ) } /> );

		// Assert
		expect( screen.getByRole( 'switch', { name: SWITCH_LABEL } ).disabled ).toBe( true );
		expect( screen.getByText( status.message ) ).toBeTruthy();
		expect( screen.queryByRole( 'button', { name: 'Preview' } ) ).toBeNull();
		expect( screen.queryByRole( 'button', { name: 'Retry check' } ) ).toBeNull();
	} );

	it( 'shows a checking message instead of the live message while the check runs', () => {
		// Arrange
		const status = { state: 'live', reason: null, message: '' };

		// Act
		render( <PoppyRow poppy={ createPoppy( { isEnabled: true, isChecking: true, status } ) } /> );

		// Assert
		expect( screen.getByText( 'Checking…' ) ).toBeTruthy();
		expect( screen.queryByText( 'Live at /.well-known/poppy.json.' ) ).toBeNull();
	} );

	it( 'offers a retry that re-runs the check when the self check fails', () => {
		// Arrange
		const status = { state: 'error', reason: 'stale_cache', message: 'A cache is serving an outdated version.' };
		const poppy = createPoppy( { isEnabled: true, status } );
		render( <PoppyRow poppy={ poppy } /> );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Retry check' } ) );

		// Assert
		expect( poppy.refreshStatus ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'toggles Poppy and opens the preview from their controls', () => {
		// Arrange
		const poppy = createPoppy();
		render( <PoppyRow poppy={ poppy } /> );

		// Act
		fireEvent.click( screen.getByRole( 'switch', { name: SWITCH_LABEL } ) );
		fireEvent.click( screen.getByRole( 'button', { name: 'Preview' } ) );

		// Assert
		expect( poppy.toggleEnabled ).toHaveBeenCalledTimes( 1 );
		expect( poppy.openPreview ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'renders the preview drawer when it is open', () => {
		// Arrange & Act
		render( <PoppyRow poppy={ createPoppy( { isPreviewOpen: true } ) } /> );

		// Assert
		expect( screen.getByRole( 'dialog' ) ).toBeTruthy();
	} );
} );
