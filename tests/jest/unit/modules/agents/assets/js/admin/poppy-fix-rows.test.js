import { fireEvent, render, screen } from '@testing-library/react';

import { FixesSection } from 'elementor/modules/agents/assets/js/admin/scanner/components/fixes-section';
import { STAGE_ACT, STAGE_REACH } from 'elementor/modules/agents/assets/js/admin/scanner/scanner-constants';

jest.mock( '@wordpress/i18n', () => ( {
	__: ( text ) => text,
	_n: ( single, plural, count ) => ( 1 === count ? single : plural ),
	sprintf: ( format, ...values ) => values.reduce( ( text, value ) => text.replace( /%(\d\$)?[ds]/, value ), format ),
} ) );

const COOLDOWN_MS = 2 * 60 * 60 * 1000;
const AGENT_ACCESS_URL = 'https://example.com/wp-admin/admin.php?page=elementor-agent-access';

const getCheck = ( overrides = {} ) => ( {
	id: 'pap-discovery',
	title: 'Personal agent file (Poppy)',
	isNewStandard: true,
	stage: STAGE_REACH,
	points: 0,
	priority: null,
	status: 'neutral',
	state: 'not-set-up',
	evidence: '',
	explanation: { whatItMeans: 'Assistants look for poppy.json.', howToFix: 'Turn on Personal agent access.' },
	...overrides,
} );

