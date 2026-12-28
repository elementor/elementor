import { fireEvent, render, screen } from '@testing-library/react';

import { NewStandardsSection } from 'elementor/modules/agents/assets/js/admin/scanner/components/new-standards-section';

jest.mock( '@wordpress/i18n', () => ( {
	__: ( text ) => text,
	_n: ( single, plural, count ) => ( 1 === count ? single : plural ),
	sprintf: ( format, ...values ) => values.reduce( ( text, value ) => text.replace( /%d|%s/, value ), format ),
} ) );

const COOLDOWN_MS = 2 * 60 * 60 * 1000;
const AGENT_ACCESS_URL = 'https://example.com/wp-admin/admin.php?page=elementor-agent-access';

const getCheck = ( overrides = {} ) => ( {
	id: 'pap-discovery',
	title: 'Personal agent file (Poppy)',
	status: 'neutral',
	state: 'not-set-up',
	evidence: '',
	explanation: { whatItMeans: 'Assistants look for poppy.json.', howToFix: 'Turn on Personal agent access.' },
	fixPrompt: 'Explain it.',
	...overrides,
} );

const getFlow = ( overrides = {} ) => ( {
	openIds: {},
	isPoppyEnabled: false,
	isPoppyBlocked: false,
	retryAt: null,
	poppyFixError: '',
	isPoppyFixSaving: false,
	isPoppyTurnedOnSinceScan: false,
	isPoppyAwaitingRescan: false,
	poppyFixDisabledReason: null,
	poppyFixMessage: '',
	applyPoppyFix: jest.fn(),
	undoPoppyFix: jest.fn(),
	fixWithAngie: jest.fn(),
	startScan: jest.fn(),
	toggleRow: jest.fn(),
	openRow: jest.fn(),
	openHowToFix: jest.fn(),
	setCheckEnabled: jest.fn(),
	undoFix: jest.fn(),
	setPreference: jest.fn(),
	savePreference: jest.fn(),
	...overrides,
} );

const renderSection = ( checks, flow = getFlow() ) => render(
	<NewStandardsSection checks={ checks } flow={ flow } agentAccessUrl={ AGENT_ACCESS_URL } seoPluginSearchUrl="https://example.com/seo" />,
);

