import { createPanel } from '@elementor/editor-panels';
import { changeEditMode } from '@elementor/editor-v1-adapters';

import { startSession } from '../design-system-session';
import { leaveDesignSystem } from '../leave-design-system';

jest.mock( '@elementor/editor-panels', () => ( {
	createPanel: jest.fn( () => ( { panel: {}, usePanelStatus: jest.fn(), usePanelActions: jest.fn() } ) ),
} ) );
jest.mock( '@elementor/editor-v1-adapters', () => ( { changeEditMode: jest.fn() } ) );
jest.mock( '../components/design-system-panel-content', () => ( { DesignSystemPanelContent: () => null } ) );
jest.mock( '../design-system-session', () => ( { startSession: jest.fn() } ) );
jest.mock( '../leave-design-system', () => ( { leaveDesignSystem: jest.fn() } ) );

import '../design-system-panel';

describe( 'design system panel declaration', () => {
	const config = jest.mocked( createPanel ).mock.calls[ 0 ][ 0 ];

	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'should allow the design-system mode and start a session before switching to it on open', () => {
		// Act.
		config.onOpen?.();

		// Assert.
		expect( config.allowedEditModes ).toEqual( [ 'edit', 'design-system' ] );
		expect( config.isOpenPreviousElement ).toBeUndefined();
		expect( changeEditMode ).toHaveBeenCalledWith( 'design-system' );
		expect( jest.mocked( startSession ).mock.invocationCallOrder[ 0 ] ).toBeLessThan(
			jest.mocked( changeEditMode ).mock.invocationCallOrder[ 0 ]
		);
	} );

	it( 'should leave with context restore on own close', async () => {
		// Act.
		await config.onClose?.( undefined );

		// Assert.
		expect( leaveDesignSystem ).toHaveBeenCalledWith( { restoreContext: true } );
	} );
} );