const getFlow = ( overrides = {} ) => ( {
	openIds: {},
	hasPoppyRow: true,
	preferences: {},
	areChecksExpanded: false,
	toggleChecksExpanded: jest.fn(),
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

const renderSection = ( checks, flow = getFlow(), { notApplicableChecks, isActivated = true } = {} ) => render(
	<FixesSection
		checks={ checks }
		notApplicableChecks={ notApplicableChecks }
		flow={ flow }
		agentAccessUrl={ AGENT_ACCESS_URL }
		seoPluginSearchUrl="https://example.com/seo"
		isActivated={ isActivated }
	/>,
);

const getIssue = ( index ) => ( {
	id: `issue-${ index }`,
	title: `Issue ${ index }`,
	status: 'fail',
	stage: STAGE_REACH,
	points: 1,
	priority: null,
	explanation: { whatItMeans: '', howToFix: '' },
} );

describe( 'FixesSection Poppy rows', () => {
	it( 'shows the new standard chip with the state chip and no group heading', () => {
		// Act
		renderSection( [ getCheck() ] );

		// Assert
		expect( screen.getByText( 'Not set up' ) ).toBeTruthy();
		expect( screen.getByText( 'New standard' ) ).toBeTruthy();
		expect( screen.queryByText( 'New standards, not scored' ) ).toBeNull();
		expect( screen.queryByText( 'Required' ) ).toBeNull();
	} );

	it( 'does not count uncounted Poppy rows as failed checks', () => {
		// Act
		renderSection( [ getIssue( 1 ), getCheck( { id: 'pap-auth-config', title: 'PAP auth', state: 'partial', status: 'partial' } ), getCheck() ], getFlow(), { isActivated: false } );

		// Assert
		expect( screen.getByText( /^2 failed checks to be fixed/ ) ).toBeTruthy();
	} );

	it.each( [
		[ 'the list is cut at five rows', true, [ 1, 2, 3, 4, 5 ].map( getIssue ) ],
		[ 'the checks card is collapsed', false, [] ],
	] )( 'shows the Poppy alerts while %s', ( name, isActivated, issues ) => {
		// Act
		renderSection( [ ...issues, getCheck() ], getFlow( { poppyFixError: 'Save failed', poppyFixMessage: 'OAuth conflict' } ), { isActivated } );

		// Assert
		expect( screen.queryByText( 'Personal agent file (Poppy)' ) ).toBeNull();
		expect( screen.getByText( 'Save failed' ) ).toBeTruthy();
		expect( screen.getByText( 'OAuth conflict' ) ).toBeTruthy();
	} );

	it( 'keeps the Poppy alerts when the Layer filter hides the row', () => {
		// Arrange
		renderSection( [ getCheck() ], getFlow( { poppyFixMessage: 'OAuth conflict' } ) );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Act' } ) );

		// Assert
		expect( screen.queryByText( 'Personal agent file (Poppy)' ) ).toBeNull();
		expect( screen.getByText( 'OAuth conflict' ) ).toBeTruthy();
	} );

	it( 'shows no Poppy alerts without a Poppy row', () => {
		// Act
		renderSection( [ getIssue( 1 ) ], getFlow( { hasPoppyRow: false, poppyFixError: 'Save failed', poppyFixMessage: 'OAuth conflict' } ) );

		// Assert
		expect( screen.queryByRole( 'alert' ) ).toBeNull();
	} );

	it.each( [
		[ 'once when a user action brings a new alert', true, 1 ],
		[ 'not at all when the alert comes from loading the page', false, 0 ],
	] )( 'scrolls to a Poppy alert %s', ( name, hasPoppyFixAction, scrollCount ) => {
		// Arrange
		const originalScrollIntoView = Element.prototype.scrollIntoView;
		const scrollIntoView = jest.fn();
		Element.prototype.scrollIntoView = scrollIntoView;
		const getSection = ( flow ) => (
			<FixesSection checks={ [ getCheck() ] } flow={ flow } agentAccessUrl={ AGENT_ACCESS_URL } seoPluginSearchUrl="https://example.com/seo" isActivated />
		);
		const { rerender } = render( getSection( getFlow() ) );

		// Act
		rerender( getSection( getFlow( { hasPoppyFixAction, poppyFixMessage: 'OAuth conflict' } ) ) );
		rerender( getSection( getFlow( { hasPoppyFixAction, poppyFixMessage: 'OAuth conflict' } ) ) );

		// Assert
		expect( screen.getByText( 'OAuth conflict' ) ).toBeTruthy();
		expect( scrollIntoView ).toHaveBeenCalledTimes( scrollCount );
		Element.prototype.scrollIntoView = originalScrollIntoView;
	} );

	it.each( [
		[ 'Show all', [] ],
		[ 'Show all fixes (+1)', [ getIssue( 6 ) ] ],
	] )( 'labels the button %s without counting uncounted Poppy rows', ( label, extraIssues ) => {
		// Arrange
		renderSection( [ ...[ 1, 2, 3, 4, 5 ].map( getIssue ), ...extraIssues, getCheck() ] );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: label } ) );

		// Assert
		expect( screen.getByText( 'Personal agent file (Poppy)' ) ).toBeTruthy();
	} );

	it( 'hides the not applicable toggle while a specific priority is selected', () => {
		// Arrange
		const { container } = renderSection( [], getFlow(), { notApplicableChecks: [ getCheck( { state: 'na' } ) ] } );

		// Act
		fireEvent.change( container.querySelector( 'input' ), { target: { value: 'required' } } );

		// Assert
		expect( screen.queryByRole( 'button', { name: '1 not applicable' } ) ).toBeNull();
	} );

	it( 'filters the not applicable toggle by layer', () => {
		// Arrange
		renderSection( [], getFlow(), { notApplicableChecks: [ getCheck( { id: 'pap-auth-config', state: 'na', stage: STAGE_ACT } ) ] } );
		expect( screen.getByRole( 'button', { name: '1 not applicable' } ) ).toBeTruthy();

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Read' } ) );

		// Assert
		expect( screen.queryByRole( 'button', { name: '1 not applicable' } ) ).toBeNull();

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Act' } ) );

		// Assert
		expect( screen.getByRole( 'button', { name: '1 not applicable' } ) ).toBeTruthy();
	} );

	it( 'offers only Create for me on a not set up poppy row', () => {
		// Arrange
		const flow = getFlow();
		renderSection( [ getCheck() ], flow );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Create for me' } ) );

		// Assert
		expect( flow.applyPoppyFix ).toHaveBeenCalledTimes( 1 );
		expect( screen.queryByRole( 'button', { name: /^Explain with AI/ } ) ).toBeNull();
		expect( screen.queryByRole( 'link', { name: /^Fix it manually/ } ) ).toBeNull();
	} );

	it( 'does not offer Create for me when the poppy setting is already on', () => {
		// Act
		renderSection( [ getCheck() ], getFlow( { isPoppyEnabled: true } ) );

		// Assert
		expect( screen.queryByRole( 'button', { name: 'Create for me' } ) ).toBeNull();
		expect( screen.queryByRole( 'button', { name: 'Undo' } ) ).toBeNull();
		expect( screen.getByRole( 'button', { name: 'Rescan' } ) ).toBeTruthy();
		expect( screen.queryByRole( 'link', { name: /^Review setting/ } ) ).toBeNull();
		expect( screen.queryByRole( 'button', { name: /^Explain with AI/ } ) ).toBeNull();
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

	it( 'offers only Rescan when poppy was already on before this session and is blocked', () => {
		// Arrange
		const flow = getFlow( { isPoppyEnabled: true, isPoppyBlocked: true, poppyFixMessage: 'OAuth conflict' } );
		renderSection( [ getCheck( { state: 'partial' } ) ], flow );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Rescan' } ) );

		// Assert
		expect( screen.queryByRole( 'button', { name: 'Undo' } ) ).toBeNull();
		expect( flow.startScan ).toHaveBeenCalledWith( expect.objectContaining( { targetLocation: 'new_standards_row' } ) );
		expect( screen.queryByRole( 'button', { name: 'Rescan to confirm' } ) ).toBeNull();
		expect( screen.queryByRole( 'link', { name: /^Review setting/ } ) ).toBeNull();
		expect( screen.getByText( 'OAuth conflict' ) ).toBeTruthy();
	} );

	it( 'labels the button Rescan when poppy was turned on this session but is blocked', () => {
		// Act
		renderSection( [ getCheck() ], getFlow( { isPoppyEnabled: true, isPoppyBlocked: true, isPoppyTurnedOnSinceScan: true } ) );

		// Assert
		expect( screen.getByRole( 'button', { name: 'Rescan' } ) ).toBeTruthy();
		expect( screen.queryByRole( 'button', { name: 'Rescan to confirm' } ) ).toBeNull();
	} );

	it( 'disables Undo and Rescan while saving', () => {
		// Act
		renderSection( [ getCheck() ], getFlow( { isPoppyEnabled: true, isPoppyTurnedOnSinceScan: true, isPoppyFixSaving: true } ) );

		// Assert
		expect( screen.getByRole( 'button', { name: 'Undo' } ).disabled ).toBe( true );
		expect( screen.getByRole( 'button', { name: 'Rescan to confirm' } ).disabled ).toBe( true );
	} );

	it.each( [
		[ 'Create for me', {} ],
		[ 'Undo', { isPoppyEnabled: true, isPoppyTurnedOnSinceScan: true } ],
	] )( 'disables %s while Agent discovery is saving', ( name, overrides ) => {
		// Act
		renderSection( [ getCheck() ], getFlow( { ...overrides, isDiscoverySaving: true } ) );

		// Assert
		expect( screen.getByRole( 'button', { name } ).disabled ).toBe( true );
	} );

	it( 'starts the rescan from the Poppy row', () => {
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
		renderSection( [], getFlow( { openIds: { 'pap-discovery': true } } ), { notApplicableChecks: [ check ] } );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: '1 not applicable' } ) );

		// Assert
		expect( screen.getByText( 'What we found' ) ).toBeTruthy();
		expect( screen.queryByText( 'What it means' ) ).toBeNull();
		expect( screen.queryByText( 'How to fix it manually' ) ).toBeNull();
	} );

	it( 'offers no AI action on rows other than the poppy file, collapsed or expanded', () => {
		// Act
		renderSection( [ getCheck( { id: 'pap-auth-config', title: 'PAP auth', state: 'partial', status: 'partial' } ) ], getFlow( { openIds: { 'pap-auth-config': true } } ) );

		// Assert
		expect( screen.getByText( 'What it means' ) ).toBeTruthy();
		expect( screen.queryByRole( 'button', { name: /AI|prompt/i } ) ).toBeNull();
		expect( screen.queryByRole( 'button', { name: 'Create for me' } ) ).toBeNull();
	} );

	it( 'shows the new standard chip on a not applicable row', () => {
		// Arrange
		renderSection( [], getFlow(), { notApplicableChecks: [ getCheck( { state: 'na' } ) ] } );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: '1 not applicable' } ) );

		// Assert
		expect( screen.getByText( 'New standard' ) ).toBeTruthy();
		expect( screen.getByText( 'Not applicable' ) ).toBeTruthy();
	} );

	it( 'keeps not applicable rows collapsed until opened and gives them no actions', () => {
		// Arrange
		renderSection( [], getFlow(), { notApplicableChecks: [ getCheck( { id: 'pap-interfaces', title: 'PAP interfaces', state: 'na' } ) ] } );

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