describe( 'NewStandardsSection', () => {
	it( 'renders nothing when there are no new standard rows', () => {
		// Act
		const { container } = renderSection( [] );

		// Assert
		expect( container.textContent ).toBe( '' );
	} );

	it( 'shows the group title, the note and the row badges', () => {
		// Act
		renderSection( [ getCheck() ] );

		// Assert
		expect( screen.getByText( 'New standards, not scored' ) ).toBeTruthy();
		expect( screen.getByText( 'New standard. Shown for your information, it doesn’t change your score yet.' ) ).toBeTruthy();
		expect( screen.getByText( 'New standard' ) ).toBeTruthy();
		expect( screen.getByText( 'Not set up' ) ).toBeTruthy();
	} );

	it( 'offers Fix it, a manual link to the discovery setting and Explain with AI for a not set up poppy row', () => {
		// Arrange
		const flow = getFlow();
		renderSection( [ getCheck() ], flow );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Fix it' } ) );
		fireEvent.click( screen.getByRole( 'button', { name: /^Explain with AI/ } ) );

		// Assert
		expect( flow.applyPoppyFix ).toHaveBeenCalledTimes( 1 );
		expect( flow.fixWithAngie ).toHaveBeenCalledWith( expect.objectContaining( { id: 'pap-discovery' } ) );
		expect( screen.getByRole( 'link', { name: 'Fix it manually: Personal agent file (Poppy)' } ).getAttribute( 'href' ) ).toContain( 'expand_module=agent-discovery' );
	} );

	it( 'does not offer Fix it when the poppy setting is already on', () => {
		// Act
		renderSection( [ getCheck() ], getFlow( { isPoppyEnabled: true } ) );

		// Assert
		expect( screen.queryByRole( 'button', { name: 'Fix it' } ) ).toBeNull();
		expect( screen.getByRole( 'button', { name: /^Explain with AI/ } ) ).toBeTruthy();
	} );

	it( 'offers Undo and a rescan after Fix it while waiting for confirmation', () => {
		// Arrange
		const flow = getFlow( { isPoppyEnabled: true, isPoppyTurnedOnSinceScan: true } );
		renderSection( [ getCheck() ], flow );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Undo' } ) );

		// Assert
		expect( flow.undoPoppyFix ).toHaveBeenCalledTimes( 1 );
		expect( screen.getByRole( 'button', { name: 'Rescan to confirm' } ) ).toBeTruthy();
	} );

	it( 'offers a link to review the setting without Undo when poppy was already on before this session', () => {
		// Act
		renderSection( [ getCheck( { state: 'partial' } ) ], getFlow( { isPoppyEnabled: true, isPoppyBlocked: true, poppyFixMessage: 'OAuth conflict' } ) );

		// Assert
		expect( screen.queryByRole( 'button', { name: 'Undo' } ) ).toBeNull();
		expect( screen.getByRole( 'link', { name: 'Review setting: Personal agent file (Poppy)' } ).getAttribute( 'href' ) ).toContain( 'expand_module=agent-discovery' );
		expect( screen.queryByRole( 'button', { name: 'Rescan to confirm' } ) ).toBeNull();
		expect( screen.getByText( 'OAuth conflict' ) ).toBeTruthy();
	} );

	it( 'starts the rescan from the new standards row', () => {
		// Arrange
		const flow = getFlow( { isPoppyEnabled: true, isPoppyTurnedOnSinceScan: true } );
		renderSection( [ getCheck() ], flow );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Rescan to confirm' } ) );

		// Assert
		expect( flow.startScan ).toHaveBeenCalledWith( expect.objectContaining( { targetLocation: 'new_standards_row' } ) );
	} );

	it( 'disables Rescan to confirm and shows the next scan time during the cooldown', () => {
		// Arrange
		const retryAt = new Date( Date.now() + COOLDOWN_MS ).toISOString();
		const flow = getFlow( { isPoppyEnabled: true, isPoppyTurnedOnSinceScan: true, retryAt } );

		// Act
		renderSection( [ getCheck() ], flow );

		// Assert
		expect( screen.getByText( /Next scan:/ ).closest( 'button' ).disabled ).toBe( true );
		expect( screen.queryByRole( 'button', { name: 'Rescan to confirm' } ) ).toBeNull();
	} );

	it( 'shows a save failure as an error alert', () => {
		// Act
		renderSection( [ getCheck() ], getFlow( { poppyFixError: 'Save failed' } ) );

		// Assert
		expect( screen.getByText( 'Save failed' ).closest( '[role="alert"]' ) ).toBeTruthy();
	} );

	it( 'does not show empty explanation sections for a row without copy', () => {
		// Arrange
		const check = getCheck( { state: 'na', explanation: { whatItMeans: '', howToFix: '' }, evidence: 'This check does not apply to your site.' } );
		renderSection( [ check ], getFlow( { openIds: { 'pap-discovery': true } } ) );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: '1 not applicable' } ) );

		// Assert
		expect( screen.getByText( 'What we found' ) ).toBeTruthy();
		expect( screen.queryByText( 'What it means' ) ).toBeNull();
		expect( screen.queryByText( 'How to fix it manually' ) ).toBeNull();
	} );

	it( 'offers only Explain with AI on rows other than the poppy file', () => {
		// Act
		renderSection( [ getCheck( { id: 'pap-auth-config', title: 'PAP auth', state: 'partial', status: 'partial' } ) ] );

		// Assert
		expect( screen.getByRole( 'button', { name: /^Explain with AI/ } ) ).toBeTruthy();
		expect( screen.queryByRole( 'button', { name: 'Fix it' } ) ).toBeNull();
	} );

	it( 'keeps not applicable rows collapsed until opened and gives them no actions', () => {
		// Arrange
		renderSection( [ getCheck( { id: 'pap-interfaces', title: 'PAP interfaces', state: 'na' } ) ] );

		// Assert
		expect( screen.queryByText( 'PAP interfaces' ) ).toBeNull();

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: '1 not applicable' } ) );

		// Assert
		expect( screen.getByRole( 'button', { name: '1 not applicable' } ).getAttribute( 'aria-controls' ) ).toBeTruthy();
		expect( screen.getByText( 'PAP interfaces' ) ).toBeTruthy();
		expect( screen.queryByRole( 'button', { name: /^Explain with AI/ } ) ).toBeNull();
	} );

	it( 'shows the poppy status message', () => {
		// Act
		renderSection( [ getCheck() ], getFlow( { poppyFixMessage: 'OAuth conflict' } ) );

		// Assert
		expect( screen.getByText( 'OAuth conflict' ) ).toBeTruthy();
	} );

	it( 'shows a waiting for rescan chip instead of Not set up while awaiting the rescan', () => {
		// Act
		renderSection( [ getCheck() ], getFlow( { isPoppyEnabled: true, isPoppyTurnedOnSinceScan: true, isPoppyAwaitingRescan: true } ) );

		// Assert
		expect( screen.getByText( 'Turned on, waiting for rescan' ) ).toBeTruthy();
		expect( screen.queryByText( 'Not set up' ) ).toBeNull();
	} );

	it( 'keeps the Not set up chip when not awaiting the rescan', () => {
		// Act
		renderSection( [ getCheck() ], getFlow( { isPoppyEnabled: true, isPoppyTurnedOnSinceScan: true, isPoppyAwaitingRescan: false } ) );

		// Assert
		expect( screen.getByText( 'Not set up' ) ).toBeTruthy();
		expect( screen.queryByText( 'Turned on, waiting for rescan' ) ).toBeNull();
	} );
} );
